/* Testes da Loja AOL com mocks — NENHUMA rede, NENHUMA cobrança.
   Rodar: node --test tests/loja-pagamentos.test.js
   Cobre: 501 sem env, Pix só BR/BRL, cartão internacional, pedido
   idempotente, assinatura do webhook Stripe, capture PayPal,
   reembolso revogando entrega e sync admin -> Stripe. */
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const crypto = require("crypto");

const checkout = require("../api/_loja-checkout");
const capture = require("../api/_loja-paypal-capture");
const webhookStripe = require("../api/_loja-webhook-stripe");
const webhookPaypal = require("../api/_loja-webhook-paypal");
const adminSync = require("../api/_loja-admin-sync");
const pedido = require("../api/_loja-pedido");

/* ---------- estado mock ---------- */
let orders, events, deliveries, stripeForms, paypalOrders, stripeCatalog;
const PRODUCTS = [
  { slug: "pacote", name: "Pacote", status: "publicado", price_cents: 4990, stock: null },
  { slug: "rascunho", name: "Rascunho", status: "rascunho", price_cents: 1000, stock: null }
];
function reset() {
  orders = []; events = []; deliveries = []; stripeForms = [];
  paypalOrders = new Map(); stripeCatalog = { products: [], prices: [] };
}
function resp(status, body) {
  return { ok: status >= 200 && status < 300, status,
    json: async () => body, text: async () => JSON.stringify(body) };
}
function mockFetch(url, opts) {
  opts = opts || {};
  const u = new URL(url);
  const method = opts.method || "GET";
  if (u.hostname.endsWith("supabase.co")) {
    if (u.pathname.endsWith("/site_content")) return resp(200, [{ data: { products: PRODUCTS } }]);
    if (u.pathname.endsWith("/auth/v1/user")) return resp(200, { id: "admin-1" });
    if (u.pathname.endsWith("/admin_permissions")) return resp(200, [{ role: "admin" }]);
    if (u.pathname.endsWith("/loja_orders")) {
      if (method === "POST") {
        const row = JSON.parse(opts.body);
        if (orders.some((o) => o.order_key === row.order_key)) return resp(409, {});
        const saved = Object.assign({ id: "id-" + orders.length, delivery_attempts: 0 }, row);
        orders.push(saved); return resp(201, [saved]);
      }
      if (method === "PATCH") {
        const key = u.searchParams.get("order_key").replace("eq.", "");
        const o = orders.find((x) => x.order_key === key);
        Object.assign(o, JSON.parse(opts.body)); return resp(200, [o]);
      }
      let rows = orders.slice();
      for (const [k, v] of u.searchParams) {
        if (["select", "limit"].includes(k)) continue;
        const val = v.replace(/^eq\./, "");
        rows = rows.filter((o) => String(o[k]) === val);
      }
      return resp(200, rows);
    }
    if (u.pathname.endsWith("/loja_events")) {
      const row = JSON.parse(opts.body);
      if (events.some((e) => e.provider === row.provider && e.event_id === row.event_id)) return resp(409, {});
      events.push(row); return resp(201, {});
    }
  }
  if (u.hostname === "api.stripe.com") {
    if (u.pathname === "/v1/checkout/sessions" && method === "POST") {
      const form = new URLSearchParams(opts.body);
      stripeForms.push(form);
      return resp(200, { id: "cs_test_" + stripeForms.length, status: "open",
        client_secret: "cs_secret_" + stripeForms.length });
    }
    if (u.pathname.startsWith("/v1/checkout/sessions/")) {
      return resp(200, { id: u.pathname.split("/").pop(), status: "open", client_secret: "cs_secret_1" });
    }
    if (u.pathname === "/v1/products" && method === "POST") {
      const form = new URLSearchParams(opts.body);
      const p = { id: "prod_" + (stripeCatalog.products.length + 1), name: form.get("name") };
      stripeCatalog.products.push(p); return resp(200, p);
    }
    if (u.pathname.startsWith("/v1/products/")) return resp(200, { id: u.pathname.split("/").pop() });
    if (u.pathname === "/v1/prices" && method === "POST") {
      const form = new URLSearchParams(opts.body);
      const price = { id: "price_" + (stripeCatalog.prices.length + 1),
        unit_amount: Number(form.get("unit_amount")), currency: "brl",
        product: form.get("product"), active: true };
      stripeCatalog.prices.push(price); return resp(200, price);
    }
    if (u.pathname.startsWith("/v1/prices/")) {
      const price = stripeCatalog.prices.find((x) => x.id === u.pathname.split("/").pop());
      return price ? resp(200, price) : resp(404, { error: { message: "no" } });
    }
  }
  if (u.hostname.includes("paypal.com")) {
    if (u.pathname === "/v1/oauth2/token") return resp(200, { access_token: "tok" });
    if (u.pathname === "/v1/notifications/verify-webhook-signature") {
      return resp(200, { verification_status: "SUCCESS" });
    }
    if (u.pathname === "/v2/checkout/orders" && method === "POST") {
      const body = JSON.parse(opts.body);
      const id = "PPORDER" + (paypalOrders.size + 1);
      paypalOrders.set(id, body); return resp(201, { id, status: "CREATED" });
    }
    const cap = u.pathname.match(/^\/v2\/checkout\/orders\/(.+)\/capture$/);
    if (cap) {
      const body = paypalOrders.get(cap[1]);
      const pu = body.purchase_units[0];
      return resp(201, { id: cap[1], status: "COMPLETED", purchase_units: [{
        custom_id: pu.custom_id, reference_id: pu.reference_id,
        payments: { captures: [{ id: "CAP1", status: "COMPLETED",
          amount: { currency_code: "BRL", value: pu.amount.value } }] }
      }] });
    }
  }
  if (u.hostname === "entrega.test") {
    deliveries.push(JSON.parse(opts.body));
    assert.strictEqual(opts.headers.Authorization, "Bearer entrega-key-teste");
    return resp(200, { ok: true });
  }
  throw new Error("fetch não mockado: " + method + " " + url);
}
global.fetch = async (url, opts) => mockFetch(String(url), opts);

