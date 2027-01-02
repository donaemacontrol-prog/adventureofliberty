/* AOL — sitemap.xml dinâmico: rotas públicas + conteúdo publicado (Supabase, chave pública). */
"use strict";
const BASE = "https://www.adventureofliberty.com";
const SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
const SUPABASE_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
const ROTAS = ["/","/novidades","/eventos","/dev","/download","/classes","/mapas","/dungeons","/equipe","/faq","/youtubers","/apoiadores","/conta","/suporte","/termos","/privacidade","/conduta","/banimentos","/compras-e-reembolsos","/conteudo-dos-jogadores"];
function esc(s){return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
async function sb(path){
  try{
    const r=await fetch(SUPABASE_URL+"/rest/v1/"+path,{headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+SUPABASE_KEY}});
    if(!r.ok) return [];
    const j=await r.json(); return Array.isArray(j)?j:[];
  }catch(e){return [];}
}
module.exports = async (req,res) => {
  const urls = ROTAS.map(p=>({loc:BASE+p}));
  const [news,events,yts,posts] = await Promise.all([
    sb("news_posts?select=slug,published_at,updated_at&status=eq.published&order=created_at.desc&limit=500"),
    sb("events?select=slug&limit=200"),
    sb("youtubers?select=slug&limit=200"),
    sb("youtuber_posts?select=slug,youtubers(slug)&status=eq.published&limit=500"),
  ]);
  for(const n of news) if(n.slug) urls.push({loc:BASE+"/novidades/"+n.slug,lastmod:(n.updated_at||n.published_at||"").slice(0,10)});
  for(const e of events) if(e.slug) urls.push({loc:BASE+"/eventos/"+e.slug});
  for(const y of yts) if(y.slug) urls.push({loc:BASE+"/youtubers/"+y.slug});
  for(const p of posts) if(p.slug&&p.youtubers&&p.youtubers.slug) urls.push({loc:BASE+"/youtubers/"+p.youtubers.slug+"/"+p.slug});
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(u=>"  <url><loc>"+esc(u.loc)+"</loc>"+(u.lastmod?"<lastmod>"+esc(u.lastmod)+"</lastmod>":"")+"</url>").join("\n") +
    "\n</urlset>\n";
  res.statusCode=200;
  res.setHeader("Content-Type","application/xml; charset=utf-8");
  res.setHeader("Cache-Control","public, s-maxage=3600, stale-while-revalidate=86400");
  res.end(xml);
};
