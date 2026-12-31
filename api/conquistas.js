/* AOL — Adventure of Liberty | api/conquistas.js
   Admin de Conquistas (/admin/conquistas): habilitar/revogar as 17
   conquistas oficiais para um usuário/personagem, em tempo real.

   GET  /api/conquistas?nome=<personagem>  -> estado atual
   POST /api/conquistas  { nome, conquistas:[ids], acao:"habilitar"|"revogar" }

   Auth: token do Supabase Auth do painel (mesma sessão do admin.js,
   header Authorization: Bearer) conferido em /auth/v1/user + role em
   admin_permissions: "admin", "mod:*" ou escopo "conta" (mod:...,conta).
   Mesmo padrão de api/tickets.js (requireAdmin). Nunca usa
   is_aol_admin (true para qualquer linha).
   Escrita: service_role nas tabelas de supabase-setup-personagem.sql:
   character_profiles (upsert; public=true só ao criar a linha — a
   preferência de privacidade do dono nunca é reaberta daqui) +
   character_achievements
   (upsert unlocked_at; data original preservada ao reabilitar).
   Sem SUPABASE_SERVICE_ROLE_KEY na Vercel: 503 not_configured com
   mensagem clara — nada é gravado nem inventado.
   Leitura pública continua em GET /api/personagem?nome= (Gerenciar
   Conta e Página do Personagem leem character_achievements de lá;
   conquista "apoiador" habilitada também acende o selo Apoiador). */
"use strict";

