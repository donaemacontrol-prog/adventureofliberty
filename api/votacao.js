/* AOL — Adventure of Liberty | api/votacao.js
   Votação de evento (página /eventos/<slug>):
   GET  /api/votacao?slug=<slug>[&login=<login>]
        -> evento, opções com mídia, contagem em tempo real e meu voto.
   POST /api/votacao { slug, option_id, login, personagem }
        -> exige login: sem conta, 401 e nada e gravado. Vota ou
           MOVE o voto da conta (1 voto por conta, garantido
           pela unique (event_id, user_key) + upsert transacional da
           função event_vote_cast — supabase-setup-evento-votacao.sql).

   Login do site = conta do servidor do amigo
   (contas.adventureofliberty.com, cookie HttpOnly de OUTRO domínio):
   esta função não recebe esse cookie e não tem como conferi-lo
   sozinha. A página prova a sessão direto no servidor do amigo
   (POST /conta/dados com credentials) antes de votar e manda o
   login/personagem para cá; o anti-duplo é do servidor (unique +
   upsert), mas um cliente malicioso poderia declarar o login de
   outra conta — limitação declarada. Para fechar de vez, basta o
   servidor de contas emitir um token assinado e definir
   EVENT_VOTE_SECRET na Vercel: com a variável presente, esta API só
   aceita voto com `token` HMAC-SHA256 válido de
   base64url(JSON{login, exp}) + "." + base64url(assinatura), e o
   login declarado sem token é recusado. Token do Supabase Auth
   (Authorization: Bearer) também é aceito e conferido de verdade.
   EVENT_VOTE_ALLOW_CLAIMED_LOGIN=false desliga o login declarado
   mesmo sem segredo (aí só token assinado/Supabase vota).
   Sem SUPABASE_SERVICE_ROLE_KEY: 503 not_configured, nada gravado. */
"use strict";

const crypto = require("crypto");

