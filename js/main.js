/* AOL — Adventure of Liberty | js/main.js
   Todo o conteúdo editável do site está aqui.
   Para mudar um texto, edite este arquivo — não é preciso mexer no HTML. */
const DISCORD_URL = "https://discord.gg/CAfmBDkgA";
const WIKI_URL = "https://aolwiki.vercel.app";

/* Supabase — chave pública (publishable), feita para ir no navegador.
   A chave secreta nunca vai para o site. As novidades vêm da tabela
   news_posts do projeto aolonline; se a leitura falhar, o site usa
   a lista local NOVIDADES abaixo, sem quebrar a página. */
const SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";

const HERO_SLIDES = [
  { img: "assets/hero-mundo.webp", kicker: "AOL — Adventure of Liberty",
    title: "ADVENTURE OF LIBERTY",
    text: "Embarque em uma aventura lendária em Adventure of Liberty: explore mapas encantados, encare dungeons desafiadoras com o seu grupo e lute pela liberdade neste MMORPG épico.",
    primary: "discord", thumb: "Mundo AOL" },
  { img: "assets/hero-red-forest.webp", kicker: "Mapa — Red Forest",
    title: "RED FOREST",
    text: "Explore a floresta encantada de árvores vermelhas gigantes e cogumelos colossais: cada trilha da Red Forest guarda criaturas, segredos e recompensas.",
    primary: "discord", cta: "Entre no Discord", thumb: "Red Forest" },
  { img: "assets/hero-ninho-aranha.webp", kicker: "Dungeon — Ninho da Aranha",
    title: "NINHO DA ARANHA",
    text: "Desça às profundezas da caverna tomada por teias e ovos venenosos: uma dungeon para 8 jogadores espera o seu grupo no coração do ninho.",
    primary: "dungeons", cta: "Enfrentar a dungeon", thumb: "Ninho da Aranha" },
  { img: "assets/hero-classes.webp", kicker: "Classes",
    title: "CINCO CLASSES LENDÁRIAS",
    text: "Mago, Curandeiro, Assassino, Guerreiro ou Arcano: escolha quem você será em Adventure of Liberty, nas versões masculina e feminina.",
    primary: "classes", cta: "Escolha sua classe", thumb: "Classes" },
  { img: "assets/hero-cta.webp", kicker: "Alpha Fechado",
    title: "SUA LENDA COMEÇA AGORA",
    text: "O Alpha de Adventure of Liberty está chegando: garanta seu lugar, monte seu grupo e lute pela liberdade.",
    primary: "download", cta: "Participe do Alpha Fechado", thumb: "Entrar no Alpha" },
];

/* hero da página Novidades: as capas das notícias, como no espaço */
const NEWS_HERO_SLIDES = [
  { img: "assets/hero-cta.webp", kicker: "Novidades", title: "RUMO AO ALPHA 1.0.0",
    text: "ATUALIZAÇÃO DO PROJETO", primary: "discord", thumb: "Rumo ao Alpha 1.0.0" },
  { img: "assets/ninho-aranha.webp", kicker: "Novidades", title: "NINHO DA ARANHA: A DUNGEON DE 8 JOGADORES",
    text: "DESIGN NOTES — DUNGEONS", primary: "discord", thumb: "Ninho da Aranha" },
  { img: "assets/red-forest.webp", kicker: "Novidades", title: "RED FOREST: O PRIMEIRO MAPA",
    text: "DESIGN NOTES — MAPAS", primary: "discord", thumb: "Red Forest" },
];

