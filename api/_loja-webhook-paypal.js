/* AOL — webhook do PayPal (confirmação/reembolso/disputa).
   URL p/ cadastrar no painel do app PayPal:
     https://www.adventureofliberty.com/api/loja-webhook-paypal
   Eventos: PAYMENT.CAPTURE.COMPLETED, PAYMENT.CAPTURE.REFUNDED,
     PAYMENT.CAPTURE.REVERSED, CUSTOMER.DISPUTE.CREATED
   Assinatura verificada na API oficial do PayPal
   (/v1/notifications/verify-webhook-signature) com PAYPAL_WEBHOOK_ID.
   Sem envs: 501. Verificação falha: 400. Duplicado: idempotente.
   Pago -> entrega; reembolso/reversão/disputa -> marca + revoga. */
"use strict";

const L = require("./_loja");

async function findOrder(f, resource) {
  const r = resource || {};
  if (r.custom_id) { const o = await L.orderByKey(f, r.custom_id); if (o) return o; }
  const related = r.supplementary_data && r.supplementary_data.related_ids;
  if (related && related.order_id) {
    const o = await L.orderByRef(f, "paypal", related.order_id); if (o) return o;
  }
  if (r.id) {
    const res = await f(L.sbBase() +
      "/rest/v1/loja_orders?select=*&limit=1&provider=eq.paypal&capture_id=eq." +
      encodeURIComponent(r.id), { headers: L.sbServiceHeaders() });
    if (res.ok) { const rows = await res.json().catch(() => []); if (rows && rows[0]) return rows[0]; }
  }
  return null;
}

async function handler(req, res) {
  if (req.method !== "POST") return L.json(res, 405, { ok: false, error: "metodo" });
  const missing = L.missingEnv(L.PAYPAL_ENVS.concat(["PAYPAL_WEBHOOK_ID"]));
  if (missing.length) return L.notConfigured(res, "o webhook do PayPal", missing);
  const raw = await L.readRawBody(req);
  let event;
  try { event = JSON.parse(raw); } catch (e) {
    return L.json(res, 400, { ok: false, error: "corpo_invalido" });
  }
  const f = L.fetchImpl();
  try {
    const verified = await L.verifyPaypalWebhook(f, req.headers || {}, event);
    if (!verified) return L.json(res, 400, { ok: false, error: "assinatura_invalida" });
    const resource = event.resource || {};
    const order = await findOrder(f, resource);
    await L.recordEvent(f, "paypal", event.id, event.event_type, order && order.order_key);
    if (!order) return L.json(res, 200, { ok: true, ignorado: "pedido_nao_encontrado" });

    switch (event.event_type) {
      case "PAYMENT.CAPTURE.COMPLETED": {
        const amount = resource.amount || {};
        const cents = Math.round(Number(amount.value) * 100);
        if (amount.currency_code !== "BRL" || cents !== order.total_cents) {
          console.error("[loja-webhook-paypal] valor divergente " + order.order_key);
          return L.json(res, 200, { ok: true, ignorado: "valor_divergente" });
        }
        await L.markPaidAndDeliver(f, order, { capture_id: resource.id || order.capture_id, payment_method: "paypal" });
        break;
      }
      case "PAYMENT.CAPTURE.REFUNDED":
      case "PAYMENT.CAPTURE.REVERSED":
        await L.markRefundedAndRevoke(f, order, "reembolsado", {});
        break;
      case "CUSTOMER.DISPUTE.CREATED":
        await L.markRefundedAndRevoke(f, order, "chargeback", {});
        break;
      default:
        break;
    }
    return L.json(res, 200, { ok: true });
  } catch (e) {
    console.error("[loja-webhook-paypal] " + String(e && e.message).slice(0, 200));
    return L.json(res, 500, { ok: false, error: "processamento" });
  }
}

module.exports = handler;
module.exports.config = { api: { bodyParser: false } };