const SUPABASE_URL_DEFAULT = "https://sporhpuwzllpdwtrashb.supabase.co";
const SUPABASE_ANON_DEFAULT = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LOGIN_RE = /^[\p{L}\p{N}][\p{L}\p{N} _'\-.@]{0,63}$/u;

const str = v => (v === undefined || v === null ? "" : String(v));
const env = name => str(process.env[name]).trim();
const arr = v => (Array.isArray(v) ? v : []);
function supabaseUrl() { return (env("SUPABASE_URL") || SUPABASE_URL_DEFAULT).replace(/\/+$/, ""); }
function anonKey() { return env("SUPABASE_ANON_KEY") || SUPABASE_ANON_DEFAULT; }
function configured() { return !!env("SUPABASE_SERVICE_ROLE_KEY"); }
function normLogin(v) { return str(v).trim().replace(/\s+/g, " ").slice(0, 64); }
function userKeyOf(login) { return normLogin(login).toLowerCase(); }
function validLogin(login) { return !!login && LOGIN_RE.test(login); }

function effStatus(ev, now = Date.now()) {
  if (ev.ends_at && new Date(ev.ends_at).getTime() < now) return "ended";
  if (ev.starts_at && new Date(ev.starts_at).getTime() > now) return "upcoming";
  if (ev.status === "ended") return "ended";
  if (ev.starts_at) return "active";
  return ev.status || "active";
}
function mediaType(url, declared) {
  if (["image", "video", "gif"].includes(str(declared))) return str(declared);
  const u = str(url).toLowerCase().split(/[?#]/)[0];
  if (/\.(mp4|webm|mov|mkv)$/.test(u)) return "video";
  if (/\.gif$/.test(u)) return "gif";
  return url ? "image" : null;
}

/* Token assinado do servidor de contas (quando o amigo emitir). */
function verifyVoteToken(token, now = Date.now()) {
  const secret = env("EVENT_VOTE_SECRET");
  const parts = str(token).split(".");
  if (!secret || parts.length !== 2) return null;
  const expected = crypto.createHmac("sha256", secret).update(parts[0]).digest();
  let given;
  try { given = Buffer.from(parts[1], "base64url"); } catch (e) { return null; }
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    const login = normLogin(data && data.login);
    if (!validLogin(login) || !(Number(data.exp) > now)) return null;
    return { login, personagem: normLogin(data.personagem || data.nome), via: "token" };
  } catch (e) { return null; }
}

/* Token anonimo do navegador (periodo sem login, ja encerrado):
   cookie HttpOnly + copia em localStorage (payload guest_token).
   Votos guest ja contados CONTINUAM contando e aparecendo como
   "meu voto" neste navegador. Com o login de volta, votar exige
   conta; se este navegador ja votou como guest e a conta ainda
   nao, a linha guest e migrada para a chave da conta (mesmo voto,
   sem somar). Conta que ja votou nao ganha segundo voto. */
const GUEST_TOKEN_RE = /^[A-Za-z0-9_-]{32,128}$/;
function cookieToken(req) {
  const raw = str(req.headers && (req.headers.cookie || req.headers.Cookie));
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === "aol_vote_token") {
      try { return decodeURIComponent(part.slice(i + 1).trim()); } catch (e) { return ""; }
    }
  }
  return "";
}
function guestIdentity(req, payload, res) {
  let token = str(payload && payload.guest_token).trim();
  if (!GUEST_TOKEN_RE.test(token)) token = cookieToken(req);
  let issued = false;
  if (!GUEST_TOKEN_RE.test(token)) {
    token = crypto.randomBytes(32).toString("base64url");
    issued = true;
  }
  if (res && res.setHeader) {
    res.setHeader("Set-Cookie",
      `aol_vote_token=${encodeURIComponent(token)}; Path=/; Max-Age=${60*60*24*365}; HttpOnly; Secure; SameSite=Lax`);
  }
  const key = "guest:" + crypto.createHash("sha256").update(token).digest("hex");
  return { token, issued, userKey: key };
}

