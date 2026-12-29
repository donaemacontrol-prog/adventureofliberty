/* AOL — checkout da Loja EMBUTIDO no site (sem redirect para página
   hospedada, sem SDK pesado no servidor).

   POST { provider:"stripe"|"paypal", items:[{slug,qty}],
          customer:{nome,email,personagem,observacoes},
          country:"BR"|..., currency:"BRL", idempotency_key }
   Stripe -> { ok, provider:"stripe", order_key, client_secret,
               publishable_key, payment_methods:["card","pix"|"card"] }
             O front monta o Embedded Checkout (Stripe.js v3) na
             própria /loja. Pix só com country=BR e currency=BRL;
             outro país = só cartão internacional (cobrado em BRL).
   PayPal -> { ok, provider:"paypal", order_key, order_id, client_id,
               currency:"BRL" }  O front monta os botões PayPal na
             /loja e, na aprovação, chama /api/loja-paypal-capture
             (capture verificado no servidor; nunca confia no front).
   Sem as envs do provedor: 501 com os NOMES das variáveis que faltam
   (ver LOJA-PAGAMENTOS.md). Nunca cobra, nunca finge sucesso.
   Preço sempre relido do catálogo no servidor; pedido idempotente
   por idempotency_key (retry devolve a mesma sessão/ordem). */
"use strict";

const L = require("./_loja");
const crypto = require("crypto");

/* Só compra logado (Kaue 29/12): sem sessão válida, 401 e nada é
   cobrado/criado. A sessão vive no servidor do amigo (cookie HttpOnly
   em contas.*): a página prova em POST /conta/dados e manda
   sessao{login,personagem}. Se o cookie vier nesta requisição, ele é
   conferido direto em contas.*; se LOJA_SESSAO_SECRET estiver definido
   (token HMAC emitido pelo servidor de contas, mesmo formato da
   votação), só token assinado válido passa. */
function sessaoValida(req, body) {
  const secret = String(process.env.LOJA_SESSAO_SECRET || "").trim();
  const sessao = body && typeof body.sessao === "object" ? body.sessao : {};
  const token = String(sessao.token || "").trim();
  if (secret) {
    const parts = token.split(".");
    if (parts.length !== 2) return false;
    const expected = crypto.createHmac("sha256", secret).update(parts[0]).digest();
    let given;
    try { given = Buffer.from(parts[1], "base64url"); } catch (e) { return false; }
    if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return false;
    try {
      const data = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
      return !!(data && String(data.login || "").trim() && Number(data.exp) > Date.now());
    } catch (e) { return false; }
  }
  return !!(String(sessao.login || "").trim() && String(sessao.personagem || sessao.login || "").trim());
}

async function stripeEmbedded(f, req, orderRow, lines, customer, geo) {
  const form = new URLSearchParams();
  form.set("mode", "payment");
  form.set("ui_mode", "embedded");
  form.set("payment_method_types[0]", "card");
  if (geo.pix) form.set("payment_method_types[1]", "pix"); // só BR + BRL
  form.set("customer_email", customer.email);
  form.set("payment_intent_data[receipt_email]", customer.email);
  form.set("client_reference_id", orderRow.order_key);
  form.set("return_url", L.siteBase(req) +
    "/loja?retorno=1&pedido=" + encodeURIComponent(orderRow.order_key) +
    "&session_id={CHECKOUT_SESSION_ID}");
  form.set("locale", geo.country === "BR" ? "pt-BR" : "auto");
  lines.forEach((l, i) => {
    form.set("line_items[" + i + "][quantity]", String(l.qty));
    /* Preço sincronizado no Stripe (admin) só é usado se o valor
       gravado bate com o preço atual do catálogo; senão price_data
       com o preço do servidor — nunca cobra valor velho. */
    if (l.stripe_price_id && l.stripe_price_cents === l.unit_cents) {
      form.set("line_items[" + i + "][price]", l.stripe_price_id);
    } else {
      form.set("line_items[" + i + "][price_data][currency]", "brl");
      form.set("line_items[" + i + "][price_data][unit_amount]", String(l.unit_cents));
      form.set("line_items[" + i + "][price_data][product_data][name]", l.name);
      form.set("line_items[" + i + "][price_data][product_data][metadata][slug]", l.slug);
    }
  });
  form.set("metadata[order_key]", orderRow.order_key);
  form.set("metadata[personagem]", customer.personagem);
  form.set("metadata[pais]", geo.country);
  form.set("payment_intent_data[metadata][order_key]", orderRow.order_key);
  form.set("payment_intent_data[metadata][personagem]", customer.personagem);
  const session = await L.stripeApi(f, "POST", "/v1/checkout/sessions", form,
    "loja-session-" + orderRow.order_key);
  if (!session.client_secret) throw new Error("stripe: sessão sem client_secret");
  return session;
}

async function paypalOrder(f, orderRow, lines, customer) {
  const total = (orderRow.total_cents / 100).toFixed(2);
  const data = await L.paypalApi(f, "POST", "/v2/checkout/orders", {
    intent: "CAPTURE",
    purchase_units: [{
      reference_id: orderRow.order_key,
      custom_id: orderRow.order_key,
      description: ("Loja AOL — " + lines.map((l) => l.name + " x" + l.qty).join(", ")).slice(0, 127),
      amount: {
        currency_code: "BRL", value: total,
        breakdown: { item_total: { currency_code: "BRL", value: total } }
      },
      items: lines.map((l) => ({
        name: l.name.slice(0, 127), quantity: String(l.qty),
        unit_amount: { currency_code: "BRL", value: (l.unit_cents / 100).toFixed(2) }
      }))
    }],
    application_context: {
      brand_name: "AOL — Adventure of Liberty",
      locale: "pt-BR", user_action: "PAY_NOW", shipping_preference: "NO_SHIPPING"
    }
  }, "loja-order-" + orderRow.order_key);
  if (!data.id) throw new Error("paypal: ordem sem id");
  return data;
}

