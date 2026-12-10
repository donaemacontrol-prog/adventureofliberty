/* Página Youtubers: /youtubers */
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
  /* ---------- coverflow de youtubers (mesmo card da Equipe/Apoiadores:
     nome em cima, imagem vertical, título embaixo) ----------
     Imagem = avatar (y.avatar_image_url, editável no admin); sem avatar,
     o logotipo do AOL como placeholder. O banner é largo e fica só para a
     página de detalhe do canal — nunca no card. */
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cardMedia = y => {
    const html = y.avatar_image_url ? mediaHTMLLocal(y.avatar_image_url, "", y.name, true) : "";
    if (html) return html;
    return `<div class="cf-ph" aria-hidden="true"><img src="/assets/logo-aol.webp" alt="AOL" class="cf-logo-ph"></div>`;
  };
  let ytIdx = 0, ytTimer = null, ytPausedUntil = 0, ytCount = 0, ytPaused = false, ytHover = false, ytHoverIdx = -1, ytHoverFromSide = false;
  function ytRender(i) {
    const stage = $("#ytStage"); if (!stage || !ytCount) return;
    ytIdx = ((i % ytCount) + ytCount) % ytCount;
    $$(".cf-card", stage).forEach(card => {
      const d = +card.dataset.idx - ytIdx;
      const cls = d === 0 ? "cf-pos-0" : d === 1 ? "cf-pos-1" : d === -1 ? "cf-pos-n1"
        : d === 2 ? "cf-pos-2" : d === -2 ? "cf-pos-n2" : d >= 3 ? "cf-pos-3" : d <= -3 ? "cf-pos-n3" : "cf-hidden";
      /* Preserva o verso aberto ao reescrever o className. */
      card.className = "cf-card cf-flip " + cls + (+card.dataset.idx === ytHoverIdx ? " flipped" : "");
    });
    $$(".cf-dot", $("#ytDots")).forEach((d, j) => d.classList.toggle("active", j === ytIdx));
  }
  function ytPause() { ytPausedUntil = Date.now() + 12000; }
  /* Flip por hover (só o hover vira; o clique navega). Virar pausa o avanço;
     desvirar retoma após 5s. */
  function ytUnflip() {
    const stage = $("#ytStage");
    if (stage) $$(".cf-card", stage).forEach(c => c.classList.remove("flipped"));
    ytHoverIdx = -1; ytHoverFromSide = false; ytPaused = false;
  }
  function ytFlipCard(card, flip) {
    if (!card) return;
    const idx = +card.dataset.idx;
    if (flip) {
      ytUnflip();
      card.classList.add("flipped");
      ytHoverIdx = idx;
      ytPaused = true;
    } else {
      card.classList.remove("flipped");
      if (ytHoverIdx === idx) ytHoverIdx = -1;
      ytPaused = ytHoverIdx >= 0;
      if (!ytPaused) ytPausedUntil = Date.now() + 5000;
    }
  }
  function initYtFlow(rows) {
    const stage = $("#ytStage"), dots = $("#ytDots"), flow = $("#ytFlow");
    ytCount = rows.length;
    stage.innerHTML = rows.map((y, i) => {
      const href = "/youtubers/" + encodeURIComponent(y.slug);
      const desc = String(y.description || "").trim();
      const back = desc ? linkifyHtml(desc) : escapeHtml(y.name);
      /* Frente: nome, imagem e o botão "Ver Canal" no rodapé (onde estava
         o texto "Youtuber"); sem URL do canal, volta o texto "Youtuber". */
      const cta = y.channel_url
        ? `<div class="cf-cta"><a class="btn btn-hero cf-ver-canal" href="${escapeHtml(y.channel_url)}" target="_blank" rel="noopener">Ver Canal</a></div>`
        : `<div class="cf-title">Youtuber</div>`;
      const inner = `<div class="cf-inner"><div class="cf-face cf-front">`
        + `<div class="cf-name">${escapeHtml(y.name)}</div>`
        + `<div class="cf-media">${cardMedia(y)}</div>`
        + cta
        + `</div><div class="cf-face cf-back">`
        + `<div class="cf-back-eyebrow">Sobre o canal</div>`
        + `<div class="cf-back-name">${escapeHtml(y.name)}</div>`
        + `<div class="cf-back-desc">${back}</div>`
        + `</div></div>`;
      return `<article class="cf-card cf-flip" data-idx="${i}" data-href="${escapeHtml(href)}" role="button" tabindex="0" aria-label="${escapeHtml(y.name)}">${inner}</article>`;
    }).join("");
    dots.innerHTML = rows.map(() => `<button type="button" class="cf-dot" aria-label="Ir para o card"></button>`).join("");
    flow.classList.toggle("cf-single", rows.length <= 1);
    flow.hidden = false;
    $$(".cf-card", stage).forEach(card => card.addEventListener("click", () => {
      const idx = +card.dataset.idx;
      /* Card lateral: só vem para frente. Card ativo: vai para a página
         do canal (o clique NÃO vira o card — só o hover vira). */
      if (idx !== ytIdx) { ytUnflip(); ytPause(); ytRender(idx); return; }
      location.href = card.dataset.href;
    }));
    $$(".cf-card", stage).forEach(card => card.addEventListener("keydown", e => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      const idx = +card.dataset.idx;
      if (idx !== ytIdx) { ytUnflip(); ytPause(); ytRender(idx); return; }
      location.href = card.dataset.href;
    }));
    /* "Ver Canal" abre o YouTube em nova aba e NÃO dispara a navegação
       do card (o clique não sobe para o article). */
    $$(".cf-ver-canal", stage).forEach(a => a.addEventListener("click", e => { e.stopPropagation(); }));
    /* Hover vira QUALQUER card (ativo ou lateral) mostrando a descrição
       no verso e pausa o avanço. Lateral: vem para o centro e vira; o
       mouseleave imediato (o card se moveu) é ignorado uma vez. */
    const hoverable = window.matchMedia("(hover:hover)").matches;
    if (hoverable) {
      $$(".cf-card", stage).forEach(card => {
        card.addEventListener("mouseenter", () => {
          const idx = +card.dataset.idx;
          if (idx !== ytIdx) {
            ytRender(idx);
            ytFlipCard(card, true);
            ytHoverFromSide = true;
          } else {
            if (!card.classList.contains("flipped")) ytFlipCard(card, true);
            ytHoverFromSide = false;
          }
        });
        card.addEventListener("mouseleave", () => {
          const idx = +card.dataset.idx;
          if (ytHoverFromSide && ytHoverIdx === idx) { ytHoverFromSide = false; return; }
          if (ytHoverIdx === idx) ytFlipCard(card, false);
        });
      });
    }
    /* Mouse por cima do carrossel (mesmo fora do card) pausa o avanço;
       sair do carrossel desvira um flip por hover e retoma. */
    flow.addEventListener("mouseenter", () => { ytHover = true; });
    flow.addEventListener("mouseleave", () => {
      ytHover = false;
      if (ytHoverIdx >= 0) {
        const c = stage.querySelector(`.cf-card[data-idx="${ytHoverIdx}"]`);
        if (c) ytFlipCard(c, false);
      } else ytPausedUntil = Date.now() + 5000;
    });
    $$(".cf-dot", dots).forEach((d, j) => d.addEventListener("click", () => { ytUnflip(); ytPause(); ytRender(j); }));
    const prev = $("#ytPrev"), next = $("#ytNext");
    if (prev && !prev.dataset.bound) { prev.dataset.bound = "1"; prev.addEventListener("click", () => { ytUnflip(); ytPause(); ytRender(ytIdx - 1); }); }
    if (next && !next.dataset.bound) { next.dataset.bound = "1"; next.addEventListener("click", () => { ytUnflip(); ytPause(); ytRender(ytIdx + 1); }); }
    stage.addEventListener("keydown", e => {
      if (e.key === "ArrowLeft") { ytUnflip(); ytPause(); ytRender(ytIdx - 1); }
      if (e.key === "ArrowRight") { ytUnflip(); ytPause(); ytRender(ytIdx + 1); }
    });
    document.addEventListener("keydown", e => {
      if (ytCount <= 1) return;
      const r = stage.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      if (e.key === "ArrowLeft") { ytUnflip(); ytPause(); ytRender(ytIdx - 1); }
      if (e.key === "ArrowRight") { ytUnflip(); ytPause(); ytRender(ytIdx + 1); }
    });
    let tx = null;
    stage.addEventListener("touchstart", e => { tx = e.changedTouches[0].clientX; }, { passive: true });
    stage.addEventListener("touchend", e => {
      if (tx === null) return;
      const dx = e.changedTouches[0].clientX - tx; tx = null;
      if (Math.abs(dx) > 40) { ytUnflip(); ytPause(); ytRender(ytIdx + (dx < 0 ? 1 : -1)); }
    }, { passive: true });
    ytRender(0);
    if (!ytTimer && !reducedMotion && rows.length > 1) ytTimer = setInterval(() => {
      if (ytPaused || ytHover || Date.now() < ytPausedUntil) return; ytRender(ytIdx + 1);
    }, 5000);
  }
  (async function boot() {
    const loading = $("#ytLoading"), empty = $("#ytEmpty");
    try {
      const [texts, rows] = await Promise.all([
        fetch(`${SUPABASE_URL}/rest/v1/site_content?select=data&key=eq.youtubers`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } }).then(r => r.json()).then(r => r[0]?.data || {}).catch(() => ({})),
        fetch(`${SUPABASE_URL}/rest/v1/youtubers?select=*&order=sort.asc,created_at.asc`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } }).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }),
      ]);
      if (texts.eyebrow) $("#ytEyebrow").textContent = texts.eyebrow;
      if (texts.heading) $("#ytHeading").textContent = texts.heading;
      if (texts.intro) $("#ytIntro").textContent = texts.intro;
      applySectionStyle($("#youtubers"), texts);
      if (texts.banner_image_url) {
        setHeroMedia($("#ytHeroImg"), texts.banner_image_url);
        $("#ytHero").hidden = false;
      }
      if (loading) loading.hidden = true;
      if (!rows.length) { if (empty) empty.hidden = false; return; }
      initYtFlow(rows);
    } catch (e) {
      if (loading) loading.hidden = true;
      if (empty) empty.hidden = false;
    }
  })();
})();
