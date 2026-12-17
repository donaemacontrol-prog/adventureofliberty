/* Página de um evento: /eventos/<slug> — com votação */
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
  /* ---------- votação ---------- */
  function voterId() {
    let id = localStorage.getItem("aol_voter_id");
    if (!id) { id = "v-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10); localStorage.setItem("aol_voter_id", id); }
    return id;
  }
  function myVote(eventId) {
    try { return JSON.parse(localStorage.getItem("aol_votes") || "{}")[eventId]; } catch (e) { return undefined; }
  }
  function saveMyVote(eventId, idx) {
    let all = {};
    try { all = JSON.parse(localStorage.getItem("aol_votes") || "{}"); } catch (e) {}
    all[eventId] = idx;
    localStorage.setItem("aol_votes", JSON.stringify(all));
  }
  async function loadVotes(eventId) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/event_votes?select=option_index&event_id=eq.${eventId}`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
    });
    if (!res.ok) return [];
    return res.json();
  }
  function renderPoll(ev, votes, votedIdx) {
    const wrap = $("#pollWrap");
    if (!wrap) return;
    const options = Array.isArray(ev.poll_options) ? ev.poll_options.map(o => typeof o === "string" ? o : (o.label || "")) : [];
    if (!options.length) { wrap.innerHTML = ""; return; }
    const counts = options.map(() => 0);
    votes.forEach(v => { if (counts[v.option_index] != null) counts[v.option_index]++; });
    const total = votes.length;
    const ended = effStatus(ev) === "ended";
    const showResults = ended || votedIdx !== undefined;
    let html = `<div class="poll"><h3>${escapeHtml(ev.poll_question || "Vote!")}</h3>`;
    options.forEach((label, i) => {
      const pct = total ? Math.round((counts[i] / total) * 100) : 0;
      if (showResults) {
        html += `<div class="poll-opt${votedIdx === i ? " selected" : ""}"><span class="poll-label">${escapeHtml(label)}${votedIdx === i ? " — seu voto" : ""}</span><span class="poll-pct">${pct}%</span></div>
          <div class="poll-bar"><i style="width:${pct}%"></i></div>`;
      } else {
        html += `<label class="poll-opt" data-opt="${i}"><input type="radio" name="poll" value="${i}"><span class="poll-label">${escapeHtml(label)}</span></label>`;
      }
    });
    if (showResults) {
      html += `<p class="poll-voted-note">${total} voto${total === 1 ? "" : "s"}${ended ? " — votação encerrada" : " — obrigado por votar!"}</p>`;
    } else {
      html += `<div class="admin-actions" style="margin-top:6px"><button class="btn btn-gold" type="button" id="pollVoteBtn">Votar</button></div>`;
    }
    html += `</div>`;
    wrap.innerHTML = html;
    if (!showResults) {
      wrap.querySelectorAll(".poll-opt").forEach(opt => opt.addEventListener("click", () => {
        wrap.querySelectorAll(".poll-opt").forEach(o => o.classList.remove("selected"));
        opt.classList.add("selected");
      }));
      const btn = $("#pollVoteBtn");
      if (btn) btn.addEventListener("click", async () => {
        const sel = wrap.querySelector(".poll-opt.selected input");
        if (!sel) { alert("Escolha uma opção para votar."); return; }
        const idx = Number(sel.value);
        btn.disabled = true; btn.textContent = "Enviando voto…";
        try {
          const res = await fetch(`${SUPABASE_URL}/rest/v1/event_votes`, {
            method: "POST",
            headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, "Content-Type": "application/json", Prefer: "return=minimal" },
            body: JSON.stringify({ event_id: ev.id, option_index: idx, voter_id: voterId() }),
          });
          if (!res.ok) throw new Error("HTTP " + res.status);
          saveMyVote(ev.id, idx);
          renderPoll(ev, [...votes, { option_index: idx }], idx);
        } catch (e) {
          btn.disabled = false; btn.textContent = "Votar";
          alert("Não foi possível registrar o voto. Tente de novo.");
        }
      });
    }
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
        <p><span class="event-badge" style="position:static">${escapeHtml(badge)}</span></p>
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
      const votes = await loadVotes(ev.id).catch(() => []);
      renderPoll(ev, votes, myVote(ev.id));
    } catch (e) {
      if (el) el.innerHTML = `<h2>Evento não encontrado</h2><p>Esse evento não existe ou foi removido.</p>`;
    }
  })();
})();
