/* AOL — conversa de tickets (função serverless da Vercel).
   Camada NOVA e isolada sobre o sistema existente:
   - a abertura continua em api/ticket.js (formulário /suporte -> e-mail
     via Resend + mídias no bucket privado "tickets"); ao enviar, ele
     também grava o ticket aqui (persistTicket) para virar conversa;
   - o jogador vê/responde na aba Tickets do Gerenciar Conta e a equipe
     responde em /admin/tickets (página separada, exclusiva de tickets).
   Por que código por e-mail para o jogador: a conta do jogo vive no
   servidor do amigo (contas.adventureofliberty.com, cookie HttpOnly de
   outro domínio) — esta função NÃO recebe essa sessão e não pode confiar
   num e-mail digitado pelo navegador. O código de 6 números enviado ao
   e-mail do ticket prova a posse do e-mail; os tickets são casados por
   e-mail. Se um dia o servidor de contas emitir um token verificável,
   ele substitui o código sem mudar as tabelas.
   Admin: token do Supabase Auth do painel (mesma sessão do admin.js),
   conferido aqui + role em admin_permissions (admin, mod:* ou escopo
   "suporte"). Nunca usa is_aol_admin (true para qualquer linha).
   Segredos SÓ em variáveis de ambiente da Vercel: RESEND_API_KEY,
   TICKET_EMAIL, TICKET_FROM, SUPABASE_SERVICE_ROLE_KEY e, opcionais,
   SUPABASE_URL / SUPABASE_ANON_KEY / TICKETS_TOKEN_SECRET.
   Tabelas: supabase-setup-tickets.sql (RLS sem policy: só service_role). */
"use strict";

const crypto = require("crypto");

const SUPABASE_URL_DEFAULT = "https://sporhpuwzllpdwtrashb.supabase.co";
const SUPABASE_ANON_DEFAULT = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
const BUCKET = "tickets";
const STATUSES = ["aberto", "aguardando_resposta", "resolvido"];
const STATUS_LABEL = { aberto: "Aberto", aguardando_resposta: "Aguardando Resposta", resolvido: "Resolvido" };
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const CODE_TTL_MS = 15 * 60 * 1000;
const CODE_MAX_ATTEMPTS = 5;
const MAX_BODY = 2000;
const MAX_FILES = 5;
const MAX_BYTES = 50 * 1024 * 1024;
const MEDIA_TYPES = {
  "image/jpeg": ["jpg", "jpeg"], "image/png": ["png"], "image/gif": ["gif"],
  "image/webp": ["webp"], "image/bmp": ["bmp"], "video/mp4": ["mp4"],
};
const MEDIA_EXTS = Object.values(MEDIA_TYPES).flat();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SITE = "https://www.adventureofliberty.com";

const str = v => (v === undefined || v === null ? "" : String(v));
const escHtml = s => str(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const normEmail = v => str(v).trim().toLowerCase();
function env(name) { return str(process.env[name]).trim(); }
function supabaseUrl() { return (env("SUPABASE_URL") || SUPABASE_URL_DEFAULT).replace(/\/+$/, ""); }
function anonKey() { return env("SUPABASE_ANON_KEY") || SUPABASE_ANON_DEFAULT; }
function secret() { return env("TICKETS_TOKEN_SECRET") || env("SUPABASE_SERVICE_ROLE_KEY"); }
function configured() { return !!env("SUPABASE_SERVICE_ROLE_KEY"); }

/* ---------- token do jogador (HMAC, sem guardar sessão no banco) ---------- */
const b64u = buf => Buffer.from(buf).toString("base64url");
function signToken(email, now = Date.now()) {
  const payload = b64u(JSON.stringify({ email: normEmail(email), exp: now + TOKEN_TTL_MS }));
  const sig = crypto.createHmac("sha256", secret()).update(payload).digest();
  return payload + "." + b64u(sig);
}
function verifyToken(token, now = Date.now()) {
  const parts = str(token).split(".");
  if (parts.length !== 2 || !secret()) return null;
  const expected = crypto.createHmac("sha256", secret()).update(parts[0]).digest();
  let given;
  try { given = Buffer.from(parts[1], "base64url"); } catch (e) { return null; }
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    if (!data || !EMAIL_RE.test(str(data.email)) || !(Number(data.exp) > now)) return null;
    return normEmail(data.email);
  } catch (e) { return null; }
}
function codeHash(email, code) {
  return crypto.createHash("sha256").update(normEmail(email) + ":" + str(code) + ":" + secret()).digest("hex");
}
function roleCanTickets(role) {
  const r = str(role).trim();
  if (r === "admin" || r === "mod:*") return true;
  if (!r.startsWith("mod:")) return false;
  return r.slice(4).split(",").map(s => s.trim()).includes("suporte");
}

