/* Página Apoiadores: /apoiadores */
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

  /* Troca a <img> do banner da página pela mídia certa (vídeo/gif/áudio). */
  function setHeroMedia(imgEl, url) {
    if (!imgEl) return;
    if (!url) { imgEl.style.display = "none"; return; }
    imgEl.style.display = "";
    const tmp = document.createElement("div");
    tmp.innerHTML = mediaHTMLLocal(url, "", imgEl.alt || "", true);
    const el = tmp.firstElementChild;
    if (!el) return;
    if (el.tagName === "AUDIO") return; /* áudio não vira hero visual */
    el.id = imgEl.id;
    imgEl.replaceWith(el);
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
  (async function boot() {
    const grid = $("#supGrid");
    try {
      const headers = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` };
      const [texts, rows] = await Promise.all([
        fetch(`${SUPABASE_URL}/rest/v1/site_content?select=data&key=eq.apoiadores`, { headers }).then(r => r.json()).then(r => r[0]?.data || {}).catch(() => ({})),
        fetch(`${SUPABASE_URL}/rest/v1/supporters?select=*&order=sort.asc,created_at.asc`, { headers }).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }),
      ]);
      if (texts.eyebrow) $("#supEyebrow").textContent = texts.eyebrow;
      if (texts.heading) $("#supHeading").textContent = texts.heading;
      if (texts.intro) $("#supIntro").textContent = texts.intro;
      applySectionStyle($("#apoiadores"), texts);
      if (texts.banner_image_url) {
        setHeroMedia($("#supHeroImg"), texts.banner_image_url);
        $("#supHero").hidden = false;
      }
      if (!rows.length) { grid.innerHTML = `<p class="event-empty">Nenhum apoiador cadastrado ainda.</p>`; return; }
      grid.innerHTML = rows.map(s => {
        const inner = `${s.img ? mediaHTMLLocal(s.img, "", s.name, true) : ""}
          <h3>${escapeHtml(s.name)}</h3>
          ${s.role ? `<p class="sup-role">${escapeHtml(s.role)}</p>` : ""}`;
        return `<article class="supporter-card">${s.link ? `<a href="${escapeHtml(s.link)}" target="_blank" rel="noopener" style="color:inherit;text-decoration:none">${inner}</a>` : inner}</article>`;
      }).join("");
    } catch (e) {
      if (grid) grid.innerHTML = `<p class="event-empty">Nenhum apoiador cadastrado ainda.</p>`;
    }
  })();
})();
