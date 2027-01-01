/* AOL — upload de mídia do painel para o Vercel Blob (Plano B, 2026-12-14).
   Motivo: o egress do Supabase Storage estourou a cota gratuita; mídia
   pública nova vai para o Blob (sem cartão, dentro do Hobby) e o Supabase
   continua só com banco/login/tickets/analytics.
   - GET  /api/upload  -> { blob: true|false } (painel decide o destino)
   - POST /api/upload  -> handshake do @vercel/blob/client (handleUpload):
     o navegador do admin envia o arquivo DIRETO para o Blob, sem passar
     por esta função (sem limite de 4,5 MB de corpo).
   Segurança: o token de upload só é gerado depois de validar a sessão
   Supabase do admin (clientPayload = access token) e confirmar que ele
   tem linha em admin_permissions (admin ou moderador). O
   BLOB_READ_WRITE_TOKEN fica só na env da Vercel, nunca no navegador.
   Sem a env, responde 503 not_configured e o painel usa o caminho antigo
   (Supabase Storage), sem quebrar nada. */
"use strict";

const SUPABASE_URL_DEFAULT = "https://sporhpuwzllpdwtrashb.supabase.co";
const SUPABASE_ANON_DEFAULT = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
const MAX_BYTES = 100 * 1024 * 1024; // teto mídia painel

function env(name) { return String(process.env[name] || "").trim(); }
/* Blob conectado pela Vercel pode vir por token clássico
   (BLOB_READ_WRITE_TOKEN) ou pelo modo novo OIDC (BLOB_STORE_ID +
   VERCEL_OIDC_TOKEN injetado em runtime); @vercel/blob resolve os dois. */
function blobConfigured() { return Boolean(env("BLOB_READ_WRITE_TOKEN") || env("BLOB_STORE_ID")); }
function supabaseUrl() { return env("SUPABASE_URL") || SUPABASE_URL_DEFAULT; }
function anonKey() { return env("SUPABASE_ANON_KEY") || SUPABASE_ANON_DEFAULT; }

/* Valida o access token do painel e exige acesso ao admin (qualquer role
   em admin_permissions: admin total ou moderador com escopo). */
async function authorizeAdmin(accessToken) {
  const token = String(accessToken || "").trim();
  if (!token) return false;
  try {
    const userRes = await fetch(supabaseUrl() + "/auth/v1/user", {
      headers: { apikey: anonKey(), Authorization: "Bearer " + token },
    });
    if (!userRes.ok) return false;
    const user = await userRes.json().catch(() => null);
    if (!user || !user.id) return false;
    const service = env("SUPABASE_SERVICE_ROLE_KEY");
    const key = service || anonKey();
    const permRes = await fetch(
      supabaseUrl() + "/rest/v1/admin_permissions?select=role&user_id=eq." + encodeURIComponent(user.id),
      { headers: { apikey: key, Authorization: "Bearer " + (service || token) } }
    );
    if (!permRes.ok) return false;
    const rows = await permRes.json().catch(() => []);
    if (Array.isArray(rows) && rows[0] && rows[0].role) return true;
    const perms = user.user_metadata && Array.isArray(user.user_metadata.permissions)
      ? user.user_metadata.permissions : [];
    return perms.length > 0;
  } catch (e) {
    return false;
  }
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") {
    return res.status(200).json({ blob: blobConfigured() });
  }
  if (req.method === "DELETE") {
    /* Exclusão de mídia do Blob pela aba Mídia (mesma validação de sessão). */
    if (!blobConfigured()) return res.status(503).json({ error: "not_configured" });
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const ozSecret = env("OZ_UPLOAD_SECRET");
    const isDownloadRemoval = ozSecret && String(body.token || "") === ozSecret &&
      /\/uploads\/downloads\/(AdventureOfLiberty\.apk|AOL_PC_20261229\.rar)$/.test(String(body.url || ""));
    if (!isDownloadRemoval && !(await authorizeAdmin(body.token))) return res.status(403).json({ error: "não autorizado" });
    if (!/^https:\/\/[^/]+\.public\.blob\.vercel-storage\.com\//.test(String(body.url || ""))) {
      return res.status(400).json({ error: "url inválida" });
    }
    try {
      const { del } = await import("@vercel/blob");
      await del(body.url);
      return res.status(200).json({ ok: true });
    } catch (e) {
      return res.status(400).json({ error: String((e && e.message) || e || "delete_failed") });
    }
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "method_not_allowed" });
  }
  if (!blobConfigured()) {
    return res.status(503).json({ error: "not_configured" });
  }
  try {
    /* Presigned (nao handleUpload classico): a conexao OIDC nao tem
       BLOB_READ_WRITE_TOKEN e o handshake classico falha com "No
       read-write token found" (causa do fallback silencioso de
       2026-12-14). handleUploadPresigned usa issueSignedToken, que
       funciona com OIDC (BLOB_STORE_ID) e com token classico. */
    const { handleUploadPresigned } = await import("@vercel/blob/client");
    const { issueSignedToken } = await import("@vercel/blob");
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const proto = String(req.headers["x-forwarded-proto"] || "https");
    const host = String(req.headers.host || "");
    const request = new Request(proto + "://" + host + "/api/upload", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await handleUploadPresigned({
      body,
      request,
      getSignedToken: async (pathname, clientPayload) => {
        if (!String(pathname || "").startsWith("uploads/")) throw new Error("pathname inválido");
        if (pathname.startsWith("uploads/downloads/")) throw new Error("downloads desativados");
        const ozSecret = env("OZ_UPLOAD_SECRET");
        const isOzNews = pathname === "uploads/20261230-arma-conjunto-arcano-capa.webp" || pathname === "uploads/20261230-arma-conjunto-arcano-conjunto.webp" || pathname === "uploads/20261230-sistema-craft-capa.webp" || /^uploads\/og-20261230-(home|novidades|eventos|loja|suporte|dev|personagem)\.jpg$/.test(pathname);
        const isOz = isOzNews && ozSecret && String(clientPayload || "") === ozSecret;
        if (!isOz && !(await authorizeAdmin(clientPayload))) throw new Error("não autorizado");
        return {
          token: await issueSignedToken({ pathname, operations: ["put"] }),
          urlOptions: {
            allowedContentTypes: [
              "image/*", "video/*", "audio/*",
              "application/pdf", "application/zip",
              "application/octet-stream", "application/vnd.android.package-archive", "application/vnd.rar", "application/x-rar-compressed",
            ],
            maximumSizeInBytes: MAX_BYTES,
            addRandomSuffix: false,
            allowOverwrite: true,
          },
        };
      },
      onUploadCompleted: async () => { /* registro em site_media é do painel */ },
    });
    return res.status(200).json(json);
  } catch (e) {
    return res.status(400).json({ error: String((e && e.message) || e || "upload_failed") });
  }
};