const CLASSES = [
  { id: "mago", name: "Mago", img: "assets/classe-mago.webp", tag: "Dano mágico • Longo alcance",
    desc: "Domine as artes arcanas com o Mago: cajado de cristal azul, chamas espectrais e feitiços capazes de rasgar o labirinto em luz e fogo." },
  { id: "curandeiro", name: "Curandeiro", img: "assets/classe-curandeiro.webp", tag: "Cura • Suporte",
    desc: "Restaure o grupo como Curandeiro: vestes brancas e verdes, cajado de cristal esmeralda e magia de cura que mantém os aliados de pé na batalha." },
  { id: "assassino", name: "Assassino", img: "assets/classe-assassino.webp", tag: "Dano físico • Agilidade",
    desc: "Ataque das sombras como Assassino: couro leve, lâminas rápidas e precisão mortal antes que o inimigo perceba o golpe." },
  { id: "guerreiro", name: "Guerreiro", img: "assets/classe-guerreiro.webp", tag: "Tanque • Linha de frente",
    desc: "Seja a muralha do grupo como Guerreiro: armadura prateada e capa vermelha, força bruta para esmagar a linha de frente inimiga." },
  { id: "arcano", name: "Arcano", img: "assets/classe-arcano.webp", tag: "Magia angelical • Penas de luz",
    desc: "Desperte o Arcano: magia angelical em branco, azul e ouro, penas de luz ao redor do cajado alado e runas sagradas que protegem e devastam." },
];

const MAPS = [
  { id: "red-forest", name: "Red Forest", img: "assets/red-forest.webp",
    desc: "Uma floresta encantada de árvores vermelhas gigantes e cogumelos colossais banhados pela luz do sol: explore as trilhas da Red Forest, enfrente suas criaturas e descubra os segredos escondidos entre as raízes." },
  { id: "ninho", name: "Ninho da Aranha", img: "assets/ninho-aranha.webp",
    desc: "Desça às profundezas de uma caverna tomada por teias, ovos venenosos e névoa verde: o Ninho da Aranha é uma dungeon para 8 jogadores, com um grande desafio esperando no coração do ninho." },
];

const FAQ = [
  { q: "O que é Adventure of Liberty?", a: "Adventure of Liberty (AOL) é um MMORPG épico em desenvolvimento pela equipe AOL: explore mapas encantados como a Red Forest, encare dungeons desafiadoras com o seu grupo e lute pela liberdade em um mundo de fantasia." },
  { q: "Como participo do Alpha Fechado?", a: "É pelo Discord oficial do AOL que tudo acontece: os convites, as novidades do Alpha, a formação de grupos e o suporte passam por lá. Toque em qualquer botão “Entre no Discord” do site, entre no servidor e acompanhe os anúncios da equipe." },
  { q: "Em quais plataformas dá para jogar?", a: "O AOL terá versão para computador e versão para celular — os dois cards estão na seção Download deste site. Fique de olho no Discord e nas Novidades para saber quando cada versão for liberada." },
  { q: "Quais classes existem no jogo?", a: "São cinco classes lendárias: Mago, Curandeiro, Assassino, Guerreiro e Arcano — cada uma com versão masculina e feminina. Veja a seção Classes para conhecer o estilo e as habilidades de cada uma." },
  { q: "Dá para jogar com amigos?", a: "Sim — o AOL foi feito para jogar em grupo. O Ninho da Aranha, por exemplo, é uma dungeon para até 8 jogadores, com um grande desafio no coração do ninho. Monte seu grupo pelo Discord oficial." },
  { q: "Montarias e asas já estão disponíveis?", a: "Ainda não: montarias e asas continuam inativas nesta fase do projeto. Elas estão nos planos da equipe e serão anunciadas nas Novidades e no Discord quando forem ativadas." },
  { q: "O jogo terá português?", a: "Sim: a tradução completa EN/PT entra no jogo a caminho do Alpha 1.0.0, e o login com conta Google (nick, e-mail e data de nascimento) fica 100% funcional. Na fase final do Alpha, o servidor será apenas em inglês." },
  { q: "Onde acompanho as novidades e aprendo a jogar?", a: "Em três lugares: a página Novidades deste site, com as design notes e atualizações; a Wiki oficial do AOL, com guias do jogo; e o Discord, onde a equipe e a comunidade estão todos os dias." },
];

