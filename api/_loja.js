/* AOL — núcleo da Loja (compartilhado pelas funções /api/loja-*).
   Sem SDK: Stripe/PayPal/Supabase/entrega via fetch (Node 18+ da Vercel).

   Regras que este módulo impõe:
   - Preço NUNCA vem do navegador: relê site_content["loja"] no servidor.
   - Moeda da loja é BRL. Pix só é oferecido com país=BR e moeda=BRL;
     fora do Brasil, só cartão (internacional) / PayPal.
   - Pedido idempotente: order_key único (idempotency_key do cliente ou
     gerado). Repetir a mesma chave devolve o MESMO pedido/sessão —
     nunca cria cobrança duplicada. Webhooks duplicados também são
     idempotentes (loja_events + transições de estado guardadas).
   - Entrega só depois de pagamento confirmado pelo provedor (webhook
     assinado ou capture verificado no servidor), via contrato
     LOJA_ENTREGA_URL/LOJA_ENTREGA_KEY (servidor do amigo). Sem essas
     envs o pedido fica "pago / entrega pendente de configuração" —
     nunca finge entrega.
   - Reembolso/chargeback marca o pedido e chama a revogação no mesmo
     contrato (acao:"revogar", idempotente).

   Envs (só NOMES aqui; valores vivem na Vercel, nunca no código/chat):
     STRIPE_SECRET_KEY, STRIPE_PUBLISHABLE_KEY, STRIPE_WEBHOOK_SECRET
     PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_WEBHOOK_ID,
     PAYPAL_ENV (sandbox|live, padrão live)
     SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
     LOJA_ENTREGA_URL, LOJA_ENTREGA_KEY, SITE_URL (opcional)
   Detalhes operacionais: LOJA-PAGAMENTOS.md na raiz do site. */
"use strict";

const crypto = require("crypto");

const SUPABASE_URL_DEFAULT = "https://sporhpuwzllpdwtrashb.supabase.co";
const SUPABASE_ANON_DEFAULT = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
/* Versão pinada: ui_mode=embedded + Stripe.js v3 (initEmbeddedCheckout).
   Não remover o pin sem migrar os dois lados juntos (API + Stripe.js). */
const STRIPE_API_VERSION = "2024-06-20";
const CURRENCY = "BRL";

function env(name) { return String(process.env[name] || "").trim(); }
function fetchImpl() { return typeof fetch === "function" ? fetch : null; }

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}
function siteBase(req) {
  if (env("SITE_URL")) return env("SITE_URL").replace(/\/+$/, "");
  const host = (req.headers && (req.headers["x-forwarded-host"] || req.headers.host)) ||
    "www.adventureofliberty.com";
  const proto = (req.headers && req.headers["x-forwarded-proto"]) || "https";
  return proto + "://" + host;
}
async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string" && req.body) {
    try { return JSON.parse(req.body); } catch (e) { return null; }
  }
  const raw = await readRawBody(req);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch (e) { return null; }
}
function readRawBody(req) {
  if (typeof req.body === "string") return Promise.resolve(req.body);
  if (req.body && typeof req.body === "object") return Promise.resolve(JSON.stringify(req.body));
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (c) => { data += c; if (data.length > 1048576) req.destroy(); });
    req.on("end", () => resolve(data));
    req.on("error", () => resolve(""));
  });
}

/* ---------------- configuração / 501 honesto ---------------- */
function missingEnv(names) { return names.filter((n) => !env(n)); }
function notConfigured(res, providerLabel, missing) {
  return json(res, 501, {
    ok: false,
    error: "pagamento_nao_configurado",
    missing_env: missing,
    message: "Pagamento não configurado: falta ligar " + providerLabel +
      " no servidor (variáveis " + missing.join(", ") + "). " +
      "Nenhum valor foi cobrado. Fale com a equipe pelo Discord ou pela página de Suporte."
  });
}
const STRIPE_ENVS = ["STRIPE_SECRET_KEY", "STRIPE_PUBLISHABLE_KEY", "SUPABASE_SERVICE_ROLE_KEY"];
const PAYPAL_ENVS = ["PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET", "SUPABASE_SERVICE_ROLE_KEY"];

