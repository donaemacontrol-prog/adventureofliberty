/* Página de uma notícia: /novidades/<slug> */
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
  const slug = decodeURIComponent(location.pathname.replace(/^\/novidades\//, "").replace(/\/$/, ""));

  const FALLBACK = {
    "rumo-ao-alpha-1-0-0": { date: "07/12/2026", title: "RUMO AO ALPHA 1.0.0", img: "assets/hero-cta.webp", excerpt: "ATUALIZAÇÃO DO PROJETO", content: "O AOL está a caminho do Alpha 1.0.0, a maior atualização do jogo até agora.\nNesta fase, a tradução completa EN/PT entra no jogo e o login com conta Google — com nick, e-mail e data de nascimento — fica 100% funcional.\nOs personagens masculino e feminino já estão prontos. Montarias e asas continuam inativas por enquanto, e uma nova dungeon para 8 jogadores está em desenvolvimento.\nNa fase final do Alpha, o servidor será apenas em inglês. Obrigado a todos que estão acompanhando a jornada de Adventure of Liberty!" },
    "ninho-da-aranha-a-dungeon-de-8-jogadores": { date: "07/12/2026", title: "NINHO DA ARANHA: A DUNGEON DE 8 JOGADORES", img: "https://3lutwtkpckpqa3yv.public.blob.vercel-storage.com/uploads/wiki/1797476742224-1000109186.webp", excerpt: "DESIGN NOTES — DUNGEONS", content: "Design notes do Ninho da Aranha, a dungeon que já aparece no site e no jogo.\nA ideia central: descer às profundezas de uma caverna tomada por teias, ovos venenosos e névoa verde, em grupo de até 8 jogadores, até o coração do ninho.\nO cenário foi pensado para leitura rápida em combate: o verde venenoso marca o perigo, as plataformas de pedra marcam o caminho seguro e o chefe espera no centro da arena.\nEm breve, mais detalhes de mecânicas e recompensas." },
    "red-forest-o-primeiro-mapa": { date: "07/12/2026", title: "RED FOREST: O PRIMEIRO MAPA", img: "assets/red-forest.webp", excerpt: "DESIGN NOTES — MAPAS", content: "Design notes da Red Forest, o primeiro mapa de Adventure of Liberty.\nUma floresta encantada de árvores vermelhas gigantes e cogumelos colossais, banhada pela luz do sol: o contraste entre o vermelho das copas e o verde do chão virou a identidade visual do mapa.\nCada trilha guarda criaturas, segredos e recompensas — explore sem pressa e preste atenção nas raízes das árvores mais antigas." },
  };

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
  function mdHTML(text) {
    const out = []; let list = [];
    const flush = () => { if (list.length) { out.push(`<ul class="news-list">${list.map(li => `<li>${linkifyHtml(li)}</li>`).join("")}</ul>`); list = []; } };
    String(text || "").split(/\n/).forEach(raw => {
      const line = raw.trim();
      if (!line) { flush(); return; }
      if (/^(-{3,}|\*{3,})$/.test(line)) { flush(); out.push('<hr class="news-rule">'); return; }
      const h = line.match(/^(#{1,3})\s+(.+)$/);
      if (h) { flush(); const tag = h[1].length === 1 ? "h2" : h[1].length === 2 ? "h3" : "h4"; out.push(`<${tag} class="news-block-title news-h${h[1].length}">${linkifyHtml(h[2])}</${tag}>`); return; }
      const li = line.match(/^[-*\u2022]\s+(.+)$/);
      if (li) { list.push(li[1]); return; }
      flush();
      const tagOnly = line.match(/^\*\*([^*]+)\*\*$/);
      if (tagOnly && tagOnly[1].length <= 60) { out.push(`<p class="news-tag">${escapeHtml(tagOnly[1])}</p>`); return; }
      out.push(`<p>${linkifyHtml(line)}</p>`);
    });
    flush(); return out.join("");
  }
  function blockHTML(b) {
    const content = String(b.content || "");
    if (b.type === "title") return `<h3 class="news-block-title news-h2">${linkifyHtml(content.replace(/^#{1,3}\s+/, ""))}</h3>`;
    if (b.type === "image" || b.type === "gif") return `<figure class="news-figure">${mediaHTMLLocal(b.type === "gif" ? gifSrc(content) : content, "news-block-img", "", false)}</figure>`;
    if (b.type === "video") return videoHTML(content);
    return mdHTML(content);
  }
  function blocks(full) {
    const text = String(full || "");
    try {
      const parsed = JSON.parse(text);
      if (parsed && Array.isArray(parsed.blocks) && parsed.blocks.length) return parsed.blocks;
    } catch (e) { /* texto simples */ }
    return text.split("\n").filter(p => p.trim()).map(p => ({ type: "text", content: p }));
  }
  function render(n) {
    const el = $("#newsDetail");
    if (!el) return;
    document.title = n.title + " | AOL — Adventure of Liberty";
    el.innerHTML = `
      <time>${escapeHtml(n.date || "")}</time>
      <h2>${escapeHtml(n.title)}</h2>
      ${n.excerpt ? `<p class="news-excerpt">${linkifyHtml(n.excerpt)}</p>` : ""}
      ${n.img ? `<div class="news-cover">${mediaHTMLLocal(n.img, "", n.title, false)}</div>` : ""}
      <div class="news-detail-body">${blocks(n.content).map(blockHTML).join("")}</div>
      <p class="news-share"><button type="button" class="btn btn-gold" id="newsShareBtn">Compartilhar esta notícia</button></p>`;
    const shareBtn = $("#newsShareBtn", el);
    if (shareBtn) shareBtn.addEventListener("click", async () => {
      const url = location.origin + "/novidades/" + encodeURIComponent(slug);
      try {
        if (navigator.share) { await navigator.share({ title: n.title, url }); return; }
        throw new Error("sem share");
      } catch (e) {
        if (e && e.name === "AbortError") return;
        try { await navigator.clipboard.writeText(url); shareBtn.textContent = "Link copiado!"; setTimeout(() => { shareBtn.textContent = "Compartilhar esta notícia"; }, 2500); }
        catch (_) { window.prompt("Copie o link da notícia:", url); }
      }
    });
    applySectionStyle($("#novidade"), n);
    const nav = $("#newsDetailNav");
    if (nav) nav.innerHTML = `<a class="btn btn-gold" href="/novidades">Ver todas as novidades</a>`;
  }
  function notFound() {
    const el = $("#newsDetail");
    if (el) el.innerHTML = `<h2>Notícia não encontrada</h2><p>Essa notícia não existe ou foi removida.</p>`;
  }

  (async function boot() {
    if (!slug) { notFound(); return; }
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/news_posts?select=title,excerpt,content,published_at,cover_image_url&slug=eq.${encodeURIComponent(slug)}&status=eq.published`, {
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const rows = await res.json();
      if (!rows.length) throw new Error("sem notícia");
      const r = rows[0];
      render({
        date: r.published_at ? new Date(r.published_at).toLocaleDateString(window.aolLocale ? window.aolLocale() : "pt-BR") : "",
        title: r.title, excerpt: r.excerpt || "", content: r.content || "", img: r.cover_image_url || "",
      });
    } catch (e) {
      if (FALLBACK[slug]) render(FALLBACK[slug]);
      else notFound();
    }
  })();
})();

/* Tempo real: editou no painel -> esta página recarrega sozinha em
   até 5s (só quando o conteúdo dela muda de verdade). */
(function () {
  var slug = decodeURIComponent(location.pathname.split("/").filter(Boolean).pop() || "");
  if (!slug) return;
  var url = "https://sporhpuwzllpdwtrashb.supabase.co/rest/v1/news_posts?select=*&slug=eq." + encodeURIComponent(slug);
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
