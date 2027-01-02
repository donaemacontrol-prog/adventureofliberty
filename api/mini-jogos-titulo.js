/* AOL — Adventure of Liberty | api/mini-jogos-titulo.js
   Concede o título/conquista "Mestre dos Puzzles" (mestre_dos_puzzles)
   automaticamente na conta ao concluir os 30 níveis do Canaliza AOL.

   POST /api/mini-jogos-titulo { titulo:"mestre_dos_puzzles", jogo:"canaliza", niveis:30 }
   Identidade: cookie de sessão do sistema de contas do amigo. O
   navegador manda o cookie para www (se o domínio do cookie permitir)
   e este endpoint o repassa a contas/conta/dados para confirmar QUEM
   está logado — o nick nunca é aceito do corpo da requisição.
   Sem sessão confirmável aqui: 401 {ok:false,error:"sem_sessao"} e o
   jogo segue sem quebrar (ver .md para o amigo: endpoint em contas).
   Escrita: service_role em character_profiles + character_achievements
   (mesmas tabelas do painel de Conquistas), idempotente (data original
   preservada). Se CHARACTER_ACHIEVEMENTS_URL estiver definida, empurra
   a concessão ao servidor do jogo no mesmo contrato do painel (§4.4). */
"use strict";
const SUPABASE_URL_DEFAULT = "https://sporhpuwzllpdwtrashb.supabase.co";
const CONTAS_API = "https://contas.adventureofliberty.com";
const TITULO_ID = "mestre_dos_puzzles";
const str = v => (v === undefined || v === null ? "" : String(v));
const env = name => str(process.env[name]).trim();
function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}
async function sbRest(path, opts = {}) {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  if (opts.prefer) headers.Prefer = opts.prefer;
  const res = await fetch(`${(env("SUPABASE_URL") || SUPABASE_URL_DEFAULT).replace(/\/+$/, "")}/rest/v1${path}`,
    { method: opts.method || "GET", headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  if (!res.ok) throw new Error("supabase_" + res.status);
  const txt = await res.text();
  return txt ? JSON.parse(txt) : null;
}
async function quemEstaLogado(req) {
  const cookie = str(req.headers && req.headers.cookie);
  if (!cookie) return null;
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 6000);
    const res = await fetch(CONTAS_API + "/conta/dados", {
      method: "POST", cache: "no-store", signal: ctl.signal,
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ idioma: "pt" }),
    }).finally(() => clearTimeout(timer));
    if (!res.ok) return null;
    const d = await res.json().catch(() => null);
    if (!d || !d.ok) return null;
    return str(d.personagem || d.login).trim() || null;
  } catch (e) { return null; }
}
async function notificarServidor(nome) {
  const url = env("CHARACTER_ACHIEVEMENTS_URL");
  if (!url) return { configurado: false };
  const key = env("CHARACTER_ACHIEVEMENTS_KEY") || env("CHARACTER_API_KEY");
  try {
    const headers = { "Content-Type": "application/json" };
    if (key) { headers.Authorization = `Bearer ${key}`; headers["x-api-key"] = key; }
    const res = await fetch(url, { method: "POST", headers, body: JSON.stringify({
      event_id: "aol-mini-jogos-" + nome.toLowerCase() + "-" + TITULO_ID,
      tipo: "conquistas.habilitadas", acao: "habilitar",
      nome, personagem: nome, conquistas: [TITULO_ID], achievement_ids: [TITULO_ID],
      origem: "mini-jogos-canaliza", enviado_em: new Date().toISOString(),
    }) });
    return { configurado: true, ok: !!res.ok, status: res.status };
  } catch (e) { return { configurado: true, ok: false }; }
}
async function handler(req, res) {
  if (str(req.method).toUpperCase() !== "POST") return json(res, 405, { ok: false, error: "method_not_allowed" });
  let payload = req.body;
  if (typeof payload === "string") { try { payload = JSON.parse(payload); } catch (e) { payload = null; } }
  if (!payload || payload.titulo !== TITULO_ID) return json(res, 400, { ok: false, error: "invalid_title" });
  const nome = await quemEstaLogado(req);
  if (!nome) return json(res, 401, { ok: false, error: "sem_sessao",
    message: "Sessão da conta não confirmável neste domínio; título pendente do endpoint em contas (ver guia do amigo)." });
  if (!env("SUPABASE_SERVICE_ROLE_KEY")) return json(res, 503, { ok: false, error: "not_configured" });
  try {
    const rows = await sbRest(`/character_profiles?select=nome,public&nome_lower=eq.${encodeURIComponent(nome.toLowerCase())}&limit=1`);
    if (!rows || !rows.length) {
      await sbRest("/character_profiles?on_conflict=nome_lower", { method: "POST",
        body: { nome, public: true }, prefer: "resolution=merge-duplicates,return=minimal" });
    }
    await sbRest("/character_achievements?on_conflict=character_lower,achievement_id", { method: "POST",
      body: [{ character: nome, achievement_id: TITULO_ID, unlocked_at: new Date().toISOString() }],
      prefer: "resolution=ignore-duplicates,return=minimal" });
    const servidor = await notificarServidor(nome);
    return json(res, 200, { ok: true, titulo: TITULO_ID, personagem: nome, servidor });
  } catch (e) {
    return json(res, 502, { ok: false, error: "server" });
  }
}
module.exports = handler;
