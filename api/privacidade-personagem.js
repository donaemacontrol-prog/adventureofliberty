/* AOL — Adventure of Liberty | api/privacidade-personagem.js
   Privacidade do perfil público do personagem (site), escolhida pelo
   dono em /gerenciar-conta > Configurações da conta > Privacidade.

   GET  /api/privacidade-personagem
        -> { ok, login, personagem, privado: true|false|null,
             public: true|false|null, definido: boolean }
        privado/public null = nenhuma preferência gravada ainda
        (vale o comportamento atual: público, salvo o bloqueio
        "privado" marcado dentro do jogo).
   POST /api/privacidade-personagem  { privado: boolean }
        -> grava a preferência e devolve o mesmo formato do GET.

   Onde grava: character_profiles.public (Supabase aolonline), upsert
   por nome_lower com service_role no servidor, enviando SÓ
   { nome, public } — merge-duplicates atualiza só essas colunas, sem
   apagar level/classe/guilda/render/stats/equipped/conquistas já
   gravados. Quem aplica é api/personagem.js: public=false força o
   perfil privado (igual ao Cris) mesmo se o servidor do jogo mandar
   público; public=true NÃO inventa dados se o jogo estiver com o
   bloqueio ligado — o bloqueio do jogo prevalece até desmarcar lá.

   Autenticação do dono (nunca confiar só no nome enviado):
   1. Cookie da sessão recebido nesta requisição é encaminhado para
      POST https://contas.adventureofliberty.com/conta/dados
      (servidor do amigo, sem alterar nada dele) e o login/personagem
      retornados são a prova de posse. Para o cookie chegar aqui, ele
      precisa ser do domínio .adventureofliberty.com (a página chama
      esta API na mesma origem com credentials:"include").
   2. Alternativa: token de sessão assinado com HMAC-SHA256 usando
      PRIVACIDADE_SESSAO_SECRET ou LOJA_SESSAO_SECRET, no formato
      base64url(JSON{login,personagem,exp}).base64url(assinatura)
      (assinatura em hex também aceita), vindo em Authorization:
      Bearer, header x-aol-sessao ou cookie. O payload precisa trazer
      login e/ou personagem e exp válido quando presente.
   Sem prova válida: 401 e nada é gravado. Nome/login enviados no
   corpo/query, se vierem, precisam conferir com a prova (senão 403).
   Sem SUPABASE_SERVICE_ROLE_KEY: 503 honesto, nada gravado. */
"use strict";

const crypto = require("crypto");

const SUPABASE_URL_DEFAULT = "https://sporhpuwzllpdwtrashb.supabase.co";
const CONTAS_URL_DEFAULT = "https://contas.adventureofliberty.com";
const NOME_RE = /^[\p{L}\p{N}][\p{L}\p{N} _'\-]{0,31}$/u;

const str = v => (v === undefined || v === null ? "" : String(v));
const env = name => str(process.env[name]).trim();
const obj = v => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
const arr = v => (Array.isArray(v) ? v : []);
const normNome = v => str(v).trim().replace(/\s+/g, " ");
const nomeKey = v => normNome(v).normalize("NFD").replace(/[̀-ͯ]/g, "")
  .toLowerCase().replace(/[^a-z0-9]/g, "");
const validNome = nome => !!nome && nome.length <= 32 && NOME_RE.test(nome);

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Vary", "Origin, Cookie");
  /* Sem Access-Control-Allow-Origin: API de mesma origem. */
  res.end(JSON.stringify(body));
}

async function fetchJson(fetchImpl, url, opts, timeoutMs) {
  const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), timeoutMs || 6000) : null;
  try {
    const res = await fetchImpl(url, { ...opts, signal: ctl ? ctl.signal : undefined });
    const text = await res.text().catch(() => "");
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
    return { status: res.status, ok: !!res.ok, data };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/* ---------- prova 1: sessão do servidor do amigo (/conta/dados) ---------- */
/* Aceita o formato atual { login, personagem, ... } e variações
   aninhadas, sem inventar: só vale com login ou personagem de verdade. */
function extraiDono(data) {
  const d = obj(data);
  if (d.ok === false) return null;
  const conta = obj(d.conta || d.account || d.usuario || d.user);
  const pers = d.personagem ?? d.character ?? conta.personagem ?? conta.character;
  const personagem = normNome(typeof pers === "string" ? pers : obj(pers).nome || obj(pers).name);
  const login = normNome(d.login || d.username || conta.login || conta.username);
  if (!login && !personagem) return null;
  return { login: login || null, personagem: personagem || null, via: "contas" };
}

async function donoPelaSessaoDoJogo(fetchImpl, cookie) {
  if (!cookie) return null;
  const base = (env("CONTAS_API_URL") || CONTAS_URL_DEFAULT).replace(/\/+$/, "");
  try {
    const res = await fetchJson(fetchImpl, base + "/conta/dados", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Cookie: cookie,
      },
      body: JSON.stringify({ idioma: "pt" }),
    }, 6000);
    if (!res.ok || !res.data) return null;
    return extraiDono(res.data);
  } catch (e) {
    return null;
  }
}