const NOVIDADES = [
  { date: "07/12/2026", title: "RUMO AO ALPHA 1.0.0", img: "assets/hero-cta.webp",
    summary: "ATUALIZAÇÃO DO PROJETO",
    full: "O AOL está a caminho do Alpha 1.0.0, a maior atualização do jogo até agora.\nNesta fase, a tradução completa EN/PT entra no jogo e o login com conta Google — com nick, e-mail e data de nascimento — fica 100% funcional.\nOs personagens masculino e feminino já estão prontos. Montarias e asas continuam inativas por enquanto, e uma nova dungeon para 8 jogadores está em desenvolvimento.\nNa fase final do Alpha, o servidor será apenas em inglês. Obrigado a todos que estão acompanhando a jornada de Adventure of Liberty!" },
  { date: "07/12/2026", title: "NINHO DA ARANHA: A DUNGEON DE 8 JOGADORES", img: "assets/ninho-aranha.webp",
    summary: "DESIGN NOTES — DUNGEONS",
    full: "Design notes do Ninho da Aranha, a dungeon que já aparece no site e no jogo.\nA ideia central: descer às profundezas de uma caverna tomada por teias, ovos venenosos e névoa verde, em grupo de até 8 jogadores, até o coração do ninho.\nO cenário foi pensado para leitura rápida em combate: o verde venenoso marca o perigo, as plataformas de pedra marcam o caminho seguro e o chefe espera no centro da arena.\nEm breve, mais detalhes de mecânicas e recompensas." },
  { date: "07/12/2026", title: "RED FOREST: O PRIMEIRO MAPA", img: "assets/red-forest.webp",
    summary: "DESIGN NOTES — MAPAS",
    full: "Design notes da Red Forest, o primeiro mapa de Adventure of Liberty.\nUma floresta encantada de árvores vermelhas gigantes e cogumelos colossais, banhada pela luz do sol: o contraste entre o vermelho das copas e o verde do chão virou a identidade visual do mapa.\nCada trilha guarda criaturas, segredos e recompensas — explore sem pressa e preste atenção nas raízes das árvores mais antigas." },
];

const LEGAL = {
  privacidade: { title: "Política de Privacidade",
    body: `<h4>1. Quem é o controlador</h4><p>O AOL — Adventure of Liberty é o controlador dos dados pessoais tratados neste site, nos termos da Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD).</p><h4>2. Quais dados tratamos</h4><p>Tratamos apenas os dados necessários ao funcionamento do site: sua escolha de consentimento de cookies, registrada no seu próprio navegador, e os dados que você fornecer voluntariamente ao entrar em contato pelo Discord.</p><h4>3. Bases legais (art. 7º da LGPD)</h4><p>Tratamos dados com base no consentimento, na execução de medidas a seu pedido e no legítimo interesse de manter o site funcionando e seguro.</p><h4>4. Seus direitos (art. 18 da LGPD)</h4><p>Você pode pedir confirmação, acesso, correção, anonimização, bloqueio, eliminação e portabilidade dos seus dados, além de revogar o consentimento a qualquer momento. Fale com a equipe pelo Discord oficial do AOL.</p><h4>5. Autoridade Nacional de Proteção de Dados</h4><p>Você também pode apresentar petição à ANPD — Autoridade Nacional de Proteção de Dados — nos canais oficiais do órgão.</p>` },
  cookies: { title: "Política de Cookies",
    body: `<h4>1. O que são cookies</h4><p>Cookies são pequenos arquivos salvos no seu navegador para lembrar preferências, como a sua escolha no banner de consentimento.</p><h4>2. Quais cookies usamos</h4><p>Usamos apenas cookies essenciais ao funcionamento do site e à lembrança da sua escolha de consentimento. Não usamos cookies de rastreamento de terceiros sem o seu consentimento.</p><h4>3. Suas escolhas</h4><p>Você pode aceitar tudo, aceitar somente o essencial ou negar tudo no banner de consentimento. Dá para mudar a escolha quando quiser em “Gerenciar cookies”, no rodapé do site, ou nas configurações do seu navegador.</p>` },
  termos: { title: "Termos de Uso",
    body: `<h4>1. O projeto</h4><p>Este é o site oficial do AOL — Adventure of Liberty, um jogo em Alpha Fechado, em desenvolvimento. As informações do site podem mudar conforme o desenvolvimento avança.</p><h4>2. Conta e conduta</h4><p>Para participar do Alpha Fechado, siga as regras da comunidade no Discord oficial. É proibido trapacear, explorar falhas para obter vantagem ou desrespeitar outros jogadores.</p><h4>3. Conteúdo do site</h4><p>As imagens, textos e marcas do AOL pertencem ao projeto. Você pode compartilhar o site e o link do Discord, mas não pode copiar o conteúdo para fins comerciais sem autorização.</p><h4>4. Disponibilidade</h4><p>O site e o jogo podem ficar indisponíveis temporariamente para manutenção e atualizações, sem aviso prévio.</p>` },
  lgpd: { title: "LGPD — Seus Direitos",
    body: `<h4>Seus direitos (art. 18 da LGPD)</h4><p>Você tem direito a: confirmação da existência de tratamento; acesso aos seus dados; correção de dados incompletos ou desatualizados; anonimização, bloqueio ou eliminação de dados desnecessários; portabilidade; informação sobre com quem seus dados foram compartilhados; e revogação do consentimento.</p><h4>Como exercer</h4><p>Para exercer qualquer direito, fale com a equipe do AOL pelo Discord oficial. Responderemos dentro dos prazos da LGPD.</p><h4>Reclamação à ANPD</h4><p>Você pode apresentar reclamação à Autoridade Nacional de Proteção de Dados (ANPD) a qualquer momento.</p>` },
};

