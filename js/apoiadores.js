/* Página Apoiadores: /apoiadores */
(function () {
  const SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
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
  /* ---------- coverflow de apoiadores (nome em cima, imagem vertical,
     título embaixo — sem outros textos no card) ---------- */
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const monogram = name => {
    const words = String(name || "").trim().split(/\s+/).filter(w => /[A-Za-zÀ-ÿ0-9]/.test(w));
    if (!words.length) return "A";
    const first = words[0][0], last = words.length > 1 ? words[words.length - 1][0] : "";
    return (first + last).toUpperCase();
  };
  const cardMedia = s => {
    const html = s.img ? mediaHTMLLocal(s.img, "", s.name, true) : "";
    if (html) return html;
    return `<div class="cf-ph" aria-hidden="true"><span class="cf-mono">${escapeHtml(monogram(s.name))}</span><span class="cf-diamond"></span></div>`;
  };
  let supIdx = 0, supTimer = null, supPausedUntil = 0, supCount = 0;
  function supRender(i) {
    const stage = $("#supStage"); if (!stage || !supCount) return;
    supIdx = ((i % supCount) + supCount) % supCount;
    $$(".cf-card", stage).forEach(card => {
      const d = +card.dataset.idx - supIdx;
      const cls = d === 0 ? "cf-pos-0" : d === 1 ? "cf-pos-1" : d === -1 ? "cf-pos-n1"
        : d === 2 ? "cf-pos-2" : d === -2 ? "cf-pos-n2" : d >= 3 ? "cf-pos-3" : d <= -3 ? "cf-pos-n3" : "cf-hidden";
      card.className = "cf-card " + cls;
    });
    $$(".cf-dot", $("#supDots")).forEach((d, j) => d.classList.toggle("active", j === supIdx));
  }
  function supPause() { supPausedUntil = Date.now() + 12000; }
  function initSupFlow(rows) {
    const stage = $("#supStage"), dots = $("#supDots"), flow = $("#supFlow");
    supCount = rows.length;
    stage.innerHTML = rows.map((s, i) => {
      const inner = `<div class="cf-name">${escapeHtml(s.name)}</div>`
        + `<div class="cf-media">${cardMedia(s)}</div>`
        + (s.role ? `<div class="cf-title">${escapeHtml(s.role)}</div>` : "");
      const tag = s.link ? "a" : "article";
      const href = s.link ? ` href="${escapeHtml(s.link)}" target="_blank" rel="noopener"` : "";
      return `<${tag} class="cf-card" data-idx="${i}"${href} role="button" aria-label="${escapeHtml(s.name)}">${inner}</${tag}>`;
    }).join("");
    dots.innerHTML = rows.map(() => `<button type="button" class="cf-dot" aria-label="Ir para o card"></button>`).join("");
    flow.classList.toggle("cf-single", rows.length <= 1);
    flow.hidden = false;
    $$(".cf-card", stage).forEach(card => card.addEventListener("click", e => {
      const idx = +card.dataset.idx;
      if (idx !== supIdx) { e.preventDefault(); supPause(); supRender(idx); }
    }));
    $$(".cf-dot", dots).forEach((d, j) => d.addEventListener("click", () => { supPause(); supRender(j); }));
    const prev = $("#supPrev"), next = $("#supNext");
    if (prev && !prev.dataset.bound) { prev.dataset.bound = "1"; prev.addEventListener("click", () => { supPause(); supRender(supIdx - 1); }); }
    if (next && !next.dataset.bound) { next.dataset.bound = "1"; next.addEventListener("click", () => { supPause(); supRender(supIdx + 1); }); }
    stage.addEventListener("keydown", e => {
      if (e.key === "ArrowLeft") { supPause(); supRender(supIdx - 1); }
      if (e.key === "ArrowRight") { supPause(); supRender(supIdx + 1); }
    });
    document.addEventListener("keydown", e => {
      if (supCount <= 1) return;
      const r = stage.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      if (e.key === "ArrowLeft") { supPause(); supRender(supIdx - 1); }
      if (e.key === "ArrowRight") { supPause(); supRender(supIdx + 1); }
    });
    let tx = null;
    stage.addEventListener("touchstart", e => { tx = e.changedTouches[0].clientX; }, { passive: true });
    stage.addEventListener("touchend", e => {
      if (tx === null) return;
      const dx = e.changedTouches[0].clientX - tx; tx = null;
      if (Math.abs(dx) > 40) { supPause(); supRender(supIdx + (dx < 0 ? 1 : -1)); }
    }, { passive: true });
    supRender(0);
    if (!supTimer && !reducedMotion && rows.length > 1) supTimer = setInterval(() => {
      if (Date.now() < supPausedUntil) return; supRender(supIdx + 1);
    }, 6000);
  }
  (async function boot() {
    const loading = $("#supLoading"), empty = $("#supEmpty");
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
      if (loading) loading.hidden = true;
      if (!rows.length) { if (empty) empty.hidden = false; return; }
      initSupFlow(rows);
    } catch (e) {
      if (loading) loading.hidden = true;
      if (empty) empty.hidden = false;
    }
  })();
})();
