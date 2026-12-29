/* Página Apoiadores: /apoiadores */
(function () {
  const SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const aolImg = u => { const s = String(u || ""); return s.startsWith("assets/") ? "/" + s : s; };
  /* Código Pix copia-e-cola do bloco de apoio (mesmo conteúdo do QR
     publicado): padrão quando a config do painel não traz outro.
     Não é exibido na página — só é copiado pelo botão. */
  const SUPPORT_PIX_FALLBACK = "00020126580014BR.GOV.BCB.PIX0136f8c242ae-3d9b-4687-906b-e7df703db5505204000053039865802BR592564.391.416 KAUE APEZATO V6009SAO PAULO61080540900062250521JF4cQK9MVNjAxUHd9w4q263045BB8";
  let supportPixCode = SUPPORT_PIX_FALLBACK;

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
  /* ---------- coverflow de apoiadores (nome em cima, imagem preenchendo
     o card todo, título embaixo — mesmo layout da Equipe/Youtubers).
     O card vira por hover (como os outros dois) e por clique quando não
     há link; o verso mostra título e link do apoiador. O avanço usa o
     mesmo timer dos outros carrosséis: setTimeout que se reagenda, pausa
     derivada no tick (ponteiro sobre o carrossel, card virado no DOM ou
     cooldown após a última interação) — nunca uma flag que possa travar. */
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cardMedia = s => {
    let html = s.img ? mediaHTMLLocal(s.img, "", s.name, true) : "";
    html = html.replace(/loading="lazy"/g, 'loading="eager" fetchpriority="high"')
               .replace(/<video /, '<video poster="/assets/hero-mundo.webp" ');
    if (html) return html;
    return `<div class="cf-ph" aria-hidden="true"><img src="/assets/favicon-2026.png" alt="AOL" class="cf-logo-ph"></div>`;
  };
  let supIdx = 0, supTimer = null, supPausedUntil = 0, supCount = 0, supFlippedIdx = -1, supClickFlip = false, supHoverIdx = -1, supSideMoveAt = 0;
  function supRender(i) {
    const stage = $("#supStage"); if (!stage || !supCount) return;
    supIdx = ((i % supCount) + supCount) % supCount;
    $$(".cf-card", stage).forEach(card => {
      const d = +card.dataset.idx - supIdx;
      const cls = d === 0 ? "cf-pos-0" : d === 1 ? "cf-pos-1" : d === -1 ? "cf-pos-n1"
        : d === 2 ? "cf-pos-2" : d === -2 ? "cf-pos-n2" : d >= 3 ? "cf-pos-3" : d <= -3 ? "cf-pos-n3" : "cf-hidden";
      /* Preserva o verso aberto ao reescrever o className. */
      card.className = "cf-card cf-flip " + cls + (+card.dataset.idx === supFlippedIdx ? " flipped" : "");
    });
    $$(".cf-dot", $("#supDots")).forEach((d, j) => d.classList.toggle("active", j === supIdx));
  }
  /* Pausa derivada só do que o usuário está fazendo: um card virado
     (lendo a descrição, por clique ou hover) ou o cooldown de 5s após
     a última interação. O ponteiro parado sobre o carrossel NÃO pausa
     (igual aos Youtubers): com o mouse parado sobre o palco, o avanço
     travava por tempo indeterminado e o usuário nunca via o deslize. */
  function supIsPaused() {
    const stage = $("#supStage");
    if (stage && stage.querySelector(".cf-card.flipped")) return true;
    return Date.now() < supPausedUntil;
  }
  function supArm(delay) {
    if (supTimer) clearTimeout(supTimer);
    supTimer = setTimeout(supTick, delay == null ? 5000 : delay);
  }
  function supTick() {
    if (supCount <= 1) return;
    /* Rede de segurança: ponteiro fora do carrossel e um flip por hover
       preso (mouseleave perdido) — desvira e retoma em vez de travar. */
    const flow = $("#supFlow");
    if (flow && !flow.matches(":hover") && !supClickFlip && supFlippedIdx >= 0) {
      const stage = $("#supStage");
      const c = stage && stage.querySelector(`.cf-card[data-idx="${supFlippedIdx}"]`);
      if (c) supFlipCard(c, false);
    }
    if (supIsPaused()) { supArm(1000); return; }
    /* Mesmo caminho do clique na seta ">": atualiza o índice ativo e
       deixa a transição CSS do coverflow deslizar os cards — sem recriar
       nenhum elemento, então a animação é idêntica à da seta. */
    supGo(supIdx + 1);
  }
  /* Próximo avanço 5s após a última interação (e 5s limpos quando parado). */
  function supResume(delay) { supPausedUntil = Date.now() + (delay || 5000); supArm(delay || 5000); }
  /* Mesmo caminho do clique na seta ">", usado pelo avanço automático e
     por setas/dots/teclas/swipe: desfaz o flip, rearma 5s e troca o card. */
  function supGo(i) { supUnflip(); supResume(5000); supRender(i); }
  function supUnflip() {
    const stage = $("#supStage");
    if (stage) $$(".cf-card", stage).forEach(c => c.classList.remove("flipped"));
    supFlippedIdx = -1; supClickFlip = false; supHoverIdx = -1;
  }
  function supFlipCard(card, flip, sticky) {
    if (!card) return;
    const idx = +card.dataset.idx;
    if (flip) {
      supUnflip();
      card.classList.add("flipped");
      supFlippedIdx = idx;
      supClickFlip = !!sticky;
      supHoverIdx = sticky ? -1 : idx;
    } else {
      card.classList.remove("flipped");
      if (supFlippedIdx === idx) { supFlippedIdx = -1; supClickFlip = false; }
      if (supHoverIdx === idx) supHoverIdx = -1;
      if (supFlippedIdx < 0) supResume(5000);
    }
  }
  /* Flip por hover IMEDIATO (sem atraso): exatamente a mesma animação de
     virar do clique, só que sem clicar. Card lateral: vem para o centro
     e vira; o movimento dispara um mouseleave espúrio (o card sai
     debaixo do ponteiro), ignorado pelo carimbo de tempo abaixo. */
  function supHoverFlip(card) {
    const idx = +card.dataset.idx;
    if (idx !== supIdx) {
      supSideMoveAt = Date.now();
      /* Vira ANTES de centralizar: supFlipCard marca supFlippedIdx e o
         render preserva "flipped" — o card desliza para o centro já
         mostrando o verso no 1º hover. */
      supFlipCard(card, true, false);
      supRender(idx);
    } else if (!card.classList.contains("flipped")) {
      supFlipCard(card, true, false);
    }
    supHoverIdx = idx;
  }
  function supHoverUnflip(card, e) {
    const idx = +card.dataset.idx;
    /* O card deslizou para o centro e saiu de baixo do ponteiro:
       mouseleave espúrio. Ignora se o ponteiro ainda está dentro do
       palco dos cards — o flip só é desfeito ao sair do palco. */
    const stage = $("#supStage");
    if (stage && e && e.clientX !== undefined) {
      const r = stage.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return;
    }
    /* Cobre o deslize inteiro (550ms) + margem. */
    if (Date.now() - supSideMoveAt < 700) return;
    if (supHoverIdx === idx && card.classList.contains("flipped")) supFlipCard(card, false);
  }
  function initSupFlow(rows, backTexts) {
    const stage = $("#supStage"), dots = $("#supDots"), flow = $("#supFlow");
    supCount = rows.length;
    stage.innerHTML = rows.map((s, i) => {
      /* Verso do card: texto próprio do apoiador (editável no painel,
         guardado em supporter_back_texts na config da página — a tabela
         supporters não tem coluna de descrição), com o link embaixo.
         Sem texto, verso como antes: cargo (role) e link; sem nenhum,
         o nome. Mesmo padrão da Equipe (desc) e dos Youtubers. */
      const backText = String((backTexts || {})[s.id] || "").trim();
      const bits = [];
      if (backText) bits.push(linkifyHtml(backText));
      else if (s.role) bits.push(escapeHtml(s.role));
      if (s.link) bits.push(`<a href="${escapeHtml(s.link)}" target="_blank" rel="noopener">Visitar link do apoiador</a>`);
      const back = bits.length ? bits.join("<br>") : "";
      /* Nome/título NUNCA dentro do card (Kaue): os nós nem são criados;
         nome e título vivem só no painel do selecionado, via data-*. */
      const inner = `<div class="cf-inner"><div class="cf-face cf-front">`
        + `<div class="cf-media">${cardMedia(s)}</div>`
        + `</div><div class="cf-face cf-back">`
        + `<div class="cf-back-desc">${back}</div>`
        + `<div class="cf-back-hint">Clique para voltar</div>`
        + `</div></div>`;
      return `<article class="cf-card cf-flip" data-idx="${i}" data-aol2-name="${escapeHtml(s.name)}" data-aol2-title="${escapeHtml(s.role || "")}" role="button" tabindex="0" aria-label="${escapeHtml(s.name)}">${inner}</article>`;
    }).join("");
    dots.innerHTML = rows.map(() => `<button type="button" class="cf-dot" aria-label="Ir para o card"></button>`).join("");
    flow.classList.toggle("cf-single", rows.length <= 1);
    flow.hidden = false;
    $$(".cf-card", stage).forEach(card => card.addEventListener("click", e => {
      /* Link do verso: segue normal, sem desvirar o card. */
      if (e.target.closest("a")) return;
      const idx = +card.dataset.idx;
      if (idx !== supIdx) { supGo(idx); return; }
      /* Card ativo virado: o clique mostra a frente de novo e retoma o
         avanço. Card virado por hover + clique = vira flip "sticky"
         (fica virado ao tirar o mouse, para ler). Com link, o clique
         segue o link; sem link, vira o card (flip fixo, como na Equipe). */
      if (card.classList.contains("flipped")) {
        if (supClickFlip) { supUnflip(); supResume(5000); return; }
        supFlipCard(card, true, true);
        return;
      }
      const s = rows[idx];
      if (s && s.link) { window.open(s.link, "_blank", "noopener"); return; }
      supFlipCard(card, true, true);
    }));
    $$(".cf-card", stage).forEach(card => card.addEventListener("keydown", e => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      const idx = +card.dataset.idx;
      if (idx !== supIdx) { supUnflip(); supResume(5000); supRender(idx); return; }
      if (card.classList.contains("flipped")) { supUnflip(); supResume(5000); return; }
      const s = rows[idx];
      if (s && s.link) { window.open(s.link, "_blank", "noopener"); return; }
      supFlipCard(card, true, true);
    }));
    /* Hover vira QUALQUER card (ativo ou lateral), como na Equipe e nos
       Youtubers. Lateral: vem para o centro e vira. */
    const hoverable = window.matchMedia("(hover:hover)").matches;
    if (hoverable) {
      $$(".cf-card", stage).forEach(card => {
        card.addEventListener("mouseenter", () => { if (!supClickFlip) supHoverFlip(card); });
        card.addEventListener("mouseleave", (e) => { if (!supClickFlip) supHoverUnflip(card, e); });
      });
    }
    $$(".cf-dot", dots).forEach((d, j) => d.addEventListener("click", () => supGo(j)));
    const prev = $("#supPrev"), next = $("#supNext");
    if (prev && !prev.dataset.bound) { prev.dataset.bound = "1"; prev.addEventListener("click", () => supGo(supIdx - 1)); }
    if (next && !next.dataset.bound) { next.dataset.bound = "1"; next.addEventListener("click", () => supGo(supIdx + 1)); }
    stage.addEventListener("keydown", e => {
      if (e.key === "ArrowLeft") supGo(supIdx - 1);
      if (e.key === "ArrowRight") supGo(supIdx + 1);
    });
    document.addEventListener("keydown", e => {
      if (supCount <= 1) return;
      const r = stage.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      if (e.key === "ArrowLeft") supGo(supIdx - 1);
      if (e.key === "ArrowRight") supGo(supIdx + 1);
    });
    let tx = null;
    stage.addEventListener("touchstart", e => { tx = e.changedTouches[0].clientX; }, { passive: true });
    stage.addEventListener("touchend", e => {
      if (tx === null) return;
      const dx = e.changedTouches[0].clientX - tx; tx = null;
      if (Math.abs(dx) > 40) supGo(supIdx + (dx < 0 ? 1 : -1));
    }, { passive: true });
    /* Sair do carrossel desvira um flip por hover e retoma o avanço.
       Ponteiro fora da janela: o mesmo, para o flip nunca ficar preso. */
    flow.addEventListener("mouseleave", () => {
      if (!supClickFlip && supFlippedIdx >= 0) {
        const c = stage.querySelector(`.cf-card[data-idx="${supFlippedIdx}"]`);
        if (c) supFlipCard(c, false);
      } else if (supFlippedIdx < 0) supResume(5000);
    });
    document.addEventListener("mouseleave", () => {
      if (!supClickFlip && supFlippedIdx >= 0) {
        const c = stage.querySelector(`.cf-card[data-idx="${supFlippedIdx}"]`);
        if (c) supFlipCard(c, false);
      }
    });
    supRender(0);
    if (rows.length > 1) supArm(5000);
  }
  /* Botão "Copiar código Pix": quem abre no próprio celular não
     consegue escanear a tela que está vendo. Clipboard API com
     fallback para textarea temporária (navegadores antigos). */
  function initSupportCopy() {
    const btn = $("#supSupportCopy");
    if (!btn || btn.dataset.bound) return;
    btn.dataset.bound = "1";
    let timer = null;
    btn.addEventListener("click", async () => {
      const code = String(supportPixCode || "").trim();
      if (!code) return;
      let ok = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(code);
          ok = true;
        }
      } catch (e) { ok = false; }
      if (!ok) {
        const ta = document.createElement("textarea");
        ta.value = code;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, code.length);
        try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
        ta.remove();
      }
      if (!ok) return;
      if (!btn.dataset.label) btn.dataset.label = btn.textContent;
      btn.textContent = "Código copiado!";
      btn.classList.add("copied");
      clearTimeout(timer);
      timer = setTimeout(() => {
        btn.textContent = btn.dataset.label;
        btn.classList.remove("copied");
      }, 2600);
    });
  }
  (async function boot() {
    initSupportCopy();
    const loading = $("#supLoading"), empty = $("#supEmpty");
    try {
      const headers = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` };
      const [texts, rows] = await Promise.all([
        fetch(`${SUPABASE_URL}/rest/v1/site_content?select=data&key=eq.apoiadores`, { headers }).then(r => r.json()).then(r => r[0]?.data || {}).catch(() => ({})),
        fetch(`${SUPABASE_URL}/rest/v1/supporters?select=*&order=sort.asc,created_at.asc`, { headers }).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }),
      ]);
      if ("eyebrow" in texts) { const eb = $("#supEyebrow"); eb.textContent = String(texts.eyebrow || "").trim(); eb.hidden = !eb.textContent; }
      if ("heading" in texts) { const el = $("#supHeading"); el.textContent = String(texts.heading || "").trim(); el.hidden = !el.textContent; }
      if ("intro" in texts) { const el = $("#supIntro"); el.textContent = String(texts.intro || "").trim(); el.hidden = !el.textContent; }
      /* Bloco épico de apoio (QR) à esquerda dos cards — editável na
         aba Apoiadores do painel. Sem config, valem os padrões do HTML;
         support_enabled === false esconde o bloco e os cards voltam
         a ocupar a largura toda. */
      const support = $("#supSupport"), layout = $("#supLayout");
      if (support && texts.support_enabled === false) {
        support.hidden = true;
        if (layout) layout.classList.add("sup-no-support");
      } else if (support) {
        if ("support_title" in texts) { const el = $("#supSupportTitle"); el.textContent = String(texts.support_title || "").trim(); el.hidden = !el.textContent; }
        if ("support_text" in texts) { const el = $("#supSupportText"); el.textContent = String(texts.support_text || "").trim(); el.hidden = !el.textContent; }
        if ("support_notice" in texts) { const el = $("#supSupportNotice"); el.textContent = String(texts.support_notice || "").trim(); el.hidden = !el.textContent; }
        if (texts.support_logo) $("#supSupportLogo").src = aolImg(texts.support_logo);
        if (texts.support_qr_image) {
          $("#supSupportQr").src = aolImg(texts.support_qr_image);
          $("#supSupportQrLink").href = aolImg(texts.support_qr_image);
        }
        if (String(texts.support_pix_code || "").trim()) supportPixCode = String(texts.support_pix_code).trim();
        initSupportCopy();
      }
      applySectionStyle($("#apoiadores"), texts);
      if (texts.banner_image_url) {
        setHeroMedia($("#supHeroImg"), texts.banner_image_url);
        $("#supHero").hidden = false;
      }
      if (loading) loading.hidden = true;
      if (!rows.length) { if (empty) empty.hidden = false; return; }
      initSupFlow(rows, texts.supporter_back_texts);
    } catch (e) {
      if (loading) loading.hidden = true;
      if (empty) empty.hidden = false;
    }
  })();
})();