function call(handler, req) {
  return new Promise((resolve) => {
    const res = { statusCode: 0, headers: {}, setHeader(k, v) { this.headers[k] = v; },
      end(body) { resolve({ status: this.statusCode, body: JSON.parse(body || "{}") }); } };
    handler(Object.assign({ headers: { host: "www.adventureofliberty.com" } }, req), res);
  });
}
const CUSTOMER = { nome: "Teste", email: "t@teste.com", personagem: "Heroi", observacoes: "" };
const ALL_ENVS = ["STRIPE_SECRET_KEY", "STRIPE_PUBLISHABLE_KEY", "STRIPE_WEBHOOK_SECRET",
  "PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET", "PAYPAL_WEBHOOK_ID", "PAYPAL_ENV",
  "SUPABASE_SERVICE_ROLE_KEY", "LOJA_ENTREGA_URL", "LOJA_ENTREGA_KEY"];
function setEnvs(on) {
  for (const k of ALL_ENVS) delete process.env[k];
  if (!on) return;
  process.env.STRIPE_SECRET_KEY = "sk_test_mock";
  process.env.STRIPE_PUBLISHABLE_KEY = "pk_test_mock";
  process.env.STRIPE_WEBHOOK_SECRET = "whsec_mock";
  process.env.PAYPAL_CLIENT_ID = "pp-client-mock";
  process.env.PAYPAL_CLIENT_SECRET = "pp-secret-mock";
  process.env.PAYPAL_WEBHOOK_ID = "pp-webhook-mock";
  process.env.PAYPAL_ENV = "sandbox";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "service-mock";
  process.env.LOJA_ENTREGA_URL = "https://entrega.test/hook";
  process.env.LOJA_ENTREGA_KEY = "entrega-key-teste";
}
function stripeEvent(type, object, id) {
  const raw = JSON.stringify({ id: id || "evt_1", type, data: { object } });
  const t = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac("sha256", "whsec_mock").update(t + "." + raw).digest("hex");
  return { raw, header: "t=" + t + ",v1=" + sig };
}

