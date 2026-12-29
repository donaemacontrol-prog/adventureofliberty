/* AOL — abertura de ticket de suporte (função serverless da Vercel).
   O formulário da página /suporte fala só com esta função:
   - action "sign-upload": valida as mídias e devolve URLs assinadas de
     upload direto para o bucket PRIVADO "tickets" do Supabase Storage
     (o arquivo vai do navegador do visitante direto para o Storage,
     sem passar por esta função nem pelo GitHub);
   - action "submit": valida tudo de novo no servidor (campos, limites,
     tipo/tópico existentes na configuração editável do painel),
     gera o protocolo e envia o ticket por e-mail via Resend, com
     Reply-To de quem abriu e links assinados de download das mídias
     (validade de 30 dias) — mídia não vai anexada.
   Segredos SÓ em variáveis de ambiente da Vercel:
   RESEND_API_KEY, TICKET_EMAIL (destino), TICKET_FROM (remetente,
   padrão onboarding@resend.dev), SUPABASE_SERVICE_ROLE_KEY e,
   opcionais, SUPABASE_URL / SUPABASE_ANON_KEY. O e-mail de destino
   nunca aparece no site, no código público nem nas respostas. */
"use strict";

const { recordEvent } = require("./_analytics");
/* Conversa de tickets (aba Tickets do Gerenciar Conta + /admin/tickets):
   depois do e-mail enviado, grava o ticket no banco para virar conversa.
   Best-effort: se a tabela ainda não existir (supabase-setup-tickets.sql
   não rodado), o ticket por e-mail continua valendo igual a antes. */
const { persistTicket } = require("./tickets");

const SUPABASE_URL_DEFAULT = "https://sporhpuwzllpdwtrashb.supabase.co";
const SUPABASE_ANON_DEFAULT = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
const BUCKET = "tickets";
const SIGNED_DOWNLOAD_SECONDS = 30 * 24 * 60 * 60; // 30 dias

/* Configuração padrão (igual à semente da chave "suporte"): só vale se
   a leitura da configuração editável falhar — a validação continua
   existindo mesmo com o banco fora do ar. */
const DEFAULT_CONFIG = {
  "types": [
    {
      "description": "Recuperar conta, alterar senha, alterar e-mail e acesso.",
      "name": "Ajuda com a conta",
      "topics": [
        {
          "name": "Recuperar conta"
        },
        {
          "name": "Alterar senha"
        },
        {
          "name": "Alterar e-mail"
        },
        {
          "name": "Conta hackeada/roubada"
        },
        {
          "name": "Não consigo entrar"
        },
        {
          "name": "Outro assunto de conta"
        }
      ]
    },
    {
      "description": "Bugs, lag, download, instalação e funcionamento do jogo.",
      "name": "Ajuda com jogo",
      "topics": [
        {
          "name": "Lag ou desconexão"
        },
        {
          "name": "Bug ou erro no jogo"
        },
        {
          "name": "Download e instalação"
        },
        {
          "name": "Requisitos do aparelho"
        },
        {
          "name": "Personagem travado"
        },
        {
          "name": "Outro assunto do jogo"
        }
      ]
    },
    {
      "description": "Itens sumidos, gold, compras e inventário.",
      "name": "Ajuda com itens/inventário",
      "topics": [
        {
          "name": "Item sumiu"
        },
        {
          "name": "Gold zerou ou sumiu"
        },
        {
          "name": "Compra não chegou"
        },
        {
          "name": "Inventário cheio"
        },
        {
          "name": "Item trocado/vendido sem querer"
        },
        {
          "name": "Outro assunto de itens"
        }
      ]
    }
  ],
  "fields": [
    {
      "help": "",
      "key": "nome",
      "label": "Seu nome",
      "max": 80,
      "options": "",
      "placeholder": "Como podemos te chamar?",
      "required": true,
      "type": "text"
    },
    {
      "help": "É para este e-mail que a equipe vai responder.",
      "key": "email",
      "label": "E-mail usado na conta",
      "max": 120,
      "options": "",
      "placeholder": "voce@email.com",
      "required": true,
      "type": "email"
    },
    {
      "help": "",
      "key": "nome_jogo",
      "label": "Nome no jogo",
      "max": 40,
      "options": "",
      "placeholder": "Nome do seu personagem",
      "required": true,
      "type": "text"
    },
    {
      "help": "Máximo de 50 caracteres.",
      "key": "titulo",
      "label": "Título do ticket",
      "max": 50,
      "options": "",
      "placeholder": "Resuma o problema em poucas palavras",
      "required": true,
      "type": "text"
    },
    {
      "help": "Máximo de 300 caracteres. Nunca envie sua senha.",
      "key": "descricao",
      "label": "Descreva o problema",
      "max": 300,
      "options": "",
      "placeholder": "Conte o que aconteceu, quando aconteceu e o que você já tentou.",
      "required": true,
      "type": "textarea"
    },
    {
      "help": "Ajuda a equipe a te encontrar mais rápido na comunidade.",
      "key": "discord",
      "label": "Nome de usuário do Discord (opcional, mas preferencial)",
      "max": 60,
      "options": "",
      "placeholder": "usuario#0000 ou @usuario",
      "required": false,
      "type": "text"
    },
    {
      "help": "",
      "key": "telefone",
      "label": "Telefone para contato (WhatsApp) (opcional)",
      "max": 25,
      "options": "",
      "placeholder": "(00) 90000-0000",
      "required": false,
      "type": "tel"
    }
  ],
  "media": {
    "max_files": 5,
    "max_mb": 50
  }
};

