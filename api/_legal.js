/* AOL — páginas legais separadas, somente texto (sem menu/hero).
   O conteúdo vem do banco (site_content/legal, editável no painel em
   Rodapé e Legal), o mesmo dos popups do rodapé; fallback local se o
   banco não responder. URLs: /termos /privacidade /conduta /banimentos
   /compras-e-reembolsos /conteudo-dos-jogadores */
"use strict";

const FALLBACK = require("./legal-fallback.json");
const BASE = "https://www.adventureofliberty.com";
const SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
const SUPABASE_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";

const DOCS = {
  termos: ["termos", "As regras que regem a jornada em Liberty: conta, itens, disponibilidade e direitos de cada aventureiro no reino."],
  privacidade: ["privacidade", "Como os dados dos aventureiros são tratados em Liberty, com transparência e respeito à LGPD."],
  conduta: ["conduta", "O código de honra da comunidade de Liberty: respeito entre aventureiros dentro e fora do reino."],
  banimentos: ["banimentos", "As penalidades do reino: critérios, proporcionalidade e contestação para manter Liberty justo para todos."],
  compras: ["compras-e-reembolsos", "Regras de compras, itens virtuais e reembolsos em Adventure of Liberty, sem letras miúdas escondidas."],
  conteudo: ["conteudo-dos-jogadores", "Artes, vídeos e criações da comunidade: direitos e regras do conteúdo feito pelos jogadores de Liberty."],
};

function esc(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;")
    .replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

async function legalDoBanco() {
  try {
    const r = await fetch(SUPABASE_URL + "/rest/v1/site_content?select=data&key=eq.legal", {
      headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY },
    });
    if (!r.ok) return null;
    const j = await r.json();
    return (Array.isArray(j) && j[0] && j[0].data) || null;
  } catch (e) { return null; }
}

module.exports = async (req, res) => {
  const doc = String((req.query && req.query.doc) || "");
  if (!DOCS[doc]) { res.status(404).send("Documento não encontrado."); return; }
  const [slug, descricao] = DOCS[doc];
  const banco = await legalDoBanco();
  const item = (banco && banco[doc] && banco[doc].body) ? banco[doc] : FALLBACK[doc];
  const titulo = item.title + " | AOL — Adventure of Liberty";
  const url = BASE + "/" + slug;
  const img = "https://ytndnv4rux3qqrjt.public.blob.vercel-storage.com/uploads/og-20261230-home.jpg";
  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descricao)}">
<link rel="canonical" href="${url}">
<link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-2026-32.png">
<meta name="theme-color" content="#0a0805">
<meta property="og:type" content="article">
<meta property="og:site_name" content="AOL — Adventure of Liberty">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(descricao)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${img}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(titulo)}">
<meta name="twitter:description" content="${esc(descricao)}">
<meta name="twitter:image" content="${img}">
<style>
  body{margin:0;background:#0b0b10;color:#e8e2d4;font-family:Georgia,'Times New Roman',serif;line-height:1.75}
  main{max-width:820px;margin:0 auto;padding:56px 24px 80px}
  h1{font-size:2rem;line-height:1.25;color:#f3d27a;margin:0 0 8px}
  .sub{color:#b7ad94;font-size:.95rem;margin:0 0 36px}
  h2{color:#f3d27a;font-size:1.12rem;margin:34px 0 8px}
  p{margin:0 0 14px}
  a{color:#f3d27a}
</style>
</head>
<body>
<main>
<h1>${esc(item.title)}</h1>
<p class="sub">Adventure of Liberty (AOL) — documento oficial</p>
${String(item.body).replace(/<\/?h4(\s[^>]*)?>/gi, (m)=>m.replace(/h4/i,"h2"))}
</main>
</body>
</html>`;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.status(200).send(html);
};