const SUPABASE_URL_DEFAULT = "https://sporhpuwzllpdwtrashb.supabase.co";
const SUPABASE_ANON_DEFAULT = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
const NOME_RE = /^[\p{L}\p{N}][\p{L}\p{N} _'\-]{0,31}$/u;

/* Catálogo oficial (mesmo de js/gerenciar-conquistas.js / api/personagem.js). */
const CATALOGO = {
  "Lendários e Testers": [
    ["alpha", "ALPHA Tester", "Jogue durante a fase Alpha do AOL."],
    ["tester", "Tester", "Ajude a equipe a testar o jogo."],
    ["tiger", "Tiger", "Um emblema lendário e raro."],
    ["apoiador", "Apoiador", "Apoie o desenvolvimento do jogo."]],
  "Monstros e Caçadas": [
    ["redfungos", "Matador de Redfungos", "Derrote 100 Red Fungos."],
    ["mogrown", "Amigo do Mogrown", "Termine a história do Mogrown."],
    ["raid_aranha", "Raid Aranha", "Vença a Raid do Ninho da Aranha."],
    ["hard_drop", "Hard Drop", "Consiga um drop raro de chefe."]],
  "PTR / Servidor de Testes": [
    ["ptr_friend", "PTR Friend", "Participe do servidor de testes (PTR)."],
    ["ptr_classes", "PTR Classes", "Teste as classes no PTR."],
    ["ptr_habilidades", "PTR Habilidades", "Teste as habilidades no PTR."],
    ["ptr_lag", "PTR Lag", "Ajude a encontrar travamentos no PTR."],
    ["ptr_mount", "PTR Mount", "Teste as montarias no PTR."]],
  "Comunidade e PvP": [
    ["curtidas_100", "100 Curtidas", "Receba 100 curtidas no seu perfil."],
    ["curtidas_1000", "1000 Curtidas", "Receba 1000 curtidas no seu perfil."],
    ["arte_1", "Concurso Arte 1º", "Fique em 1º lugar no concurso de arte."],
    ["pvp", "Aprendiz de PVP", "Vença um duelo contra outro jogador."]],
};
const IDS = Object.values(CATALOGO).flat().map(i => i[0]); /* 17 */
/* Equipe AOL (mesmo seed da Character Page): buscar um membro reconhece
   a equipe, cria o perfil público e acende o selo Desenvolvedor. */
const EQUIPE_SEED = ["CRIS", "OZY", "LAPLACE-BARDO", "HINA", "DEMON KURT", "EVERTON", "RYNZUK", "BOUDICCEA"];
const nomeKey = v => str(v).trim().replace(/\s+/g, " ").toLowerCase();
const ID_SET = new Set(IDS);

const str = v => (v === undefined || v === null ? "" : String(v));
const env = name => str(process.env[name]).trim();
const arr = v => (Array.isArray(v) ? v : []);
function supabaseUrl() { return (env("SUPABASE_URL") || SUPABASE_URL_DEFAULT).replace(/\/+$/, ""); }
function anonKey() { return env("SUPABASE_ANON_KEY") || SUPABASE_ANON_DEFAULT; }
function configured() { return !!env("SUPABASE_SERVICE_ROLE_KEY"); }
function normNome(v) { return str(v).trim().replace(/\s+/g, " "); }
function validNome(nome) { return !!nome && nome.length <= 32 && NOME_RE.test(nome); }
function roleCanConquistas(role) {
  const r = str(role).trim();
  if (r === "admin" || r === "mod:*") return true;
  if (!r.startsWith("mod:")) return false;
  return r.slice(4).split(",").map(s => s.trim()).includes("conta");
}
function validIds(raw) {
  const out = [];
  for (const v of arr(raw)) {
    const id = str(v).trim();
    if (!ID_SET.has(id)) return null;
    if (!out.includes(id)) out.push(id);
  }
  return out.length ? out : null;
}

/* ---------- Supabase REST (service_role; RLS ignorada) ---------- */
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
/* Tabela ausente de verdade: só 42P01 (undefined_table) / PGRST205
   (PostgREST: tabela fora do cache de schema) ou a mensagem explícita
   de relação/tabela inexistente. NUNCA casar só o nome da tabela:
   "column character_profiles.apoiador does not exist" (42703, setup
   antigo sem as colunas de selo) contém o nome e virava o erro falso
   "tabelas não existem", matando o fallback sem as colunas. */
const dbCode = e => str(e && e.db && e.db.code).trim();
const dbMsg = e => str(e && e.db && (e.db.message || e.db.hint));
const tabelaAusente = e =>
  !!e && (dbCode(e) === "42P01" || dbCode(e) === "PGRST205" ||
    /relation .* does not exist|could not find the table/i.test(dbMsg(e)));
/* Coluna ausente (setup antigo): cai para a leitura/escrita sem ela. */
const colunaAusente = e =>
  !!e && (dbCode(e) === "42703" || dbCode(e) === "PGRST204" ||
    /column .* does not exist|could not find the .* column/i.test(dbMsg(e)));

/* ---------- admin: sessão do painel + escopo conta ---------- */
async function requireAdmin(fetchImpl, req) {
  const auth = str(req.headers && (req.headers.authorization || req.headers.Authorization));
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return null;
  const res = await fetchImpl(`${supabaseUrl()}/auth/v1/user`, {
    headers: { apikey: anonKey(), Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  const user = await res.json().catch(() => null);
  if (!user || !user.id) return null;
  const rows = await sbRest(fetchImpl,
    `/admin_permissions?select=role,login&user_id=eq.${encodeURIComponent(user.id)}&limit=1`);
  const row = rows && rows[0];
  if (!row || !roleCanConquistas(row.role)) return null;
  return { userId: user.id, login: str(row.login).trim() || str(user.email).split("@")[0], role: row.role };
}

async function ehEquipe(fetchImpl, nome) {
  if (EQUIPE_SEED.some(n => nomeKey(n) === nomeKey(nome))) return true;
  try {
    const rows = await sbRest(fetchImpl, "/site_content?select=data&key=eq.equipe&limit=1");
    const data = (arr(rows)[0] && arr(rows)[0].data) || {};
    return arr(data.members).some(m => m && nomeKey(m.name || m.nome) === nomeKey(nome));
  } catch (e) { return false; }
}

/* ---------- estado atual (perfil + 17 conquistas) ---------- */
async function estado(fetchImpl, nome) {
  const equipe = await ehEquipe(fetchImpl, nome);
  const lower = encodeURIComponent(nome.toLowerCase());
  let prof = await sbRest(fetchImpl,
    `/character_profiles?select=nome,public,apoiador,equipe,updated_at&nome_lower=eq.${lower}&limit=1`)
    .catch(async e => {
      /* Banco sem as colunas de selo (42703, setup antigo): lê sem
         elas. Tabela ausente/qualquer outro erro sobe como está. */
      if (!colunaAusente(e)) throw e;
      return sbRest(fetchImpl,
        `/character_profiles?select=nome,public,updated_at&nome_lower=eq.${lower}&limit=1`);
    });
  let perfil = arr(prof)[0] || null;
  /* Membro da Equipe sem linha no banco: a Character Page já mostra o
     seed, então buscar aqui cria o perfil público (equipe=true) em vez
     de dizer "sem perfil". Linha existente NUNCA tem o public mexido:
     quem marcou Privado em Gerenciar Conta continua privado mesmo com
     o painel aberto (só a flag equipe é completada). */
  if (equipe && (!perfil || perfil.equipe !== true)) {
    await upsertPerfil(fetchImpl, perfil ? perfil.nome : nome, undefined, true).catch(() => {});
    perfil = {
      ...(perfil || {}),
      nome: perfil ? perfil.nome : nome,
      public: perfil ? perfil.public : true,
      equipe: true,
    };
  }
  const rows = await sbRest(fetchImpl,
    `/character_achievements?select=achievement_id,unlocked_at&character_lower=eq.${lower}`);
  const ganhas = new Map(arr(rows).map(r => [str(r.achievement_id), r.unlocked_at || null]));
  const conquistas = [];
  for (const [categoria, itens] of Object.entries(CATALOGO)) {
    for (const [id, nomeC, descricao] of itens) {
      conquistas.push({
        id, nome: nomeC, categoria, descricao,
        image_url: "/assets/emblemas/" + id + ".webp",
        unlocked: ganhas.has(id),
        unlocked_at: ganhas.has(id) ? ganhas.get(id) : null,
      });
    }
  }
  return {
    ok: true,
    nome: perfil ? perfil.nome : nome,
    existe: !!perfil,
    equipe,
    selo: equipe ? "Equipe AOL" : null,
    public: perfil ? perfil.public !== false : false,
    apoiador: conquistas.some(c => c.id === "apoiador" && c.unlocked),
    total: conquistas.filter(c => c.unlocked).length,
    conquistas,
  };
}

/* Upsert do perfil sem apagar level/classe/etc. já gravados:
   merge-duplicates só atualiza as colunas enviadas. O public só entra
   quando a linha ainda não existe (perfil novo nasce público, como
   antes); linha existente mantém a privacidade escolhida pelo dono
   em Gerenciar Conta — habilitar conquista não reabre perfil privado.
   A coluna apoiador acompanha a conquista (selo da Página do
   Personagem); banco antigo sem a coluna tenta de novo sem ela. */
async function upsertPerfil(fetchImpl, nome, apoiador, equipe) {
  let existe = false;
  try {
    const rows = await sbRest(fetchImpl,
      `/character_profiles?select=nome&nome_lower=eq.${encodeURIComponent(nome.toLowerCase())}&limit=1`);
    existe = arr(rows).length > 0;
  } catch (e) { /* sem leitura, não arrisca reabrir: não manda public */ existe = true; }
  const body = { nome };
  if (!existe) body.public = true;
  if (apoiador !== undefined) body.apoiador = apoiador;
  if (equipe !== undefined) body.equipe = equipe;
  try {
    await sbRest(fetchImpl, "/character_profiles?on_conflict=nome_lower", {
      method: "POST", body, prefer: "resolution=merge-duplicates,return=minimal",
    });
  } catch (e) {
    if ((apoiador === undefined && equipe === undefined) || !colunaAusente(e)) throw e;
    const minimo = { nome };
    if (!existe) minimo.public = true;
    await sbRest(fetchImpl, "/character_profiles?on_conflict=nome_lower", {
      method: "POST", body: minimo,
      prefer: "resolution=merge-duplicates,return=minimal",
    });
  }
}

async function habilitar(fetchImpl, nome, ids) {
  const equipe = await ehEquipe(fetchImpl, nome);
  await upsertPerfil(fetchImpl, nome, ids.includes("apoiador") ? true : undefined, equipe ? true : undefined);
  const agora = new Date().toISOString();
  /* ignore-duplicates: quem já tinha mantém o unlocked_at original. */
  await sbRest(fetchImpl, "/character_achievements?on_conflict=character_lower,achievement_id", {
    method: "POST",
    body: ids.map(id => ({ character: nome, achievement_id: id, unlocked_at: agora })),
    prefer: "resolution=ignore-duplicates,return=minimal",
  });
  return estado(fetchImpl, nome);
}

async function revogar(fetchImpl, nome, ids) {
  const lower = encodeURIComponent(nome.toLowerCase());
  await sbRest(fetchImpl,
    `/character_achievements?character_lower=eq.${lower}&achievement_id=in.(${ids.map(encodeURIComponent).join(",")})`,
    { method: "DELETE", prefer: "return=minimal" });
  /* Selo Apoiador não pode sobrar da flag se a conquista saiu. */
  if (ids.includes("apoiador")) {
    await upsertPerfil(fetchImpl, nome, false).catch(e => { if (!colunaAusente(e)) throw e; });
  }
  return estado(fetchImpl, nome);
}

/* Sincronização com o servidor do jogo: se CHARACTER_ACHIEVEMENTS_URL
   estiver definida na Vercel, toda concessão/revogação do painel é
   empurrada para o servidor (POST, chave CHARACTER_ACHIEVEMENTS_KEY ou
   CHARACTER_API_KEY em Authorization Bearer + x-api-key), para o jogo
   mostrar as MESMAS conquistas do site sem o admin do servidor
   precisar conceder de novo. Falha do servidor NÃO desfaz a concessão
   no site: a resposta traz servidor:{ok:false,...} e o próximo
   habilitar/revogar (ou a reconciliação) reenvia — payload é
   idempotente (event_id único por ação, ids repetidos não duplicam). */
async function notificarServidor(fetchImpl, nome, ids, acao, adminLogin) {
  const url = env("CHARACTER_ACHIEVEMENTS_URL");
  if (!url) return { configurado: false };
  const key = env("CHARACTER_ACHIEVEMENTS_KEY") || env("CHARACTER_API_KEY");
  const payload = {
    event_id: "aol-site-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10),
    tipo: acao === "revogar" ? "conquistas.revogadas" : "conquistas.habilitadas",
    acao, nome, personagem: nome,
    conquistas: ids, achievement_ids: ids,
    origem: "painel-admin-site", admin: adminLogin || null,
    enviado_em: new Date().toISOString(),
  };
  try {
    const headers = { "Content-Type": "application/json" };
    if (key) { headers.Authorization = `Bearer ${key}`; headers["x-api-key"] = key; }
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), 4000) : null;
    const res = await fetchImpl(url, {
      method: "POST", headers, body: JSON.stringify(payload),
      signal: ctl ? ctl.signal : undefined,
    }).finally(() => { if (timer) clearTimeout(timer); });
    return { configurado: true, ok: !!res.ok, status: res.status };
  } catch (e) {
    return { configurado: true, ok: false, erro: "timeout_ou_rede" };
  }
}

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

async function handler(req, res, fetchImpl = fetch) {
  if (!configured()) {
    return json(res, 503, {
      ok: false, error: "not_configured",
      message: "Falta SUPABASE_SERVICE_ROLE_KEY nas variáveis de ambiente da Vercel: sem ela o painel não grava conquistas. Nada foi alterado.",
    });
  }
  try {
    const admin = await requireAdmin(fetchImpl, req);
    if (!admin) return json(res, 401, { ok: false, error: "auth", message: "Sessão do painel inválida ou acesso sem permissão de Conta." });

    const method = str(req.method || "GET").toUpperCase();
    if (method === "GET") {
      let nome = "";
      if (req.query && req.query.nome !== undefined) nome = str(req.query.nome);
      else {
        try { nome = new URL(str(req.url), "http://localhost").searchParams.get("nome") || ""; }
        catch (e) { nome = ""; }
      }
      nome = normNome(nome);
      if (!validNome(nome)) return json(res, 400, { ok: false, error: "invalid_name", message: "Digite o nome do usuário/personagem (máx. 32 caracteres)." });
      return json(res, 200, { ...(await estado(fetchImpl, nome)), admin: { login: admin.login } });
    }
    if (method === "POST") {
      let payload = req.body;
      if (typeof payload === "string") { try { payload = JSON.parse(payload); } catch (e) { payload = null; } }
      if (!payload || typeof payload !== "object") return json(res, 400, { ok: false, error: "body" });
      const nome = normNome(payload.nome || payload.personagem || payload.usuario);
      if (!validNome(nome)) return json(res, 400, { ok: false, error: "invalid_name", message: "Digite o nome do usuário/personagem (máx. 32 caracteres)." });
      const ids = validIds(payload.conquistas || payload.ids || payload.achievement_ids);
      if (!ids) return json(res, 400, { ok: false, error: "invalid_achievements", message: "Selecione ao menos uma das 17 conquistas oficiais." });
      const acao = str(payload.acao || payload.action).trim().toLowerCase();
      const revogarAcao = acao === "revogar" || acao === "remover" || payload.revogar === true;
      if (!revogarAcao && acao && acao !== "habilitar" && acao !== "enviar") {
        return json(res, 400, { ok: false, error: "invalid_action" });
      }
      const out = revogarAcao
        ? await revogar(fetchImpl, nome, ids)
        : await habilitar(fetchImpl, nome, ids);
      const servidor = await notificarServidor(fetchImpl, nome, ids,
        revogarAcao ? "revogar" : "habilitar", admin.login);
      return json(res, 200, { ...out, acao: revogarAcao ? "revogar" : "habilitar", aplicadas: ids, servidor });
    }
    return json(res, 405, { ok: false, error: "method_not_allowed" });
  } catch (e) {
    if (tabelaAusente(e)) {
      return json(res, 502, {
        ok: false, error: "tables_missing",
        message: "As tabelas character_profiles/character_achievements ainda não existem no Supabase: rode supabase-setup-personagem.sql no SQL Editor do projeto aolonline. Nada foi alterado.",
      });
    }
    if (colunaAusente(e)) {
      return json(res, 502, {
        ok: false, error: "columns_missing",
        message: "O banco está com uma versão antiga das tabelas de personagem (falta coluna, ex.: apoiador/equipe): rode de novo supabase-setup-personagem.sql no SQL Editor do projeto aolonline — ele só acrescenta o que falta. Nada foi alterado.",
      });
    }
    console.error("[conquistas] failed err=" + str(e && e.message).slice(0, 120));
    return json(res, 502, { ok: false, error: "server", message: "Não foi possível falar com o banco agora. Nada foi confirmado; tente de novo." });
  }
}

module.exports = handler;
module.exports.CATALOGO = CATALOGO;
module.exports.IDS = IDS;
module.exports.roleCanConquistas = roleCanConquistas;
module.exports.validIds = validIds;
module.exports.validNome = validNome;
module.exports.tabelaAusente = tabelaAusente;
module.exports.colunaAusente = colunaAusente;