/* ---------- util ---------- */
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- menu mobile + drop-down "O jogo" ---------- */
const burger = $("#hamburger"), panel = $("#mobilePanel");
if (burger) burger.addEventListener("click", () => {
  const open = panel.classList.toggle("open");
  burger.setAttribute("aria-expanded", open);
});
$$("#mobilePanel a").forEach(a => a.addEventListener("click", () => panel.classList.remove("open")));
const navDropBtn = $(".nav-drop-btn"), navDrop = $(".nav-drop");
if (navDropBtn) navDropBtn.addEventListener("click", e => {
  e.stopPropagation();
  const open = navDrop.classList.toggle("open");
  navDropBtn.setAttribute("aria-expanded", open);
});
document.addEventListener("click", e => {
  if (navDrop && !navDrop.contains(e.target)) { navDrop.classList.remove("open"); navDropBtn.setAttribute("aria-expanded", "false"); }
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && navDrop) { navDrop.classList.remove("open"); navDropBtn.setAttribute("aria-expanded", "false"); }
});
$$(".mobile-drop-btn").forEach(b => b.addEventListener("click", () => {
  const open = b.parentElement.classList.toggle("open");
  b.setAttribute("aria-expanded", open);
}));

/* ---------- hero slideshow ---------- */
const heroBg = $("#heroBg"), heroKicker = $("#heroKicker"), heroTitle = $("#heroTitle"),
      heroText = $("#heroText"), heroPrimary = $("#heroPrimary"), heroThumbs = $("#heroThumbs"),
      heroPrimaryText = $("#heroPrimaryText"), heroPrimaryIcon = $("#heroPrimaryIcon");
const SLIDES = document.body.dataset.page === "novidades" ? NEWS_HERO_SLIDES : HERO_SLIDES;
let slide = 0, timer = null, pausedUntil = 0;
function renderSlide(i, restart = true) {
  slide = (i + SLIDES.length) % SLIDES.length;
  const s = SLIDES[slide];
  heroBg.classList.add("fading");
  setTimeout(() => { heroBg.style.backgroundImage = `url(${s.img})`; heroBg.classList.remove("fading"); }, 250);
  heroKicker.textContent = s.kicker; heroTitle.textContent = s.title; heroText.textContent = s.text;
  if (s.primary === "discord") {
    heroPrimary.href = DISCORD_URL; heroPrimary.target = "_blank"; heroPrimary.rel = "noopener";
    heroPrimaryText.textContent = s.cta || "Participe do Alpha Fechado";
    if (heroPrimaryIcon) heroPrimaryIcon.style.display = "";
  } else {
    const base = document.body.dataset.page === "novidades" ? "index.html" : "";
    heroPrimary.href = base + "#" + s.primary; heroPrimary.removeAttribute("target"); heroPrimary.removeAttribute("rel");
    heroPrimaryText.textContent = s.cta || "Ver";
    if (heroPrimaryIcon) heroPrimaryIcon.style.display = "none";
  }
  $$("button", heroThumbs).forEach((b, j) => b.classList.toggle("active", j === slide));
  if (restart) startAuto();
}
function startAuto() {
  clearInterval(timer);
  if (reducedMotion) return;
  timer = setInterval(() => { if (Date.now() < pausedUntil) return; renderSlide(slide + 1, false); }, 6000);
}
function pauseAuto(ms = 12000) { pausedUntil = Date.now() + ms; }
if (heroBg) {
  SLIDES.forEach((s, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.setAttribute("aria-label", "Ver destaque " + s.thumb);
    b.innerHTML = `<img src="${s.img}" alt="${s.thumb}" loading="lazy" decoding="async">`;
    b.addEventListener("click", () => { pauseAuto(); renderSlide(i); });
    heroThumbs.appendChild(b);
  });
  $("#heroPrev").addEventListener("click", () => { pauseAuto(); renderSlide(slide - 1); });
  $("#heroNext").addEventListener("click", () => { pauseAuto(); renderSlide(slide + 1); });
  renderSlide(0);
  // brasas: 16, iguais em mobile e desktop
  const embers = $("#embers");
  for (let i = 0; i < 16; i++) {
    const e = document.createElement("span"); e.className = "ember";
    e.style.left = (Math.random() * 100) + "%";
    e.style.animationDuration = (7 + Math.random() * 8) + "s";
    e.style.animationDelay = (-Math.random() * 12) + "s";
    embers.appendChild(e);
  }
}

