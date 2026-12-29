/* AOL — sincroniza produtos do admin da Loja com Stripe Products/Prices.
   POST /api/loja-admin-sync  (Authorization: Bearer <sessão do painel>)
   Chamado pelo /admin/loja logo após "Salvar tudo". Só roda com
   STRIPE_SECRET_KEY presente; sem ela responde 501 e o admin apenas
   avisa que salvou sem sincronizar (o checkout usa price_data do
   catálogo nesse caso — nada quebra).
   Autorização: token do Supabase validado no servidor + role em
   admin_permissions (admin, mod:* ou escopo loja) — mesma regra do
   painel e da RLS. Para cada produto com preço: cria/atualiza o
   Product (metadata.slug) e garante um Price BRL ativo com o valor
   atual (preço mudou = Price novo, antigo arquivado pelo Stripe ao
   trocar o default; Prices são imutáveis). Devolve o mapa
   slug -> {stripe_product_id, stripe_price_id, stripe_price_cents}
   para o admin gravar de volta no catálogo. */
"use strict";

const L = require("./_loja");

async function requireAdmin(f, req) {
  const auth = String((req.headers && req.headers.authorization) || "");
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return null;
  const anon = L.env("SUPABASE_ANON_KEY") ||
    "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
  const userRes = await f(L.sbBase() + "/auth/v1/user", {
    headers: { apikey: anon, Authorization: "Bearer " + token }
  });
  if (!userRes.ok) return null;
  const user = await userRes.json().catch(() => null);
  if (!user || !user.id) return null;
  const permRes = await f(L.sbBase() +
    "/rest/v1/admin_permissions?select=role&user_id=eq." + encodeURIComponent(user.id),
    { headers: L.sbServiceHeaders() });
  if (!permRes.ok) return null;
  const rows = await permRes.json().catch(() => []);
  const role = rows && rows[0] && rows[0].role;
  if (!role) return null;
  if (role === "admin" || role === "mod:*") return user;
  if (role.startsWith("mod:") &&
      role.slice(4).split(",").map((s) => s.trim()).includes("loja")) return user;
  return null;
}

async function syncProduct(f, p) {
  const cents = Math.round(Number(p.price_cents));
  const form = new URLSearchParams();
  form.set("name", String(p.name).slice(0, 250));
  if (p.description) form.set("description", String(p.description).slice(0, 500));
  form.set("active", p.status === "publicado" ? "true" : "false");
  form.set("metadata[slug]", String(p.slug));
  form.set("metadata[loja]", "aol");
  let product;
  if (p.stripe_product_id) {
    try {
      product = await L.stripeApi(f, "POST",
        "/v1/products/" + encodeURIComponent(p.stripe_product_id), form);
    } catch (e) {
      if (e.stripeStatus !== 404) throw e;
      product = null; // id velho de outra conta/modo: recria
    }
  }
  if (!product) {
    product = await L.stripeApi(f, "POST", "/v1/products", form,
      "loja-product-" + p.slug + "-" + cents);
  }
  /* Price atual confere? Reaproveita. Mudou o valor: Price novo. */
  let priceId = null;
  if (p.stripe_price_id && p.stripe_price_cents === cents) {
    try {
      const existing = await L.stripeApi(f, "GET",
        "/v1/prices/" + encodeURIComponent(p.stripe_price_id));
      if (existing.active && existing.unit_amount === cents &&
          existing.currency === "brl" && existing.product === product.id) {
        priceId = existing.id;
      }
    } catch (e) { if (e.stripeStatus !== 404) throw e; }
  }
  if (!priceId) {
    const pf = new URLSearchParams();
    pf.set("product", product.id);
    pf.set("currency", "brl");
    pf.set("unit_amount", String(cents));
    pf.set("metadata[slug]", String(p.slug));
    const price = await L.stripeApi(f, "POST", "/v1/prices", pf,
      "loja-price-" + p.slug + "-" + cents);
    priceId = price.id;
    const df = new URLSearchParams();
    df.set("default_price", priceId);
    await L.stripeApi(f, "POST", "/v1/products/" + encodeURIComponent(product.id), df);
  }
  return {
    stripe_product_id: product.id,
    stripe_price_id: priceId,
    stripe_price_cents: cents,
    stripe_synced_at: new Date().toISOString()
  };
}

async function handler(req, res) {
  if (req.method !== "POST") return L.json(res, 405, { ok: false, error: "metodo", message: "Método não permitido." });
  const missing = L.missingEnv(["STRIPE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY"]);
  if (missing.length) return L.notConfigured(res, "a sincronização com o Stripe", missing);
  const f = L.fetchImpl();
  try {
    const user = await requireAdmin(f, req);
    if (!user) return L.json(res, 403, { ok: false, error: "sem_permissao",
      message: "Sessão sem permissão de loja. Faça login no painel de novo." });
    const cfg = await L.loadLojaConfig(f);
    const products = Array.isArray(cfg.products) ? cfg.products : [];
    const synced = {};
    const errors = [];
    for (const p of products) {
      if (!p || !p.slug || !p.name) continue;
      if (p.price_cents == null || !(Number(p.price_cents) > 0)) continue; // a definir: não sincroniza
      try { synced[p.slug] = await syncProduct(f, p); }
      catch (e) {
        console.error("[loja-admin-sync] " + p.slug + ": " + String(e.message).slice(0, 160));
        errors.push({ slug: p.slug, message: "Falha ao sincronizar no Stripe." });
      }
    }
    return L.json(res, 200, { ok: true, synced, errors });
  } catch (e) {
    console.error("[loja-admin-sync] " + String(e && e.message).slice(0, 200));
    return L.json(res, 502, { ok: false, error: "sincronizacao",
      message: "Não foi possível sincronizar com o Stripe agora. Os produtos continuam salvos na loja." });
  }
}

module.exports = handler;
