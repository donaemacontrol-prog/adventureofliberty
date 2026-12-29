/* AOL — receita da Loja para o Dashboard Admin.
   GET /api/loja-receita (rewrite -> ?acao=receita)
   Só admin total ou escopo "dashboard" (authorizeDashboard, servidor).
   Fonte: public.loja_orders (pedidos reais gravados pelos webhooks/
   capture verificados). Receita = pedidos pago/entregue, pelo paid_at
   (fallback created_at), dias no fuso America/Sao_Paulo.
   Reembolso/chargeback NÃO entra na receita: sai em bloco próprio.
   Sem SUPABASE_SERVICE_ROLE_KEY: 501 honesto, nenhum número inventado. */
"use strict";

const L = require("./_loja");
const { authorizeDashboard } = require("./_analytics");

const PAID = ["pago", "entregue"];
const REFUNDED = ["reembolsado", "reembolso_parcial", "chargeback"];
const TZ = "America/Sao_Paulo";

function dayKey(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return null;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(d);
}
function shiftDay(key, delta) {
  const d = new Date(key + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}
function methodOf(o) {
  const m = String(o.payment_method || "").toLowerCase();
  if (o.provider === "paypal" || m === "paypal") return "paypal";
  if (m === "pix") return "pix";
  if (m === "card") return "cartao";
  return "stripe_outro"; // Stripe sem método gravado (pedidos antigos)
}
function aggregate(orders, today) {
  const windows = { hoje: today, d7: shiftDay(today, -6), d30: shiftDay(today, -29) };
  const blank = () => ({ receita_cents: 0, pedidos: 0 });
  const out = {
    hoje: blank(), d7: blank(), d30: blank(), total: blank(),
    ticket_medio_cents: 0,
    metodos: { pix: blank(), cartao: blank(), paypal: blank(), stripe_outro: blank() },
    diario: [], produtos: [],
    reembolsos: { pedidos: 0, valor_cents: 0, chargebacks: 0 },
    aguardando: 0,
  };
  for (let i = 29; i >= 0; i--) {
    out.diario.push({ dia: shiftDay(today, -i), receita_cents: 0, pedidos: 0 });
  }
  const byDay = new Map(out.diario.map(r => [r.dia, r]));
  const products = new Map();
  for (const o of orders) {
    const cents = Math.round(Number(o.total_cents) || 0);
    if (o.status === "aguardando_pagamento") out.aguardando++;
    if (REFUNDED.includes(o.status)) {
      out.reembolsos.pedidos++;
      out.reembolsos.valor_cents += Math.round(Number(o.refunded_cents) || cents);
      if (o.status === "chargeback") out.reembolsos.chargebacks++;
      continue;
    }
    if (!PAID.includes(o.status) || cents <= 0) continue;
    const dia = dayKey(o.paid_at || o.created_at);
    if (!dia) continue;
    out.total.receita_cents += cents; out.total.pedidos++;
    for (const [k, start] of Object.entries(windows)) {
      if (dia >= start && dia <= today) { out[k].receita_cents += cents; out[k].pedidos++; }
    }
    if (dia >= windows.d30 && dia <= today) {
      const row = byDay.get(dia);
      if (row) { row.receita_cents += cents; row.pedidos++; }
      const m = out.metodos[methodOf(o)];
      m.receita_cents += cents; m.pedidos++;
      for (const item of Array.isArray(o.items) ? o.items : []) {
        const name = String(item.name || item.slug || "Item");
        const qty = Math.max(0, Math.floor(Number(item.qty) || 0));
        const cur = products.get(name) || { nome: name, qtd: 0, receita_cents: 0 };
        cur.qtd += qty;
        cur.receita_cents += qty * Math.round(Number(item.unit_cents) || 0);
        products.set(name, cur);
      }
    }
  }
  out.ticket_medio_cents = out.d30.pedidos
    ? Math.round(out.d30.receita_cents / out.d30.pedidos) : 0;
  out.produtos = [...products.values()]
    .sort((a, b) => b.receita_cents - a.receita_cents).slice(0, 10);
  return out;
}

async function fetchOrders(f) {
  const cols = "status,provider,payment_method,total_cents,refunded_cents,items,paid_at,created_at";
  const base = L.sbBase() + "/rest/v1/loja_orders?select=";
  const tail = "&order=created_at.desc&limit=5000";
  let res = await f(base + cols + tail, { headers: L.sbServiceHeaders() });
  if (!res.ok) { // colunas novas ainda não criadas: tenta sem elas
    res = await f(base + "status,provider,total_cents,items,paid_at,created_at" + tail,
      { headers: L.sbServiceHeaders() });
  }
  if (!res.ok) throw new Error("pedidos_http_" + res.status);
  const rows = await res.json();
  return Array.isArray(rows) ? rows : [];
}

async function handler(req, res) {
  if (req.method !== "GET") return L.json(res, 405, { ok: false, error: "metodo" });
  const headers = req.headers || {};
  const auth = await authorizeDashboard(headers.authorization || headers.Authorization);
  if (!auth.ok) return L.json(res, auth.status, { ok: false, error: "forbidden" });
  const missing = L.missingEnv(["SUPABASE_SERVICE_ROLE_KEY"]);
  if (missing.length) return L.notConfigured(res, "a leitura de pedidos da loja", missing);
  try {
    const orders = await fetchOrders(L.fetchImpl());
    const today = dayKey(new Date().toISOString());
    return L.json(res, 200, {
      ok: true, moeda: "BRL", hoje: today, fuso: TZ,
      ...aggregate(orders, today),
    });
  } catch (e) {
    console.error("[loja-receita] " + String(e && e.message).slice(0, 200));
    return L.json(res, 503, { ok: false, error: "pedidos_indisponiveis",
      message: "Não consegui ler os pedidos agora. Tente Atualizar em instantes." });
  }
}

module.exports = handler;
module.exports.aggregate = aggregate;
module.exports.dayKey = dayKey;
