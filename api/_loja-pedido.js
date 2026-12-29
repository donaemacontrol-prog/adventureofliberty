/* AOL — estado público mínimo de um pedido (página de retorno).
   GET /api/loja-pedido?pedido=<order_key>
   -> { ok, status, delivery_status, provider, total_cents }
   Sem dado pessoal. A /loja usa isto depois do retorno do Stripe
   (Pix pode demorar) em vez de confiar no "?sucesso=1": só mostra
   "pagamento confirmado" quando o servidor confirma. Se o pedido
   está pago e a entrega está pendente, tenta entregar de novo
   (idempotente) — cobre webhook perdido/entrega fora do ar.
   Sem SUPABASE_SERVICE_ROLE_KEY: 501. */
"use strict";

const L = require("./_loja");

async function handler(req, res) {
  if (req.method !== "GET") return L.json(res, 405, { ok: false, error: "metodo" });
  const missing = L.missingEnv(["SUPABASE_SERVICE_ROLE_KEY"]);
  if (missing.length) return L.notConfigured(res, "a consulta de pedidos", missing);
  const url = new URL(req.url || "/", "https://www.adventureofliberty.com");
  const key = L.cleanOrderKey(url.searchParams.get("pedido"));
  if (!key) return L.json(res, 400, { ok: false, error: "pedido", message: "Pedido inválido." });
  const f = L.fetchImpl();
  try {
    let order = await L.orderByKey(f, key);
    if (!order) return L.json(res, 404, { ok: false, error: "pedido", message: "Pedido não encontrado." });
    /* Reconciliação: webhook pode falhar/atrasar (assinatura, rede).
       Consulta a sessão direto na Stripe com a chave secreta: se está
       paga e o valor bate, conclui pago/entrega/e-mail/estoque aqui. */
    if (order.provider === "stripe" && order.status === "aguardando_pagamento" &&
        order.provider_ref && String(order.provider_ref).startsWith("cs_") &&
        L.env("STRIPE_SECRET_KEY")) {
      try {
        const session = await L.stripeApi(f, "GET",
          "/v1/checkout/sessions/" + encodeURIComponent(order.provider_ref) +
          "?expand[]=payment_intent.latest_charge");
        if (session.payment_status === "paid" &&
            Number(session.amount_total) === order.total_cents) {
          const pi = session.payment_intent || {};
          const type = pi.latest_charge && pi.latest_charge.payment_method_details &&
            pi.latest_charge.payment_method_details.type;
          order = await L.markPaidAndDeliver(f, order, {
            payment_intent_id: pi.id || null,
            payment_method: type || null
          });
        } else if (session.status === "expired") {
          order = await L.sbPatchOrder(f, order.order_key, { status: "cancelado" }) || order;
        }
      } catch (e) {
        console.error("[loja-pedido] reconciliação Stripe: " + String(e.message).slice(0, 160));
      }
    }
    if (["pago", "entregue"].includes(order.status) &&
        order.delivery_status !== "entregue") {
      order = await L.markPaidAndDeliver(f, order, {});
    }
    return L.json(res, 200, {
      ok: true, order_key: order.order_key, provider: order.provider,
      status: order.status, delivery_status: order.delivery_status,
      total_cents: order.total_cents, currency: order.currency || "BRL"
    });
  } catch (e) {
    console.error("[loja-pedido] " + String(e && e.message).slice(0, 200));
    return L.json(res, 502, { ok: false, error: "consulta",
      message: "Não foi possível consultar o pedido agora." });
  }
}

module.exports = handler;