const MEDIA_TYPES = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/gif": ["gif"],
  "image/webp": ["webp"],
  "image/bmp": ["bmp"],
  "video/mp4": ["mp4"],
};
const MEDIA_EXTS = Object.values(MEDIA_TYPES).flat();

const str = v => (v === undefined || v === null ? "" : String(v));
const escHtml = s => str(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function mediaLimits(config) {
  const m = (config && config.media) || {};
  const maxFiles = Math.min(10, Math.max(0, Math.round(Number(m.max_files)) || 5));
  const maxMb = Math.min(50, Math.max(1, Number(m.max_mb) || 50));
  return { maxFiles, maxBytes: Math.round(maxMb * 1024 * 1024), maxMb };
}

/* Valida a lista de mídias declarada (nome/tipo/tamanho): contagem,
   imagens comuns ou vídeo MP4, tamanho por arquivo. */
function validateMediaFiles(config, files) {
  const { maxFiles, maxBytes } = mediaLimits(config);
  if (files === undefined || files === null) return { ok: true, files: [] };
  if (!Array.isArray(files)) return { ok: false, error: "media" };
  if (files.length > maxFiles) return { ok: false, error: "media" };
  const clean = [];
  for (const f of files) {
    const name = str(f && f.name).trim();
    const type = str(f && f.type).trim().toLowerCase();
    const size = Number(f && f.size);
    const ext = (name.split(".").pop() || "").toLowerCase();
    if (!name || !MEDIA_EXTS.includes(ext)) return { ok: false, error: "media" };
    if (type && !MEDIA_TYPES[type]) return { ok: false, error: "media" };
    if (type && !MEDIA_TYPES[type].includes(ext)) return { ok: false, error: "media" };
    if (!Number.isFinite(size) || size <= 0 || size > maxBytes) return { ok: false, error: "media" };
    clean.push({ name, type: type || "", size, ext });
  }
  return { ok: true, files: clean };
}

function sanitizeFileName(name) {
  const raw = str(name);
  const ext = (raw.split(".").pop() || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const base = raw.replace(/\.[^.]+$/, "").toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "arquivo";
  return ext ? `${base}.${ext}` : base;
}

function makeProtocol(now = new Date(), rand = Math.random) {
  const p = n => String(n).padStart(2, "0");
  const date = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}`;
  const suffix = Math.floor(rand() * 36 ** 4).toString(36).toUpperCase().padStart(4, "0");
  return `AOL-${date}-${suffix}`;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* Valida o ticket contra a configuração editável (tipos, tópicos e
   questionário do painel). Devolve os valores limpos ou o erro. */
function validateTicket(config, payload) {
  const cfg = config && typeof config === "object" ? config : DEFAULT_CONFIG;
  const types = Array.isArray(cfg.types) ? cfg.types : [];
  const fields = Array.isArray(cfg.fields) ? cfg.fields : [];
  const typeName = str(payload && payload.type).trim();
  const topicName = str(payload && payload.topic).trim();
  const type = types.find(t => str(t.name).trim() === typeName);
  if (!type) return { ok: false, error: "type" };
  const topics = Array.isArray(type.topics) ? type.topics : [];
  if (!topics.some(t => str(t.name).trim() === topicName)) return { ok: false, error: "topic" };
  if (!payload || payload.consent !== true) return { ok: false, error: "consent" };
  const sent = (payload && payload.fields) || {};
  const values = {};
  for (const field of fields) {
    const key = str(field.key).trim();
    if (!key) continue;
    const value = str(sent[key]).trim();
    const max = Math.round(Number(field.max)) || 0;
    if (field.required && !value) return { ok: false, error: "required", field: key };
    if (max > 0 && value.length > max) return { ok: false, error: "max", field: key };
    if (value && field.type === "email" && !EMAIL_RE.test(value)) return { ok: false, error: "email", field: key };
    if (value && field.type === "select") {
      const options = str(field.options).split("\n").map(s => s.trim()).filter(Boolean);
      if (options.length && !options.includes(value)) return { ok: false, error: "option", field: key };
    }
    values[key] = value;
  }
  const media = validateMediaFiles(cfg, payload.media);
  if (!media.ok) return media;
  const mediaPaths = [];
  for (const [i, f] of media.files.entries()) {
    const path = str(payload.media[i] && payload.media[i].path).trim();
    /* O caminho tem que ser um dos emitidos por esta função:
       <id>/<arquivo> com extensão permitida, sem traversal. */
    if (!/^[A-Za-z0-9-]{8,80}\/[A-Za-z0-9][A-Za-z0-9._-]*$/.test(path)) return { ok: false, error: "media" };
    const ext = (path.split(".").pop() || "").toLowerCase();
    if (!MEDIA_EXTS.includes(ext)) return { ok: false, error: "media" };
    mediaPaths.push({ ...f, path });
  }
  return { ok: true, type: typeName, topic: topicName, values, media: mediaPaths };
}

function fieldLabel(config, key) {
  const field = (Array.isArray(config.fields) ? config.fields : []).find(f => str(f.key).trim() === key);
  return field ? str(field.label).trim() || key : key;
}

/* Monta o e-mail do ticket. O destino NÃO entra aqui: quem chama põe
   o "to" a partir da variável de ambiente. */
function buildEmail(config, ticket, protocol, mediaLinks) {
  const title = str(ticket.values.titulo).trim() || ticket.topic;
  const subject = `[Ticket AOL #${protocol}] ${ticket.type} — ${title}`;
  const rows = [
    ["Protocolo", protocol],
    ["Tipo de suporte", ticket.type],
    ["Tópico", ticket.topic],
  ];
  for (const field of Array.isArray(config.fields) ? config.fields : []) {
    const key = str(field.key).trim();
    if (!key) continue;
    rows.push([fieldLabel(config, key), str(ticket.values[key]).trim() || "—"]);
  }
  const mediaLines = (mediaLinks || []).map((m, i) =>
    `${i + 1}. ${m.name} (${(m.size / 1024 / 1024).toFixed(2)} MB) — ${m.url}`);
  const text = [
    `Novo ticket de suporte do site AOL — Adventure of Liberty`,
    ``,
    ...rows.map(([k, v]) => `${k}: ${v}`),
    ``,
    mediaLines.length ? `Mídias anexadas (links válidos por 30 dias):\n${mediaLines.join("\n")}` : "Sem mídias anexadas.",
    ``,
    `Responda este e-mail para falar direto com a pessoa que abriu o ticket.`,
  ].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;color:#241f1a;max-width:640px">
    <h2 style="color:#8a6420">Novo ticket de suporte — AOL</h2>
    <table cellpadding="6" cellspacing="0" style="border-collapse:collapse">
      ${rows.map(([k, v]) => `<tr><td style="font-weight:bold;vertical-align:top;border-bottom:1px solid #e7dec6">${escHtml(k)}</td><td style="border-bottom:1px solid #e7dec6;white-space:pre-wrap">${escHtml(v)}</td></tr>`).join("")}
    </table>
    ${mediaLinks && mediaLinks.length
      ? `<h3 style="color:#8a6420">Mídias anexadas (links válidos por 30 dias)</h3><ul>${mediaLinks.map(m => `<li><a href="${escHtml(m.url)}">${escHtml(m.name)}</a> (${(m.size / 1024 / 1024).toFixed(2)} MB)</li>`).join("")}</ul>`
      : "<p>Sem mídias anexadas.</p>"}
    <p>Responda este e-mail para falar direto com a pessoa que abriu o ticket.</p>
  </div>`;
  const replyTo = str(ticket.values.email).trim();
  return { subject, text, html, replyTo: EMAIL_RE.test(replyTo) ? replyTo : "" };
}

/* Rate-limit simples em memória (por instância): o suficiente para
   segurar abuso bobo sem guardar dado de ninguém. */
const rateBuckets = new Map();
function rateLimited(ip, action, now = Date.now()) {
  const limit = action === "sign-upload" ? 20 : 5;
  const windowMs = 60 * 60 * 1000;
  const key = `${action}:${ip || "sem-ip"}`;
  const hits = (rateBuckets.get(key) || []).filter(t => now - t < windowMs);
  if (hits.length >= limit) { rateBuckets.set(key, hits); return true; }
  hits.push(now);
  rateBuckets.set(key, hits);
  return false;
}

function env(name) { return str(process.env[name]).trim(); }
function supabaseUrl() { return (env("SUPABASE_URL") || SUPABASE_URL_DEFAULT).replace(/\/+$/, ""); }

async function loadConfig(fetchImpl) {
  try {
    const anon = env("SUPABASE_ANON_KEY") || SUPABASE_ANON_DEFAULT;
    const res = await fetchImpl(`${supabaseUrl()}/rest/v1/site_content?select=data&key=eq.suporte`, {
      headers: { apikey: anon, Authorization: `Bearer ${anon}` },
    });
    if (!res.ok) return DEFAULT_CONFIG;
    const rows = await res.json();
    const data = rows && rows[0] && rows[0].data;
    return data && typeof data === "object" && Object.keys(data).length ? data : DEFAULT_CONFIG;
  } catch (e) {
    return DEFAULT_CONFIG;
  }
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

async function signUploads(files, fetchImpl) {
  const uploadId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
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

async function signedDownloadLinks(media, fetchImpl) {
  const links = [];
  for (const m of media) {
    /* Confere que o objeto existe mesmo no bucket privado e que o
       tamanho real respeita o limite declarado. */
    const info = await fetchImpl(`${supabaseUrl()}/storage/v1/object/info/${BUCKET}/${m.path}`, {
      headers: storageHeaders(),
    });
    if (!info.ok) throw new Error("media-not-found");
    const meta = await info.json().catch(() => ({}));
    const realSize = Number(meta && (meta.size ?? (meta.metadata && meta.metadata.size)));
    if (Number.isFinite(realSize) && realSize > 50 * 1024 * 1024) throw new Error("media-too-big");
    const res = await fetchImpl(`${supabaseUrl()}/storage/v1/object/sign/${BUCKET}/${m.path}`, {
      method: "POST", headers: storageHeaders(),
      body: JSON.stringify({ expiresIn: SIGNED_DOWNLOAD_SECONDS }),
    });
    if (!res.ok) throw new Error("sign-download " + res.status);
    const data = await res.json();
    links.push({ name: m.name, size: Number.isFinite(realSize) ? realSize : m.size, url: fullStorageUrl(data.signedURL || data.signedUrl || data.url) });
  }
  return links;
}

async function sendEmail(email, fetchImpl) {
  const res = await fetchImpl("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env("TICKET_FROM") || "AOL Suporte <onboarding@resend.dev>",
      to: [env("TICKET_EMAIL")],
      reply_to: email.replyTo || undefined,
      subject: email.subject,
      text: email.text,
      html: email.html,
    }),
  });
  if (!res.ok) {
    /* Diagnóstico no log do servidor: só status + código/nome do erro
       do Resend. Nunca a chave, o destino nem a mensagem completa
       (que pode conter o e-mail de destino). */
    const data = await res.json().catch(() => ({}));
    const code = str(data && (data.name || data.code || data.error)).slice(0, 80) || "unknown";
    console.error("[ticket] resend failed status=" + res.status + " code=" + code);
    throw new Error("resend " + res.status + " " + code);
  }
  return res.json().catch(() => ({}));
}

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

async function handler(req, res) {
  const fetchImpl = fetch;
  if (req.method !== "POST") return json(res, 405, { ok: false, error: "method" });
  let payload = req.body;
  if (typeof payload === "string") { try { payload = JSON.parse(payload); } catch (e) { payload = null; } }
  if (!payload || typeof payload !== "object") return json(res, 400, { ok: false, error: "body" });
  const ip = str(req.headers && (req.headers["x-forwarded-for"] || req.headers["x-real-ip"])).split(",")[0].trim();
  const action = str(payload.action).trim();
  if (rateLimited(ip, action)) return json(res, 429, { ok: false, error: "rate" });

  const config = await loadConfig(fetchImpl);

  if (action === "sign-upload") {
    if (!env("SUPABASE_SERVICE_ROLE_KEY")) return json(res, 503, { ok: false, error: "not_configured" });
    const media = validateMediaFiles(config, payload.files);
    if (!media.ok || !media.files.length) return json(res, 400, { ok: false, error: "media" });
    try {
      const uploads = await signUploads(media.files, fetchImpl);
      return json(res, 200, { ok: true, uploads });
    } catch (e) {
      return json(res, 502, { ok: false, error: "upload" });
    }
  }

  if (action === "submit") {
    /* Honeypot: campo invisível que só robô preenche. Responde como
       sucesso (sem enviar nada) para não ensinar o robô. */
    if (str(payload.website).trim()) return json(res, 200, { ok: true, protocol: makeProtocol() });
    if (!env("RESEND_API_KEY") || !env("TICKET_EMAIL")) {
      return json(res, 503, { ok: false, error: "not_configured" });
    }
    const ticket = validateTicket(config, payload);
    if (!ticket.ok) return json(res, 400, { ok: false, error: ticket.error, field: ticket.field || "" });
    if (ticket.media.length && !env("SUPABASE_SERVICE_ROLE_KEY")) {
      return json(res, 503, { ok: false, error: "not_configured" });
    }
    const protocol = makeProtocol();
    try {
      const links = ticket.media.length ? await signedDownloadLinks(ticket.media, fetchImpl) : [];
      const email = buildEmail(config, ticket, protocol, links);
      await sendEmail(email, fetchImpl);
      /* Contagem anônima do Dashboard: só +1 ticket no dia, sem dados
         de quem abriu. Falha aqui nunca derruba o ticket já enviado. */
      try { await recordEvent({ type: "ticket" }, fetchImpl); } catch (e) {}
      let saved = false;
      try { saved = await persistTicket(fetchImpl, { protocol, ticket }); }
      catch (e) { console.error("[ticket] persist failed: " + str(e && e.message).slice(0, 120)); }
      return json(res, 200, { ok: true, protocol, saved });
    } catch (e) {
      console.error("[ticket] submit failed: " + str(e && e.message).slice(0, 120));
      return json(res, 502, { ok: false, error: "send" });
    }
  }

  return json(res, 400, { ok: false, error: "action" });
}

module.exports = handler;
module.exports.DEFAULT_CONFIG = DEFAULT_CONFIG;
module.exports.validateMediaFiles = validateMediaFiles;
module.exports.validateTicket = validateTicket;
module.exports.buildEmail = buildEmail;
module.exports.makeProtocol = makeProtocol;
module.exports.sanitizeFileName = sanitizeFileName;
module.exports.rateLimited = rateLimited;
module.exports.mediaLimits = mediaLimits;
