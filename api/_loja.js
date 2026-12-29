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
  if (!res.ok && (patch.payment_method !== undefined || patch.refunded_cents !== undefined)) {
    const clean = Object.assign({}, patch);
    delete clean.payment_method; delete clean.refunded_cents;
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
async function callDelivery(f, order, acao) {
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
        provider_ref: order.provider_ref || ""
      })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok !== false) return { configured: true, ok: true };
    return { configured: true, ok: false, error: "entrega_http_" + res.status };
  } catch (e) {
    return { configured: true, ok: false, error: "entrega_rede" };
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
  if (current.delivery_status === "entregue") return current;
  const result = await callDelivery(f, current, "entregar");
  const attempts = Number(current.delivery_attempts || 0) + (result.configured ? 1 : 0);
  const deliveryPatch = result.ok
    ? { delivery_status: "entregue", delivered_at: new Date().toISOString(),
        delivery_attempts: attempts, delivery_error: null, status: "entregue" }
    : { delivery_status: result.configured ? "pendente" : "pendente_configuracao",
        delivery_attempts: attempts, delivery_error: result.error };
  return await sbPatchOrder(f, current.order_key, deliveryPatch) || current;
}
/* Reembolso/chargeback: marca o pedido e revoga a entrega (mesmo
   contrato, idempotente). Se nunca entregou, ainda assim revoga por
   segurança quando o contrato está configurado. */
async function markRefundedAndRevoke(f, order, status, patch) {
  let current = await sbPatchOrder(f, order.order_key, Object.assign({
    status, refunded_at: new Date().toISOString()
  }, patch || {})) || order;
  if (current.delivery_status === "revogada") return current;
  const result = await callDelivery(f, current, "revogar");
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
  const expected = crypto.createHmac("sha256", secret)
    .update(t + "." + rawBody, "utf8").digest("hex");
  const expBuf = Buffer.from(expected, "utf8");
  return sigs.some((s) => {
    const b = Buffer.from(s, "utf8");
    return b.length === expBuf.length && crypto.timingSafeEqual(b, expBuf);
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
  markRefundedAndRevoke, stripeApi, verifyStripeSignature,
  paypalApiBase, paypalToken, paypalApi, verifyPaypalWebhook
};