test("sem env: todas as APIs respondem 501 sem cobrar", async () => {
  reset(); setEnvs(false);
  const body = { provider: "stripe", items: [{ slug: "pacote", qty: 1 }], customer: CUSTOMER, country: "BR" };
  for (const [h, req] of [
    [checkout, { method: "POST", body }],
    [checkout, { method: "POST", body: Object.assign({}, body, { provider: "paypal" }) }],
    [capture, { method: "POST", body: { order_id: "PPORDER1" } }],
    [webhookStripe, { method: "POST", body: "{}" }],
    [webhookPaypal, { method: "POST", body: "{}" }],
    [adminSync, { method: "POST", body: {} }],
    [pedido, { method: "GET", url: "/api/loja-pedido?pedido=aol_1234567890abcdef" }]
  ]) {
    const r = await call(h, req);
    assert.strictEqual(r.status, 501, JSON.stringify(r));
    assert.ok(Array.isArray(r.body.missing_env) && r.body.missing_env.length);
  }
  assert.strictEqual(orders.length, 0);
});

test("Stripe embutido: Pix só BR/BRL, fora só cartão, idempotente", async () => {
  reset(); setEnvs(true);
  const base = { provider: "stripe", items: [{ slug: "pacote", qty: 2 }],
    customer: CUSTOMER, idempotency_key: "aol_teste_br_123456" };
  const br = await call(checkout, { method: "POST", body: Object.assign({}, base, { country: "BR", currency: "BRL" }) });
  assert.strictEqual(br.status, 200, JSON.stringify(br));
  assert.deepStrictEqual(br.body.payment_methods, ["card", "pix"]);
  assert.ok(br.body.client_secret && br.body.publishable_key === "pk_test_mock");
  assert.strictEqual(stripeForms[0].get("ui_mode"), "embedded");
  assert.strictEqual(stripeForms[0].get("payment_method_types[1]"), "pix");
  assert.strictEqual(stripeForms[0].get("line_items[0][price_data][unit_amount]"), "4990");

  const retry = await call(checkout, { method: "POST", body: Object.assign({}, base, { country: "BR", currency: "BRL" }) });
  assert.strictEqual(retry.status, 200);
  assert.strictEqual(orders.length, 1, "retry não cria segundo pedido");
  assert.strictEqual(stripeForms.length, 1, "retry não cria segunda sessão");

  const us = await call(checkout, { method: "POST", body: Object.assign({}, base,
    { country: "US", currency: "BRL", idempotency_key: "aol_teste_us_123456" }) });
  assert.strictEqual(us.status, 200);
  assert.deepStrictEqual(us.body.payment_methods, ["card"]);
  assert.strictEqual(stripeForms[1].get("payment_method_types[1]"), null, "sem Pix fora do Brasil");

  const usd = await call(checkout, { method: "POST", body: Object.assign({}, base,
    { country: "US", currency: "USD", idempotency_key: "aol_teste_usd_12345" }) });
  assert.strictEqual(usd.status, 400);

  const draft = await call(checkout, { method: "POST", body: Object.assign({}, base,
    { country: "BR", items: [{ slug: "rascunho", qty: 1 }], idempotency_key: "aol_teste_rasc_1234" }) });
  assert.strictEqual(draft.status, 400);
});

test("webhook Stripe: assinatura, entrega idempotente, reembolso revoga", async () => {
  reset(); setEnvs(true);
  const created = await call(checkout, { method: "POST", body: {
    provider: "stripe", country: "BR", currency: "BRL",
    items: [{ slug: "pacote", qty: 1 }], customer: CUSTOMER,
    idempotency_key: "aol_teste_wh_123456" } });
  assert.strictEqual(created.status, 200);

  const bad = stripeEvent("checkout.session.completed", {});
  const badRes = await call(webhookStripe, { method: "POST", body: bad.raw,
    headers: { "stripe-signature": "t=1,v1=deadbeef" } });
  assert.strictEqual(badRes.status, 400);
  assert.strictEqual(deliveries.length, 0);

  const paidObj = { id: "cs_test_1", payment_status: "paid", amount_total: 4990,
    payment_intent: "pi_1", metadata: { order_key: "aol_teste_wh_123456" } };
  const ev = stripeEvent("checkout.session.completed", paidObj, "evt_pago");
  const ok = await call(webhookStripe, { method: "POST", body: ev.raw,
    headers: { "stripe-signature": ev.header } });
  assert.strictEqual(ok.status, 200, JSON.stringify(ok));
  assert.strictEqual(orders[0].status, "entregue");
  assert.strictEqual(deliveries.length, 1);
  assert.strictEqual(deliveries[0].acao, "entregar");
  assert.strictEqual(deliveries[0].personagem, "Heroi");

  const dup = await call(webhookStripe, { method: "POST", body: ev.raw,
    headers: { "stripe-signature": ev.header } });
  assert.strictEqual(dup.status, 200);
  assert.strictEqual(deliveries.length, 1, "webhook duplicado não entrega de novo");

  const refund = stripeEvent("charge.refunded",
    { id: "ch_1", amount: 4990, amount_refunded: 4990, payment_intent: "pi_1",
      metadata: { order_key: "aol_teste_wh_123456" } }, "evt_refund");
  const rr = await call(webhookStripe, { method: "POST", body: refund.raw,
    headers: { "stripe-signature": refund.header } });
  assert.strictEqual(rr.status, 200);
  assert.strictEqual(orders[0].status, "reembolsado");
  assert.strictEqual(orders[0].delivery_status, "revogada");
  assert.strictEqual(deliveries[1].acao, "revogar");
});