/* ---------------- catálogo / validação ---------------- */
async function loadCatalog(f) {
  const url = env("SUPABASE_URL") || SUPABASE_URL_DEFAULT;
  const key = env("SUPABASE_ANON_KEY") || SUPABASE_ANON_DEFAULT;
  const res = await f(url + "/rest/v1/site_content?select=data&key=eq.loja", {
    headers: { apikey: key, Authorization: "Bearer " + key }
  });
  if (!res.ok) throw new Error("catalogo_http_" + res.status);
  const rows = await res.json();
  const cfg = rows && rows[0] && rows[0].data;
  return cfg && Array.isArray(cfg.products) ? cfg.products : [];
}
async function loadLojaConfig(f) {
  const url = env("SUPABASE_URL") || SUPABASE_URL_DEFAULT;
  const key = env("SUPABASE_ANON_KEY") || SUPABASE_ANON_DEFAULT;
  const res = await f(url + "/rest/v1/site_content?select=data&key=eq.loja", {
    headers: { apikey: key, Authorization: "Bearer " + key }
  });
  if (!res.ok) throw new Error("catalogo_http_" + res.status);
  const rows = await res.json();
  return (rows && rows[0] && rows[0].data) || {};
}
function validateOrder(products, items) {
  if (!Array.isArray(items) || !items.length || items.length > 30) {
    return { error: "carrinho_vazio", message: "Seu carrinho está vazio." };
  }
  const bySlug = new Map(products.filter((p) => p && p.slug).map((p) => [String(p.slug), p]));
  const lines = [];
  let totalCents = 0;
  const seen = new Set();
  for (const item of items) {
    const slug = String((item && item.slug) || "");
    const qty = Math.floor(Number(item && item.qty));
    if (!slug || seen.has(slug) || !Number.isFinite(qty) || qty < 1 || qty > 99) {
      return { error: "item_invalido", message: "Item inválido no carrinho." };
    }
    seen.add(slug);
    const p = bySlug.get(slug);
    if (!p) return { error: "produto_nao_encontrado", message: "Um produto do carrinho não existe mais na loja." };
    if (p.status !== "publicado") {
      return { error: "produto_indisponivel", message: "\"" + p.name + "\" ainda não está à venda." };
    }
    if (p.price_cents == null || !(Number(p.price_cents) > 0)) {
      return { error: "preco_indefinido", message: "\"" + p.name + "\" está com preço a definir e não pode ser comprado ainda." };
    }
    if (p.stock != null && Number(p.stock) < qty) {
      return { error: "sem_estoque", message: "Estoque insuficiente para \"" + p.name + "\"." };
    }
    const unit = Math.round(Number(p.price_cents));
    lines.push({
      slug, name: String(p.name), qty, unit_cents: unit,
      delivery_type: p.delivery_type === "codigo" ? "codigo" : "direto",
      stripe_price_id: p.stripe_price_id || null,
      stripe_price_cents: p.stripe_price_cents == null ? null : Math.round(Number(p.stripe_price_cents))
    });
    totalCents += unit * qty;
  }
  return { lines, totalCents };
}
function validateCustomer(c) {
  const nome = String((c && c.nome) || "").trim().slice(0, 120);
  const email = String((c && c.email) || "").trim().slice(0, 160);
  if (!nome) return { error: "nome", message: "Informe seu nome completo." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "email", message: "Informe um e-mail válido." };
  const personagem = String((c && c.personagem) || "").trim().slice(0, 80);
  if (!personagem) return { error: "personagem", message: "Informe o nome do personagem/conta no AOL para a entrega." };
  return {
    nome, email, personagem,
    telefone: String((c && c.telefone) || "").trim().slice(0, 40),
    observacoes: String((c && c.observacoes) || "").trim().slice(0, 500)
  };
}
/* País do comprador decide o Pix: só BR + BRL. Qualquer outro país =
   cartão internacional (sem Pix). Moeda diferente de BRL é recusada:
   os preços da loja são em BRL e Pix não existe fora de BRL. */
function validateCountryCurrency(body) {
  const country = String((body && body.country) || "BR").trim().toUpperCase();
  const currency = String((body && body.currency) || CURRENCY).trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) return { error: "pais", message: "Selecione o país de compra." };
  if (currency !== CURRENCY) {
    return { error: "moeda", message: "A loja cobra em BRL (real). Pix só existe para Brasil/BRL; cartão internacional também é cobrado em BRL." };
  }
  return { country, currency, pix: country === "BR" && currency === "BRL" };
}
function cleanOrderKey(v) {
  const s = String(v || "").trim();
  return /^[A-Za-z0-9_-]{16,80}$/.test(s) ? s : "";
}
function newOrderKey() { return "aol_" + crypto.randomUUID().replace(/-/g, ""); }