/* ---------- Supabase REST (service_role; RLS sem policy) ---------- */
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
  if (!res.ok) throw new Error("db " + res.status);
  return data;
}
const TICKET_COLS = "id,protocol,email,name,game_name,type,topic,title,status,user_unread,admin_unread,last_message_at,closed_at,created_at,updated_at";
async function getTicket(fetchImpl, id) {
  if (!/^[0-9a-f-]{36}$/i.test(str(id))) return null;
  const rows = await sbRest(fetchImpl, `/support_tickets?select=${TICKET_COLS},fields&id=eq.${encodeURIComponent(id)}&limit=1`);
  return rows && rows[0] ? rows[0] : null;
}
async function patchTicket(fetchImpl, id, patch) {
  await sbRest(fetchImpl, `/support_tickets?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH", body: { ...patch, updated_at: new Date().toISOString() }, prefer: "return=minimal",
  });
}
async function insertMessage(fetchImpl, msg) {
  const rows = await sbRest(fetchImpl, "/support_ticket_messages", {
    method: "POST", body: msg, prefer: "return=representation",
  });
  return rows && rows[0] ? rows[0] : msg;
}

/* ---------- mídias (mesmo bucket privado e limites do api/ticket.js) ---------- */
function validateMediaFiles(files) {
  if (files === undefined || files === null) return { ok: true, files: [] };
  if (!Array.isArray(files) || files.length > MAX_FILES) return { ok: false };
  const clean = [];
  for (const f of files) {
    const name = str(f && f.name).trim();
    const type = str(f && f.type).trim().toLowerCase();
    const size = Number(f && f.size);
    const ext = (name.split(".").pop() || "").toLowerCase();
    if (!name || !MEDIA_EXTS.includes(ext)) return { ok: false };
    if (type && (!MEDIA_TYPES[type] || !MEDIA_TYPES[type].includes(ext))) return { ok: false };
    if (!Number.isFinite(size) || size <= 0 || size > MAX_BYTES) return { ok: false };
    clean.push({ name, type, size, ext });
  }
  return { ok: true, files: clean };
}
function validateMediaPaths(declared) {
  const media = validateMediaFiles(declared);
  if (!media.ok) return media;
  const out = [];
  for (const [i, f] of media.files.entries()) {
    const path = str(declared[i] && declared[i].path).trim();
    if (!/^[A-Za-z0-9-]{8,80}\/[A-Za-z0-9][A-Za-z0-9._-]*$/.test(path)) return { ok: false };
    if (!MEDIA_EXTS.includes((path.split(".").pop() || "").toLowerCase())) return { ok: false };
    out.push({ name: f.name, type: f.type, size: f.size, path });
  }
  return { ok: true, files: out };
}
function sanitizeFileName(name) {
  const raw = str(name);
  const ext = (raw.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const base = raw.replace(/\.[^.]+$/, "").toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "arquivo";
  return ext ? `${base}.${ext}` : base;
}
function storageHeaders() {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  return { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
}
function fullStorageUrl(signed) {
  const s = str(signed);
  if (s.startsWith("http")) return s;
  return `${supabaseUrl()}/storage/v1${s.startsWith("/") ? s : "/" + s}`;
}
async function signUploads(fetchImpl, files) {
  const uploadId = `reply-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const uploads = [];
  for (const f of files) {
    const path = `${uploadId}/${sanitizeFileName(f.name)}`;
    const res = await fetchImpl(`${supabaseUrl()}/storage/v1/object/upload/sign/${BUCKET}/${path}`, {
      method: "POST", headers: storageHeaders(), body: "{}",
    });
    if (!res.ok) throw new Error("sign-upload " + res.status);
    const data = await res.json();
    uploads.push({ name: f.name, path, uploadUrl: fullStorageUrl(data.url || data.signedURL || data.signedUrl) });
  }
  return uploads;
}
/* Confere existência/tamanho real no bucket e devolve link assinado. */
async function signedMedia(fetchImpl, media, expiresIn) {
  const out = [];
  for (const m of media || []) {
    const path = str(m && m.path).trim();
    if (!path) continue;
    const info = await fetchImpl(`${supabaseUrl()}/storage/v1/object/info/${BUCKET}/${path}`, { headers: storageHeaders() });
    if (!info.ok) throw new Error("media-not-found");
    const meta = await info.json().catch(() => ({}));
    const realSize = Number(meta && (meta.size ?? (meta.metadata && meta.metadata.size)));
    if (Number.isFinite(realSize) && realSize > MAX_BYTES) throw new Error("media-too-big");
    const res = await fetchImpl(`${supabaseUrl()}/storage/v1/object/sign/${BUCKET}/${path}`, {
      method: "POST", headers: storageHeaders(), body: JSON.stringify({ expiresIn }),
    });
    if (!res.ok) throw new Error("sign-download " + res.status);
    const data = await res.json();
    out.push({ name: str(m.name) || path.split("/").pop(), type: str(m.type), size: Number.isFinite(realSize) ? realSize : Number(m.size) || 0, path, url: fullStorageUrl(data.signedURL || data.signedUrl || data.url) });
  }
  return out;
}

/* ---------- e-mail via Resend (mesmas variáveis do api/ticket.js) ---------- */
async function sendEmail(fetchImpl, { to, replyTo, subject, text, html }) {
  const res = await fetchImpl("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env("TICKET_FROM") || "AOL Suporte <onboarding@resend.dev>",
      to: [to], reply_to: replyTo || undefined, subject, text, html,
    }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const code = str(data && (data.name || data.code || data.error)).slice(0, 80) || "unknown";
    console.error("[tickets] resend failed status=" + res.status + " code=" + code);
    throw new Error("resend " + res.status);
  }
  return true;
}
function mailShell(title, bodyHtml) {
  return `<div style="font-family:Arial,sans-serif;color:#241f1a;max-width:640px"><h2 style="color:#8a6420">${escHtml(title)}</h2>${bodyHtml}</div>`;
}
async function emailUserReply(fetchImpl, ticket, authorName, body, media) {
  if (!env("RESEND_API_KEY")) return false;
  const links = media && media.length ? await signedMedia(fetchImpl, media, 30 * 24 * 60 * 60).catch(() => []) : [];
  const subject = `[Ticket AOL #${ticket.protocol}] Resposta da equipe — ${ticket.title || ticket.topic || "Suporte"}`;
  const text = [
    `A equipe do AOL respondeu o seu ticket ${ticket.protocol}:`, ``,
    `${authorName}: ${body}`, ``,
    ...(links.length ? [`Mídias (links válidos por 30 dias):`, ...links.map((m, i) => `${i + 1}. ${m.name} — ${m.url}`), ``] : []),
    `Continue a conversa em Gerenciar Conta > Tickets: ${SITE}/gerenciar-conta#tickets`,
    `Classificação atual: ${STATUS_LABEL[ticket.status] || ticket.status}.`,
  ].join("\n");
  const html = mailShell("Resposta da equipe — AOL",
    `<p>A equipe do AOL respondeu o seu ticket <strong>${escHtml(ticket.protocol)}</strong>:</p>` +
    `<p style="white-space:pre-wrap;border-left:3px solid #c9a227;padding-left:12px"><strong>${escHtml(authorName)}:</strong> ${escHtml(body)}</p>` +
    (links.length ? `<p>Mídias (links válidos por 30 dias):</p><ul>${links.map(m => `<li><a href="${escHtml(m.url)}">${escHtml(m.name)}</a></li>`).join("")}</ul>` : "") +
    `<p>Continue a conversa em <a href="${SITE}/gerenciar-conta#tickets">Gerenciar Conta &gt; Tickets</a>. Classificação atual: <strong>${escHtml(STATUS_LABEL[ticket.status] || ticket.status)}</strong>.</p>`);
  return sendEmail(fetchImpl, { to: ticket.email, subject, text, html });
}
async function emailTeamReply(fetchImpl, ticket, body, media) {
  if (!env("RESEND_API_KEY") || !env("TICKET_EMAIL")) return false;
  const links = media && media.length ? await signedMedia(fetchImpl, media, 30 * 24 * 60 * 60).catch(() => []) : [];
  const subject = `[Ticket AOL #${ticket.protocol}] Nova resposta do jogador — ${ticket.title || ticket.topic || "Suporte"}`;
  const text = [
    `O jogador respondeu o ticket ${ticket.protocol} (${ticket.email}):`, ``, body, ``,
    ...(links.length ? [`Mídias (links válidos por 30 dias):`, ...links.map((m, i) => `${i + 1}. ${m.name} — ${m.url}`), ``] : []),
    `Responder pelo painel: ${SITE}/admin/tickets`,
  ].join("\n");
  const html = mailShell("Nova resposta do jogador — AOL",
    `<p>O jogador respondeu o ticket <strong>${escHtml(ticket.protocol)}</strong> (${escHtml(ticket.email)}):</p>` +
    `<p style="white-space:pre-wrap;border-left:3px solid #c9a227;padding-left:12px">${escHtml(body)}</p>` +
    (links.length ? `<p>Mídias (links válidos por 30 dias):</p><ul>${links.map(m => `<li><a href="${escHtml(m.url)}">${escHtml(m.name)}</a></li>`).join("")}</ul>` : "") +
    `<p>Responder pelo painel: <a href="${SITE}/admin/tickets">/admin/tickets</a>.</p>`);
  return sendEmail(fetchImpl, { to: env("TICKET_EMAIL"), replyTo: EMAIL_RE.test(ticket.email) ? ticket.email : "", subject, text, html });
}

