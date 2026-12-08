/* Página de Eventos: /eventos */
(function () {
  const SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
  const $ = (s, c = document) => c.querySelector(s);
  const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const aolImg = u => { const s = String(u || ""); return s.startsWith("assets/") ? "/" + s : s; };
  const linkifyHtml = s => escapeHtml(s).replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a class="inline-link" href="$2" target="_blank" rel="noopener">$1</a>');

  async function sbGet(path) {
    const res = await fetch(`${SUPABASE_URL}${path}`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return res.json();
  }
  /* Status efetivo: pelas datas quando existem, senão pelo campo status. */
  function effStatus(ev) {
    const now = Date.now();
    if (ev.ends_at && new Date(ev.ends_at).getTime() < now) return "ended";
    if (ev.starts_at && new Date(ev.starts_at).getTime() > now) return "upcoming";
    return ev.status || "active";
  }
  function fmtDate(iso) {
    if (!iso) return "";
    return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
  }
  function fmtRange(ev) {
    const a = fmtDate(ev.starts_at), b = fmtDate(ev.ends_at);
    if (a && b) return `${a} — ${b}`;
    return a || b || "";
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
    const img = ev.banner_image_url ? `<a class="news-thumb" href="${href}"><img class="epic-img visible" src="${escapeHtml(aolImg(ev.banner_image_url))}" alt="${escapeHtml(ev.title)}" loading="lazy" decoding="async"></a>` : "";
    return `<article class="news-card reveal visible">${img}<div class="news-body">
      <time>${escapeHtml(fmtRange(ev))}</time>
      <h3><a href="${href}">${escapeHtml(ev.title)}</a></h3>
      <p>${linkifyHtml(ev.excerpt || ev.subtitle || "")}</p>
      <a class="link-btn" href="${href}">Ver evento</a></div></article>`;
  }

  (async function boot() {
    try {
      const [texts, rows] = await Promise.all([
        sbGet("/rest/v1/site_content?select=data&key=eq.eventos").then(r => r[0]?.data || {}).catch(() => ({})),
        sbGet("/rest/v1/events?select=*&order=starts_at.asc.nullsfirst"),
      ]);
      if (texts.eyebrow) $("#evEyebrow").textContent = texts.eyebrow;
      if (texts.heading) $("#evHeading").textContent = texts.heading;
      if (texts.intro) $("#evIntro").textContent = texts.intro;
      if (texts.banner_image_url) {
        $("#evHeroImg").src = aolImg(texts.banner_image_url);
        $("#evHero").hidden = false;
      }
      const evs = rows.map(ev => ({ ...ev, _st: effStatus(ev) }));
      const active = evs.filter(e => e._st === "active");
      const upcoming = evs.filter(e => e._st === "upcoming");
      const ended = evs.filter(e => e._st === "ended");
      const activeEl = $("#eventsActive"), upEl = $("#eventsUpcoming"), emptyEl = $("#eventsEmpty");
      if (active.length) {
        const ev = active[0];
        const href = "/eventos/" + encodeURIComponent(ev.slug);
        activeEl.innerHTML = `<article class="event-feature">
          <div class="event-banner">${ev.banner_image_url ? `<img src="${escapeHtml(aolImg(ev.banner_image_url))}" alt="${escapeHtml(ev.title)}">` : ""}<span class="event-badge">Evento ativo</span></div>
          <div class="event-body">
            <h3>${escapeHtml(ev.title)}</h3>
            ${ev.subtitle ? `<p class="event-sub">${linkifyHtml(ev.subtitle)}</p>` : ""}
            <p class="event-dates">${escapeHtml(fmtRange(ev))}</p>
            ${ev.ends_at ? countdownHTML(ev.ends_at, "Termina em") : ""}
            <a class="btn btn-gold" href="${href}">Ver evento e votar</a>
          </div></article>`;
        if (active.length > 1) {
          activeEl.innerHTML += `<div class="news-list">${active.slice(1).map(eventCard).join("")}</div>`;
        }
      }
      if (upcoming.length) {
        upEl.innerHTML = upcoming.map(ev => {
          const href = "/eventos/" + encodeURIComponent(ev.slug);
          return `<article class="event-upcoming">
            <div class="event-blur">
              <div class="event-banner">${ev.banner_image_url ? `<img src="${escapeHtml(aolImg(ev.banner_image_url))}" alt="">` : ""}</div>
              <div class="event-body"><h3>${escapeHtml(ev.title)}</h3><p class="event-sub">${linkifyHtml(ev.excerpt || ev.subtitle || "")}</p></div>
            </div>
            <div class="event-soon">
              <span class="soon-big">Em breve</span>
              <span class="soon-title">${escapeHtml(ev.title)}</span>
              ${ev.excerpt ? `<p class="soon-excerpt">${linkifyHtml(ev.excerpt)}</p>` : ""}
              ${ev.starts_at ? countdownHTML(ev.starts_at, "Começa em") : ""}
              <a class="btn btn-gold" href="${href}">Ver evento</a>
            </div></article>`;
        }).join("");
      }
      if (!active.length && !upcoming.length) {
        emptyEl.innerHTML = `<p class="event-empty">${escapeHtml(texts.empty_text || "Nenhum evento ativo no momento")}</p>`;
      }
      if (ended.length) {
        $("#eventsPastTitle").hidden = false;
        $("#eventsPast").innerHTML = ended.map(eventCard).join("");
      }
      tickCountdowns();
      setInterval(tickCountdowns, 1000);
    } catch (e) {
      $("#eventsEmpty").innerHTML = `<p class="event-empty">Nenhum evento ativo no momento</p>`;
    }
  })();
})();
