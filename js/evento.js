/* Página de um evento: /eventos/<slug> — desenhos participantes */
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
  const slug = decodeURIComponent(location.pathname.replace(/^\/eventos\//, "").replace(/\/$/, ""));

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
    const text = typeof full === "string" ? full : JSON.stringify(full || {});
    try {
      const parsed = JSON.parse(text);
      if (parsed && Array.isArray(parsed.blocks) && parsed.blocks.length) return parsed.blocks;
    } catch (e) { /* texto simples */ }
    return text.split("\n").filter(p => p.trim()).map(p => ({ type: "text", content: p }));
  }
  function effStatus(ev) {
    const now = Date.now();
    if (ev.ends_at && new Date(ev.ends_at).getTime() < now) return "ended";
    if (ev.starts_at && new Date(ev.starts_at).getTime() > now) return "upcoming";
    if (ev.status === "ended") return "ended";
    if (ev.starts_at) return "active";
    return ev.status || "active";
  }
  function fmtDate(iso) {
    if (!iso) return "";
    return new Date(iso).toLocaleDateString(window.aolLocale ? window.aolLocale() : "pt-BR", { day: "2-digit", month: "short", year: "numeric" });
  }
  function fmtRange(ev) {
    const a = fmtDate(ev.starts_at), b = fmtDate(ev.ends_at);
    if (a && b) return `${a} — ${b}`;
    return a || b || "";
  }
  /* ---------- participantes do evento (sem votação) ----------
     Cards com nome do desenho, autor e imagem. O ganhador já
     definido fica marcado no cadastro (vencedor: true) e mantém
     borda de destaque + selo ao lado direito do desenho. */
  function participantes(ev) {
    return (Array.isArray(ev.poll_options) ? ev.poll_options : []).map(o => {
      const obj = o && typeof o === "object" ? o : { label: String(o || "") };
      const media = String(obj.media_url || obj.image_url || obj.video_url || obj.media || obj.image || obj.video || "").trim();
      return { label: String(obj.label || "").trim(), media_url: media || null,
        description: String(obj.description || "").trim(),
        author: String(obj.author || obj.autor || "").trim(),
        vencedor: obj.vencedor === true };
    }).filter(o => o.label);
  }
  function seloVencedor(ev) {
    return ev && ev.slug === "concurso-aol"
      ? "Ganhador do 1° Concurso do AOL" : "Vencedor";
  }
  function cardHTML(ev, o) {
    const selo = o.vencedor ? `<span class="poll-winner-seal">◆ ${escapeHtml(seloVencedor(ev))}</span>` : "";
    const media = o.media_url
      ? `<div class="poll-card-media">${mediaHTMLLocal(o.media_url, "", o.label, true)}${selo}</div>`
      : `<div class="poll-card-media poll-card-sem-midia" aria-hidden="true">◆${selo}</div>`;
    return `<article class="poll-card${o.vencedor ? " vencedor" : ""}">
      ${o.author ? `<p class="poll-author"><span>Autor</span>: ${escapeHtml(o.author)}</p>` : ""}
      ${media}
      <div class="poll-card-body">
        <h4 class="poll-label">${escapeHtml(o.label)}</h4>
        ${o.description ? `<p class="poll-desc">${escapeHtml(o.description)}</p>` : ""}
      </div>
    </article>`;
  }
  function renderParticipantes(ev) {
    const wrap = $("#pollWrap");
    if (!wrap) return;
    const lista = participantes(ev);
    if (!lista.length) { wrap.innerHTML = ""; return; }
    const venc = lista.filter(o => o.vencedor);
    let html = `<div class="poll"><h3>Desenhos participantes</h3>`;
    if (venc.length === 1) {
      html += `<p class="poll-winner-note">◆ ${escapeHtml(seloVencedor(ev))}: <strong>${escapeHtml(venc[0].label)}</strong>${venc[0].author ? ` — Autor: ${escapeHtml(venc[0].author)}` : ""}</p>`;
    }
    html += `<div class="poll-cards">${lista.map(o => cardHTML(ev, o)).join("")}</div></div>`;
    wrap.innerHTML = html;
  }
  function iniciarParticipantes(ev) {
    renderParticipantes(ev);
    /* Fim do tempo com a pagina aberta: badge vira "Evento encerrado". */
    let stAnterior = effStatus(ev);
    setInterval(() => {
      const st = effStatus(ev);
      if (st !== stAnterior) {
        stAnterior = st;
        const badge = document.querySelector("[data-event-badge]");
        if (badge) badge.textContent = st === "ended" ? "Evento encerrado" : st === "upcoming" ? "Em breve" : "Evento ativo";
        const cdLabel = document.querySelector(".countdown-label");
        if (cdLabel && st === "ended") cdLabel.textContent = "Evento encerrado";
      }
    }, 1000);
  }
  function tickCountdown() {
    const el = document.querySelector("[data-countdown]");
    if (!el) return;
    const target = new Date(el.dataset.countdown).getTime();
    let diff = Math.max(0, target - Date.now());
    const d = Math.floor(diff / 86400000); diff -= d * 86400000;
    const h = Math.floor(diff / 3600000); diff -= h * 3600000;
    const m = Math.floor(diff / 60000); diff -= m * 60000;
    const s = Math.floor(diff / 1000);
    const set = (k, v) => { const n = el.querySelector(`[data-cd="${k}"]`); if (n) n.textContent = String(v).padStart(2, "0"); };
    set("d", d); set("h", h); set("m", m); set("s", s);
  }

  (async function boot() {
    const el = $("#eventDetail");
    if (!slug) { if (el) el.innerHTML = `<h2>Evento não encontrado</h2>`; return; }
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/events?select=*&slug=eq.${encodeURIComponent(slug)}`, {
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const rows = await res.json();
      if (!rows.length) throw new Error("sem evento");
      const ev = rows[0];
      const st = effStatus(ev);
      const badge = st === "active" ? "Evento ativo" : st === "upcoming" ? "Em breve" : "Evento encerrado";
      const cdTarget = st === "upcoming" ? ev.starts_at : ev.ends_at;
      const cdLabel = st === "upcoming" ? "Começa em" : st === "active" ? "Termina em" : "";
      el.innerHTML = `
        <time>${escapeHtml(fmtRange(ev))}</time>
        <h2>${escapeHtml(ev.title)}</h2>
        ${ev.subtitle ? `<p class="news-excerpt">${linkifyHtml(ev.subtitle)}</p>` : ""}
        ${ev.banner_image_url ? `<div class="news-cover">${mediaHTMLLocal(ev.banner_image_url, "", ev.title, false)}</div>` : ""}
        <p class="event-badge-row"><span class="event-badge" data-event-badge style="position:static">${escapeHtml(badge)}</span></p>
        ${cdTarget && cdLabel ? `<p class="countdown-label">${escapeHtml(cdLabel)}</p>
          <div class="countdown" data-countdown="${escapeHtml(cdTarget)}">
            <div class="cd-box"><b data-cd="d">–</b><span>dias</span></div>
            <div class="cd-box"><b data-cd="h">–</b><span>horas</span></div>
            <div class="cd-box"><b data-cd="m">–</b><span>min</span></div>
            <div class="cd-box"><b data-cd="s">–</b><span>seg</span></div>
          </div>` : ""}
        <div class="news-detail-body">${blocks(ev.content).map(blockHTML).join("")}</div>
        <div id="pollWrap"></div>`;
      applySectionStyle($("#evento"), ev);
      tickCountdown();
      setInterval(tickCountdown, 1000);
      iniciarParticipantes(ev);
    } catch (e) {
      if (el) el.innerHTML = `<h2>Evento não encontrado</h2><p>Esse evento não existe ou foi removido.</p>`;
    }
  })();
})();

/* Tempo real: editou no painel -> esta página recarrega sozinha em
   até 5s (só quando o conteúdo dela muda de verdade). */
(function () {
  var slug = decodeURIComponent(location.pathname.split("/").filter(Boolean).pop() || "");
  if (!slug) return;
  var url = "https://sporhpuwzllpdwtrashb.supabase.co/rest/v1/events?select=*&slug=eq." + encodeURIComponent(slug);
  var key = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
  var last = null;
  function conferir() {
    fetch(url, { headers: { apikey: key, Authorization: "Bearer " + key }, cache: "no-store" })
      .then(function (r) { return r.ok ? r.text() : null; })
      .then(function (txt) {
        if (txt == null) return;
        if (last !== null && txt !== last) { location.reload(); return; }
        last = txt;
      }).catch(function () {});
  }
  conferir();
  setInterval(function () { if (!document.hidden) conferir(); }, 5000);
  try { new BroadcastChannel("aol-site").onmessage = conferir; } catch (e) {}
})();