/* Identidade de quem vota, da mais forte para a mais fraca. */
async function identidade(fetchImpl, req, payload) {
  const token = str(payload && payload.token).trim();
  if (token) {
    const signed = verifyVoteToken(token);
    if (signed) return signed;
    if (env("EVENT_VOTE_SECRET")) return null; /* token inválido não cai para declarado */
  } else if (env("EVENT_VOTE_SECRET")) {
    /* Com segredo configurado, voto só com token assinado (ou Supabase). */
    const supa = await identidadeSupabase(fetchImpl, req);
    return supa;
  }
  const supa = await identidadeSupabase(fetchImpl, req);
  if (supa) return supa;
  if (env("EVENT_VOTE_ALLOW_CLAIMED_LOGIN") === "false") return null;
  const login = normLogin(payload && (payload.login || payload.usuario));
  if (!validLogin(login)) return null;
  return { login, personagem: normLogin(payload.personagem || payload.nome), via: "conta" };
}
async function identidadeSupabase(fetchImpl, req) {
  const auth = str(req.headers && (req.headers.authorization || req.headers.Authorization));
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return null;
  try {
    const res = await fetchImpl(`${supabaseUrl()}/auth/v1/user`, {
      headers: { apikey: anonKey(), Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const user = await res.json().catch(() => null);
    if (!user || !user.id) return null;
    const login = normLogin(str(user.email).split("@")[0]) || ("supabase-" + user.id.slice(0, 8));
    return { login, personagem: "", via: "supabase", userKey: "supabase:" + user.id };
  } catch (e) { return null; }
}

/* ---------- Supabase REST (service_role) ---------- */
async function sbRest(fetchImpl, path, opts = {}) {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  if (opts.prefer) headers.Prefer = opts.prefer;
  const res = await fetchImpl(`${supabaseUrl()}/rest/v1${path}`, {
    method: opts.method || "GET", headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const text = await res.text().catch(() => "");
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
  if (!res.ok) {
    const err = new Error("db " + res.status);
    err.status = res.status;
    err.db = data;
    throw err;
  }
  return data;
}
/* Tabela ausente de verdade: só 42P01/PGRST205 ou a mensagem
   explícita de relação/tabela inexistente. Casar o nome da
   tabela/coluna (event_poll_options, poll_enabled) transformava
   "column events.poll_enabled does not exist" (42703, setup antigo)
   no erro falso "tabelas não existem" e matava o fallback. */
const dbCode = e => str(e && e.db && e.db.code).trim();
const dbMsg = e => str(e && e.db && (e.db.message || e.db.hint));
const tabelaAusente = e =>
  !!e && (dbCode(e) === "42P01" || dbCode(e) === "PGRST205" ||
    /relation .* does not exist|could not find the table/i.test(dbMsg(e)));
const colunaAusente = e =>
  !!e && (dbCode(e) === "42703" || dbCode(e) === "PGRST204" ||
    /column .* does not exist|could not find the .* column/i.test(dbMsg(e)));

async function buscaEvento(fetchImpl, slug, eventId) {
  const filtro = eventId
    ? `id=eq.${encodeURIComponent(eventId)}`
    : `slug=eq.${encodeURIComponent(slug)}`;
  let rows;
  try {
    rows = await sbRest(fetchImpl,
      `/events?select=id,slug,title,status,starts_at,ends_at,poll_enabled,poll_question,poll_options&${filtro}&limit=1`);
  } catch (e) {
    /* Banco sem as colunas poll_* (42703, setup antigo): lê o evento
       sem votação em vez de declarar as tabelas ausentes. */
    if (!colunaAusente(e)) throw e;
    rows = await sbRest(fetchImpl,
      `/events?select=id,slug,title,status,starts_at,ends_at&${filtro}&limit=1`);
  }
  return arr(rows)[0] || null;
}

/* Estado completo: opções (tabela nova; sem ela, as poll_options do
   evento sem contagem) + contagens + meu voto. */
async function estado(fetchImpl, ev, ident) {
  let options = [];
  let counts = new Map();
  let meuVoto = null;
  let tabelasOk = true;
  try {
    const rows = await sbRest(fetchImpl,
      `/event_poll_options?select=id,label,media_url,media_type,description,sort&event_id=eq.${ev.id}&order=sort.asc,created_at.asc`);
    /* Autor mora nas poll_options do evento (JSON do painel); mescla
       pelo texto da opção. Se a tabela ganhar a coluna author, ela
       também é aceita aqui. */
    const autores = new Map(arr(ev.poll_options).map(o => {
      const obj = o && typeof o === "object" ? o : {};
      return [str(obj.label).trim(), str(obj.author || obj.autor).trim()];
    }));
    options = arr(rows).map(o => ({ ...o, author: str(o.author).trim() || autores.get(str(o.label).trim()) || null }));
    const countRows = await sbRest(fetchImpl, "/rpc/event_vote_counts", {
      method: "POST", body: { p_event_id: ev.id },
    }).catch(async () => {
      /* Sem a função (setup parcial): conta direto na tabela. */
      const votes = await sbRest(fetchImpl,
        `/event_votes?select=option_id&event_id=eq.${ev.id}&user_key=not.is.null&option_id=not.is.null&limit=100000`);
      const map = new Map();
      for (const v of arr(votes)) map.set(v.option_id, (map.get(v.option_id) || 0) + 1);
      return [...map].map(([option_id, votes]) => ({ option_id, votes }));
    });
    counts = new Map(arr(countRows).map(r => [r.option_id, Number(r.votes) || 0]));
    if (ident) {
      const keys = ident.keys && ident.keys.length ? ident.keys : [ident.userKey || userKeyOf(ident.login)];
      for (const key of keys) {
        const mine = await sbRest(fetchImpl,
          `/event_votes?select=option_id&event_id=eq.${ev.id}&user_key=eq.${encodeURIComponent(key)}&limit=1`);
        if (arr(mine)[0]) { meuVoto = arr(mine)[0].option_id; break; }
      }
    }
  } catch (e) {
    if (!tabelaAusente(e)) throw e;
    tabelasOk = false;
    options = arr(ev.poll_options).map((o, i) => {
      const obj = o && typeof o === "object" ? o : { label: str(o) };
      const media = str(obj.media_url || obj.image_url || obj.video_url || obj.media || obj.image || obj.video).trim() || null;
      return { id: null, label: str(obj.label).trim(), media_url: media, media_type: mediaType(media, obj.media_type), description: str(obj.description).trim() || null, author: str(obj.author || obj.autor).trim() || null, sort: i };
    }).filter(o => o.label);
  }
  /* Duplicadas idênticas (mesmo label+mídia, ex.: sync repetido):
     mantém a primeira, soma votos das cópias nela e remapeia meu
     voto — nenhum voto é apagado. */
  {
    const canon = new Map(); const remap = new Map(); const unicas = [];
    for (const o of options) {
      const chave = str(o.label).trim().toLowerCase() + "|" + str(o.media_url).trim();
      if (o.id && canon.has(chave)) { remap.set(o.id, canon.get(chave)); continue; }
      if (o.id) canon.set(chave, o.id);
      unicas.push(o);
    }
    if (remap.size) {
      for (const [dup, keep] of remap) {
        counts.set(keep, (counts.get(keep) || 0) + (counts.get(dup) || 0));
        counts.delete(dup);
      }
      if (meuVoto && remap.has(meuVoto)) meuVoto = remap.get(meuVoto);
      options = unicas;
    }
  }
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  /* Fim do tempo: evento encerrado, votacao fechada e vencedor =
     maior contagem (empate: todos os empatados no topo). Sem voto
     nenhum, nao ha vencedor. */
  const encerrado = effStatus(ev) === "ended";
  const maxVotos = options.reduce((m, o) => Math.max(m, o.id ? (counts.get(o.id) || 0) : 0), 0);
  const vencedores = encerrado && maxVotos > 0
    ? options.filter(o => o.id && (counts.get(o.id) || 0) === maxVotos).map(o => o.id)
    : [];
  return {
    ok: true,
    evento: {
      id: ev.id, slug: ev.slug, title: ev.title,
      status: effStatus(ev),
      poll_enabled: ev.poll_enabled !== false && (ev.poll_enabled === true || options.length > 0),
      poll_question: str(ev.poll_question).trim() || "Vote na sua opção favorita",
      starts_at: ev.starts_at || null, ends_at: ev.ends_at || null,
    },
    opcoes: options.map(o => ({
      id: o.id, label: o.label,
      media_url: o.media_url || null,
      media_type: mediaType(o.media_url, o.media_type),
      description: o.description || null,
      author: o.author || null,
      votos: o.id ? (counts.get(o.id) || 0) : 0,
      vencedor: vencedores.includes(o.id),
      pct: total && o.id ? Math.round(((counts.get(o.id) || 0) / total) * 100) : 0,
    })),
    total_votos: total,
    votacao_encerrada: encerrado,
    vencedores,
    empate: vencedores.length > 1,
    meu_voto: meuVoto,
    logado: !!(ident && ident.logado),
    guest_token: ident && ident.guestToken ? ident.guestToken : null,
    tabelas_ok: tabelasOk,
  };
}

/* Rate-limit simples em memória (por instância): voto é leve, mas
   martelar a API não precisa passar. */
const rateBuckets = new Map();
function rateLimited(key, limit, now = Date.now()) {
  const hits = (rateBuckets.get(key) || []).filter(t => now - t < 60 * 1000);
  if (hits.length >= limit) { rateBuckets.set(key, hits); return true; }
  hits.push(now); rateBuckets.set(key, hits); return false;
}

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}
const ERROS_RPC = {
  poll_disabled: [409, "poll_disabled", "Este evento não está com a votação aberta."],
  event_ended: [409, "event_ended", "A votação deste evento já encerrou."],
  event_upcoming: [409, "event_upcoming", "A votação abre quando o evento começar."],
  option_not_found: [400, "option_not_found", "Opção de votação inválida para este evento."],
  event_not_found: [404, "event_not_found", "Evento não encontrado."],
  auth_required: [401, "auth", "Entre na sua conta para votar."],
};

async function handler(req, res, fetchImpl = fetch) {
  if (!configured()) {
    return json(res, 503, {
      ok: false, error: "not_configured",
      message: "Falta SUPABASE_SERVICE_ROLE_KEY nas variáveis de ambiente da Vercel: sem ela a votação não grava votos. Nada foi alterado.",
    });
  }
  const method = str(req.method || "GET").toUpperCase();
  const ip = str(req.headers && (req.headers["x-forwarded-for"] || req.headers["x-real-ip"])).split(",")[0].trim() || "sem-ip";
  try {
    let payload = {};
    if (method === "POST") {
      payload = req.body;
      if (typeof payload === "string") { try { payload = JSON.parse(payload); } catch (e) { payload = null; } }
      if (!payload || typeof payload !== "object") return json(res, 400, { ok: false, error: "body" });
    } else if (method === "GET") {
      const q = req.query || {};
      let fromUrl = {};
      try { fromUrl = Object.fromEntries(new URL(str(req.url), "http://localhost").searchParams); } catch (e) {}
      payload = { ...fromUrl, ...q };
    } else {
      return json(res, 405, { ok: false, error: "method_not_allowed" });
    }

    const slug = str(payload.slug || payload.evento).trim().slice(0, 120);
    const eventId = str(payload.event_id).trim();
    if (!slug && !UUID_RE.test(eventId)) {
      return json(res, 400, { ok: false, error: "invalid_event", message: "Informe o evento (slug)." });
    }
    const ev = await buscaEvento(fetchImpl, slug, UUID_RE.test(eventId) ? eventId : "");
    if (!ev) return json(res, 404, { ok: false, error: "event_not_found", message: "Evento não encontrado." });

    const guest = guestIdentity(req, payload, res);
    const conta = await identidade(fetchImpl, req, payload).catch(() => null);
    const accountKey = conta ? (conta.userKey || userKeyOf(conta.login)) : null;
    const ident = {
      login: conta ? conta.login : "visitante",
      personagem: conta ? conta.personagem : "",
      userKey: guest.userKey,
      guestToken: guest.token,
      logado: !!conta,
      keys: accountKey && accountKey !== guest.userKey ? [guest.userKey, accountKey] : [guest.userKey],
    };
    if (method === "GET") {
      return json(res, 200, await estado(fetchImpl, ev, ident));
    }

    /* POST: votar / mover voto */
    const optionId = str(payload.option_id || payload.opcao_id).trim();
    if (!UUID_RE.test(optionId)) {
      return json(res, 400, { ok: false, error: "option_not_found", message: "Escolha uma opção para votar." });
    }
    /* Login de volta: sem conta nao vota (401, nada gravado). Os
       votos guest ja contados permanecem na contagem. */
    if (!conta || !accountKey) {
      return json(res, 401, { ok: false, error: "auth", message: "Entre na sua conta para votar." });
    }
    /* Fim do tempo fecha a votacao NO SERVIDOR, antes de qualquer
       escrita (nem migracao guest acontece depois do encerramento). */
    const stAgora = effStatus(ev);
    if (stAgora === "ended") {
      return json(res, 409, { ok: false, error: "event_ended", message: "A votação deste evento já encerrou." });
    }
    if (stAgora === "upcoming") {
      return json(res, 409, { ok: false, error: "event_upcoming", message: "A votação abre quando o evento começar." });
    }
    if (ev.poll_enabled === false) {
      return json(res, 409, { ok: false, error: "poll_disabled", message: "Este evento não está com a votação aberta." });
    }
    const key = accountKey;
    ident.userKey = accountKey;
    ident.login = conta.login;
    /* Conta que ja votou nao vota de novo (so move o mesmo voto).
       Navegador que votou como guest e conta ainda sem voto: migra
       a linha guest para a conta, sem somar. Se os dois ja existem
       (contados antes), nenhum e apagado: os dois acompanham a
       opcao escolhida, contagem preservada. */
    let guestRow = [];
    if (guest.userKey !== key) {
      const rowsFor = async k => arr(await sbRest(fetchImpl,
        `/event_votes?select=option_id&event_id=eq.${ev.id}&user_key=eq.${encodeURIComponent(k)}&limit=1`));
      const accountRow = await rowsFor(key);
      guestRow = await rowsFor(guest.userKey);
      if (guestRow.length && !accountRow.length) {
        await sbRest(fetchImpl,
          `/event_votes?event_id=eq.${ev.id}&user_key=eq.${encodeURIComponent(guest.userKey)}`,
          { method: "PATCH", body: { user_key: key } });
        guestRow = [];
      }
    }
    if (rateLimited(`voto:${ip}:${key}`, 30) || rateLimited(`voto-ip:${ip}`, 120)) {
      return json(res, 429, { ok: false, error: "rate", message: "Muitos votos seguidos. Espere um pouco." });
    }
    let moved = false;
    try {
      const rows = await sbRest(fetchImpl, "/rpc/event_vote_cast", {
        method: "POST",
        body: {
          p_event_id: ev.id, p_option_id: optionId,
          p_user_key: key, p_user_login: ident.login,
          p_user_name: ident.personagem || null,
        },
      });
      moved = !!(arr(rows)[0] && arr(rows)[0].moved);
      if (guestRow.length && guestRow[0].option_id !== optionId) {
        await sbRest(fetchImpl,
          `/event_votes?event_id=eq.${ev.id}&user_key=eq.${encodeURIComponent(guest.userKey)}`,
          { method: "PATCH", body: { option_id: optionId } });
      }
    } catch (e) {
      const msg = str(e.db && e.db.message);
      for (const [code, [status, error, message]] of Object.entries(ERROS_RPC)) {
        if (msg.includes(code)) return json(res, status, { ok: false, error, message });
      }
      throw e;
    }
    const out = await estado(fetchImpl, ev, ident);
    return json(res, 200, { ...out, votado: true, voto_movido: moved });
  } catch (e) {
    if (tabelaAusente(e)) {
      return json(res, 502, {
        ok: false, error: "tables_missing",
        message: "As tabelas da votação ainda não existem no Supabase: rode supabase-setup-evento-votacao.sql no SQL Editor do projeto aolonline. Nenhum voto foi gravado.",
      });
    }
    if (colunaAusente(e)) {
      return json(res, 502, {
        ok: false, error: "columns_missing",
        message: "O banco está com uma versão antiga das tabelas de votação (falta coluna): rode de novo supabase-setup-evento-votacao.sql no SQL Editor do projeto aolonline — ele só acrescenta o que falta. Nenhum voto foi gravado.",
      });
    }
    console.error("[votacao] failed err=" + str(e && e.message).slice(0, 120));
    return json(res, 502, { ok: false, error: "server", message: "Não foi possível falar com o servidor agora. Tente de novo." });
  }
}

module.exports = handler;
module.exports.effStatus = effStatus;
module.exports.verifyVoteToken = verifyVoteToken;
module.exports.userKeyOf = userKeyOf;
module.exports.mediaType = mediaType;
module.exports.tabelaAusente = tabelaAusente;
module.exports.colunaAusente = colunaAusente;