/* ---------------- Supabase (pedidos/eventos) ---------------- */
function sbBase() { return env("SUPABASE_URL") || SUPABASE_URL_DEFAULT; }
function sbServiceHeaders(extra) {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  return Object.assign({
    apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json"
  }, extra || {});
}
async function sbSelectOrder(f, filter) {
  const res = await f(sbBase() + "/rest/v1/loja_orders?select=*&limit=1&" + filter, {
    headers: sbServiceHeaders()
  });
  if (!res.ok) throw new Error("pedido_http_" + res.status);
  const rows = await res.json();
  return rows && rows[0] ? rows[0] : null;
}
const orderByKey = (f, k) => sbSelectOrder(f, "order_key=eq." + encodeURIComponent(k));
const orderByRef = (f, provider, ref) =>
  sbSelectOrder(f, "provider=eq." + provider + "&provider_ref=eq." + encodeURIComponent(ref));
async function sbPatchOrder(f, orderKey, patch) {
  const send = (body) => f(sbBase() + "/rest/v1/loja_orders?order_key=eq." + encodeURIComponent(orderKey), {
    method: "PATCH",
    headers: sbServiceHeaders({ Prefer: "return=representation" }),
    body: JSON.stringify(Object.assign({}, body, { updated_at: new Date().toISOString() }))
  });
  let res = await send(patch);
  /* Colunas de receita (payment_method/refunded_cents) podem ainda não
     existir se o SQL novo não rodou: repete sem elas em vez de travar
     o webhook em retry infinito. */
  if (!res.ok && ["payment_method","refunded_cents","email_sent_at","email_error"].some((k) => patch[k] !== undefined)) {
    const clean = Object.assign({}, patch);
    delete clean.payment_method; delete clean.refunded_cents;
    delete clean.email_sent_at; delete clean.email_error;
    res = await send(clean);
  }
  if (!res.ok) throw new Error("pedido_patch_http_" + res.status);
  const rows = await res.json().catch(() => []);
  return rows && rows[0] ? rows[0] : null;
}
/* Insere o pedido; se a order_key já existe (retry/duplo clique),
   devolve o existente com existed:true — base da idempotência. */
async function createOrder(f, row) {
  const res = await f(sbBase() + "/rest/v1/loja_orders", {
    method: "POST",
    headers: sbServiceHeaders({ Prefer: "return=representation" }),
    body: JSON.stringify(row)
  });
  if (res.ok) {
    const rows = await res.json();
    return { order: rows[0], existed: false };
  }
  if (res.status === 409) {
    const existing = await orderByKey(f, row.order_key);
    if (existing) return { order: existing, existed: true };
  }
  const txt = await res.text().catch(() => "");
  throw new Error("pedido_insert_http_" + res.status + " " + txt.slice(0, 120));
}
async function recordEvent(f, provider, eventId, type, orderKey) {
  if (!eventId) return { duplicate: false };
  const res = await f(sbBase() + "/rest/v1/loja_events", {
    method: "POST",
    headers: sbServiceHeaders({ Prefer: "return=minimal" }),
    body: JSON.stringify({ provider, event_id: String(eventId), type: type || "", order_key: orderKey || null })
  });
  if (res.ok) return { duplicate: false };
  if (res.status === 409) return { duplicate: true };
  /* Tabela de eventos ausente não pode derrubar o webhook: as
     transições de estado abaixo já são guardadas/idempotentes. */
  console.error("[loja] loja_events HTTP " + res.status);
  return { duplicate: false };
}

/* ---------------- entrega / revogação (servidor do amigo) ----------------
   Contrato (documentado em LOJA-PAGAMENTOS.md):
   POST LOJA_ENTREGA_URL, Authorization: Bearer LOJA_ENTREGA_KEY
   { acao:"entregar"|"revogar", pedido_id, idempotency_key, personagem,
     email, itens:[{slug,name,qty,unit_cents}], total_cents, moeda,
     provedor, provider_ref }
   Resposta esperada: 2xx { ok:true }. Repetir com a mesma
   idempotency_key NÃO pode entregar duas vezes do lado do amigo. */
