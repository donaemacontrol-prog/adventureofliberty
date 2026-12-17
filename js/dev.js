/* Página DEV: /dev — progresso de desenvolvimento do jogo.
   Os dados vêm de site_content, chave "progresso" (editados na aba
   "Progresso" do painel admin). Se a leitura falhar, vale o conteúdo
   local abaixo (igual à semente inicial do banco). A % de cada
   categoria é a média dos itens dela e o progresso geral é a média
   de todos os itens — calculados aqui, nunca digitados. */
(function () {
  const SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
  const $ = (s, c = document) => c.querySelector(s);
  const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const aolImg = u => { const s = String(u || ""); return s.startsWith("assets/") ? "/" + s : s; };
  const linkifyHtml = s => escapeHtml(s)
    .replace(/\n/g, "<br>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a class="inline-link" href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
  /* Texto livre da página DEV (progresso.text), markdown simples:
     # Título, ## Subtítulo, ### Título menor, **negrito**, *itálico*,
     [palavra](https://...) link, "- item" lista e parágrafos separados
     por linha em branco. HTML cru é sempre escapado (linkifyHtml escapa
     antes de formatar) — só a marcação acima vira HTML. Texto sem
     marcação continua um parágrafo só, igual a antes. Os títulos e
     parágrafos são nós de texto normais, então o i18n traduz igual. */
  function devTextHTML(text) {
    const lines = String(text ?? "").replace(/\r\n?/g, "\n").split("\n");
    const out = [];
    let para = [];
    let list = null;
    const flushPara = () => {
      if (para.length) out.push(`<p>${para.map(linkifyHtml).join("<br>")}</p>`);
      para = [];
    };
    const flushList = () => {
      if (list) out.push(`<ul>${list.map(item => `<li>${linkifyHtml(item)}</li>`).join("")}</ul>`);
      list = null;
    };
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) { flushPara(); flushList(); continue; }
      const head = line.match(/^(#{1,3})\s+(.+)$/);
      if (head) {
        flushPara(); flushList();
        const level = head[1].length;
        out.push(`<h${level + 1} class="dev-text-h${level}">${linkifyHtml(head[2].trim())}</h${level + 1}>`);
        continue;
      }
      const item = line.match(/^[-•]\s+(.+)$/);
      if (item) {
        flushPara();
        if (!list) list = [];
        list.push(item[1].trim());
        continue;
      }
      flushList();
      para.push(line);
    }
    flushPara(); flushList();
    return out.join("");
  }

  const FALLBACK = {
    eyebrow: "DEV",
    title: "Progresso do Desenvolvimento",
    subtitle: "Acompanhe a criação de Adventure of Liberty",
    text: "Abra categoria por categoria e acompanhe como o mundo de Adventure of Liberty está sendo construído: mapas, dungeons, história, classes e mobs. As barras sobem conforme cada parte do jogo avança — volte sempre para conferir o que mudou.",
    hero_image: "assets/hero-mundo.webp",
    show_overall: true,
    categories: [
      { name: "Mundo", items: [
        { title: "Red Forest", image: "", percent: 80, description: "O primeiro mapa do jogo, com suas árvores vermelhas gigantes." },
        { title: "Ninho da Aranha (Dungeon)", image: "", percent: 65, description: "Dungeon para 8 jogadores nas profundezas tomadas por teias." },
        { title: "Novos mapas", image: "", percent: 20, description: "Novas regiões do mundo em criação." },
      ]},
      { name: "História", items: [
        { title: "História principal", image: "", percent: 40, description: "A trama central de Adventure of Liberty." },
        { title: "Quests", image: "", percent: 35, description: "Missões e objetivos espalhados pelo mundo." },
      ]},
      { name: "Classes", items: [
        { title: "Guerreiro", image: "", percent: 85, description: "Tanque de linha de frente, armadura prateada e capa vermelha." },
        { title: "Mago", image: "", percent: 70, description: "Dano mágico de longo alcance com cajado de cristal." },
        { title: "Curandeiro", image: "", percent: 65, description: "Cura e suporte para manter o grupo de pé." },
        { title: "Assassino", image: "", percent: 75, description: "Ataques rápidos e precisos vindos das sombras." },
        { title: "Arcano", image: "", percent: 60, description: "Magia angelical em branco, azul e ouro." },
      ]},
      { name: "Mobs", items: [
        { title: "Red Fungo", image: "", percent: 90, description: "O primeiro mob do jogo, habitante da Red Forest." },
        { title: "Aranhas do Ninho", image: "", percent: 55, description: "As criaturas que guardam o Ninho da Aranha." },
        { title: "Bosses", image: "", percent: 30, description: "Chefões colossais das dungeons e do mundo." },
      ]},
    ],
  };

  /* % sempre entre 0 e 100, inteiro. */
  function clampPercent(v) {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n)) return 0;
    return Math.min(100, Math.max(0, n));
  }
  function itemsOf(cat) { return cat && Array.isArray(cat.items) ? cat.items : []; }
  /* Média arredondada dos itens; categoria vazia = 0%. */
  function categoryPercent(cat) {
    const items = itemsOf(cat);
    if (!items.length) return 0;
    return Math.round(items.reduce((sum, it) => sum + clampPercent(it.percent), 0) / items.length);
  }
  /* Média de todos os itens de todas as categorias. */
  function overallPercent(data) {
    const all = (data && Array.isArray(data.categories) ? data.categories : []).flatMap(itemsOf);
    if (!all.length) return 0;
    return Math.round(all.reduce((sum, it) => sum + clampPercent(it.percent), 0) / all.length);
  }

  function mediaHTMLLocal(url, cls, alt) {
    if (typeof window !== "undefined" && window.aolMediaHTML) return window.aolMediaHTML(url, cls, alt, true);
    const raw = String(url || "").trim();
    if (!raw) return "";
    const u = raw.toLowerCase().split(/[?#]/)[0];
    const c = cls ? ` class="${cls}"` : "";
    const a = alt ? ` alt="${escapeHtml(alt)}"` : ` alt=""`;
    if (/\.(mp4|webm|mov|mkv)$/.test(u)) return `<video${c} src="${escapeHtml(aolImg(raw))}" autoplay muted loop playsinline preload="metadata"${a}></video>`;
    if (/\.(mp3|wav|ogg|m4a)$/.test(u)) return `<audio${c} src="${escapeHtml(aolImg(raw))}" controls preload="metadata"></audio>`;
    const gm = raw.match(/giphy\.com\/gifs\/(?:[^\/?#]*-)?([a-zA-Z0-9]+)/);
    const imgSrc = gm ? `https://media.giphy.com/media/${gm[1]}/giphy.gif` : raw;
    return `<img${c} src="${escapeHtml(aolImg(imgSrc))}"${a} loading="lazy" decoding="async">`;
  }

  /* Barra verde + % ao lado. A largura final vai em --pct e a animação
     (classe .dev-animated, ao entrar na tela) leva a barra até lá. */
  function barHTML(pct, extraCls) {
    const p = clampPercent(pct);
    return `<div class="dev-bar-row${extraCls ? " " + extraCls : ""}">
      <div class="dev-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}"><i class="dev-fill" style="--pct:${p}%"></i></div>
      <span class="dev-pct">${p}%</span>
    </div>`;
  }
  function itemHTML(it) {
    const img = it.image
      ? mediaHTMLLocal(it.image, "dev-item-img", it.title || "")
      : `<img class="dev-item-img dev-item-placeholder" src="/assets/favicon-2026.png" alt="">`;
    return `<article class="dev-item">
      <div class="dev-item-media">${img}</div>
      <div class="dev-item-body">
        <h4>${escapeHtml(it.title || "")}</h4>
        ${it.description ? `<p>${linkifyHtml(it.description)}</p>` : ""}
        ${barHTML(it.percent)}
      </div>
    </article>`;
  }
  function categoryHTML(cat, idx, open) {
    const pct = categoryPercent(cat);
    const items = itemsOf(cat);
    return `<div class="dev-cat${open ? " open" : ""}" data-dev-cat="${idx}">
      <button type="button" class="dev-cat-head" data-dev-toggle aria-expanded="${open ? "true" : "false"}">
        <span class="dev-cat-name">${escapeHtml(cat.name || "")}</span>
        ${barHTML(pct, "dev-bar-cat")}
        <span class="dev-cat-caret" aria-hidden="true"><img src="/assets/seta-esquerda.webp" alt=""></span>
      </button>
      <div class="dev-cat-body"${open ? "" : " hidden"}>
        ${items.length ? items.map(itemHTML).join("") : `<p class="dev-empty">Nenhum item nesta categoria ainda.</p>`}
      </div>
    </div>`;
  }
  function overallHTML(data) {
    if (!data || data.show_overall === false) return "";
    return `<div class="dev-overall">
      <span class="dev-overall-label">Progresso geral</span>
      ${barHTML(overallPercent(data), "dev-bar-overall")}
    </div>`;
  }
  function categoriesHTML(data, openState) {
    const cats = data && Array.isArray(data.categories) ? data.categories : [];
    return cats.map((cat, i) => categoryHTML(cat, i, !!(openState && openState[i] === true))).join("");
  }

  /* Exportado para os testes em Node (sem DOM). */
  const api = { FALLBACK, clampPercent, categoryPercent, overallPercent, barHTML, itemHTML, categoryHTML, overallHTML, categoriesHTML, devTextHTML, renderMarkdown: devTextHTML };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document === "undefined") return;

  async function sbGet(path) {
    const res = await fetch(`${SUPABASE_URL}${path}`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }, cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return res.json();
  }
  /* Troca a <img> do hero pela mídia certa (vídeo/gif), como nas outras
     páginas internas. Sem imagem, o hero fica só com o fundo escuro. */
  function setHeroMedia(url) {
    const imgEl = $("#devHeroImg");
    if (!imgEl) return;
    if (!url) { imgEl.style.display = "none"; return; }
    const tmp = document.createElement("div");
    tmp.innerHTML = mediaHTMLLocal(url, "", imgEl.alt || "");
    const el = tmp.firstElementChild;
    if (!el || el.tagName === "AUDIO") { imgEl.style.display = "none"; return; }
    el.id = imgEl.id;
    el.style.display = "";
    imgEl.replaceWith(el);
  }
  /* Barras animam ao entrar na tela; sem IntersectionObserver, direto. */
  const barIO = typeof IntersectionObserver !== "undefined"
    ? new IntersectionObserver(es => es.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add("dev-animated"); barIO.unobserve(e.target); }
      }), { threshold: .25 })
    : null;
  function animateBars(root) {
    root.querySelectorAll(".dev-bar-row:not(.dev-animated)").forEach(row => {
      if (barIO) barIO.observe(row); else row.classList.add("dev-animated");
    });
  }

  let lastHash = "";
  let openState = {}; /* idx -> aberto? (preserva ao atualizar em tempo real) */
  function render(data) {
    if ("eyebrow" in data) { const eb = $("#devEyebrow"); eb.textContent = String(data.eyebrow || "").trim(); eb.hidden = !eb.textContent; }
    if ("title" in data) { const el = $("#devTitle"); el.textContent = String(data.title || "").trim(); el.hidden = !el.textContent; }
    if ("subtitle" in data) { const el = $("#devSubtitle"); el.textContent = String(data.subtitle || "").trim(); el.hidden = !el.textContent; }
    $("#devText").innerHTML = devTextHTML(data.text || "");
    $("#devText").hidden = !String(data.text || "").trim();
    setHeroMedia(data.hero_image || "");
    if (window.aolApplySectionStyle) window.aolApplySectionStyle(document.querySelector("#dev"), data);
    $("#devOverall").innerHTML = overallHTML(data);
    $("#devCategories").innerHTML = categoriesHTML(data, openState);
    animateBars(document);
  }
  async function load() {
    let data = null;
    try {
      const rows = await sbGet("/rest/v1/site_content?select=data&key=eq.progresso");
      if (rows && rows[0] && rows[0].data) data = rows[0].data;
    } catch (e) { /* banco fora do ar: vale o fallback local */ }
    if (!data) data = FALLBACK;
    const hash = JSON.stringify(data);
    if (hash === lastHash) return;
    lastHash = hash;
    render(data);
  }
  document.addEventListener("click", e => {
    const btn = e.target.closest("[data-dev-toggle]");
    if (!btn) return;
    const cat = btn.closest(".dev-cat");
    const body = cat && cat.querySelector(".dev-cat-body");
    if (!body) return;
    const open = body.hidden;
    body.hidden = !open;
    cat.classList.toggle("open", open);
    btn.setAttribute("aria-expanded", String(open));
    openState[cat.dataset.devCat] = open;
    if (open) animateBars(cat);
  });
  render(FALLBACK); /* primeira pintura imediata; o banco entra por cima */
  lastHash = "";
  load();
  /* Tempo real, como o resto do site: confere a cada 5s e na hora em
     que o painel salva (BroadcastChannel). */
  setInterval(load, 5000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
  window.addEventListener("focus", load);
  if ("BroadcastChannel" in window) {
    try { new BroadcastChannel("aol-site").onmessage = () => load(); } catch (e) { /* vale a checagem de 5s */ }
  }
})();
