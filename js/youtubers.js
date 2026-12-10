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
  /* Defeito do avanço automático (antes): o setInterval era travado pela
     flag ytPaused, que só era limpa por um mouseleave do card. Ao passar
     o mouse num card lateral, o card vinha para o centro e o mouseleave
     imediato era engolido uma vez (ytHoverFromSide); se o ponteiro saísse
     do card por cima do palco/dots/setas, nenhum outro mouseleave
     disparava, ytPaused ficava true para sempre e o carrossel nunca mais
     avançava. Agora a pausa é derivada no tick (ponteiro sobre o
     carrossel, card virado no DOM ou cooldown após a última interação) e
     o timer é um setTimeout que se reagenda sozinho — não há flag que
     possa ficar presa. */
  let ytIdx = 0, ytTimer = null, ytPausedUntil = 0, ytCount = 0, ytHoverIdx = -1, ytFlipTimer = null;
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
  function ytIsPaused() {
    const flow = $("#ytFlow");
    if (flow && flow.matches(":hover")) return true;
    const stage = $("#ytStage");
    if (stage && stage.querySelector(".cf-card.flipped")) return true;
    return Date.now() < ytPausedUntil;
  }
  function ytArm(delay) {
    if (ytTimer) clearTimeout(ytTimer);
    ytTimer = setTimeout(ytTick, delay == null ? 5000 : delay);
  }
  function ytTick() {
    if (reducedMotion || ytCount <= 1) return;
    /* Rede de segurança: ponteiro fora do carrossel e um flip por hover
       preso (mouseleave perdido) — desvira e retoma em vez de travar. */
    const flow = $("#ytFlow");
    if (flow && !flow.matches(":hover") && ytHoverIdx >= 0) {
      const stage = $("#ytStage");
      const c = stage && stage.querySelector(`.cf-card[data-idx="${ytHoverIdx}"]`);
      if (c) ytFlipCard(c, false);
    }
    if (ytIsPaused()) { ytArm(1000); return; }
    ytRender(ytIdx + 1);
    ytArm(5000);
  }
  /* Próximo avanço 5s após a última interação (e 5s limpos quando parado). */
  function ytResume(delay) { ytPausedUntil = Date.now() + (delay || 5000); ytArm(delay || 5000); }
  /* Flip por hover (só o hover vira; o clique navega). Virar pausa o avanço;
     desvirar retoma após 5s. */
  function ytUnflip() {
    const stage = $("#ytStage");
    if (stage) $$(".cf-card", stage).forEach(c => c.classList.remove("flipped"));
    ytHoverIdx = -1;
    if (ytFlipTimer) { clearTimeout(ytFlipTimer); ytFlipTimer = null; }
  }
  function ytFlipCard(card, flip) {
    if (!card) return;
    const idx = +card.dataset.idx;
    if (flip) {
      ytUnflip();
      card.classList.add("flipped");
      ytHoverIdx = idx;
    } else {
      card.classList.remove("flipped");
      if (ytHoverIdx === idx) ytHoverIdx = -1;
      if (ytHoverIdx < 0) ytResume(5000);
    }
  }
  /* Flip por hover com pequeno atraso (intenção): um passe rápido do mouse
     até o botão "Ver Canal" não vira o card. Só vira se o ponteiro
     continuar sobre o card — e FORA do botão — no momento do flip. */
  function ytHoverFlip(card) {
    if (ytFlipTimer) clearTimeout(ytFlipTimer);
    const idx = +card.dataset.idx;
    ytFlipTimer = setTimeout(() => {
      ytFlipTimer = null;
      if (!card.isConnected || !card.matches(":hover")) return;
      const cta = card.querySelector(".cf-ver-canal");
      if (cta && cta.matches(":hover")) return;
      if (idx !== ytIdx) ytRender(idx);
      if (!card.classList.contains("flipped")) ytFlipCard(card, true);
      ytHoverIdx = idx;
    }, 250);
  }
  function ytHoverUnflip(card) {
    if (ytFlipTimer) { clearTimeout(ytFlipTimer); ytFlipTimer = null; }
    const idx = +card.dataset.idx;
    if (ytHoverIdx === idx && card.classList.contains("flipped")) ytFlipCard(card, false);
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
      /* Card lateral: só vem para frente. Card ativo virado: o clique
         mostra a frente de novo e retoma o avanço (em vez de navegar).
         Card ativo na frente: vai para a página do canal (o clique NÃO
         vira o card — só o hover vira). */
      if (idx !== ytIdx) { ytUnflip(); ytResume(5000); ytRender(idx); return; }
      if (card.classList.contains("flipped")) { ytUnflip(); ytResume(5000); return; }
      location.href = card.dataset.href;
    }));
    $$(".cf-card", stage).forEach(card => card.addEventListener("keydown", e => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      const idx = +card.dataset.idx;
      if (idx !== ytIdx) { ytUnflip(); ytResume(5000); ytRender(idx); return; }
      if (card.classList.contains("flipped")) { ytUnflip(); ytResume(5000); return; }
      location.href = card.dataset.href;
    }));
    /* "Ver Canal" abre o YouTube em nova aba e NÃO dispara a navegação
       do card (o clique não sobe para o article). Passar o mouse sobre
       o botão cancela um flip por hover pendente, para o botão nunca
       sumir debaixo do verso no caminho do mouse. */
    $$(".cf-ver-canal", stage).forEach(a => {
      a.addEventListener("click", e => { e.stopPropagation(); });
      a.addEventListener("mouseenter", () => {
        if (ytFlipTimer) { clearTimeout(ytFlipTimer); ytFlipTimer = null; }
      });
    });
    /* Hover vira QUALQUER card (ativo ou lateral) mostrando a descrição
       no verso e pausa o avanço. Lateral: vem para o centro e vira. */
    const hoverable = window.matchMedia("(hover:hover)").matches;
    if (hoverable) {
      $$(".cf-card", stage).forEach(card => {
        card.addEventListener("mouseenter", () => ytHoverFlip(card));
        card.addEventListener("mouseleave", () => ytHoverUnflip(card));
      });
    }
    /* Sair do carrossel desvira um flip por hover e retoma o avanço.
       Ponteiro fora da janela: o mesmo, para o flip nunca ficar preso. */
    flow.addEventListener("mouseleave", () => {
      if (ytHoverIdx >= 0) {
        const c = stage.querySelector(`.cf-card[data-idx="${ytHoverIdx}"]`);
        if (c) ytFlipCard(c, false);
      } else ytResume(5000);
    });
    document.addEventListener("mouseleave", () => {
      if (ytHoverIdx >= 0) {
        const c = stage.querySelector(`.cf-card[data-idx="${ytHoverIdx}"]`);
        if (c) ytFlipCard(c, false);
      }
    });
    $$(".cf-dot", dots).forEach((d, j) => d.addEventListener("click", () => { ytUnflip(); ytResume(5000); ytRender(j); }));
    const prev = $("#ytPrev"), next = $("#ytNext");
    if (prev && !prev.dataset.bound) { prev.dataset.bound = "1"; prev.addEventListener("click", () => { ytUnflip(); ytResume(5000); ytRender(ytIdx - 1); }); }
    if (next && !next.dataset.bound) { next.dataset.bound = "1"; next.addEventListener("click", () => { ytUnflip(); ytResume(5000); ytRender(ytIdx + 1); }); }
    stage.addEventListener("keydown", e => {
      if (e.key === "ArrowLeft") { ytUnflip(); ytResume(5000); ytRender(ytIdx - 1); }
      if (e.key === "ArrowRight") { ytUnflip(); ytResume(5000); ytRender(ytIdx + 1); }
    });
    document.addEventListener("keydown", e => {
      if (ytCount <= 1) return;
      const r = stage.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      if (e.key === "ArrowLeft") { ytUnflip(); ytResume(5000); ytRender(ytIdx - 1); }
      if (e.key === "ArrowRight") { ytUnflip(); ytResume(5000); ytRender(ytIdx + 1); }
    });
    let tx = null;
    stage.addEventListener("touchstart", e => { tx = e.changedTouches[0].clientX; }, { passive: true });
    stage.addEventListener("touchend", e => {
      if (tx === null) return;
      const dx = e.changedTouches[0].clientX - tx; tx = null;
      if (Math.abs(dx) > 40) { ytUnflip(); ytResume(5000); ytRender(ytIdx + (dx < 0 ? 1 : -1)); }
    }, { passive: true });
    ytRender(0);
    if (!reducedMotion && rows.length > 1) ytArm(5000);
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