test("PayPal: ordem embutida + capture verificado + idempotente", async () => {
  reset(); setEnvs(true);
  const created = await call(checkout, { method: "POST", body: {
    provider: "paypal", country: "US", currency: "BRL",
    items: [{ slug: "pacote", qty: 1 }], customer: CUSTOMER,
    idempotency_key: "aol_teste_pp_123456" } });
  assert.strictEqual(created.status, 200, JSON.stringify(created));
  assert.ok(created.body.order_id && created.body.client_id === "pp-client-mock");

  const cap = await call(capture, { method: "POST", body: { order_id: created.body.order_id } });
  assert.strictEqual(cap.status, 200, JSON.stringify(cap));
  assert.strictEqual(orders[0].status, "entregue");
  assert.strictEqual(deliveries.length, 1);

  const again = await call(capture, { method: "POST", body: { order_id: created.body.order_id } });
  assert.strictEqual(again.status, 200);
  assert.strictEqual(again.body.ja_pago, true);
  assert.strictEqual(deliveries.length, 1, "capture repetido não entrega de novo");

  const wh = await call(webhookPaypal, { method: "POST",
    headers: { "paypal-transmission-id": "x", "paypal-auth-algo": "SHA256withRSA",
      "paypal-cert-url": "https://api.paypal.com/cert", "paypal-transmission-sig": "s",
      "paypal-transmission-time": new Date().toISOString() },
    body: JSON.stringify({ id: "WH-1", event_type: "PAYMENT.CAPTURE.REFUNDED",
      resource: { id: "CAP1", custom_id: "aol_teste_pp_123456" } }) });
  assert.strictEqual(wh.status, 200, JSON.stringify(wh));
  assert.strictEqual(orders[0].status, "reembolsado");
  assert.strictEqual(deliveries[1].acao, "revogar");
});

test("admin sync: cria Product/Price no Stripe só com preço", async () => {
  reset(); setEnvs(true);
  const r = await call(adminSync, { method: "POST", body: {},
    headers: { authorization: "Bearer sessao-admin" } });
  assert.strictEqual(r.status, 200, JSON.stringify(r));
  assert.ok(r.body.synced.pacote.stripe_product_id);
  assert.strictEqual(r.body.synced.pacote.stripe_price_cents, 4990);
  assert.strictEqual(r.body.synced.rascunho.stripe_price_cents, 1000);
  const noAuth = await call(adminSync, { method: "POST", body: {}, headers: {} });
  assert.strictEqual(noAuth.status, 403);
});

test("sem contrato de entrega: pago fica pendente_configuracao, sem fingir", async () => {
  reset(); setEnvs(true);
  delete process.env.LOJA_ENTREGA_URL; delete process.env.LOJA_ENTREGA_KEY;
  await call(checkout, { method: "POST", body: {
    provider: "stripe", country: "BR", currency: "BRL",
    items: [{ slug: "pacote", qty: 1 }], customer: CUSTOMER,
    idempotency_key: "aol_teste_sem_12345" } });
  const ev = stripeEvent("checkout.session.completed",
    { id: "cs_test_1", payment_status: "paid", amount_total: 4990,
      payment_intent: "pi_9", metadata: { order_key: "aol_teste_sem_12345" } }, "evt_sem");
  const ok = await call(webhookStripe, { method: "POST", body: ev.raw,
    headers: { "stripe-signature": ev.header } });
  assert.strictEqual(ok.status, 200);
  assert.strictEqual(orders[0].status, "pago");
  assert.strictEqual(orders[0].delivery_status, "pendente_configuracao");
  assert.strictEqual(deliveries.length, 0);
});