/* ---------- classes ---------- */
const classArt = $("#classArt"), className = $("#className"), classTag = $("#classTag"),
      classDesc = $("#classDesc"), classGrid = $("#classGrid");
let classTimer = null, classPausedUntil = 0, classIdx = 0;
function renderClass(i) {
  classIdx = (i + CLASSES.length) % CLASSES.length;
  const c = CLASSES[classIdx];
  [classArt, classDesc].forEach(el => { el.classList.remove("epic-ltr"); void el.offsetWidth; el.classList.add("epic-ltr"); });
  classArt.src = c.img; classArt.alt = c.name + " — masculino e feminino lado a lado";
  className.textContent = c.name; classTag.textContent = c.tag; classDesc.textContent = c.desc;
  const classCta = $("#classCta"); if (classCta) classCta.textContent = "Jogar de " + c.name;
  $$("button", classGrid).forEach((b, j) => b.classList.toggle("active", j === classIdx));
}
if (classGrid) {
  CLASSES.forEach((c, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML = `<img src="${c.img}" alt="${c.name}" loading="lazy" decoding="async"><span>${c.name}</span>`;
    b.addEventListener("click", () => { classPausedUntil = Date.now() + 12000; renderClass(i); });
    classGrid.appendChild(b);
  });
  renderClass(0);
  if (!reducedMotion) classTimer = setInterval(() => {
    if (Date.now() < classPausedUntil) return; renderClass(classIdx + 1);
  }, 4200);
}

/* ---------- equipe (um membro por vez, setas < >, como no espaço) ---------- */
const TEAM = [
  { name: "CRIS", role: "CEO • MODELADOR • DESIGNER", img: "assets/equipe-cris.webp",
    desc: "O Cris é o CEO do AOL — e muito mais: modelador, designer e a cabeça por trás de tudo. É ele quem cria o mundo de Adventure of Liberty, dos personagens aos mapas e chefes." },
  { name: "KAUE - OZY", role: "WEBDESIGNER • DESIGNER DA WIKI", img: "assets/equipe-kaue.webp",
    desc: "O Kaue é o WebDesigner e o Designer da Wiki do AOL: cuida dos sites, da wiki e de toda a parte online do jogo, mantendo a comunidade conectada com o mundo de Adventure of Liberty." },
];
const teamImg = $("#teamImg"), teamSideImg = $("#teamSideImg"), teamName = $("#teamName"),
      teamRole = $("#teamRole"), teamDesc = $("#teamDesc"), teamDots = $("#teamDots");