/* ---------- prova 2: token HMAC de sessão do site ---------- */
function b64urlParaBuffer(s) {
  const limpo = str(s).trim().replace(/-/g, "+").replace(/_/g, "/");
  if (!limpo || /[^A-Za-z0-9+/=]/.test(limpo)) return null;
  try { return Buffer.from(limpo, "base64"); } catch (e) { return null; }
}
function assinaturaConfere(secret, payloadB64, assinatura) {
  const esperado = crypto.createHmac("sha256", secret).update(payloadB64, "utf8").digest();
  const recebida = /^[0-9a-fA-F]+$/.test(assinatura) && assinatura.length % 2 === 0
    ? Buffer.from(assinatura, "hex")
    : b64urlParaBuffer(assinatura);
  return !!recebida && recebida.length === esperado.length &&
    crypto.timingSafeEqual(recebida, esperado);
}
function verificaToken(token, secret, agoraSeg) {
  const t = str(token).trim();
  if (!t || !secret) return null;
  const ponto = t.lastIndexOf(".");
  if (ponto <= 0 || ponto === t.length - 1) return null;
  const payloadB64 = t.slice(0, ponto);
  const assinatura = t.slice(ponto + 1);
  if (!assinaturaConfere(secret, payloadB64, assinatura)) return null;
  const bruto = b64urlParaBuffer(payloadB64);
  if (!bruto) return null;
  let payload = null;
  try { payload = JSON.parse(bruto.toString("utf8")); } catch (e) { return null; }
  const p = obj(payload);
  const exp = Number(p.exp ?? p.expira ?? p.expira_em);
  const agora = Number.isFinite(agoraSeg) ? agoraSeg : Math.floor(Date.now() / 1000);
  if (Number.isFinite(exp) && exp > 0 && exp <= agora) return null;
  const dono = extraiDono(p);
  return dono ? { ...dono, via: "token" } : null;
}
function tokensDaRequisicao(req) {
  const h = obj(req.headers);
  const out = [];
  const auth = str(h.authorization || h.Authorization).trim();
  if (/^Bearer\s+/i.test(auth)) out.push(auth.replace(/^Bearer\s+/i, "").trim());
  const direto = str(h["x-aol-sessao"] || h["x-sessao-token"]).trim();
  if (direto) out.push(direto);
  for (const parte of str(h.cookie || h.Cookie).split(";")) {
    const i = parte.indexOf("=");
    if (i <= 0) continue;
    const nome = parte.slice(0, i).trim().toLowerCase();
    if (!/(sessao|session|token)/.test(nome)) continue;
    let valor = parte.slice(i + 1).trim();
    try { valor = decodeURIComponent(valor); } catch (e) { /* mantém cru */ }
    if (valor) out.push(valor);
  }
  return out.filter(Boolean);
}
function donoPeloToken(req) {
  const secrets = [env("PRIVACIDADE_SESSAO_SECRET"), env("LOJA_SESSAO_SECRET")].filter(Boolean);
  if (!secrets.length) return null;
  for (const token of tokensDaRequisicao(req)) {
    for (const secret of secrets) {
      const dono = verificaToken(token, secret);
      if (dono) return dono;
    }
  }
  return null;
}

async function autenticarDono(fetchImpl, req) {
  const h = obj(req.headers);
  const cookie = str(h.cookie || h.Cookie).trim();
  return (await donoPelaSessaoDoJogo(fetchImpl, cookie)) || donoPeloToken(req);
}

/* ---------- Supabase (service_role; RLS ignorada) ---------- */
function supabaseUrl() {
  return (env("SUPABASE_URL") || SUPABASE_URL_DEFAULT).replace(/\/+$/, "");
}
async function sbRest(fetchImpl, path, opts = {}) {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  const headers = {
    apikey: key,
    Authorization: "Bearer " + key,
    "Content-Type": "application/json",
  };
  if (opts.prefer) headers.Prefer = opts.prefer;
  const res = await fetchJson(fetchImpl, supabaseUrl() + "/rest/v1" + path, {
    method: opts.method || "GET",
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  }, 6000);
  if (!res.ok) {
    const err = new Error("db " + res.status);
    err.status = res.status;
    err.db = res.data;
    throw err;
  }
  return res.data;
}

async function lerPreferencia(fetchImpl, personagem) {
  const lower = encodeURIComponent(personagem.toLowerCase());
  const rows = await sbRest(fetchImpl,
    "/character_profiles?select=nome,public&nome_lower=eq." + lower + "&limit=1");
  const row = arr(rows)[0] || null;
  if (!row) return { definido: false, public: null, privado: null };
  const pub = row.public !== false;
  return { definido: true, public: pub, privado: !pub };
}

/* Upsert só { nome, public }: merge-duplicates atualiza apenas as
   colunas enviadas — level/classe/conquistas/etc. ficam intactos. */
