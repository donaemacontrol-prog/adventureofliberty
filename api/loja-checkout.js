/* AOL — checkout da Loja (função serverless da Vercel).
   POST { provider: "stripe"|"paypal", items: [{slug, qty}],
          customer: { nome, email, personagem, observacoes } }
   -> { ok: true, url } para redirecionar ao provedor, ou erro claro.

   Segurança: preço NUNCA vem do navegador. Os produtos são relidos de
   site_content (chave "loja") no Supabase e só entra no pedido item
   publicado, com preço definido e estoque suficiente. Rascunho,
   esgotado ou preço null = recusa (400), sem cobrar nada.

   Sem as variáveis do provedor escolhido, responde 501
   "pagamento não configurado" — nunca cobra, nunca finge sucesso:
   - Stripe (cartão + Pix Brasil): STRIPE_SECRET_KEY
   - PayPal: PAYPAL_CLIENT_ID + PAYPAL_CLIENT_SECRET
     (PAYPAL_ENV=sandbox|live, padrão live)
   Opcionais: SITE_URL (base dos retornos), SUPABASE_URL,
   SUPABASE_ANON_KEY (publishable), SUPABASE_SERVICE_ROLE_KEY
   (só para registrar o pedido em loja_orders, best-effort). */
"use strict";

const SUPABASE_URL_DEFAULT = "https://sporhpuwzllpdwtrashb.supabase.co";
const SUPABASE_ANON_DEFAULT = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";

function env(name) { return String(process.env[name] || "").trim(); }
function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}
function siteBase(req) {
  if (env("SITE_URL")) return env("SITE_URL").replace(/\/+$/, "");
  const host = req.headers["x-forwarded-host"] || req.headers.host || "www.adventureofliberty.com";
  const proto = req.headers["x-forwarded-proto"] || "https";
  return proto + "://" + host;
}

/* ---------- catálogo (fonte da verdade dos preços) ---------- */
async function loadCatalog(fetchImpl) {
  const url = env("SUPABASE_URL") || SUPABASE_URL_DEFAULT;
  const key = env("SUPABASE_ANON_KEY") || SUPABASE_ANON_DEFAULT;
  const res = await fetchImpl(url + "/rest/v1/site_content?select=data&key=eq.loja", {
    headers: { apikey: key, Authorization: "Bearer " + key }
  });
  if (!res.ok) throw new Error("catalogo_http_" + res.status);
  const rows = await res.json();
  const cfg = rows && rows[0] && rows[0].data;
  return cfg && Array.isArray(cfg.products) ? cfg.products : [];
}

/* Valida o pedido contra o catálogo. Retorna {lines, totalCents} ou
   {error, message} — rascunho/esgotado/sem preço nunca passa. */
function validateOrder(products, items) {
  if (!Array.isArray(items) || !items.length || items.length > 30) {
    return { error: "carrinho_vazio", message: "Seu carrinho está vazio." };
  }
  const bySlug = new Map(products.filter(p => p && p.slug).map(p => [String(p.slug), p]));
  const lines = [];
  let totalCents = 0;
  for (const item of items) {
    const slug = String((item && item.slug) || "");
    const qty = Math.floor(Number(item && item.qty));
    if (!slug || !Number.isFinite(qty) || qty < 1 || qty > 99) {
      return { error: "item_invalido", message: "Item inválido no carrinho." };
    }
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
    lines.push({ slug, name: String(p.name), qty, unit_cents: unit });
    totalCents += unit * qty;
  }
  return { lines, totalCents };
}

function validateCustomer(c) {
  const nome = String((c && c.nome) || "").trim().slice(0, 120);
  const email = String((c && c.email) || "").trim().slice(0, 160);
  if (!nome) return { error: "nome", message: "Informe seu nome completo." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "email", message: "Informe um e-mail válido." };
  return {
    nome, email,
    personagem: String((c && c.personagem) || "").trim().slice(0, 80),
    observacoes: String((c && c.observacoes) || "").trim().slice(0, 500)
  };
}

/* ---------- Stripe Checkout (cartão + Pix), sem SDK ---------- */
async function stripeCheckout(fetchImpl, req, order, customer) {
  const secret = env("STRIPE_SECRET_KEY");
  if (!secret) return null; // não configurado -> 501 no handler
  const base = siteBase(req);
  const form = new URLSearchParams();
  form.set("mode", "payment");
  form.set("payment_method_types[0]", "card");
  form.set("payment_method_types[1]", "pix"); // Pix: moeda BRL, conta Stripe BR
  form.set("customer_email", customer.email);
  form.set("success_url", base + "/loja?sucesso=1&session_id={CHECKOUT_SESSION_ID}");
  form.set("cancel_url", base + "/loja?cancelado=1");
  form.set("locale", "pt-BR");
  order.lines.forEach((l, i) => {
    form.set("line_items[" + i + "][quantity]", String(l.qty));
    form.set("line_items[" + i + "][price_data][currency]", "brl");
    form.set("line_items[" + i + "][price_data][unit_amount]", String(l.unit_cents));
    form.set("line_items[" + i + "][price_data][product_data][name]", l.name);
  });
  form.set("metadata[nome]", customer.nome);
  form.set("metadata[personagem]", customer.personagem);
  form.set("metadata[itens]", order.lines.map(l => l.slug + "x" + l.qty).join(",").slice(0, 500));
  const res = await fetchImpl("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + secret,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: form.toString()
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) {
    const msg = (data.error && data.error.message) || "Stripe HTTP " + res.status;
    throw new Error("stripe: " + msg);
  }
  return { url: data.url, providerRef: data.id || "" };
}