let teamIdx = 0, teamTimer = null, teamPausedUntil = 0;
function renderTeam(i) {
  teamIdx = (i + TEAM.length) % TEAM.length;
  const m = TEAM[teamIdx], other = TEAM[(teamIdx + 1) % TEAM.length];
  ["teamDescWrap", "teamPortraitWrap", "teamNameWrap"].forEach(id => {
    const el = document.getElementById(id); if (!el) return;
    el.classList.add("swapping");
    setTimeout(() => el.classList.remove("swapping"), 300);
  });
  setTimeout(() => {
    teamImg.src = m.img; teamImg.alt = m.name + " — " + m.role;
    teamSideImg.src = other.img; teamSideImg.alt = other.name + " — " + other.role;
    teamName.textContent = m.name; teamRole.textContent = m.role; teamDesc.textContent = m.desc;
  }, 160);
  $$("span", teamDots).forEach((d, j) => d.classList.toggle("active", j === teamIdx));
}
function teamPause() { teamPausedUntil = Date.now() + 12000; }
if (teamImg) {
  $("#teamPrev").addEventListener("click", () => { teamPause(); renderTeam(teamIdx - 1); });
  $("#teamNext").addEventListener("click", () => { teamPause(); renderTeam(teamIdx + 1); });
  $("#teamSide").addEventListener("click", () => { teamPause(); renderTeam(teamIdx + 1); });
  if (!reducedMotion) teamTimer = setInterval(() => {
    if (Date.now() < teamPausedUntil) return; renderTeam(teamIdx + 1);
  }, 5000);
}

/* ---------- mapas ---------- */
const mapBgImg = $("#mapBgImg"), mapName = $("#mapName"), mapDesc = $("#mapDesc"), mapThumbs = $("#mapThumbs");
if (mapBgImg) {
  MAPS.forEach((m, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML = `<img src="${m.img}" alt="${m.name}" loading="lazy" decoding="async">`;
    b.addEventListener("click", () => {
      mapBgImg.classList.add("fading");
      setTimeout(() => { mapBgImg.src = m.img; mapName.textContent = m.name; mapDesc.textContent = m.desc; mapBgImg.classList.remove("fading"); }, 250);
      $$("button", mapThumbs).forEach((x, j) => x.classList.toggle("active", j === i));
    });
    if (i === 0) b.classList.add("active");
    mapThumbs.appendChild(b);
  });
}

/* ---------- FAQ (abre uma, fecha a outra) ---------- */
const faqGrid = $("#faqGrid");
if (faqGrid) FAQ.forEach(f => {
  const card = document.createElement("article"); card.className = "faq-card reveal";
  card.innerHTML = `<button type="button"><span>${f.q}</span><span aria-hidden="true">+</span></button><div class="answer"><p>${f.a}</p></div>`;
  card.querySelector("button").addEventListener("click", () => {
    const wasOpen = card.classList.contains("open");
    $$(".faq-card.open", faqGrid).forEach(c => c.classList.remove("open"));
    if (!wasOpen) card.classList.add("open");
  });
  faqGrid.appendChild(card);
});

