/* Página de Eventos: /eventos */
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

  async function sbGet(path) {
    const res = await fetch(`${SUPABASE_URL}${path}`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }, cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return res.json();
  }
  /* Status efetivo: pelas datas quando existem, senão pelo campo status. */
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
  /* Primeiro bloco de texto do conteúdo (content.blocks): é a descrição
     do evento usada no cartão "Em breve". */
  function firstTextBlock(ev) {
    const c = ev?.content;
    if (typeof c === "string") return c;
    const blocks = c?.blocks;
    if (!Array.isArray(blocks)) return "";
    const b = blocks.find(x => x && x.type === "text" && String(x.content || "").trim());
    return b ? String(b.content) : "";
  }
  function countdownHTML(target, label) {
    return `<p class="countdown-label">${escapeHtml(label)}</p>
      <div class="countdown" data-countdown="${target}">
        <div class="cd-box"><b data-cd="d">–</b><span>dias</span></div>
        <div class="cd-box"><b data-cd="h">–</b><span>horas</span></div>
        <div class="cd-box"><b data-cd="m">–</b><span>min</span></div>
        <div class="cd-box"><b data-cd="s">–</b><span>seg</span></div>
      </div>`;
  }
  function tickCountdowns() {
    document.querySelectorAll("[data-countdown]").forEach(el => {
      const target = new Date(el.dataset.countdown).getTime();
      let diff = Math.max(0, target - Date.now());
      const d = Math.floor(diff / 86400000); diff -= d * 86400000;
      const h = Math.floor(diff / 3600000); diff -= h * 3600000;
      const m = Math.floor(diff / 60000); diff -= m * 60000;
      const s = Math.floor(diff / 1000);
      const set = (k, v) => { const n = el.querySelector(`[data-cd="${k}"]`); if (n) n.textContent = String(v).padStart(2, "0"); };
      set("d", d); set("h", h); set("m", m); set("s", s);
    });
  }
  function eventCard(ev) {
    const href = "/eventos/" + encodeURIComponent(ev.slug);
    const img = ev.banner_image_url ? `<a class="news-thumb" href="${href}">${mediaHTMLLocal(ev.banner_image_url, "epic-img visible", ev.title, true)}</a>` : "";
    return `<article class="news-card reveal visible">${img}<div class="news-body">
      <time>${escapeHtml(fmtRange(ev))}</time>
      <h3><a href="${href}">${escapeHtml(ev.title)}</a></h3>
      <p>${linkifyHtml(ev.excerpt || ev.subtitle || "")}</p>
      <a class="btn" href="${href}">Ver evento</a></div></article>`;
  }

  (async function boot() {
    try {
      const [texts, rows] = await Promise.all([
        sbGet("/rest/v1/site_content?select=data&key=eq.eventos").then(r => r[0]?.data || {}).catch(() => ({})),
        sbGet("/rest/v1/events?select=*&order=starts_at.asc.nullsfirst"),
      ]);
      if ("eyebrow" in texts) { const eb = $("#evEyebrow"); eb.textContent = String(texts.eyebrow || "").trim(); eb.hidden = !eb.textContent; }
      if ("heading" in texts) { const el = $("#evHeading"); el.textContent = String(texts.heading || "").trim(); el.hidden = !el.textContent; }
      if ("intro" in texts) { const el = $("#evIntro"); el.textContent = String(texts.intro || "").trim(); el.hidden = !el.textContent; }
      if (texts.banner_image_url) {
        setHeroMedia($("#evHeroImg"), texts.banner_image_url);
        $("#evHero").hidden = false;
      }
      /* Estilo da seção (data.section_style): helper genérico do
         main.js (miolo + gradiente de cima/baixo + imagem). */
      if (window.aolApplySectionStyle) window.aolApplySectionStyle(document.querySelector("#eventos"), texts);
      const evs = rows.map(ev => ({ ...ev, _st: effStatus(ev) }));
      const active = evs.filter(e => e._st === "active");
      const upcoming = evs.filter(e => e._st === "upcoming");
      const ended = evs.filter(e => e._st === "ended");
      const activeEl = $("#eventsActive"), upEl = $("#eventsUpcoming"), emptyEl = $("#eventsEmpty");
      if (active.length) {
        const ev = active[0];
        const href = "/eventos/" + encodeURIComponent(ev.slug);
        activeEl.innerHTML = `<article class="event-feature">
          <div class="event-banner">${ev.banner_image_url ? mediaHTMLLocal(ev.banner_image_url, "", ev.title, true) : ""}<span class="event-badge">Evento ativo</span></div>
          <div class="event-body">
            <h3>${escapeHtml(ev.title)}</h3>
            ${ev.subtitle ? `<p class="event-sub">${linkifyHtml(ev.subtitle)}</p>` : ""}
            <p class="event-dates">${escapeHtml(fmtRange(ev))}</p>
            ${ev.ends_at ? countdownHTML(ev.ends_at, "Termina em") : ""}
            <a class="btn" href="${href}">Ver evento e votar</a>
          </div></article>`;
        if (active.length > 1) {
          activeEl.innerHTML += `<div class="news-list">${active.slice(1).map(eventCard).join("")}</div>`;
        }
      }
      if (upcoming.length) {
        upEl.innerHTML = upcoming.map(ev => {
          const desc = firstTextBlock(ev);
          return `<article class="event-upcoming">
            <div class="event-blur">
              <div class="event-banner">${ev.banner_image_url ? mediaHTMLLocal(ev.banner_image_url, "", "", true) : ""}</div>
              <div class="event-body"><h3>${escapeHtml(ev.title)}</h3><p class="event-sub">${linkifyHtml(ev.excerpt || ev.subtitle || "")}</p></div>
            </div>
            <div class="event-soon"><div class="soon-inner">
              ${ev.subtitle ? `<p class="soon-sub">${linkifyHtml(ev.subtitle)}</p>` : ""}
              <span class="soon-big">Em breve</span>
              ${ev.starts_at ? countdownHTML(ev.starts_at, "Começa em") : ""}
              ${desc ? `<p class="soon-desc">${linkifyHtml(desc)}</p>` : ""}
              ${ev.starts_at ? `<p class="soon-date">${escapeHtml(fmtDate(ev.starts_at))}</p>` : ""}
            </div></div></article>`;
        }).join("");
      }
      if (!active.length && !upcoming.length) {
        emptyEl.innerHTML = `<p class="event-empty aol2-soon">${escapeHtml(texts.empty_text || "Nenhum evento ativo no momento")}</p>`;
      }
      if (ended.length) {
        $("#eventsPastTitle").hidden = false;
        $("#eventsPast").innerHTML = ended.map(eventCard).join("");
      }
      tickCountdowns();
      setInterval(tickCountdowns, 1000);
    } catch (e) {
      $("#eventsEmpty").innerHTML = `<p class="event-empty aol2-soon">Não foi possível carregar os eventos agora.</p>`;
    }
  })();
})();
