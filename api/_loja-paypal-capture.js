/* AOL — capture do PayPal verificado no servidor.
   POST { order_id } (id da ordem PayPal criada em /api/loja-checkout)
   O front (botões PayPal na /loja) chama isto no onApprove. Aqui o
   servidor captura, confere status/valor/moeda/custom_id contra o
   pedido gravado e só então marca pago + entrega. Repetir a chamada
   é idempotente: pedido já pago devolve o estado, sem capturar de
   novo. Sem envs do PayPal: 501 (nomes das variáveis, sem valores). */
"use strict";

const L = require("./_loja");

function captureOf(data) {
  const pu = data && Array.isArray(data.purchase_units) && data.purchase_units[0];
  const cap = pu && pu.payments && Array.isArray(pu.payments.captures) && pu.payments.captures[0];
  return { pu: pu || {}, cap: cap || null };
}

async function handler(req, res) {
  if (req.method !== "POST") return L.json(res, 405, { ok: false, error: "metodo", message: "Método não permitido." });
  const missing = L.missingEnv(L.PAYPAL_ENVS);
  if (missing.length) return L.notConfigured(res, "o PayPal", missing);
  const body = await L.readJsonBody(req);
  const orderId = String((body && body.order_id) || "").trim();
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(orderId)) {
    return L.json(res, 400, { ok: false, error: "order_id", message: "Ordem PayPal inválida." });
  }
  const f = L.fetchImpl();
  try {
    const order = await L.orderByRef(f, "paypal", orderId);
    if (!order) return L.json(res, 404, { ok: false, error: "pedido", message: "Pedido não encontrado." });
    if (["pago", "entregue"].includes(order.status)) {
      const done = await L.markPaidAndDeliver(f, order, {});
      return L.json(res, 200, { ok: true, order_key: order.order_key, status: done.status,
        delivery_status: done.delivery_status, ja_pago: true });
    }
    if (["reembolsado", "reembolso_parcial", "chargeback", "cancelado"].includes(order.status)) {
      return L.json(res, 409, { ok: false, error: "pedido_encerrado", message: "Este pedido já foi encerrado." });
    }
    let data;
    try {
      data = await L.paypalApi(f, "POST",
        "/v2/checkout/orders/" + encodeURIComponent(orderId) + "/capture", {},
        "loja-capture-" + order.order_key);
    } catch (e) {
      /* ORDER_ALREADY_CAPTURED: confere a ordem em vez de falhar. */
      const already = e.paypalData && JSON.stringify(e.paypalData).includes("ORDER_ALREADY_CAPTURED");
      if (!already) throw e;
      data = await L.paypalApi(f, "GET", "/v2/checkout/orders/" + encodeURIComponent(orderId));
    }
    const { pu, cap } = captureOf(data);
    const amount = cap && cap.amount;
    const cents = amount ? Math.round(Number(amount.value) * 100) : NaN;
    const valid = data.status === "COMPLETED" && cap && cap.status === "COMPLETED" &&
      amount && amount.currency_code === "BRL" && cents === order.total_cents &&
      (pu.custom_id === order.order_key || pu.reference_id === order.order_key);
    if (!valid) {
      console.error("[loja-paypal-capture] divergência pedido " + order.order_key +
        " status=" + data.status + " capture=" + (cap && cap.status));
      return L.json(res, 502, { ok: false, error: "capture_divergente",
        message: "O PayPal não confirmou este pagamento. Se algum valor foi cobrado, fale com a equipe pelo Suporte com o comprovante." });
    }
    const done = await L.markPaidAndDeliver(f, order, { capture_id: cap.id, payment_method: "paypal" });
    return L.json(res, 200, { ok: true, order_key: order.order_key, status: done.status,
      delivery_status: done.delivery_status });
  } catch (e) {
    console.error("[loja-paypal-capture] " + String(e && e.message).slice(0, 200));
    return L.json(res, 502, { ok: false, error: "provedor",
      message: "Não foi possível confirmar o pagamento no PayPal agora. Tente novamente em instantes." });
  }
}

module.exports = handler;