/* ---------- abertura vinda do api/ticket.js (best-effort lá) ---------- */
async function persistTicket(fetchImpl, { protocol, ticket }) {
  if (!configured()) return false;
  const v = (ticket && ticket.values) || {};
  const email = normEmail(v.email);
  if (!protocol || !EMAIL_RE.test(email)) return false;
  const rows = await sbRest(fetchImpl, "/support_tickets?on_conflict=protocol", {
    method: "POST",
    prefer: "resolution=ignore-duplicates,return=representation",
    body: {
      protocol, email,
      name: str(v.nome).slice(0, 120), game_name: str(v.nome_jogo).slice(0, 80),
      type: str(ticket.type).slice(0, 120), topic: str(ticket.topic).slice(0, 120),
      title: str(v.titulo).slice(0, 120) || str(ticket.topic).slice(0, 120),
      fields: v, status: "aberto", user_unread: false, admin_unread: true,
    },
  });
  if (!rows || !rows[0]) return true; /* protocolo já gravado: nada a duplicar */
  await insertMessage(fetchImpl, {
    ticket_id: rows[0].id, author_kind: "user",
    author_name: str(v.nome_jogo).trim() || str(v.nome).trim() || "Jogador",
    body: str(v.descricao).trim() || str(v.titulo).trim(),
    media: (ticket.media || []).map(m => ({ name: m.name, type: m.type || "", size: m.size || 0, path: m.path })),
  });
  return true;
}