async function gravarPreferencia(fetchImpl, personagem, privado) {
  const rows = await sbRest(fetchImpl,
    "/character_profiles?on_conflict=nome_lower&select=nome,public", {
      method: "POST",
      body: { nome: personagem, public: !privado },
      prefer: "resolution=merge-duplicates,return=representation",
    });
  const row = arr(rows)[0] || null;
  if (row) {
    const pub = row.public !== false;
    return { definido: true, public: pub, privado: !pub };
  }
  return lerPreferencia(fetchImpl, personagem);
}

/* POST de outra origem com cookie = CSRF: exige JSON e, se houver
   Origin/Referer, o mesmo host desta requisição. */
function origemOk(req) {
  const h = obj(req.headers);
  const host = str(h.host || h.Host).trim().toLowerCase();
  const origem = str(h.origin || h.Origin || h.referer || h.Referer).trim();
  if (!origem || !host) return true;
  try { return new URL(origem).host.toLowerCase() === host; } catch (e) { return false; }
}

function corpoDaRequisicao(req) {
  let payload = req.body;
  if (typeof payload === "string") {
    try { payload = JSON.parse(payload); } catch (e) { payload = null; }
  }
  return payload && typeof payload === "object" && !Array.isArray(payload) ? payload : null;
}
function queryDaRequisicao(req) {
  if (req.query && typeof req.query === "object") return req.query;
  try {
    return Object.fromEntries(new URL(str(req.url), "http://localhost").searchParams);
  } catch (e) { return {}; }
}

async function handler(req, res, fetchImpl = fetch) {
  const method = str(req.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "POST") {
    return json(res, 405, { ok: false, error: "method_not_allowed" });
  }
  if (!env("SUPABASE_SERVICE_ROLE_KEY")) {
    return json(res, 503, {
      ok: false, error: "not_configured",
      message: "Falta SUPABASE_SERVICE_ROLE_KEY nas variáveis de ambiente da Vercel: sem ela a privacidade não é lida nem gravada. Nada foi alterado.",
    });
  }
  if (method === "POST") {
    const tipo = str(obj(req.headers)["content-type"]).toLowerCase();
    if (tipo && !tipo.includes("application/json")) {
      return json(res, 415, { ok: false, error: "content_type" });
    }
    if (!origemOk(req)) return json(res, 403, { ok: false, error: "origin" });
  }

  try {
    const dono = await autenticarDono(fetchImpl, req);
    if (!dono) {
      return json(res, 401, {
        ok: false, error: "auth",
        message: "Sessão não confirmada: entre na sua conta e tente de novo. Nada foi alterado.",
      });
    }
    /* Nome/login enviados nunca mandam: se vierem, têm de conferir
       com a prova de posse. */
    const corpo = method === "POST" ? corpoDaRequisicao(req) : null;
    const query = queryDaRequisicao(req);
    const nomePedido = normNome((corpo && (corpo.personagem || corpo.nome)) || query.personagem || query.nome);
    const loginPedido = normNome((corpo && corpo.login) || query.login);
    if (nomePedido && (!dono.personagem || nomeKey(nomePedido) !== nomeKey(dono.personagem))) {
      return json(res, 403, { ok: false, error: "not_owner", message: "Esse personagem não é o da sessão atual. Nada foi alterado." });
    }
    if (loginPedido && dono.login && nomeKey(loginPedido) !== nomeKey(dono.login)) {
      return json(res, 403, { ok: false, error: "not_owner", message: "Esse login não é o da sessão atual. Nada foi alterado." });
    }
    if (!dono.personagem || !validNome(dono.personagem)) {
      return json(res, 409, {
        ok: false, error: "sem_personagem",
        login: dono.login, personagem: null,
        message: "Você ainda não criou seu personagem. Entre no jogo para criar; depois a privacidade aparece aqui.",
      });
    }

    if (method === "GET") {
      const pref = await lerPreferencia(fetchImpl, dono.personagem);
      return json(res, 200, {
        ok: true, login: dono.login, personagem: dono.personagem, ...pref,
      });
    }
    if (!corpo || typeof corpo.privado !== "boolean") {
      return json(res, 400, {
        ok: false, error: "privado",
        message: "Escolha Público ou Privado e salve de novo. Nada foi alterado.",
      });
    }
    const pref = await gravarPreferencia(fetchImpl, dono.personagem, corpo.privado);
    return json(res, 200, {
      ok: true, login: dono.login, personagem: dono.personagem, ...pref,
      message: pref.privado
        ? "Perfil privado: ninguém vê seus stats, inventário, equipamentos nem conquistas na Página do Personagem."
        : "Perfil público no site. Se o bloqueio de visualização estiver ligado dentro do jogo, ele continua prevalecendo até você desmarcar lá.",
    });
  } catch (e) {
    console.error("[privacidade-personagem] failed err=" + str(e && e.message).slice(0, 120));
    return json(res, 502, {
      ok: false, error: "server",
      message: "Não foi possível falar com o banco agora. Nada foi confirmado; tente de novo.",
    });
  }
}

module.exports = handler;
module.exports.extraiDono = extraiDono;
module.exports.verificaToken = verificaToken;
module.exports.tokensDaRequisicao = tokensDaRequisicao;
module.exports.origemOk = origemOk;
module.exports.nomeKey = nomeKey;
