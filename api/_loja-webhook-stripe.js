/* AOL — webhook do Stripe (fonte da verdade do pagamento).
   URL p/ cadastrar no Dashboard Stripe:
     https://www.adventureofliberty.com/api/loja-webhook-stripe
   Eventos: checkout.session.completed,
     checkout.session.async_payment_succeeded,
     checkout.session.async_payment_failed,
     checkout.session.expired, payment_intent.payment_failed,
     charge.refunded, charge.dispute.created, charge.dispute.closed
   Assinatura verificada com STRIPE_WEBHOOK_SECRET sobre o corpo CRU
   (bodyParser desligado). Sem a env: 501. Assinatura inválida: 400.
   Evento duplicado: idempotente (loja_events + estados guardados);
   ainda assim tenta concluir entrega pendente.
   Pago -> entrega no servidor do amigo. Reembolso/chargeback ->
   marca o pedido e revoga a entrega. Ver LOJA-PAGAMENTOS.md. */
"use strict";

const L = require("./_loja");

async function findOrder(f, obj) {
  const key = obj && obj.metadata && obj.metadata.order_key;
  if (key) { const o = await L.orderByKey(f, key); if (o) return o; }
  if (obj && obj.id && String(obj.id).startsWith("cs_")) {
    const o = await L.orderByRef(f, "stripe", obj.id); if (o) return o;
  }
  const pi = obj && (obj.payment_intent || (String(obj.id || "").startsWith("pi_") ? obj.id : null));
  if (pi) {
    const rows = await fetchOrdersByPaymentIntent(f, pi);
    if (rows) return rows;
  }
  return null;
}
async function fetchOrdersByPaymentIntent(f, pi) {
  const res = await f(L.sbBase() + "/rest/v1/loja_orders?select=*&limit=1&provider=eq.stripe&payment_intent_id=eq." +
    encodeURIComponent(pi), { headers: L.sbServiceHeaders() });
  if (!res.ok) return null;
  const rows = await res.json().catch(() => []);
  return rows && rows[0] ? rows[0] : null;
}

async function handler(req, res) {
  if (req.method !== "POST") return L.json(res, 405, { ok: false, error: "metodo" });
  const missing = L.missingEnv(["STRIPE_WEBHOOK_SECRET", "SUPABASE_SERVICE_ROLE_KEY"]);
  if (missing.length) return L.notConfigured(res, "o webhook do Stripe", missing);
  const raw = await L.readRawBody(req);
  const sig = req.headers && req.headers["stripe-signature"];
  if (!L.verifyStripeSignature(raw, sig, L.env("STRIPE_WEBHOOK_SECRET"))) {
    console.error("[loja-webhook-stripe] assinatura inválida — confira STRIPE_WEBHOOK_SECRET (whsec do endpoint live)");
    return L.json(res, 400, { ok: false, error: "assinatura_invalida" });
  }
  let event;
  try { event = JSON.parse(raw); } catch (e) {
    return L.json(res, 400, { ok: false, error: "corpo_invalido" });
  }
  const f = L.fetchImpl();
  const obj = (event.data && event.data.object) || {};
  try {
    const order = await findOrder(f, obj);
    await L.recordEvent(f, "stripe", event.id, event.type, order && order.order_key);
    if (!order) return L.json(res, 200, { ok: true, ignorado: "pedido_nao_encontrado" });

    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const patch = {};
        if (obj.payment_intent) patch.payment_intent_id = String(obj.payment_intent);
        /* Método real usado (pix/card) p/ receita por método no Dashboard:
           vem do charge do PaymentIntent; falha aqui não bloqueia o pago. */
        if (obj.payment_intent && L.env("STRIPE_SECRET_KEY")) {
          try {
            const pi = await L.stripeApi(f, "GET",
              "/v1/payment_intents/" + encodeURIComponent(obj.payment_intent) +
              "?expand[]=latest_charge");
            const type = pi && pi.latest_charge && pi.latest_charge.payment_method_details
              && pi.latest_charge.payment_method_details.type;
            if (type) patch.payment_method = String(type);
          } catch (e) { /* método fica p/ pedidos futuros */ }
        }
        if (obj.id) patch.provider_ref = String(obj.id);
        if (obj.payment_status === "paid" || event.type.endsWith("async_payment_succeeded")) {
          if (obj.amount_total != null && Number(obj.amount_total) !== order.total_cents) {
            console.error("[loja-webhook-stripe] valor divergente " + order.order_key);
            return L.json(res, 200, { ok: true, ignorado: "valor_divergente" });
          }
          await L.markPaidAndDeliver(f, order, patch);
        } else {
          /* Pix gerado, aguardando pagamento no banco. */
          await L.sbPatchOrder(f, order.order_key,
            Object.assign({ status: "aguardando_pagamento" }, patch));
        }
        break;
      }
      case "checkout.session.async_payment_failed":
      case "payment_intent.payment_failed":
        if (!["pago", "entregue"].includes(order.status)) {
          await L.sbPatchOrder(f, order.order_key, { status: "falhou" });
        }
        break;
      case "checkout.session.expired":
        if (order.status === "aguardando_pagamento") {
          await L.sbPatchOrder(f, order.order_key, { status: "cancelado" });
        }
        break;
      case "charge.refunded": {
        const full = Number(obj.amount_refunded || 0) >= Number(obj.amount || 0) && Number(obj.amount || 0) > 0;
        await L.markRefundedAndRevoke(f, order, full ? "reembolsado" : "reembolso_parcial",
          { charge_id: obj.id || order.charge_id || null,
            refunded_cents: Math.round(Number(obj.amount_refunded) || 0) || null,
            payment_method: (obj.payment_method_details && obj.payment_method_details.type) || order.payment_method || null });
        break;
      }
      case "charge.dispute.created":
        await L.markRefundedAndRevoke(f, order, "chargeback",
          { charge_id: obj.charge || order.charge_id || null });
        break;
      case "charge.dispute.closed":
        if (obj.status === "won" && order.status === "chargeback") {
          /* Disputa ganha: volta a pago e reentrega (idempotente). */
          const reopened = await L.sbPatchOrder(f, order.order_key,
            { status: "pago", delivery_status: "pendente" }) || order;
          await L.markPaidAndDeliver(f, reopened, {});
        }
        break;
      default:
        break; // evento não usado: confirma recebimento
    }
    return L.json(res, 200, { ok: true });
  } catch (e) {
    console.error("[loja-webhook-stripe] " + String(e && e.message).slice(0, 200));
    /* 500 faz o Stripe reenviar — entrega pendente se resolve no retry. */
    return L.json(res, 500, { ok: false, error: "processamento" });
  }
}

module.exports = handler;
module.exports.config = { api: { bodyParser: false } };
