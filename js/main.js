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
    title: "Um mundo inteiro esperando por você",
    text: "Explore, lute e escreva a sua lenda em um MMORPG de fantasia épica.",
    primary: "discord", thumb: "Mundo AOL" },
  { img: "assets/hero-red-forest.webp", kicker: "Mapa — Red Forest",
    title: "Red Forest",
    text: "A floresta vermelha guarda segredos, cogumelos gigantes e perigos em cada trilha.",
    primary: "discord", thumb: "Red Forest" },
  { img: "assets/hero-ninho-aranha.webp", kicker: "Dungeon — Ninho da Aranha",
    title: "Ninho da Aranha",
    text: "Uma dungeon para 8 jogadores. Um grande desafio espera por você.",
    primary: "mapas", thumb: "Ninho da Aranha" },
  { img: "assets/hero-classes.webp", kicker: "Classes",
    title: "Cinco classes. Um destino.",
    text: "Mago, Curandeiro, Assassino, Guerreiro e Arcano — masculino e feminino lado a lado.",
    primary: "classes", thumb: "Classes" },
  { img: "assets/hero-cta.webp", kicker: "Alpha Fechado",
    title: "Entre para o Alpha Fechado",
    text: "Tudo acontece no Discord. Garanta a sua vaga e jogue antes de todo mundo.",
    primary: "discord", thumb: "Entrar no Alpha" },
];

const CLASSES = [
  { id: "mago", name: "Mago", img: "assets/classe-mago.webp", tag: "Dano mágico • Longo alcance",
    desc: "Mestre dos arcanos, o Mago canaliza o cristal azul para lançar feitiços devastadores à distância. Dano alto, controle de grupo e magia que muda o rumo da batalha." },
  { id: "curandeiro", name: "Curandeiro", img: "assets/classe-curandeiro.webp", tag: "Cura • Suporte",
    desc: "O Curandeiro mantém o grupo vivo com magia verde de cura e proteção. Sem ele, nenhuma dungeon para 8 jogadores chega ao fim." },
  { id: "assassino", name: "Assassino", img: "assets/classe-assassino.png", tag: "Dano físico • Agilidade",
    desc: "Silencioso e letal, o Assassino ataca das sombras com lâminas rápidas e precisas. Um golpe certo no momento certo decide o combate." },
  { id: "guerreiro", name: "Guerreiro", img: "assets/classe-guerreiro.png", tag: "Tanque • Linha de frente",
    desc: "O Guerreiro segura a linha de frente com armadura vermelha e prata, escudo e coragem. Ele protege o grupo enquanto os aliados atacam." },
  { id: "arcano", name: "Arcano", img: "assets/classe-arcano.webp", tag: "Magia angelical • Penas de luz",
    desc: "O Arcano une a magia do Mago e do Curandeiro em poder angelical: penas de luz, bênçãos douradas e feitiços sagrados que curam aliados e punem inimigos." },
];

const MAPS = [
  { id: "red-forest", name: "Red Forest", img: "assets/red-forest.png",
    desc: "A floresta vermelha de cogumelos gigantes, trilhas de terra e luz dourada entre as árvores." },
  { id: "ninho", name: "Ninho da Aranha", img: "assets/ninho-aranha.png",
    desc: "A dungeon verde de teias e ovos brilhantes, lar da aranha gigante. O mesmo local da seção Dungeons." },
];

const FAQ = [
  { q: "O que é o AOL — Adventure of Liberty?", a: "O AOL é um MMORPG de fantasia em desenvolvimento, com classes, mapas, dungeons para 8 jogadores e uma comunidade que vive no Discord." },
  { q: "O jogo já está disponível?", a: "O AOL está em Alpha Fechado. As vagas e as novidades saem primeiro no Discord oficial do jogo." },
  { q: "Como entro no Alpha Fechado?", a: "Entre no Discord pelo link do site, fique de olho no canal de novidades e siga as instruções para garantir a sua vaga." },
  { q: "Quais são as classes do jogo?", a: "São cinco: Mago, Curandeiro, Assassino, Guerreiro e Arcano. Cada classe tem versão masculina e feminina." },
  { q: "Posso jogar no celular?", a: "Sim. O AOL terá Versão Para Computador e Versão Para Celular — veja a seção Download do site." },
  { q: "O que é o Ninho da Aranha?", a: "É uma dungeon para 8 jogadores, com a aranha gigante, teias e ovos brilhantes. Um grande desafio em desenvolvimento." },
  { q: "O jogo é em português?", a: "Sim. O site é todo em português brasileiro, e o Alpha 1.0.0 traz tradução em inglês e português." },
  { q: "Onde vejo as novidades do jogo?", a: "Na página Novidades do site e no Discord oficial. As novidades mais novas ficam sempre em cima, em estilo Design Notes." },
];