async function callDelivery(f, order, acao, codes) {
  const url = env("LOJA_ENTREGA_URL");
  const key = env("LOJA_ENTREGA_KEY");
  if (!url || !key) return { configured: false, ok: false, error: "entrega_nao_configurada" };
  const customer = order.customer || {};
  try {
    const res = await f(url, {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({
        acao,
        pedido_id: order.order_key,
        idempotency_key: order.order_key + ":" + acao,
        personagem: customer.personagem || "",
        email: customer.email || "",
        itens: (order.items || []).map((l) => ({
          slug: l.slug, name: l.name, qty: l.qty, unit_cents: l.unit_cents
        })),
        total_cents: order.total_cents,
        moeda: order.currency || CURRENCY,
        provedor: order.provider,
        provider_ref: order.provider_ref || "",
        /* histórico de compras do Gerenciar Conta: o servidor do amigo
           registra estas linhas na conta do personagem (tempo real) */
        historico: (order.items || []).map((l) => ({
          nome: l.name, slug: l.slug, qtd: l.qty, onde: "site",
          valor_cents: l.unit_cents * l.qty, moeda: order.currency || CURRENCY,
          quando: order.paid_at || new Date().toISOString(),
          status: acao === "revogar" ? "reembolsado" : "pago"
        })),
        /* códigos únicos a registrar (entregar) ou invalidar (revogar)
           para o Resgatar Códigos do Gerenciar Conta reconhecer */
        codigos: (codes || []).map((c) => ({ slug: c.slug, nome: c.name, codigo: c.code }))
      })
    });
    const data = await res.json().catch(() => ({}));
    /* pendente: o servidor guardou a compra e entrega sozinho depois (conta
       que ainda não existe, inventário cheio, produto sem conteúdo definido).
       Não é entrega concluída: o pedido continua "pendente" e tenta de novo. */
    if (res.ok && data.pendente === true) return { configured: true, ok: false, error: "entrega_pendente_no_servidor" };
    if (res.ok && data.ok !== false) return { configured: true, ok: true };
    return { configured: true, ok: false, error: "entrega_http_" + res.status };
  } catch (e) {
    return { configured: true, ok: false, error: "entrega_rede" };
  }
}

