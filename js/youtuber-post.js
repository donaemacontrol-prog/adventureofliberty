/* Página de um vídeo/post do Youtuber: /youtubers/<slug>/<post> */
(function () {
  const SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
  const $ = (s, c = document) => c.querySelector(s);
  const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const aolImg = u => { const s = String(u || ""); return s.startsWith("assets/") ? "/" + s : s; };

  /* Mídia por tipo (imagem/gif/vídeo/áudio): usa js/main.js quando carregou,
     senão o fallback local (por extensão e link do Giphy). */
  function mediaHTMLLocal(url, cls, alt, decorative) {
    if (window.aolMediaHTML) return window.aolMediaHTML(url, cls, alt, decorative);
    const raw = String(url || "").trim();
    if (!raw) return "";
    const u = raw.toLowerCase().split(/[?#]/)[0];
    const c = cls ? ` class="${cls}"` : "";
    const a = alt ? ` alt="${escapeHtml(alt)}"` : ` alt=""`;
    if (/\.(mp4|webm|mov|mkv)$/.test(u)) {
      const src = escapeHtml(aolImg(raw));
      return decorative ? `<video${c} src="${src}" autoplay muted loop playsinline preload="metadata"${a}></video>` : `<video${c} src="${src}" controls preload="metadata"${a}></video>`;
    }
    if (/\.(mp3|wav|ogg|m4a)$/.test(u)) return `<audio${c} src="${escapeHtml(aolImg(raw))}" controls preload="metadata"></audio>`;
    const gm = raw.match(/giphy\.com\/gifs\/(?:[^\/?#]*-)?([a-zA-Z0-9]+)/);
    const imgSrc = gm ? `https://media.giphy.com/media/${gm[1]}/giphy.gif` : raw;
    return `<img${c} src="${escapeHtml(aolImg(imgSrc))}"${a} loading="lazy" decoding="async">`;
  }
  const linkifyHtml = s => escapeHtml(s)
    .replace(/\n/g, "<br>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a class="inline-link" href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
  /* Estilo editável da seção (painel admin): usa o helper genérico de
     js/main.js quando carregou, senão o fallback local. */
  function applySectionStyle(el, data) {
    if (window.aolApplySectionStyle) return window.aolApplySectionStyle(el, data);
    if (!el || !data || !data.section_style) return;
    const st = data.section_style;
    if (st.background_color) el.style.backgroundColor = st.background_color;
    if (st.background_image) el.style.backgroundImage = `url(${aolImg(st.background_image)})`;
    if (st.text_color) el.style.color = st.text_color;
  }
  const parts = location.pathname.replace(/^\/youtubers\//, "").replace(/\/$/, "").split("/");
  const yslug = decodeURIComponent(parts[0] || ""), pslug = decodeURIComponent(parts[1] || "");
  function youtubeId(url) {
    const m = String(url || "").match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/);
    return m ? m[1] : null;
  }
  /* Normalização de mídia (embed, link compartilhado, upload): o código
     principal está em js/main.js; aqui só o fallback caso ele não carregue. */
  function videoHTML(url) {
    if (window.aolVideoHTML) return window.aolVideoHTML(url);
    const yt = youtubeId(url);
    if (yt) return `<div class="news-block-video"><iframe src="https://www.youtube.com/embed/${yt}" title="Vídeo" frameborder="0" allowfullscreen loading="lazy"></iframe></div>`;
    return mediaHTMLLocal(url, "news-block-video", "", false);
  }
  function gifSrc(url) {
    return window.aolGifURL ? window.aolGifURL(url) : url;
  }
  function blockHTML(b) {
    const content = String(b.content || "");
    if (b.type === "title") return `<h4 class="news-block-title">${linkifyHtml(content)}</h4>`;
    if (b.type === "image" || b.type === "gif") return mediaHTMLLocal(b.type === "gif" ? gifSrc(content) : content, "news-block-img", "", false);
    if (b.type === "video") {
      return videoHTML(content);
    }
    return `<p>${linkifyHtml(content)}</p>`;
  }
  function blocks(full) {
    const text = String(full || "");
    try {
      const parsed = JSON.parse(text);
      if (parsed && Array.isArray(parsed.blocks) && parsed.blocks.length) return parsed.blocks;
    } catch (e) { /* texto simples */ }
    return text.split("\n").filter(p => p.trim()).map(p => ({ type: "text", content: p }));
  }
  (async function boot() {
    const el = $("#ytPostDetail");
    try {
      const headers = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` };
      const yres = await fetch(`${SUPABASE_URL}/rest/v1/youtubers?select=id,name,slug&slug=eq.${encodeURIComponent(yslug)}`, { headers });
      const yrows = await yres.json();
      if (!yrows.length) throw new Error("sem youtuber");
      const y = yrows[0];
      $("#ytPostBack").href = "/youtubers/" + encodeURIComponent(y.slug);
      $("#ytPostBack").textContent = "← Voltar para " + y.name;
      const pres = await fetch(`${SUPABASE_URL}/rest/v1/youtuber_posts?select=*&youtuber_id=eq.${y.id}&slug=eq.${encodeURIComponent(pslug)}&status=eq.published`, { headers });
      if (!pres.ok) throw new Error("HTTP " + pres.status);
      const prows = await pres.json();
      if (!prows.length) throw new Error("sem post");
      const p = prows[0];
      const videoTop = p.video_url ? videoHTML(p.video_url) : "";
      el.innerHTML = `
        <time>${p.published_at ? new Date(p.published_at).toLocaleDateString(window.aolLocale ? window.aolLocale() : "pt-BR") : ""}</time>
        <h2>${escapeHtml(p.title)}</h2>
        ${p.excerpt ? `<p class="news-excerpt">${linkifyHtml(p.excerpt)}</p>` : ""}
        ${p.cover_image_url ? `<div class="news-cover">${mediaHTMLLocal(p.cover_image_url, "", p.title, false)}</div>` : ""}
        ${videoTop}
        <div class="news-detail-body">${blocks(p.content).map(blockHTML).join("")}</div>
        <div class="news-detail-nav"><a class="btn btn-gold" href="/youtubers/${encodeURIComponent(y.slug)}">Ver mais de ${escapeHtml(y.name)}</a></div>`;
      applySectionStyle($("#ytpost"), p);
    } catch (e) {
      if (el) el.innerHTML = `<h2>Vídeo não encontrado</h2><p>Esse vídeo não existe ou foi removido.</p>`;
    }
  })();
})();
