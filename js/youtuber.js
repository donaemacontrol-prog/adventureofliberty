/* Página de um Youtuber: /youtubers/<slug> — hero do canal + vídeos */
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
  const slug = decodeURIComponent(location.pathname.replace(/^\/youtubers\//, "").replace(/\/$/, ""));
  (async function boot() {
    const detail = $("#ytDetail"), list = $("#ytPosts");
    try {
      const headers = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` };
      const res = await fetch(`${SUPABASE_URL}/rest/v1/youtubers?select=*&slug=eq.${encodeURIComponent(slug)}`, { headers });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const rows = await res.json();
      if (!rows.length) throw new Error("sem youtuber");
      const y = rows[0];
      detail.innerHTML = `<div class="yt-hero">
          ${y.banner_image_url ? mediaHTMLLocal(y.banner_image_url, "", "Banner do canal " + y.name, true) : ""}
          <div class="yt-hero-body">
            ${y.avatar_image_url ? mediaHTMLLocal(y.avatar_image_url, "yt-avatar", y.name, true) : ""}
            <div style="flex:1;min-width:220px"><h2>${escapeHtml(y.name)}</h2>
            ${y.description ? `<p>${linkifyHtml(y.description)}</p>` : ""}</div>
            ${y.channel_url ? `<a class="btn btn-gold" href="${escapeHtml(y.channel_url)}" target="_blank" rel="noopener">Ir para o canal</a>` : ""}
          </div></div>`;
      applySectionStyle($("#youtuber"), y);
      const posts = await fetch(`${SUPABASE_URL}/rest/v1/youtuber_posts?select=*&youtuber_id=eq.${y.id}&status=eq.published&order=published_at.desc`, { headers }).then(r => r.ok ? r.json() : []);
      if (!posts.length) { list.innerHTML = `<p class="event-empty">Nenhum vídeo publicado ainda.</p>`; return; }
      list.innerHTML = posts.map(p => {
        const href = `/youtubers/${encodeURIComponent(y.slug)}/${encodeURIComponent(p.slug)}`;
        const img = p.cover_image_url ? `<a class="news-thumb" href="${href}">${mediaHTMLLocal(p.cover_image_url, "epic-img visible", p.title, true)}</a>` : "";
        return `<article class="news-card reveal visible">${img}<div class="news-body">
          <time>${p.published_at ? new Date(p.published_at).toLocaleDateString("pt-BR") : ""}</time>
          <h3><a href="${href}">${escapeHtml(p.title)}</a></h3>
          <p>${linkifyHtml(p.excerpt || "")}</p>
          <a class="link-btn" href="${href}">Ver vídeo</a></div></article>`;
      }).join("");
    } catch (e) {
      if (detail) detail.innerHTML = `<h2>Canal não encontrado</h2><p>Esse canal não existe ou foi removido.</p>`;
      if (list) list.innerHTML = "";
    }
  })();
})();
