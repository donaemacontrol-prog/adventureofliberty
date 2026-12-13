/* AOL — endpoint da contagem própria de visitas + leitura do Dashboard.
   POST: coleta anônima (pageview/clique) vinda do js/analytics.js.
   GET:  dados agregados do Dashboard, só com sessão de admin total ou
         acesso com o escopo "dashboard" (conferido no servidor).
   Nenhum segredo aqui: só variáveis de ambiente da Vercel. */
"use strict";

const {
  CLICK_EVENTS, cleanPath, recordEvent, loadStore, summarize, authorizeDashboard,
} = require("./_analytics");

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

/* Rate-limit simples em memória por IP (a instância pode reciclar, é só
   uma trava básica contra abuso — a validação é a defesa principal). */
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const windowMs = 60 * 1000;
  const list = (hits.get(ip) || []).filter(t => now - t < windowMs);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 120;
}

async function handler(req, res) {
  const headers = req.headers || {};
  if (req.method === "GET") {
    const auth = await authorizeDashboard(headers.authorization || headers.Authorization);
    if (!auth.ok) return json(res, auth.status, { ok: false, error: "forbidden" });
    try {
      const store = await loadStore();
      return json(res, 200, { ok: true, ...summarize(store) });
    } catch (e) {
      return json(res, 503, { ok: false, error: "not_configured" });
    }
  }

  if (req.method !== "POST") return json(res, 405, { ok: false, error: "method" });

  let payload = req.body;
  if (typeof payload === "string") { try { payload = JSON.parse(payload); } catch (e) { payload = null; } }
  if (!payload || typeof payload !== "object") return json(res, 400, { ok: false, error: "body" });

  const ip = String(headers["x-forwarded-for"] || headers["x-real-ip"] || "")
    .split(",")[0].trim();
  if (rateLimited(ip || "sem-ip")) return json(res, 429, { ok: false, error: "rate" });

  const type = String(payload.type || "").trim();
  if (type === "pageview") {
    const path = cleanPath(payload.path);
    if (!path) return json(res, 400, { ok: false, error: "path" });
    await recordEvent({
      type, path, ip,
      userAgent: String(headers["user-agent"] || "").slice(0, 200),
      country: headers["x-vercel-ip-country"] || "",
    });
    return json(res, 200, { ok: true });
  }
  if (type === "click") {
    const event = String(payload.event || "").trim();
    if (!CLICK_EVENTS.includes(event)) return json(res, 400, { ok: false, error: "event" });
    await recordEvent({ type, event });
    return json(res, 200, { ok: true });
  }
  return json(res, 400, { ok: false, error: "type" });
}

module.exports = handler;
module.exports.rateLimited = rateLimited;