async function handler(req, res) {
  if (req.method !== "POST") return L.json(res, 405, { ok: false, error: "metodo", message: "Método não permitido." });
  const body = await L.readJsonBody(req);
  if (!body || typeof body !== "object") {
    return L.json(res, 400, { ok: false, error: "corpo", message: "Pedido inválido." });
  }
  if (!sessaoValida(req, body)) {
    return L.json(res, 401, { ok: false, error: "login_necessario",
      message: "Para finalizar a compra, entre na sua conta — ou crie uma. Nenhum valor foi cobrado." });
  }
  const provider = body.provider === "paypal" ? "paypal" : "stripe";
  /* 501 antes de qualquer outra coisa: sem env, prova limpa de que
     nada é cobrado e o que falta ligar (só nomes, nunca valores). */
  const missing = L.missingEnv(provider === "paypal" ? L.PAYPAL_ENVS : L.STRIPE_ENVS);
  if (missing.length) {
    return L.notConfigured(res, provider === "paypal" ? "o PayPal" : "o Pix/cartão (Stripe)", missing);
  }
  const customer = L.validateCustomer(body.customer);
  if (customer.error) return L.json(res, 400, { ok: false, error: customer.error, message: customer.message });
  const geo = L.validateCountryCurrency(body);
  if (geo.error) return L.json(res, 400, { ok: false, error: geo.error, message: geo.message });

  const f = L.fetchImpl();
  if (!f) return L.json(res, 500, { ok: false, error: "runtime", message: "Servidor sem suporte a requisições externas." });

  let products;
  try { products = await L.loadCatalog(f); }
  catch (e) {
    return L.json(res, 502, { ok: false, error: "catalogo", message: "Não foi possível confirmar os preços agora. Tente novamente em instantes." });
  }
  const order = L.validateOrder(products, body.items);
  if (order.error) return L.json(res, 400, { ok: false, error: order.error, message: order.message });

  const orderKey = L.cleanOrderKey(body.idempotency_key) || L.newOrderKey();
  try {
    const { order: row, existed } = await L.createOrder(f, {
      order_key: orderKey, provider, provider_ref: null,
      status: "aguardando_pagamento", delivery_status: "nao_entregue",
      total_cents: order.totalCents, currency: L.CURRENCY,
      country: geo.country, items: order.lines, customer
    });
    if (existed) {
      /* Retry com a mesma chave: mesmo pedido, mesma sessão/ordem. */
      if (row.provider !== provider || row.total_cents !== order.totalCents) {
        return L.json(res, 409, { ok: false, error: "idempotencia_conflito",
          message: "Este pedido já foi criado com outros dados. Recarregue a página e tente de novo." });
      }
      if (["pago", "entregue"].includes(row.status)) {
        return L.json(res, 200, { ok: true, provider, order_key: orderKey, status: row.status, ja_pago: true });
      }
      if (["reembolsado", "reembolso_parcial", "chargeback", "cancelado", "falhou"].includes(row.status)) {
        return L.json(res, 409, { ok: false, error: "pedido_encerrado",
          message: "Este pedido já foi encerrado. Inicie uma nova compra." });
      }
      if (provider === "stripe" && row.provider_ref) {
        const session = await L.stripeApi(f, "GET",
          "/v1/checkout/sessions/" + encodeURIComponent(row.provider_ref));
        if (session.status === "open" && session.client_secret) {
          return L.json(res, 200, stripeReply(orderKey, session, geo));
        }
        return L.json(res, 409, { ok: false, error: "sessao_encerrada",
          message: "A sessão de pagamento expirou. Inicie uma nova compra." });
      }
      if (provider === "paypal" && row.provider_ref) {
        return L.json(res, 200, paypalReply(orderKey, row.provider_ref));
      }
      /* Pedido criado mas provedor ainda não respondeu: segue e cria
         a sessão/ordem agora (Idempotency-Key do provedor protege). */
    }

    if (provider === "stripe") {
      const session = await stripeEmbedded(f, req, row, order.lines, customer, geo);
      await L.sbPatchOrder(f, orderKey, { provider_ref: session.id });
      return L.json(res, 200, stripeReply(orderKey, session, geo));
    }
    const pp = await paypalOrder(f, row, order.lines, customer);
    await L.sbPatchOrder(f, orderKey, { provider_ref: pp.id });
    return L.json(res, 200, paypalReply(orderKey, pp.id));
  } catch (e) {
    console.error("[loja-checkout] " + String(e && e.message).slice(0, 200));
    return L.json(res, 502, { ok: false, error: "provedor",
      message: "O provedor de pagamento recusou a criação do pedido. Nenhum valor foi cobrado; tente novamente." });
  }
}
function stripeReply(orderKey, session, geo) {
  return {
    ok: true, provider: "stripe", order_key: orderKey,
    client_secret: session.client_secret,
    publishable_key: L.env("STRIPE_PUBLISHABLE_KEY"),
    payment_methods: geo.pix ? ["card", "pix"] : ["card"],
    currency: L.CURRENCY
  };
}
function paypalReply(orderKey, orderId) {
  return {
    ok: true, provider: "paypal", order_key: orderKey, order_id: orderId,
    client_id: L.env("PAYPAL_CLIENT_ID"), currency: L.CURRENCY,
    env: L.env("PAYPAL_ENV") === "sandbox" ? "sandbox" : "live"
  };
}

module.exports = handler;
module.exports.validateOrder = L.validateOrder;
module.exports.validateCustomer = L.validateCustomer;
module.exports.validateCountryCurrency = L.validateCountryCurrency;