/* ---------- novidades (do Supabase, com fallback local) ---------- */
const newsList = $("#newsList");
function renderNews(list) {
  newsList.innerHTML = "";
  list.forEach(n => {
    const card = document.createElement("article"); card.className = "news-card reveal visible";
    const paras = String(n.full || "").split("\n").filter(p => p.trim()).map(p => `<p>${p}</p>`).join("");
    const img = n.img ? `<button type="button" class="news-thumb" aria-label="Abrir notícia: ${n.title}"><img class="epic-img" src="${n.img}" alt="${n.title}" loading="lazy" decoding="async"></button>` : "";
    card.innerHTML = `${img}<div class="news-body"><time>${n.date}</time><h3>${n.title}</h3><p>${n.summary}</p>
      <div class="full">${paras}</div>
      <button type="button" class="link-btn">Leia o conteúdo completo</button></div>`;
    const toggle = () => {
      const open = card.classList.toggle("open");
      card.querySelector(".link-btn").textContent = open ? "Fechar conteúdo" : "Leia o conteúdo completo";
    };
    card.querySelector(".link-btn").addEventListener("click", toggle);
    const thumb = card.querySelector(".news-thumb");
    if (thumb) thumb.addEventListener("click", toggle);
    card.querySelector("h3").addEventListener("click", toggle);
    newsList.appendChild(card);
  });
  $$(".news-thumb img", newsList).forEach(img => epicIO.observe(img));
}
async function loadNews() {
  if (!newsList) return;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/news_posts?select=title,excerpt,content,published_at,cover_image_url&status=eq.published&order=created_at.desc`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
    });
    if (!res.ok) throw new Error("Supabase " + res.status);
    const rows = await res.json();
    if (!rows.length) throw new Error("sem novidades publicadas");
    renderNews(rows.map(r => ({
      date: new Date(r.published_at).toLocaleDateString("pt-BR"),
      title: r.title, summary: r.excerpt || "", full: r.content || "", img: r.cover_image_url || "",
    })));
  } catch (e) { renderNews(NOVIDADES); }
}
if (newsList) loadNews();

/* ---------- reveal on scroll + parallax (rAF, transform/opacity) ---------- */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target); } }), { threshold: .12 });
$$(".reveal").forEach(el => io.observe(el));
/* surgimento épico esquerda → direita com blur, em todas as imagens exceto as do hero */
const epicIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("visible"); epicIO.unobserve(e.target); } }), { threshold: .15 });
$$("section:not(.hero) img, footer img").forEach(img => {
  if (img.id === "classArt" || img.id === "mapBgImg" || img.closest(".plx-bg")) return;
  img.classList.add("epic-img"); epicIO.observe(img);
});
const railLinks = $$(".side-rail a");
const railSections = ["inicio", "equipe", "classes", "mapas", "dungeons", "atualizacoes", "download", "faq"]
  .map(id => document.getElementById(id)).filter(Boolean);
let ticking = false;
function onScroll() {
  if (ticking || reducedMotion) return; ticking = true;
  requestAnimationFrame(() => {
    const y = scrollY;
    if (heroBg) heroBg.style.backgroundPosition = `center ${y * .25}px`;
    $$(".plx-bg img").forEach(img => {
      const r = img.getBoundingClientRect();
      const off = (r.top + r.height / 2 - innerHeight / 2) * -0.12;
      img.style.transform = `translateY(${off.toFixed(1)}px)`;
    });
    if (railLinks.length && railSections.length) {
      let current = railSections[0];
      railSections.forEach(s => { if (s.getBoundingClientRect().top <= innerHeight * 0.4) current = s; });
      railLinks.forEach(a => a.classList.toggle("active", a.dataset.section === current.id));
    }
    ticking = false;
  });
}
addEventListener("scroll", onScroll, { passive: true });

/* ---------- cookies (LGPD) ---------- */
const banner = $("#cookieBanner");
function showBanner() { banner.classList.add("show"); }
if (banner) {
  if (!localStorage.getItem("aol-cookies")) setTimeout(showBanner, 600);
  $$("[data-cookie-choice]", banner).forEach(b => b.addEventListener("click", () => {
    localStorage.setItem("aol-cookies", b.dataset.cookieChoice);
    banner.classList.remove("show");
  }));
  const manage = $("#manageCookies");
  if (manage) manage.addEventListener("click", e => { e.preventDefault(); showBanner(); });
}

/* ---------- pop-up legal ---------- */
const modal = $("#legalModal"), modalTitle = $("#legalTitle"), modalBody = $("#legalBody");
function openLegal(key) {
  const doc = LEGAL[key]; if (!doc) return;
  modalTitle.textContent = doc.title; modalBody.innerHTML = doc.body;
  $$(".modal-tabs button").forEach(b => b.classList.toggle("active", b.dataset.legal === key));
  modal.classList.add("open"); document.body.style.overflow = "hidden";
}
function closeLegal() { modal.classList.remove("open"); document.body.style.overflow = ""; }
if (modal) {
  $$("[data-legal]").forEach(el => el.addEventListener("click", e => { e.preventDefault(); openLegal(el.dataset.legal); }));
  $$(".modal-tabs button").forEach(b => b.addEventListener("click", () => openLegal(b.dataset.legal)));
  $("#legalClose").addEventListener("click", closeLegal);
  $("#legalOk").addEventListener("click", closeLegal);
  modal.addEventListener("click", e => { if (e.target === modal) closeLegal(); });
  addEventListener("keydown", e => { if (e.key === "Escape") closeLegal(); });
  const manageFromLegal = $("#manageFromLegal");
  if (manageFromLegal) manageFromLegal.addEventListener("click", () => { closeLegal(); showBanner(); });
}