/* ---------- admin: sessão do painel + escopo suporte ---------- */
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
  const rows = await sbRest(fetchImpl, `/admin_permissions?select=role,login&user_id=eq.${encodeURIComponent(user.id)}&limit=1`);
  const row = rows && rows[0];
  if (!row || !roleCanTickets(row.role)) return null;
  const login = str(row.login).trim() || str(user.email).split("@")[0];
  return { userId: user.id, login, role: row.role, photo: await adminPhoto(fetchImpl, login) };
}
/* Foto de quem respondeu: membro da Equipe (site_content "equipe") cujo
   nome contém o login do painel (ex.: login "ozy" -> "KAUE - OZY").
   Sem foto cadastrada, o front mostra as iniciais — nada é inventado. */
async function adminPhoto(fetchImpl, login) {
  try {
    const res = await fetchImpl(`${supabaseUrl()}/rest/v1/site_content?select=data&key=eq.equipe`, {
      headers: { apikey: anonKey(), Authorization: `Bearer ${anonKey()}` },
    });
    if (!res.ok) return "";
    const rows = await res.json();
    const members = rows && rows[0] && rows[0].data && Array.isArray(rows[0].data.members) ? rows[0].data.members : [];
    const needle = str(login).trim().toLowerCase();
    if (!needle) return "";
    const hit = members.find(m => str(m && m.name).toLowerCase().split(/[^a-z0-9]+/).includes(needle) && str(m.img).trim());
    if (!hit) return "";
    const img = str(hit.img).trim();
    return img.startsWith("assets/") ? "/" + img : img;
  } catch (e) { return ""; }
}