/* ---------------- códigos únicos + e-mail de confirmação ----------------
   Produto com delivery_type="codigo": ao confirmar o pagamento gera
   código único de 20 caracteres (formato do Resgatar Códigos do
   Gerenciar Conta), grava em loja_codes só o HASH + cópia
   criptografada (AES-256-GCM; chave de LOJA_CODIGO_KEY ou derivada da
   service role — nunca em código/log/público), registra no servidor
   do amigo pelo contrato de entrega (campo codigos) para o resgate
   funcionar lá, e envia o código no e-mail de confirmação.
   Idempotente: repetir webhook não gera código novo nem reenvia
   e-mail já enviado. Reembolso revoga os códigos. */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function newRedeemCode() {
  const bytes = crypto.randomBytes(20);
  let raw = "";
  for (let i = 0; i < 20; i++) raw += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return raw.replace(/(.{4})(?=.)/g, "$1-");
}
const normalizeCode = (c) => String(c || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
const codeHash = (c) => crypto.createHash("sha256").update(normalizeCode(c)).digest("hex");
function codeKey() {
  return crypto.createHash("sha256")
    .update(env("LOJA_CODIGO_KEY") || env("SUPABASE_SERVICE_ROLE_KEY") || "aol-loja").digest();
}
function encryptCode(code) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", codeKey(), iv);
  const enc = Buffer.concat([cipher.update(code, "utf8"), cipher.final()]);
  return [iv.toString("base64"), cipher.getAuthTag().toString("base64"), enc.toString("base64")].join(".");
}
function decryptCode(blob) {
  try {
    const [iv, tag, enc] = String(blob || "").split(".").map((x) => Buffer.from(x, "base64"));
    const decipher = crypto.createDecipheriv("aes-256-gcm", codeKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString("utf8");
  } catch (e) { return ""; }
}
async function listOrderCodes(f, orderKey) {
  const res = await f(sbBase() + "/rest/v1/loja_codes?select=*&order_key=eq." + encodeURIComponent(orderKey),
    { headers: sbServiceHeaders() });
  if (!res.ok) throw new Error("codigos_http_" + res.status);
  return await res.json();
}
/* Garante 1 código por unidade de item "codigo" do pedido. */
async function ensureOrderCodes(f, order) {
  const wanted = [];
  (order.items || []).forEach((l) => {
    if (l.delivery_type === "codigo") for (let i = 0; i < l.qty; i++) wanted.push(l);
  });
  if (!wanted.length) return [];
  let existing;
  try { existing = await listOrderCodes(f, order.order_key); }
  catch (e) { console.error("[loja] loja_codes indisponível: " + e.message); return null; }
  const bySlug = {};
  existing.forEach((c) => { (bySlug[c.slug] = bySlug[c.slug] || []).push(c); });
  for (const line of wanted) {
    const have = (bySlug[line.slug] || []).length;
    const needTotal = wanted.filter((w) => w.slug === line.slug).length;
    if (have >= needTotal) continue;
    for (let i = have; i < needTotal; i++) {
      const code = newRedeemCode();
      const res = await f(sbBase() + "/rest/v1/loja_codes", {
        method: "POST",
        headers: sbServiceHeaders({ Prefer: "return=representation" }),
        body: JSON.stringify({
          order_key: order.order_key, slug: line.slug, name: line.name,
          code_hash: codeHash(code), code_enc: encryptCode(code),
          status: "disponivel",
          email: (order.customer || {}).email || "",
          personagem: (order.customer || {}).personagem || ""
        })
      });
      if (res.ok) {
        const rows = await res.json();
        (bySlug[line.slug] = bySlug[line.slug] || []).push(rows[0]);
      } else if (res.status !== 409) {
        console.error("[loja] criar código HTTP " + res.status);
        return null;
      }
    }
    break; /* slugs repetidos já tratados pelo needTotal */
  }
  /* slugs distintos restantes */
  const slugs = [...new Set(wanted.map((w) => w.slug))];
  for (const slug of slugs) {
    const line = wanted.find((w) => w.slug === slug);
    const needTotal = wanted.filter((w) => w.slug === slug).length;
    let have = (bySlug[slug] || []).length;
    while (have < needTotal) {
      const code = newRedeemCode();
      const res = await f(sbBase() + "/rest/v1/loja_codes", {
        method: "POST",
        headers: sbServiceHeaders({ Prefer: "return=representation" }),
        body: JSON.stringify({
          order_key: order.order_key, slug, name: line.name,
          code_hash: codeHash(code), code_enc: encryptCode(code),
          status: "disponivel",
          email: (order.customer || {}).email || "",
          personagem: (order.customer || {}).personagem || ""
        })
      });
      if (!res.ok) { console.error("[loja] criar código HTTP " + res.status); return null; }
      const rows = await res.json();
      (bySlug[slug] = bySlug[slug] || []).push(rows[0]);
      have++;
    }
  }
  return Object.values(bySlug).flat()
    .map((c) => ({ slug: c.slug, name: c.name, status: c.status, code: decryptCode(c.code_enc) }))
    .filter((c) => c.code);
}
async function revokeOrderCodes(f, orderKey) {
  try {
    await f(sbBase() + "/rest/v1/loja_codes?order_key=eq." + encodeURIComponent(orderKey) + "&status=eq.disponivel", {
      method: "PATCH",
      headers: sbServiceHeaders({ Prefer: "return=minimal" }),
      body: JSON.stringify({ status: "revogado", revoked_at: new Date().toISOString() })
    });
  } catch (e) { console.error("[loja] revogar códigos: " + e.message); }
}
const brl = (cents) => "R$ " + (Number(cents || 0) / 100).toFixed(2).replace(".", ",");
const escHtml = (v) => String(v == null ? "" : v)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const METHOD_LABEL = { pix: "Pix", card: "Cartão", paypal: "PayPal", stripe: "Cartão/Pix" };
/* E-mail de confirmação (Resend, mesmo remetente do suporte).
   Envia uma vez (email_sent_at); falha fica em email_error e o próximo
   webhook duplicado / consulta do pedido tenta de novo. */
async function sendConfirmationEmail(f, order, codes) {
  if (order.email_sent_at) return order;
  const to = (order.customer || {}).email || "";
  if (!to || !env("RESEND_API_KEY")) {
    return await sbPatchOrder(f, order.order_key,
      { email_error: !to ? "sem_email" : "resend_nao_configurado" }).catch(() => order) || order;
  }
  const itemsHtml = (order.items || []).map((l) =>
    "<tr><td style='padding:8px 12px;border-bottom:1px solid #2a2118'>" + escHtml(l.name) +
    " × " + l.qty + "</td><td style='padding:8px 12px;border-bottom:1px solid #2a2118;text-align:right'>" +
    brl(l.unit_cents * l.qty) + "</td></tr>").join("");
  const codesHtml = (codes && codes.length)
    ? "<h3 style='color:#d4a437;margin:24px 0 8px'>Seu código de resgate</h3>" +
      codes.map((c) =>
        "<p style='margin:6px 0'>" + escHtml(c.name) + "<br>" +
        "<span style='display:inline-block;margin-top:4px;padding:10px 16px;background:#171208;border:1.5px dashed #d4a437;" +
        "border-radius:10px;font-family:monospace;font-size:18px;letter-spacing:2px;color:#ffe9a8'>" +
        escHtml(c.code) + "</span></p>").join("") +
      "<p>Resgate em <b>Gerenciar Conta → Resgatar Códigos</b>: " +
      "<a href='https://www.adventureofliberty.com/gerenciar-conta' style='color:#d4a437'>" +
      "adventureofliberty.com/gerenciar-conta</a>. Guarde o código em segredo — quem tiver o código pode usá-lo, e ele vale uma única vez.</p>"
    : "";
  const deliveryNote = order.delivery_status === "entregue"
    ? "Entrega concluída na sua conta/personagem."
    : "Entrega em andamento: assim que concluir, o item aparece na sua conta. A compra já está registrada no Histórico de Compras do Gerenciar Conta.";
  const html =
    "<div style='background:#0b0906;color:#f3e9d2;font-family:Georgia,serif;padding:32px 20px'>" +
    "<div style='max-width:560px;margin:0 auto;background:#14100a;border:1px solid #d4a437;border-radius:16px;padding:28px'>" +
    "<p style='letter-spacing:3px;color:#d4a437;margin:0'>ADVENTURE OF LIBERTY</p>" +
    "<h2 style='margin:8px 0 4px;color:#ffe9a8'>Compra confirmada ⚔️</h2>" +
    "<p>Obrigado, " + escHtml((order.customer || {}).nome || "aventureiro") + "! Seu pagamento foi aprovado.</p>" +
    "<table style='width:100%;border-collapse:collapse;margin:16px 0'>" + itemsHtml +
    "<tr><td style='padding:10px 12px'><b>Total</b></td><td style='padding:10px 12px;text-align:right'><b>" +
    brl(order.total_cents) + "</b></td></tr></table>" +
    "<p>Pedido: <b>" + escHtml(order.order_key) + "</b><br>Pagamento: <b>" +
    escHtml(METHOD_LABEL[order.payment_method] || order.provider || "") + "</b> · Status: <b>pago</b><br>" +
    "Personagem/conta: <b>" + escHtml((order.customer || {}).personagem || "") + "</b></p>" +
    "<p>" + deliveryNote + "</p>" + codesHtml +
    "<p style='margin-top:24px;color:#cbbd97'>Precisa de ajuda? Fale com a equipe em " +
    "<a href='https://www.adventureofliberty.com/suporte' style='color:#d4a437'>adventureofliberty.com/suporte</a> " +
    "ou pelo Discord oficial. A equipe do AOL nunca pede sua senha nem seu código.</p>" +
    "</div></div>";
  try {
    const res = await f("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + env("RESEND_API_KEY"), "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env("LOJA_EMAIL_FROM") || env("TICKET_FROM") || "AOL Loja <onboarding@resend.dev>",
        to: [to],
        subject: "AOL — Compra confirmada " + order.order_key,
        html
      })
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error("resend_http_" + res.status + "_" + String(errBody.name || errBody.message || "").slice(0, 80));
    }
    return await sbPatchOrder(f, order.order_key,
      { email_sent_at: new Date().toISOString(), email_error: null }).catch(() => order) || order;
  } catch (e) {
    console.error("[loja] e-mail confirmação: " + e.message);
    return await sbPatchOrder(f, order.order_key, { email_error: e.message }).catch(() => order) || order;
  }
}


