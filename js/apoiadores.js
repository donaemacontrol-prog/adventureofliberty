/* Página Apoiadores: /apoiadores */
(function () {
  const SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
  const $ = (s, c = document) => c.querySelector(s);
  const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const aolImg = u => { const s = String(u || ""); return s.startsWith("assets/") ? "/" + s : s; };
  const linkifyHtml = s => escapeHtml(s).replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a class="inline-link" href="$2" target="_blank" rel="noopener">$1</a>');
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
      if (texts.banner_image_url) {
        $("#supHeroImg").src = aolImg(texts.banner_image_url);
        $("#supHero").hidden = false;
      }
      if (!rows.length) { grid.innerHTML = `<p class="event-empty">Nenhum apoiador cadastrado ainda.</p>`; return; }
      grid.innerHTML = rows.map(s => {
        const inner = `${s.img ? `<img src="${escapeHtml(aolImg(s.img))}" alt="${escapeHtml(s.name)}" loading="lazy" decoding="async">` : ""}
          <h3>${escapeHtml(s.name)}</h3>
          ${s.role ? `<p class="sup-role">${escapeHtml(s.role)}</p>` : ""}`;
        return `<article class="supporter-card">${s.link ? `<a href="${escapeHtml(s.link)}" target="_blank" rel="noopener" style="color:inherit;text-decoration:none">${inner}</a>` : inner}</article>`;
      }).join("");
    } catch (e) {
      if (grid) grid.innerHTML = `<p class="event-empty">Nenhum apoiador cadastrado ainda.</p>`;
    }
  })();
})();
