/* AOL — função ÚNICA da Loja (limite de 12 Serverless Functions do
   plano Hobby da Vercel: as 6 rotas da loja vivem nesta função só).
   As URLs públicas continuam as mesmas via rewrites no vercel.json:
     POST /api/loja-checkout        -> ?acao=checkout
     POST /api/loja-paypal-capture  -> ?acao=capture
     POST /api/loja-webhook-stripe  -> ?acao=webhook-stripe
     POST /api/loja-webhook-paypal  -> ?acao=webhook-paypal
     POST /api/loja-admin-sync      -> ?acao=admin-sync
     GET  /api/loja-pedido?pedido=  -> ?acao=pedido
     GET  /api/loja-receita         -> ?acao=receita (Dashboard Admin)
   Implementações em api/_loja-*.js (arquivos com "_" não viram função).
   bodyParser desligado: webhook Stripe precisa do corpo cru p/ HMAC;
   os demais handlers leem o JSON do stream (readJsonBody). */
"use strict";

const handlers = {
  "checkout": require("./_loja-checkout"),
  "capture": require("./_loja-paypal-capture"),
  "webhook-stripe": require("./_loja-webhook-stripe"),
  "webhook-paypal": require("./_loja-webhook-paypal"),
  "admin-sync": require("./_loja-admin-sync"),
  "pedido": require("./_loja-pedido"),
  "receita": require("./_loja-receita")
};

async function handler(req, res) {
  const url = new URL(req.url || "/", "https://www.adventureofliberty.com");
  const acao = url.searchParams.get("acao") || "";
  const fn = handlers[acao];
  if (!fn) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ ok: false, error: "acao_invalida" }));
    return;
  }
  return fn(req, res);
}

module.exports = handler;
module.exports.config = { api: { bodyParser: false } };