/* Estoque: baixa UMA vez por pedido pago (claim único em loja_events);
   reembolso devolve uma vez, só se houve baixa. Produto sem stock
   (null) = ilimitado, não mexe. Falha libera o claim p/ retry. */
async function stockClaimExists(f, provider, orderKey) {
  const res = await f(sbBase() + "/rest/v1/loja_events?select=event_id&limit=1&provider=eq." +
    provider + "&event_id=eq." + encodeURIComponent("estoque-baixa:" + orderKey), { headers: sbServiceHeaders() });
  if (!res.ok) return false;
  const rows = await res.json().catch(() => []);
  return !!(rows && rows.length);
}
async function adjustStock(f, order, sign) {
  const tipo = sign < 0 ? "estoque-baixa" : "estoque-devolucao";
  const provider = order.provider === "paypal" ? "paypal" : "stripe";
  if (sign > 0 && !(await stockClaimExists(f, provider, order.order_key))) return;
  const claim = await recordEvent(f, provider, tipo + ":" + order.order_key, tipo, order.order_key);
  if (claim.duplicate) return;
  try {
    const cfg = await loadLojaConfig(f);
    const products = Array.isArray(cfg.products) ? cfg.products : [];
    let changed = false;
    (order.items || []).forEach((l) => {
      const prod = products.find((x) => x && x.slug === l.slug);
      if (prod && prod.stock != null && Number.isFinite(Number(prod.stock))) {
        prod.stock = Math.max(0, Math.round(Number(prod.stock)) + sign * Math.round(Number(l.qty) || 0));
        if (prod.stock === 0 && prod.status === "publicado") prod.status = "esgotado";
        if (sign > 0 && prod.stock > 0 && prod.status === "esgotado") prod.status = "publicado";
        changed = true;
      }
    });
    if (!changed) return;
    cfg.products = products;
    const res = await f(sbBase() + "/rest/v1/site_content?key=eq.loja", {
      method: "PATCH", headers: sbServiceHeaders({ Prefer: "return=minimal" }),
      body: JSON.stringify({ data: cfg })
    });
    if (!res.ok) throw new Error("estoque_patch_http_" + res.status);
  } catch (e) {
    console.error("[loja] estoque: " + e.message);
    await f(sbBase() + "/rest/v1/loja_events?provider=eq." + provider +
      "&event_id=eq." + encodeURIComponent(tipo + ":" + order.order_key),
      { method: "DELETE", headers: sbServiceHeaders() }).catch(() => {});
  }
}