/* ---------- rate-limit simples em memória (por instância) ---------- */
const rateBuckets = new Map();
function rateLimited(key, limit, now = Date.now()) {
  const hits = (rateBuckets.get(key) || []).filter(t => now - t < 60 * 60 * 1000);
  if (hits.length >= limit) { rateBuckets.set(key, hits); return true; }
  hits.push(now); rateBuckets.set(key, hits); return false;
}

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}
function publicTicket(t, unreadField) {
  return {
    id: t.id, protocol: t.protocol, title: t.title, type: t.type, topic: t.topic,
    status: t.status, statusLabel: STATUS_LABEL[t.status] || t.status,
    unread: !!t[unreadField], createdAt: t.created_at, lastMessageAt: t.last_message_at,
    closedAt: t.closed_at || null,
  };
}
async function conversation(fetchImpl, ticket) {
  const rows = await sbRest(fetchImpl,
    `/support_ticket_messages?select=id,author_kind,author_name,author_photo,body,media,created_at&ticket_id=eq.${encodeURIComponent(ticket.id)}&order=created_at.asc&limit=500`);
  const messages = [];
  for (const m of rows || []) {
    let media = [];
    if (Array.isArray(m.media) && m.media.length) {
      media = await signedMedia(fetchImpl, m.media, 60 * 60).catch(() =>
        m.media.map(x => ({ name: str(x.name), type: str(x.type), size: Number(x.size) || 0, path: str(x.path), url: "" })));
    }
    messages.push({
      id: m.id, kind: m.author_kind, name: m.author_name, photo: m.author_photo || "",
      body: m.body, media, createdAt: m.created_at,
    });
  }
  return messages;
}
function validBody(payload) {
  const body = str(payload && payload.body).trim();
  if (body.length > MAX_BODY) return null;
  return body;
}

