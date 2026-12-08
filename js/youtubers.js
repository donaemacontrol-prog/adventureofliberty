/* Página Youtubers: /youtubers */
(function () {
  const SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
  const $ = (s, c = document) => c.querySelector(s);
  const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const aolImg = u => { const s = String(u || ""); return s.startsWith("assets/") ? "/" + s : s; };
  const linkifyHtml = s => escapeHtml(s).replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a class="inline-link" href="$2" target="_blank" rel="noopener">$1</a>');
  (async function boot() {
    const grid = $("#ytGrid");
    try {
      const [texts, rows] = await Promise.all([
        fetch(`${SUPABASE_URL}/rest/v1/site_content?select=data&key=eq.youtubers`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } }).then(r => r.json()).then(r => r[0]?.data || {}).catch(() => ({})),
        fetch(`${SUPABASE_URL}/rest/v1/youtubers?select=*&order=sort.asc,created_at.asc`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } }).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }),
      ]);
      if (texts.eyebrow) $("#ytEyebrow").textContent = texts.eyebrow;
      if (texts.heading) $("#ytHeading").textContent = texts.heading;
      if (texts.intro) $("#ytIntro").textContent = texts.intro;
      if (texts.banner_image_url) {
        $("#ytHeroImg").src = aolImg(texts.banner_image_url);
        $("#ytHero").hidden = false;
      }
      if (!rows.length) { grid.innerHTML = `<p class="event-empty">Nenhum youtuber cadastrado ainda.</p>`; return; }
      grid.innerHTML = rows.map(y => {
        const href = "/youtubers/" + encodeURIComponent(y.slug);
        return `<article class="yt-card">
          <a class="yt-banner" href="${href}">${y.banner_image_url ? `<img src="${escapeHtml(aolImg(y.banner_image_url))}" alt="${escapeHtml(y.name)}" loading="lazy" decoding="async">` : ""}</a>
          <div class="yt-card-body">
            <h3><a href="${href}" style="color:inherit;text-decoration:none">${escapeHtml(y.name)}</a></h3>
            <p>${linkifyHtml(y.description || "")}</p>
            <div><a class="btn btn-gold" href="${href}">Ver canal</a></div>
          </div></article>`;
      }).join("");
    } catch (e) {
      if (grid) grid.innerHTML = `<p class="event-empty">Nenhum youtuber cadastrado ainda.</p>`;
    }
  })();
})();
