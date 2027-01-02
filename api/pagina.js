/* AOL — metas de compartilhamento por página/item.
   Serve o HTML estático da página com título/descrição/imagem próprios
   (og/twitter), para o link colado mostrar a descrição certa.
   Seções da home ganham descrição própria; notícia/evento/youtuber/post
   usam título, resumo e capa do próprio item (Supabase, chave pública). */
"use strict";

const BASE = "https://www.adventureofliberty.com";
const SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
const SUPABASE_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";

const SECOES = {
  inicio: ["AOL — Adventure of Liberty | MMORPG de fantasia épica",
    "Um reino de castelos, dragões e heróis de cabelos brancos espera por você. Escolha sua classe, explore a Red Forest, encare dungeons lendárias e viva a aventura de Liberty!",
    "https://ytndnv4rux3qqrjt.public.blob.vercel-storage.com/uploads/og-20261230-home.jpg"],
  novidades: ["Novidades | AOL — Adventure of Liberty",
    "Fique por dentro de tudo que chega a Liberty: novas classes, mapas, sistemas, eventos e atualizações do reino.",
    "https://ytndnv4rux3qqrjt.public.blob.vercel-storage.com/uploads/og-20261230-novidades.jpg"],
  eventos: ["Eventos | AOL — Adventure of Liberty",
    "Concursos e recompensas: participe dos eventos oficiais de Adventure of Liberty e entre para a história do reino.",
    "https://ytndnv4rux3qqrjt.public.blob.vercel-storage.com/uploads/og-20261230-eventos.jpg"],
  loja: ["Loja | AOL — Adventure of Liberty",
    "Loja oficial do AOL — Adventure of Liberty: pacotes, itens e tesouros do reino de Liberty.",
    "https://ytndnv4rux3qqrjt.public.blob.vercel-storage.com/uploads/og-20261230-loja.jpg"],
  suporte: ["Suporte | AOL — Adventure of Liberty",
    "FAQ, tickets e ajuda ao jogador: estamos aqui para te ajudar em Adventure of Liberty.",
    "https://ytndnv4rux3qqrjt.public.blob.vercel-storage.com/uploads/og-20261230-suporte.jpg"],
  dev: ["DEV | AOL — Adventure of Liberty",
    "Acompanhe o progresso do jogo: classes, mapas e sistemas de Adventure of Liberty em desenvolvimento.",
    "https://ytndnv4rux3qqrjt.public.blob.vercel-storage.com/uploads/og-20261230-dev.jpg"],
  personagem: ["Personagem | AOL — Adventure of Liberty",
    "Encontre um personagem de Adventure of Liberty: level, classe, equipamentos, conquistas e inventário.",
    "https://ytndnv4rux3qqrjt.public.blob.vercel-storage.com/uploads/og-20261230-personagem.jpg"],
  youtubers: ["Youtubers | AOL — Adventure of Liberty",
    "Criadores parceiros explorando o reino de Liberty em vídeo: conheça os youtubers oficiais de Adventure of Liberty.",
    "/assets/og/youtubers.jpg?v=2"],
  apoiadores: ["Apoiadores | AOL — Adventure of Liberty",
    "Faça parte da jornada de Adventure of Liberty: conheça quem apoia o reino e como entrar para essa história.",
    "/assets/og/apoiadores.jpg?v=2"],
  download: ["Download | AOL — Adventure of Liberty",
    "Baixe Adventure of Liberty para PC ou Android e entre no reino: escolha sua classe, explore a Red Forest e comece sua lenda em Liberty!",
    "/assets/media/download-fundo-desktop.webp"],
  classes: ["Classes | AOL — Adventure of Liberty",
    "Guerreiro, Mago, Curandeiro, Assassino ou Arcano: cinco caminhos, um destino. Conheça as classes de Liberty e escolha como sua lenda será contada!",
    "/assets/hero-classes.webp"],
  mapas: ["Mapas | AOL — Adventure of Liberty",
    "Da Red Forest de árvores escarlates a reinos ainda por revelar: explore os mapas de Liberty e descubra onde sua próxima aventura começa.",
    "/assets/hero-red-forest.webp"],
  dungeons: ["Dungeons | AOL — Adventure of Liberty",
    "Teias, ovos gigantes e uma Rainha esperando no escuro: encare as dungeons de Liberty em grupo e saia de lá lenda — ou não saia.",
    "/assets/media/capa-raid-aranha.webp"],
  equipe: ["Equipe | AOL — Adventure of Liberty",
    "Os criadores por trás do reino: conheça a equipe que constrói Adventure of Liberty, classe por classe, mapa por mapa.",
    "/assets/logo-aol-2026.webp"],
  faq: ["Perguntas Frequentes | AOL — Adventure of Liberty",
    "Tudo que um aventureiro precisa saber antes de entrar em Liberty: acesso, classes, download e o futuro do reino, respondido direto.",
    "/assets/hero-cta.webp"],
};