const PAID_STATUSES = ["pago", "entregue"];
/* Marca pago (uma vez) e tenta entregar. Seguro para repetir:
   já entregue = no-op; entrega pendente = tenta de novo com a mesma
   idempotency_key. Nunca entrega pedido reembolsado/chargeback. */
async function markPaidAndDeliver(f, order, patch) {
  let current = order;
  if (["reembolsado", "reembolso_parcial", "chargeback", "cancelado"].includes(current.status)) {
    return current;
  }
  if (!PAID_STATUSES.includes(current.status)) {
    current = await sbPatchOrder(f, current.order_key, Object.assign({
      status: "pago", paid_at: new Date().toISOString()
    }, patch || {})) || current;
  } else if (patch && Object.keys(patch).length) {
    current = await sbPatchOrder(f, current.order_key, patch) || current;
  }
  await adjustStock(f, current, -1);
  const codes = await ensureOrderCodes(f, current);
  if (current.delivery_status === "entregue") {
    return await sendConfirmationEmail(f, current, codes || []);
  }
  const result = await callDelivery(f, current, "entregar", codes || []);
  const attempts = Number(current.delivery_attempts || 0) + (result.configured ? 1 : 0);
  const deliveryPatch = result.ok
    ? { delivery_status: "entregue", delivered_at: new Date().toISOString(),
        delivery_attempts: attempts, delivery_error: null, status: "entregue" }
    : { delivery_status: result.configured ? "pendente" : "pendente_configuracao",
        delivery_attempts: attempts, delivery_error: result.error };
  current = await sbPatchOrder(f, current.order_key, deliveryPatch) || current;
  return await sendConfirmationEmail(f, current, codes || []);
}
/* Reembolso/chargeback: marca o pedido e revoga a entrega (mesmo
   contrato, idempotente). Se nunca entregou, ainda assim revoga por
   segurança quando o contrato está configurado. */
async function markRefundedAndRevoke(f, order, status, patch) {
  let current = await sbPatchOrder(f, order.order_key, Object.assign({
    status, refunded_at: new Date().toISOString()
  }, patch || {})) || order;
  await adjustStock(f, current, +1);
  const codes = await ensureOrderCodes(f, current).catch(() => []);
  await revokeOrderCodes(f, current.order_key);
  if (current.delivery_status === "revogada") return current;
  const result = await callDelivery(f, current, "revogar", codes || []);
  const deliveryPatch = result.ok
    ? { delivery_status: "revogada", revoked_at: new Date().toISOString(), delivery_error: null }
    : { delivery_status: result.configured ? "revogacao_pendente" : "pendente_configuracao",
        delivery_error: result.error };
  return await sbPatchOrder(f, current.order_key, deliveryPatch) || current;
}