/* ---------- PayPal Orders v2, sem SDK ---------- */
async function paypalCheckout(fetchImpl, req, order, customer) {
  const clientId = env("PAYPAL_CLIENT_ID");
  const secret = env("PAYPAL_CLIENT_SECRET");
  if (!clientId || !secret) return null; // não configurado -> 501
  const api = env("PAYPAL_ENV") === "sandbox"
    ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com";
  const tokenRes = await fetchImpl(api + "/v1/oauth2/token", {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(clientId + ":" + secret).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: "grant_type=client_credentials"
  });
  const tokenData = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenData.access_token) throw new Error("paypal: oauth HTTP " + tokenRes.status);
  const base = siteBase(req);
  const total = (order.totalCents / 100).toFixed(2);
  const res = await fetchImpl(api + "/v2/checkout/orders", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + tokenData.access_token,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [{
        description: ("Loja AOL — " + order.lines.map(l => l.name + " x" + l.qty).join(", ")).slice(0, 127),
        custom_id: (customer.personagem || customer.email).slice(0, 127),
        amount: {
          currency_code: "BRL",
          value: total,
          breakdown: { item_total: { currency_code: "BRL", value: total } }
        },
        items: order.lines.map(l => ({
          name: l.name.slice(0, 127),
          quantity: String(l.qty),
          unit_amount: { currency_code: "BRL", value: (l.unit_cents / 100).toFixed(2) }
        }))
      }],
      application_context: {
        brand_name: "AOL — Adventure of Liberty",
        locale: "pt-BR",
        user_action: "PAY_NOW",
        return_url: base + "/loja?sucesso=1",
        cancel_url: base + "/loja?cancelado=1"
      }
    })
  });
  const data = await res.json().catch(() => ({}));
  const approve = Array.isArray(data.links) &&
    data.links.filter(l => l.rel === "approve" || l.rel === "payer-action")[0];
  if (!res.ok || !approve) throw new Error("paypal: order HTTP " + res.status);
  return { url: approve.href, providerRef: data.id || "" };
}

/* Registro do pedido (best-effort): só com service role e tabela
   loja_orders criada por supabase-setup-loja.sql. Falha aqui nunca
   bloqueia o pagamento. */
async function persistOrder(fetchImpl, provider, order, customer, providerRef) {
  const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!serviceKey) return;
  const url = env("SUPABASE_URL") || SUPABASE_URL_DEFAULT;
  await fetchImpl(url + "/rest/v1/loja_orders", {
    method: "POST",
    headers: {
      apikey: serviceKey, Authorization: "Bearer " + serviceKey,
      "Content-Type": "application/json", Prefer: "return=minimal"
    },
    body: JSON.stringify({
      provider, provider_ref: providerRef, status: "aguardando_pagamento",
      total_cents: order.totalCents, currency: "BRL",
      items: order.lines, customer
    })
  });
}

async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { ok: false, error: "metodo", message: "Método não permitido." });
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = null; } }
  if (!body || typeof body !== "object") {
    return json(res, 400, { ok: false, error: "corpo", message: "Pedido inválido." });
  }
  const provider = body.provider === "paypal" ? "paypal" : "stripe";
  const customer = validateCustomer(body.customer);
  if (customer.error) return json(res, 400, { ok: false, error: customer.error, message: customer.message });

  const fetchImpl = typeof fetch === "function" ? fetch : null;
  if (!fetchImpl) return json(res, 500, { ok: false, error: "runtime", message: "Servidor sem suporte a requisições externas." });

  let products;
  try {
    products = await loadCatalog(fetchImpl);
  } catch (e) {
    return json(res, 502, { ok: false, error: "catalogo", message: "Não foi possível confirmar os preços agora. Tente novamente em instantes." });
  }
  const order = validateOrder(products, body.items);
  if (order.error) return json(res, 400, { ok: false, error: order.error, message: order.message });

  try {
    const result = provider === "paypal"
      ? await paypalCheckout(fetchImpl, req, order, customer)
      : await stripeCheckout(fetchImpl, req, order, customer);
    if (!result) {
      return json(res, 501, {
        ok: false,
        error: "pagamento_nao_configurado",
        message: "Pagamento não configurado: a loja ainda não ligou " +
          (provider === "paypal" ? "o PayPal" : "o Pix/cartão (Stripe)") +
          ". Nenhum valor foi cobrado. Fale com a equipe pelo Discord ou pela página de Suporte."
      });
    }
    try { await persistOrder(fetchImpl, provider, order, customer, result.providerRef); } catch (e) {}
    return json(res, 200, { ok: true, url: result.url });
  } catch (e) {
    console.error("[loja-checkout] " + String(e && e.message).slice(0, 200));
    return json(res, 502, { ok: false, error: "provedor", message: "O provedor de pagamento recusou a criação do pedido. Nenhum valor foi cobrado; tente novamente." });
  }
}

module.exports = handler;
module.exports.validateOrder = validateOrder;
module.exports.validateCustomer = validateCustomer;