function esc(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;")
    .replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function limpo(s, max) {
  const t = String(s || "").replace(/[#*_>`\[\]()]/g, "").replace(/\s+/g, " ").trim();
  return t.length > max ? t.slice(0, max - 1).trim() + "…" : t;
}
function absoluta(u, padrao) {
  if (!u) return BASE + padrao;
  if (/^https?:\/\//.test(u)) return u;
  return BASE + (u.startsWith("/") ? u : "/" + u);
}

async function sb(path) {
  try {
    const r = await fetch(SUPABASE_URL + "/rest/v1/" + path, {
      headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY },
    });
    if (!r.ok) return null;
    const j = await r.json();
    return Array.isArray(j) ? j[0] || null : null;
  } catch (e) { return null; }
}

async function metaDoItem(tipo, slug, extra) {
  const s = encodeURIComponent(slug);
  if (tipo === "novidade") {
    const n = await sb(`news_posts?select=title,excerpt,cover_image_url&slug=eq.${s}&status=eq.published`);
    if (n) return [n.title + " | AOL — Adventure of Liberty",
      limpo(n.excerpt, 200) || "Leia a crônica completa do que mudou no reino de Liberty.",
      absoluta(n.cover_image_url, "https://ytndnv4rux3qqrjt.public.blob.vercel-storage.com/uploads/og-20261230-novidades.jpg")];
  } else if (tipo === "evento") {
    const e = await sb(`events?select=title,subtitle,excerpt,banner_image_url&slug=eq.${s}`);
    if (e) return [(e.title || "Evento") + " | AOL — Adventure of Liberty",
      limpo(e.excerpt || e.subtitle, 200) || "Participe deste evento de Liberty: regras, prazos e recompensas para a comunidade.",
      absoluta(e.banner_image_url, "https://ytndnv4rux3qqrjt.public.blob.vercel-storage.com/uploads/og-20261230-eventos.jpg")];
  } else if (tipo === "youtuber") {
    const y = await sb(`youtubers?select=name,description,avatar_image_url&slug=eq.${s}`);
    if (y) return [(y.name || "Youtuber") + " | AOL — Adventure of Liberty",
      limpo(y.description, 200) || "Um criador parceiro explorando o reino de Liberty em vídeo.",
      absoluta(y.avatar_image_url, "/assets/og/youtubers.jpg?v=2")];
  } else if (tipo === "post") {
    const y = await sb(`youtubers?select=id,name&slug=eq.${s}`);
    if (y) {
      const p = await sb(`youtuber_posts?select=title,excerpt,description,cover_image_url,thumbnail_url&youtuber_id=eq.${y.id}&slug=eq.${encodeURIComponent(extra)}&status=eq.published`);
      if (p) return [(p.title || "Vídeo") + " | AOL — Adventure of Liberty",
        limpo(p.excerpt || p.description, 200) || ("Aventura em Liberty contada por " + (y.name || "um criador parceiro") + "."),
        absoluta(p.cover_image_url || p.thumbnail_url, "/assets/og/youtubers.jpg?v=2")];
    }
  }
  return null;
}

const TEMPLATES = {
  secao: "/aol2.html", novidade: "/novidade.html", evento: "/evento.html",
  youtuber: "/youtuber.html", post: "/youtuber-post.html",
};

module.exports = async (req, res) => {
  const url = new URL(req.url, BASE);
  const tipo = url.searchParams.get("tipo") || "secao";
  /* Sitemap e paginas legais moram aqui (limite 12 funcoes Hobby);
     URLs publicas /sitemap.xml e /termos etc. via rewrites. */
  if (tipo === "sitemap") return require("./_sitemap.js")(req, res);
  if (tipo === "legal") { req.query = { doc: url.searchParams.get("doc") || "" }; return require("./_legal.js")(req, res); }
  const slug = url.searchParams.get("slug") || "";
  const extra = url.searchParams.get("extra") || "";
  const template = TEMPLATES[tipo] || "/index.html";
  const caminho = url.searchParams.get("caminho") || "/";

  let html = null;
  try {
    const r = await fetch(BASE + template, { headers: { "user-agent": "aol-pagina" } });
    if (r.ok) html = await r.text();
  } catch (e) { /* cai no fallback abaixo */ }
  if (!html) {
    res.statusCode = 302;
    res.setHeader("Location", template);
    return res.end();
  }

  let meta = null;
  if (tipo === "secao" && SECOES[slug]) {
    const [t, d, i] = SECOES[slug];
    meta = [t, d, absoluta(i, "/assets/hero-mundo.webp")];
  } else if (tipo !== "secao") {
    meta = await metaDoItem(tipo, slug, extra);
  }
  if (!meta && tipo !== "secao") res.setHeader("X-Robots-Tag", "noindex");
  if (meta) {
    const [titulo, desc, img] = meta;
    const bloco = [
      `<title>${esc(titulo)}</title>`,
      `<meta name="description" content="${esc(desc)}">`,
      `<link rel="canonical" href="${BASE}${esc(caminho)}">`,
      `<meta property="og:type" content="website">`,
      `<meta property="og:site_name" content="AOL — Adventure of Liberty">`,
      `<meta property="og:locale" content="pt_BR">`,
      `<meta property="og:title" content="${esc(titulo)}">`,
      `<meta property="og:description" content="${esc(desc)}">`,
      `<meta property="og:url" content="${BASE}${esc(caminho)}">`,
      `<meta property="og:image" content="${esc(img)}">`,
      ...((img.includes("og-20261230-") || img.includes("/assets/og/")) ? [`<meta property="og:image:width" content="1200">`, `<meta property="og:image:height" content="${img.includes("/assets/og/") ? "630" : "675"}">`, `<meta property="og:image:type" content="image/jpeg">`] : []),
      `<meta name="twitter:card" content="summary_large_image">`,
      `<meta name="twitter:title" content="${esc(titulo)}">`,
      `<meta name="twitter:description" content="${esc(desc)}">`,
      `<meta name="twitter:image" content="${esc(img)}">`,
    ].join("\n");
    html = html.replace(/<title>[\s\S]*?<meta name="twitter:image" content="[^"]*"\s*\/?>/, bloco);
    if (tipo !== "secao") {
      const ns = `<noscript><div class="wrap" style="padding:24px 0"><h2>${esc(titulo.replace(/ \| AOL.*$/, ""))}</h2><p>${esc(desc)}</p><p><a href="${BASE}${esc(caminho)}">Abrir esta página</a> · <a href="/novidades">Novidades</a> · <a href="/eventos">Eventos</a></p></div></noscript>`;
      html = html.replace("<!-- RODAPÉ -->", ns + "\n<!-- RODAPÉ -->");
    }
  }
  res.statusCode = 200;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60, stale-while-revalidate=300");
  res.end(html);
};