const NOVIDADES = [
  { date: "07/12/2026", title: "Rumo ao Alpha 1.0.0",
    summary: "O AOL está a caminho do Alpha 1.0.0: tradução EN/PT, login com conta Google 100% funcional, personagens masculino e feminino prontos e uma nova dungeon para 8 jogadores em desenvolvimento.",
    full: "O AOL está oficialmente a caminho do Alpha 1.0.0. A atualização traz tradução em inglês e português, login com conta Google (apelido, e-mail e data de nascimento) 100% funcional no Alpha 1.0.0 e os personagens masculino e feminino prontos para jogar. Montarias e asas seguem inativas por enquanto, e uma nova dungeon para 8 jogadores está em desenvolvimento. O servidor em inglês chega só na fase Final Alpha. Fonte: post do Cris no Discord (pasta AOL no Google Drive, INFOS)." },
  { date: "07/12/2026", title: "Novo site do AOL no ar",
    summary: "O site oficial do AOL — Adventure of Liberty está no ar, todo em português, com as 5 classes, Mapas, Dungeons, Equipe, Atualizações e FAQ.",
    full: "O novo site do AOL está no ar, todo em brasileiro: hero épico com as cenas do jogo, as classes Mago, Curandeiro, Assassino, Guerreiro e Arcano (masculino e feminino lado a lado), os mapas Red Forest, a dungeon Ninho da Aranha, a Equipe, o Calendário de Atualizações e o FAQ. O menu tem ainda Wiki e Novidades, e tudo acontece no Discord do AOL: https://discord.gg/CAfmBDkgA" },
  { date: "07/12/2026", title: "Alpha Fechado: entre pelo Discord",
    summary: "Quer jogar o Alpha Fechado? Tudo acontece no Discord do AOL — é por lá que saem as novidades, as vagas e as próximas atualizações.",
    full: "O AOL está em Alpha Fechado e a comunidade vive no Discord. É por lá que saem as novidades, as vagas do Alpha e as próximas atualizações do jogo. Os botões do hero do site já levam direto para o convite: https://discord.gg/CAfmBDkgA — entra lá e fica de olho no canal de novidades." },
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

/* ---------- menu mobile + link ativo ---------- */
const burger = $("#hamburger"), panel = $("#mobilePanel");
if (burger) burger.addEventListener("click", () => {
  const open = panel.classList.toggle("open");
  burger.setAttribute("aria-expanded", open);
});
$$("#mobilePanel a").forEach(a => a.addEventListener("click", () => panel.classList.remove("open")));

/* ---------- hero slideshow ---------- */
const heroBg = $("#heroBg"), heroKicker = $("#heroKicker"), heroTitle = $("#heroTitle"),
      heroText = $("#heroText"), heroPrimary = $("#heroPrimary"), heroThumbs = $("#heroThumbs");
let slide = 0, timer = null, pausedUntil = 0;
function renderSlide(i, restart = true) {
  slide = (i + HERO_SLIDES.length) % HERO_SLIDES.length;
  const s = HERO_SLIDES[slide];
  heroBg.classList.add("fading");
  setTimeout(() => { heroBg.style.backgroundImage = `url(${s.img})`; heroBg.classList.remove("fading"); }, 250);
  heroKicker.textContent = s.kicker; heroTitle.textContent = s.title; heroText.textContent = s.text;
  if (s.primary === "discord") { heroPrimary.href = DISCORD_URL; heroPrimary.textContent = "Participe do Alpha Fechado"; }
  else { const base = document.body.dataset.page === "novidades" ? "index.html" : "";
    heroPrimary.href = base + "#" + s.primary; heroPrimary.textContent = "Ver " + (s.primary === "classes" ? "Classes" : "Mapas"); }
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
  HERO_SLIDES.forEach((s, i) => {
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

/* ---------- mapas ---------- */
const mapImg = $("#mapImg"), mapName = $("#mapName"), mapDesc = $("#mapDesc"), mapThumbs = $("#mapThumbs");
if (mapImg) {
  MAPS.forEach((m, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML = `<img src="${m.img}" alt="${m.name}" loading="lazy" decoding="async">`;
    b.addEventListener("click", () => {
      mapImg.classList.add("fading");
      setTimeout(() => { mapImg.src = m.img; mapImg.alt = m.name; mapName.textContent = m.name; mapDesc.textContent = m.desc; mapImg.classList.remove("fading"); }, 250);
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
    card.innerHTML = `<time>${n.date}</time><h3>${n.title}</h3><p>${n.summary}</p>
      <div class="full"><p>${n.full}</p></div>
      <button type="button" class="link-btn">Leia o conteúdo completo</button>`;
    const btn = card.querySelector(".link-btn");
    btn.addEventListener("click", () => {
      const open = card.classList.toggle("open");
      btn.textContent = open ? "Fechar conteúdo" : "Leia o conteúdo completo";
    });
    newsList.appendChild(card);
  });
}
async function loadNews() {
  if (!newsList) return;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/news_posts?select=title,excerpt,content,published_at&status=eq.published&order=published_at.desc`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
    });
    if (!res.ok) throw new Error("Supabase " + res.status);
    const rows = await res.json();
    if (!rows.length) throw new Error("sem novidades publicadas");
    renderNews(rows.map(r => ({
      date: new Date(r.published_at).toLocaleDateString("pt-BR"),
      title: r.title, summary: r.excerpt || "", full: r.content || "",
    })));
  } catch (e) { renderNews(NOVIDADES); }
}
if (newsList) loadNews();

/* ---------- reveal on scroll + parallax (rAF, transform/opacity) ---------- */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target); } }), { threshold: .12 });
$$(".reveal").forEach(el => io.observe(el));
let ticking = false;
function onScroll() {
  if (ticking || reducedMotion) return; ticking = true;
  requestAnimationFrame(() => {
    const y = scrollY;
    if (heroBg) heroBg.style.backgroundPosition = `center ${y * .25}px`;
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
