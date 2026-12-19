/* AOL — contagem própria e anônima de visitas (Dashboard Admin).
   Sem Google Analytics nem rastreadores de terceiros: os números ficam
   agregados por dia num bucket PRIVADO do Storage ("analytics"),
   gravados só por
   esta função serverless com a service role (env da Vercel). Nunca
   guardamos IP cru nem perfil: o visitante único do dia é um hash
   irreversível (dia + IP + navegador + segredo do servidor) que muda
   todo dia e não identifica ninguém. O país vem do cabeçalho geo da
   Vercel e entra só como contador agregado.

   Semântica (pedido do dono): "visita" = 1 por dispositivo/navegador
   por dia (o hash único) — trocar de página NÃO soma visita nova.
   Visualizações de página (views/pages) contam cada página aberta e
   servem só para o ranking "Páginas mais visitadas" e o card
   "Páginas vistas". País também conta 1 por visitante único/dia. */
"use strict";

const crypto = require("crypto");

const SUPABASE_URL_DEFAULT = "https://sporhpuwzllpdwtrashb.supabase.co";
const SUPABASE_ANON_DEFAULT = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
const ANALYTICS_KEY = "analytics";
const CLICK_EVENTS = ["download", "discord", "pix", "jogar"];
const MAX_VISITOR_HASHES_PER_DAY = 20000;
const MAX_PAGES_PER_DAY = 200;

function env(name) { return String(process.env[name] || "").trim(); }
function supabaseUrl() { return env("SUPABASE_URL") || SUPABASE_URL_DEFAULT; }
function anonKey() { return env("SUPABASE_ANON_KEY") || SUPABASE_ANON_DEFAULT; }
function serviceKey() { return env("SUPABASE_SERVICE_ROLE_KEY"); }