/* ---------------- Stripe (sem SDK) ---------------- */
async function stripeApi(f, method, path, form, idempotencyKey) {
  const headers = {
    Authorization: "Bearer " + env("STRIPE_SECRET_KEY"),
    "Stripe-Version": STRIPE_API_VERSION
  };
  if (form) headers["Content-Type"] = "application/x-www-form-urlencoded";
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  const res = await f("https://api.stripe.com" + path, {
    method, headers, body: form ? form.toString() : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data.error && data.error.message) || ("Stripe HTTP " + res.status);
    const err = new Error("stripe: " + msg);
    err.stripeStatus = res.status;
    throw err;
  }
  return data;
}
function verifyStripeSignature(rawBody, header, secret, toleranceSec) {
  if (!header || !secret) return false;
  const parts = {};
  String(header).split(",").forEach((kv) => {
    const i = kv.indexOf("=");
    if (i > 0) (parts[kv.slice(0, i).trim()] = parts[kv.slice(0, i).trim()] || []).push(kv.slice(i + 1).trim());
  });
  const t = parts.t && parts.t[0];
  const sigs = parts.v1 || [];
  if (!t || !sigs.length) return false;
  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(t));
  if (!Number.isFinite(age) || age > (toleranceSec || 300)) return false;
  return String(secret).split(",").map((x) => x.trim()).filter(Boolean).some((sec) => {
    const expected = crypto.createHmac("sha256", sec)
      .update(t + "." + rawBody, "utf8").digest("hex");
    const expBuf = Buffer.from(expected, "utf8");
    return sigs.some((s) => {
      const b = Buffer.from(s, "utf8");
      return b.length === expBuf.length && crypto.timingSafeEqual(b, expBuf);
    });
  });
}

/* ---------------- PayPal (sem SDK) ---------------- */
function paypalApiBase() {
  return env("PAYPAL_ENV") === "sandbox"
    ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com";
}
async function paypalToken(f) {
  const basic = Buffer.from(env("PAYPAL_CLIENT_ID") + ":" + env("PAYPAL_CLIENT_SECRET")).toString("base64");
  const res = await f(paypalApiBase() + "/v1/oauth2/token", {
    method: "POST",
    headers: { Authorization: "Basic " + basic, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials"
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) throw new Error("paypal: oauth HTTP " + res.status);
  return data.access_token;
}
async function paypalApi(f, method, path, body, requestId) {
  const token = await paypalToken(f);
  const headers = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
  if (requestId) headers["PayPal-Request-Id"] = requestId;
  const res = await f(paypalApiBase() + path, {
    method, headers, body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error("paypal: " + path + " HTTP " + res.status +
      (data.name ? " " + data.name : ""));
    err.paypalStatus = res.status;
    err.paypalData = data;
    throw err;
  }
  return data;
}
/* Verificação oficial: PayPal confirma a assinatura do webhook. */
async function verifyPaypalWebhook(f, headers, event) {
  const webhookId = env("PAYPAL_WEBHOOK_ID");
  if (!webhookId) return false;
  const data = await paypalApi(f, "POST", "/v1/notifications/verify-webhook-signature", {
    auth_algo: headers["paypal-auth-algo"] || "",
    cert_url: headers["paypal-cert-url"] || "",
    transmission_id: headers["paypal-transmission-id"] || "",
    transmission_sig: headers["paypal-transmission-sig"] || "",
    transmission_time: headers["paypal-transmission-time"] || "",
    webhook_id: webhookId,
    webhook_event: event
  });
  return data.verification_status === "SUCCESS";
}

module.exports = {
  CURRENCY, STRIPE_API_VERSION, STRIPE_ENVS, PAYPAL_ENVS,
  env, fetchImpl, json, siteBase, readJsonBody, readRawBody,
  missingEnv, notConfigured, loadCatalog, loadLojaConfig,
  validateOrder, validateCustomer, validateCountryCurrency,
  cleanOrderKey, newOrderKey,
  sbBase, sbServiceHeaders, orderByKey, orderByRef, sbPatchOrder,
  createOrder, recordEvent, callDelivery, markPaidAndDeliver,
  markRefundedAndRevoke, adjustStock, ensureOrderCodes, sendConfirmationEmail, newRedeemCode, codeHash, stripeApi, verifyStripeSignature,
  paypalApiBase, paypalToken, paypalApi, verifyPaypalWebhook
};