async function handler(req, res) {
  const fetchImpl = fetch;
  if (req.method !== "POST") return json(res, 405, { ok: false, error: "method" });
  let payload = req.body;
  if (typeof payload === "string") { try { payload = JSON.parse(payload); } catch (e) { payload = null; } }
  if (!payload || typeof payload !== "object") return json(res, 400, { ok: false, error: "body" });
  const ip = str(req.headers && (req.headers["x-forwarded-for"] || req.headers["x-real-ip"])).split(",")[0].trim() || "sem-ip";
  const action = str(payload.action).trim();
  if (!configured()) return json(res, 503, { ok: false, error: "not_configured" });

  try {
    /* ----- jogador: código por e-mail ----- */
    if (action === "request-code") {
      const email = normEmail(payload.email);
      if (!EMAIL_RE.test(email)) return json(res, 400, { ok: false, error: "email" });
      if (!env("RESEND_API_KEY")) return json(res, 503, { ok: false, error: "not_configured" });
      if (rateLimited(`code:${ip}:${email}`, 5)) return json(res, 429, { ok: false, error: "rate" });
      const code = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
      await sbRest(fetchImpl, "/support_ticket_codes?on_conflict=email_norm", {
        method: "POST", prefer: "resolution=merge-duplicates,return=minimal",
        body: { email_norm: email, code_hash: codeHash(email, code), attempts: 0, expires_at: new Date(Date.now() + CODE_TTL_MS).toISOString() },
      });
      /* Responde igual exista ticket ou não: não revela cadastro. */
      await sendEmail(fetchImpl, {
        to: email,
        subject: `[AOL] Seu código para ver os tickets: ${code}`,
        text: `Seu código para ver e responder seus tickets do AOL é: ${code}\n\nEle vale por 15 minutos. Se você não pediu, ignore este e-mail — ninguém da equipe pede esse código nem a sua senha.`,
        html: mailShell("Código dos seus tickets — AOL",
          `<p>Seu código para ver e responder seus tickets do AOL é:</p><p style="font-size:28px;letter-spacing:6px"><strong>${code}</strong></p><p>Ele vale por 15 minutos. Se você não pediu, ignore este e-mail — ninguém da equipe pede esse código nem a sua senha.</p>`),
      });
      return json(res, 200, { ok: true });
    }
    if (action === "verify-code") {
      const email = normEmail(payload.email);
      const code = str(payload.code).replace(/\D/g, "");
      if (!EMAIL_RE.test(email) || code.length !== 6) return json(res, 400, { ok: false, error: "code" });
      if (rateLimited(`verify:${ip}:${email}`, 10)) return json(res, 429, { ok: false, error: "rate" });
      const rows = await sbRest(fetchImpl, `/support_ticket_codes?select=code_hash,attempts,expires_at&email_norm=eq.${encodeURIComponent(email)}&limit=1`);
      const row = rows && rows[0];
      const fail = async () => {
        if (row) await sbRest(fetchImpl, `/support_ticket_codes?email_norm=eq.${encodeURIComponent(email)}`, {
          method: "PATCH", body: { attempts: (Number(row.attempts) || 0) + 1 }, prefer: "return=minimal",
        }).catch(() => {});
        return json(res, 401, { ok: false, error: "code" });
      };
      if (!row || new Date(row.expires_at).getTime() < Date.now() || (Number(row.attempts) || 0) >= CODE_MAX_ATTEMPTS) return fail();
      const given = Buffer.from(codeHash(email, code), "hex");
      const expected = Buffer.from(str(row.code_hash), "hex");
      if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return fail();
      await sbRest(fetchImpl, `/support_ticket_codes?email_norm=eq.${encodeURIComponent(email)}`, { method: "DELETE", prefer: "return=minimal" }).catch(() => {});
      return json(res, 200, { ok: true, token: signToken(email), email });
    }

    /* ----- jogador autenticado pelo código ----- */
    const userActions = ["list", "get", "reply", "sign-upload"];
    if (userActions.includes(action)) {
      const email = verifyToken(payload.token);
      if (!email) return json(res, 401, { ok: false, error: "auth" });
      if (action === "list") {
        const rows = await sbRest(fetchImpl,
          `/support_tickets?select=${TICKET_COLS}&email=ilike.${encodeURIComponent(email)}&order=last_message_at.desc&limit=100`);
        const tickets = (rows || []).filter(t => normEmail(t.email) === email).map(t => publicTicket(t, "user_unread"));
        return json(res, 200, { ok: true, email, tickets, unread: tickets.filter(t => t.unread).length });
      }
      if (action === "sign-upload") {
        if (rateLimited(`up:${ip}:${email}`, 20)) return json(res, 429, { ok: false, error: "rate" });
        const media = validateMediaFiles(payload.files);
        if (!media.ok || !media.files.length) return json(res, 400, { ok: false, error: "media" });
        return json(res, 200, { ok: true, uploads: await signUploads(fetchImpl, media.files) });
      }
      const ticket = await getTicket(fetchImpl, payload.id);
      if (!ticket || normEmail(ticket.email) !== email) return json(res, 404, { ok: false, error: "not_found" });
      if (action === "get") {
        if (ticket.user_unread) { await patchTicket(fetchImpl, ticket.id, { user_unread: false }); ticket.user_unread = false; }
        return json(res, 200, { ok: true, ticket: { ...publicTicket(ticket, "user_unread"), name: ticket.name, gameName: ticket.game_name }, messages: await conversation(fetchImpl, ticket) });
      }
      /* reply: fechado (resolvido) não posta */
      if (ticket.status === "resolvido") return json(res, 409, { ok: false, error: "closed" });
      if (rateLimited(`reply:${ip}:${email}`, 30)) return json(res, 429, { ok: false, error: "rate" });
      const body = validBody(payload);
      const media = validateMediaPaths(payload.media);
      if (body === null || !media.ok || (!body && !media.files.length)) return json(res, 400, { ok: false, error: "body" });
      if (media.files.length) await signedMedia(fetchImpl, media.files, 60); /* confere que subiu mesmo */
      const msg = await insertMessage(fetchImpl, {
        ticket_id: ticket.id, author_kind: "user",
        author_name: ticket.game_name || ticket.name || "Jogador", body, media: media.files,
      });
      await patchTicket(fetchImpl, ticket.id, {
        status: "aberto", admin_unread: true, user_unread: false, last_message_at: new Date().toISOString(),
      });
      const emailSent = await emailTeamReply(fetchImpl, { ...ticket, status: "aberto" }, body, media.files).catch(() => false);
      return json(res, 200, { ok: true, messageId: msg.id || null, status: "aberto", emailSent: !!emailSent });
    }

    /* ----- equipe (admin) ----- */
    const adminActions = ["admin-list", "admin-get", "admin-reply", "admin-status", "admin-sign-upload"];
    if (adminActions.includes(action)) {
      const admin = await requireAdmin(fetchImpl, req);
      if (!admin) return json(res, 401, { ok: false, error: "auth" });
      if (action === "admin-list") {
        const status = STATUSES.includes(str(payload.status)) ? str(payload.status) : "";
        const q = str(payload.q).trim().slice(0, 80).replace(/[%_,()]/g, " ");
        let path = `/support_tickets?select=${TICKET_COLS}&order=last_message_at.desc&limit=200`;
        if (status) path += `&status=eq.${status}`;
        if (q) path += `&or=(protocol.ilike.*${encodeURIComponent(q)}*,title.ilike.*${encodeURIComponent(q)}*,email.ilike.*${encodeURIComponent(q)}*,game_name.ilike.*${encodeURIComponent(q)}*)`;
        const rows = await sbRest(fetchImpl, path);
        const tickets = (rows || []).map(t => ({ ...publicTicket(t, "admin_unread"), email: t.email, name: t.name, gameName: t.game_name }));
        return json(res, 200, { ok: true, admin: { login: admin.login, photo: admin.photo }, tickets, unread: tickets.filter(t => t.unread).length });
      }
      if (action === "admin-sign-upload") {
        const media = validateMediaFiles(payload.files);
        if (!media.ok || !media.files.length) return json(res, 400, { ok: false, error: "media" });
        return json(res, 200, { ok: true, uploads: await signUploads(fetchImpl, media.files) });
      }
      const ticket = await getTicket(fetchImpl, payload.id);
      if (!ticket) return json(res, 404, { ok: false, error: "not_found" });
      if (action === "admin-get") {
        if (ticket.admin_unread) { await patchTicket(fetchImpl, ticket.id, { admin_unread: false }); ticket.admin_unread = false; }
        return json(res, 200, {
          ok: true,
          ticket: { ...publicTicket(ticket, "admin_unread"), email: ticket.email, name: ticket.name, gameName: ticket.game_name, fields: ticket.fields || {} },
          messages: await conversation(fetchImpl, ticket),
        });
      }
      if (action === "admin-status") {
        const status = str(payload.status);
        if (!STATUSES.includes(status)) return json(res, 400, { ok: false, error: "status" });
        if (status === ticket.status) return json(res, 200, { ok: true, status, emailSent: false });
        await patchTicket(fetchImpl, ticket.id, {
          status, closed_at: status === "resolvido" ? new Date().toISOString() : null,
          user_unread: true, last_message_at: new Date().toISOString(),
        });
        await insertMessage(fetchImpl, {
          ticket_id: ticket.id, author_kind: "system", author_name: admin.login,
          body: `Ticket classificado como ${STATUS_LABEL[status]} por ${admin.login}.`, media: [],
        });
        let emailSent = false;
        if (status === "resolvido" || ticket.status === "resolvido") {
          emailSent = await emailUserReply(fetchImpl, { ...ticket, status }, "Equipe AOL",
            status === "resolvido"
              ? "Seu ticket foi marcado como Resolvido e fechado. Se o problema voltar, abra um novo ticket em Suporte."
              : "Seu ticket foi reaberto e você já pode responder de novo em Gerenciar Conta > Tickets.", []).catch(() => false);
        }
        return json(res, 200, { ok: true, status, emailSent: !!emailSent });
      }
      /* admin-reply: fechado não posta (reabrir antes em admin-status) */
      if (ticket.status === "resolvido") return json(res, 409, { ok: false, error: "closed" });
      const body = validBody(payload);
      const media = validateMediaPaths(payload.media);
      const wanted = STATUSES.includes(str(payload.status)) ? str(payload.status) : "aguardando_resposta";
      if (body === null || !media.ok || (!body && !media.files.length)) return json(res, 400, { ok: false, error: "body" });
      if (media.files.length) await signedMedia(fetchImpl, media.files, 60);
      const msg = await insertMessage(fetchImpl, {
        ticket_id: ticket.id, author_kind: "admin", author_name: admin.login,
        author_photo: admin.photo || "", body, media: media.files,
      });
      await patchTicket(fetchImpl, ticket.id, {
        status: wanted, user_unread: true, admin_unread: false,
        closed_at: wanted === "resolvido" ? new Date().toISOString() : null,
        last_message_at: new Date().toISOString(),
      });
      const emailSent = await emailUserReply(fetchImpl, { ...ticket, status: wanted }, admin.login, body, media.files).catch(() => false);
      return json(res, 200, { ok: true, messageId: msg.id || null, status: wanted, emailSent: !!emailSent });
    }

    return json(res, 400, { ok: false, error: "action" });
  } catch (e) {
    console.error("[tickets] failed action=" + action + " err=" + str(e && e.message).slice(0, 120));
    return json(res, 502, { ok: false, error: "server" });
  }
}

module.exports = handler;
module.exports.persistTicket = persistTicket;
module.exports.signToken = signToken;
module.exports.verifyToken = verifyToken;
module.exports.codeHash = codeHash;
module.exports.roleCanTickets = roleCanTickets;
module.exports.validateMediaFiles = validateMediaFiles;
module.exports.validateMediaPaths = validateMediaPaths;
module.exports.STATUS_LABEL = STATUS_LABEL;