/* Dia no fuso do Brasil (o dono lê o Dashboard daqui). */
function todayKey(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
}
function shiftDay(dayKey, delta) {
  const d = new Date(dayKey + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function emptyDay() {
  return { views: 0, visitors: [], visitors_count: null, pages: {}, clicks: {}, countries: {}, tickets: 0 };
}
function visitorsOf(d) {
  return Array.isArray(d.visitors) && d.visitors.length
    ? d.visitors.length : Math.max(0, Math.floor(Number(d.visitors_count) || 0));
}
function normalizeStore(raw) {
  const store = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const days = store.days && typeof store.days === "object" && !Array.isArray(store.days) ? store.days : {};
  const legacy = !(Number(store.version) >= 2);
  const out = { version: 2, days: {}, started_at: typeof store.started_at === "string" ? store.started_at : null };
  for (const [day, value] of Object.entries(days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !value || typeof value !== "object") continue;
    const d = emptyDay();
    d.views = Math.max(0, Math.floor(Number(value.views) || 0));
    d.tickets = Math.max(0, Math.floor(Number(value.tickets) || 0));
    d.visitors = Array.isArray(value.visitors)
      ? [...new Set(value.visitors.filter(v => typeof v === "string" && /^[a-f0-9]{8,64}$/.test(v)))].slice(0, MAX_VISITOR_HASHES_PER_DAY)
      : [];
    d.visitors_count = d.visitors.length
      ? d.visitors.length
      : (value.visitors_count != null ? Math.max(0, Math.floor(Number(value.visitors_count) || 0)) : null);
    for (const field of ["pages", "clicks", "countries"]) {
      const src = value[field] && typeof value[field] === "object" && !Array.isArray(value[field]) ? value[field] : {};
      for (const [k, n] of Object.entries(src)) {
        const num = Math.max(0, Math.floor(Number(n) || 0));
        if (num > 0) d[field][String(k).slice(0, 90)] = num;
      }
    }
    if (legacy) migrateLegacyCountries(d);
    out.days[day] = d;
  }
  return out;
}
/* Migração v1 -> v2: na v1 o país somava a cada página vista, então o
   total de países podia passar do nº de visitantes únicos do dia.
   Corrige reduzindo proporcionalmente até caber nos visitantes únicos
   (sem inventar histórico: só encolhe o excesso da contagem antiga). */
function migrateLegacyCountries(d) {
  const entries = Object.entries(d.countries);
  const total = entries.reduce((a, [, n]) => a + n, 0);
  const cap = visitorsOf(d);
  if (!total || total <= cap) return;
  if (!cap) { d.countries = {}; return; }
  const scaled = entries.map(([k, n]) => {
    const exact = (n / total) * cap;
    return { k, base: Math.floor(exact), frac: exact - Math.floor(exact) };
  });
  let rest = cap - scaled.reduce((a, s) => a + s.base, 0);
  scaled.sort((a, b) => b.frac - a.frac);
  for (const s of scaled) { if (rest > 0) { s.base += 1; rest -= 1; } }
  d.countries = {};
  for (const s of scaled) if (s.base > 0) d.countries[s.k] = s.base;
}
/* Histórico COMPLETO, sem apagar dia nenhum: os hashes de visitante
   só servem para deduplicar no próprio dia, então dias passados são
   compactados para o contador (visitors_count) e a lista some. O
   agregado diário fica leve para sempre. */
function compactStore(store, today) {
  const day = today || todayKey();
  for (const [key, d] of Object.entries(store.days)) {
    if (key < day && Array.isArray(d.visitors) && d.visitors.length) {
      d.visitors_count = d.visitors.length;
      d.visitors = [];
    }
  }
  return store;
}
const pruneStore = compactStore; /* nome antigo, mesmo comportamento novo */

/* Caminho público limpo: sem query, sem barra final, só caracteres de
   rota. Qualquer outra coisa é descartada (nunca quebra a página). */
function cleanPath(raw) {
  let p = String(raw || "").trim().split(/[?#]/)[0];
  if (!p.startsWith("/") || p.length > 90) return "";
  if (!/^\/[A-Za-z0-9\-._~\/]*$/.test(p)) return "";
  if (p === "/index.html" || p === "/inicio") p = "/";
  p = p.replace(/\.html$/, "");
  if (p.length > 1) p = p.replace(/\/+$/, "");
  if (p.startsWith("/admin")) return "";
  return p || "/";
}
function cleanCountry(raw) {
  const c = String(raw || "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(c) ? c : "";
}
function visitorHash(day, ip, userAgent, secret) {
  return crypto.createHash("sha256")
    .update([day, ip || "", userAgent || "", secret || ""].join("|"))
    .digest("hex").slice(0, 24);
}

/* Aplica um evento ao agregado (função pura, testável sem rede). */
function applyEvent(store, evt, today) {
  const day = today || todayKey();
  if (!store.started_at) store.started_at = day;
  const d = store.days[day] || (store.days[day] = emptyDay());
  if (evt.type === "pageview") {
    const path = cleanPath(evt.path);
    if (!path) return false;
    d.views += 1;
    if (d.pages[path] != null || Object.keys(d.pages).length < MAX_PAGES_PER_DAY) {
      d.pages[path] = (d.pages[path] || 0) + 1;
    }
    if (!Array.isArray(d.visitors)) d.visitors = [];
    const isNewVisitor = !!evt.visitor && !d.visitors.includes(evt.visitor);
    if (isNewVisitor && d.visitors.length < MAX_VISITOR_HASHES_PER_DAY) {
      d.visitors.push(evt.visitor);
      d.visitors_count = d.visitors.length;
    }
    /* País 1x por visitante único do dia (não a cada página). */
    const country = cleanCountry(evt.country);
    if (country && isNewVisitor) d.countries[country] = (d.countries[country] || 0) + 1;
    return true;
  }
  if (evt.type === "click") {
    if (!CLICK_EVENTS.includes(evt.event)) return false;
    d.clicks[evt.event] = (d.clicks[evt.event] || 0) + 1;
    return true;
  }
  if (evt.type === "ticket") {
    d.tickets += 1;
    return true;
  }
  return false;
}

/* Resumo para o Dashboard: contadores por dia, SEM os hashes. */
function summarize(store, today) {
  const day = today || todayKey();
  const days = {};
  for (const [key, d] of Object.entries(store.days)) {
    days[key] = {
      /* visits = visitantes únicos do dia (1 por dispositivo/navegador);
         pageviews = páginas abertas. views/uniques ficam como aliases. */
      visits: visitorsOf(d),
      pageviews: d.views,
      views: d.views,
      uniques: visitorsOf(d),
      pages: d.pages,
      clicks: d.clicks,
      countries: d.countries,
      tickets: d.tickets,
    };
  }
  return { started_at: store.started_at, today: day, days };
}

async function sbFetch(path, options = {}, fetchImpl = fetch) {
  const key = serviceKey();
  if (!key) throw new Error("not_configured");
  const res = await fetchImpl(supabaseUrl() + path, {
    ...options,
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  return res;
}
/* Os agregados ficam num objeto JSON em bucket PRIVADO do Storage:
   site_content é legível anonimamente (o site público lê dele), então
   os números do Dashboard nunca podem morar lá. Só a service role,
   dentro desta função, lê e grava o objeto. */
const STORE_OBJECT = "/storage/v1/object/analytics/store.json";
async function loadStore(fetchImpl = fetch) {
  const res = await sbFetch(STORE_OBJECT, { method: "GET" }, fetchImpl);
  if (res.status === 404 || res.status === 400) return normalizeStore(null);
  if (!res.ok) throw new Error("load_failed");
  const data = await res.json().catch(() => null);
  return normalizeStore(data);
}
async function saveStore(store, fetchImpl = fetch) {
  const res = await sbFetch(STORE_OBJECT, {
    method: "POST",
    headers: { "x-upsert": "true" },
    body: JSON.stringify(store),
  }, fetchImpl);
  if (!res.ok) throw new Error("save_failed");
}

/* Registra um evento no agregado. Falha em silêncio para quem chama:
   contagem nunca pode quebrar página nem ticket. */
async function recordEvent(evt, fetchImpl = fetch) {
  try {
    if (!serviceKey()) return false;
    const today = todayKey();
    const store = compactStore(await loadStore(fetchImpl), today);
    const full = { ...evt };
    if (full.type === "pageview" && !full.visitor) {
      full.visitor = visitorHash(today, full.ip, full.userAgent, serviceKey());
    }
    delete full.ip;
    delete full.userAgent;
    if (!applyEvent(store, full, today)) return false;
    await saveStore(store, fetchImpl);
    return true;
  } catch (e) {
    return false;
  }
}

/* Quem pode ver o Dashboard: admin total OU acesso com o escopo
   "dashboard" (role mod:dashboard, mod:* etc.). Conferido no servidor
   com a sessão real do Supabase Auth + a role em admin_permissions. */
function roleCanSeeDashboard(role) {
  if (role === "admin") return true;
  if (!role || !String(role).startsWith("mod:")) return false;
  const rest = String(role).slice(4).trim();
  if (rest === "*") return true;
  return rest.split(",").map(s => s.trim()).includes("dashboard");
}
async function authorizeDashboard(authHeader, fetchImpl = fetch) {
  const token = String(authHeader || "").replace(/^Bearer\s+/i, "").trim();
  if (!token || !serviceKey()) return { ok: false, status: 401 };
  let user = null;
  try {
    const res = await fetchImpl(supabaseUrl() + "/auth/v1/user", {
      headers: { apikey: anonKey(), Authorization: "Bearer " + token },
    });
    if (!res.ok) return { ok: false, status: 401 };
    user = await res.json().catch(() => null);
  } catch (e) { return { ok: false, status: 401 }; }
  if (!user || !user.id) return { ok: false, status: 401 };
  try {
    const res = await sbFetch(
      `/rest/v1/admin_permissions?select=role&user_id=eq.${encodeURIComponent(user.id)}`,
      { method: "GET" }, fetchImpl);
    if (!res.ok) return { ok: false, status: 403 };
    const rows = await res.json().catch(() => []);
    const role = rows && rows[0] && rows[0].role;
    if (roleCanSeeDashboard(role)) return { ok: true, userId: user.id, role };
    /* Sem linha na tabela: vale o user_metadata, igual ao painel. */
    const perms = user.user_metadata && Array.isArray(user.user_metadata.permissions)
      ? user.user_metadata.permissions : [];
    if (perms.includes("*") || perms.includes("dashboard")) {
      return { ok: true, userId: user.id, role: "mod:" + perms.join(",") };
    }
    return { ok: false, status: 403 };
  } catch (e) {
    return { ok: false, status: 403 };
  }
}

module.exports = {
  ANALYTICS_KEY, CLICK_EVENTS, todayKey, shiftDay, emptyDay, normalizeStore,
  pruneStore, compactStore, visitorsOf, cleanPath, cleanCountry, visitorHash, applyEvent, summarize,
  loadStore, saveStore, recordEvent, roleCanSeeDashboard, authorizeDashboard,
};
