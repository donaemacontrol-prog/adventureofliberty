/* AOL — Adventure of Liberty | js/main.js
   O conteúdo do site vem do Supabase (tabela site_content + site_settings +
   news_posts) e é aplicado por cima do conteúdo local abaixo, que serve de
   fallback se a leitura falhar. O painel admin (/admin) edita o Supabase e
   o site público passa a mostrar o novo conteúdo ao recarregar (e também
   por polling a cada 60s, sem trocar de slide/classe/membro). */
const DISCORD_URL_DEFAULT = "https://discord.gg/CAfmBDkgA";
const WIKI_URL_DEFAULT = "https://wiki.adventureofliberty.com";
/* Domínio oficial da Wiki (29/12/2026): valor antigo salvo no painel
   (subdomínio .vercel.app, raiz ou /entry/...) é normalizado na leitura,
   para o menu nunca apontar para o endereço anterior. */
function normalizeWikiUrl(u) {
  const s = String(u || "").trim();
  const m = s.match(/^https?:\/\/[^/]+\.vercel\.app(\/(?:entry|category)\/.*|\/?)$/i);
  return m ? "https://wiki.adventureofliberty.com" + (m[1] && m[1] !== "/" ? m[1] : "") : s;
}

/* Supabase — chave pública (publishable), feita para ir no navegador.
   A chave secreta nunca vai para o site. */
const SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
const sbHeaders = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` };
async function sbGet(path) {
  const res = await fetch(`${SUPABASE_URL}${path}`, { headers: sbHeaders, cache: "no-store" });
  if (!res.ok) throw new Error("Supabase " + res.status);
  return res.json();
}

/* ---------- modo de manutenção ---------- */
/* Quando ativada (site_content, chave "manutencao", enabled=true), todas as
   páginas públicas levam os visitantes para /manutencao. Quem está logado
   no painel (sessão do admin) ou clicou em "Ver site durante manutenção"
   continua vendo o site normalmente. A checagem não roda em /admin nem em
   /manutencao (essas páginas não carregam o main.js), então não há loop.
   Se a leitura falhar, o site NÃO trava (falha aberta). */
const MAINT_BYPASS_KEY = "aol-maintenance-bypass";
const ADMIN_SESSION_KEY = "aol-admin-session";
function isStaffVisitor() {
  try {
    if (sessionStorage.getItem(MAINT_BYPASS_KEY) === "1") return true;
    const raw = localStorage.getItem(ADMIN_SESSION_KEY);
    if (!raw) return false;
    const s = JSON.parse(raw);
    return !!(s && s.access_token && s.expires_at && s.expires_at > Date.now());
  } catch (e) { return false; }
}
async function fetchMaintenance() {
  try {
    const rows = await sbGet("/rest/v1/site_content?select=data&key=eq.manutencao");
    return (rows && rows[0] && rows[0].data) || {};
  } catch (e) { return null; }
}
function maintenanceOn(cfg) { return !!(cfg && cfg.enabled === true); }
function goMaintenancePage() {
  if (location.pathname !== "/manutencao" && location.pathname !== "/manutencao.html") location.replace("/manutencao");
}
function showMaintenanceBanner() {
  if (document.getElementById("maintenanceBanner")) return;
  const bar = document.createElement("div");
  bar.id = "maintenanceBanner";
  bar.className = "maintenance-banner";
  bar.innerHTML = "<span>Manutenção ativa — você está vendo o site como admin.</span>" +
    "<a href=\"/manutencao\">Ver página de manutenção</a>" +
    "<a href=\"/admin/manutencao\">Desativar manutenção</a>";
  document.body.appendChild(bar);
}
function hideMaintenanceBanner() {
  const b = document.getElementById("maintenanceBanner");
  if (b) b.remove();
}
/* Checagem de manutenção: começa junto com o carregamento da página (em
   paralelo com o resto) e redireciona assim que resolve, antes do conteúdo
   do Supabase ser aplicado. */
fetchMaintenance().then(maint => {
  if (!maint) return;
  if (maintenanceOn(maint) && !isStaffVisitor()) { goMaintenancePage(); return; }
  if (maintenanceOn(maint) && isStaffVisitor()) showMaintenanceBanner();
});

/* ---------- conteúdo local (fallback) ---------- */
let LINKS = { discord: DISCORD_URL_DEFAULT, wiki: WIKI_URL_DEFAULT, youtube: "", instagram: "" };
/* Hero da home em 3 slides: 1) arte atual + Jogue agora (/conta);
   2) Apoiador (arte das classes com presentes) + Seja um Apoiador
   (/apoiadores); 3) vídeo hero. Textos/botão de cada slide são
   editáveis no painel (aba Hero); sem cta_label no slide, vale o
   botão da seção (Seções > Hero). */
let HERO_SLIDES = [
  { img: "assets/hero-mundo.webp", kicker: "AOL — Adventure of Liberty",
    title: "ADVENTURE OF LIBERTY",
    text: "Embarque em uma aventura lendária em Adventure of Liberty: explore mapas encantados, encare dungeons desafiadoras com o seu grupo e lute pela liberdade neste MMORPG épico.",
    cta_label: "Jogue agora", cta_href: "/conta", thumb: "Mundo AOL" },
  { img: "assets/media/hero-apoiador.webp", img_mobile: "assets/media/hero-apoiador-mobile.webp",
    kicker: "Apoiadores", title: "SEJA UM APOIADOR",
    text: "Ajude Liberty a continuar de pé — e entre para a história do jogo.",
    cta_label: "Seja um Apoiador", cta_href: "/apoiadores", thumb: "Apoiador", hide_logo: true, variant: "apoiador" },
  { img: "assets/hero-video.mp4", poster: "assets/hero-mundo.webp",
    kicker: "AOL — Adventure of Liberty", title: "ADVENTURE OF LIBERTY",
    text: "Embarque em uma aventura lendária!",
    cta_label: "Jogue agora", cta_href: "/conta", thumb: "Vídeo" },
];

/* hero da página Novidades: as capas das notícias, como no espaço */
let NEWS_HERO_SLIDES = [
  { img: "assets/hero-cta.webp", kicker: "Novidades", title: "RUMO AO ALPHA 1.0.0",
    text: "ATUALIZAÇÃO DO PROJETO", primary: "download", cta: "Jogar agora", thumb: "Rumo ao Alpha 1.0.0", show_button: true },
  { img: "https://3lutwtkpckpqa3yv.public.blob.vercel-storage.com/uploads/wiki/1797476742224-1000109186.webp", kicker: "Novidades", title: "NINHO DA ARANHA: A DUNGEON DE 8 JOGADORES",
    text: "DESIGN NOTES — DUNGEONS", primary: "download", cta: "Jogar agora", thumb: "Ninho da Aranha", show_button: true },
  { img: "assets/red-forest.webp", kicker: "Novidades", title: "RED FOREST: O PRIMEIRO MAPA",
    text: "DESIGN NOTES — MAPAS", primary: "download", cta: "Jogar agora", thumb: "Red Forest", show_button: true },
];

/* Ícones dos cards das classes — símbolos dourados, diferentes da imagem da classe.
   O admin escolhe o ícone de cada classe no painel (campo "Ícone do card"). */
const CLASS_ICONS = {
  mago: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="24" cy="11" r="5"/><path d="M24 16v24"/><path d="M18 44h12"/><path d="M37 5l2-2M11 5l-2-2M41 14h3M4 14h3"/></svg>',
  curandeiro: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="24" cy="24" r="17"/><path d="M24 15v18M15 24h18"/></svg>',
  assassino: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M33 5l9 9-14 14-9-9z"/><path d="M35 9l-8 8"/><path d="M17 29l4 4"/><path d="M14 33l-6 6"/></svg>',
  guerreiro: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M24 5l15 5v12c0 10-6.5 17-15 21C15.5 39 9 32 9 22V10z"/><path d="M24 13v22"/><path d="M18 19l6 5 6-5"/></svg>',
  arcano: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="24" cy="8" rx="8" ry="3"/><path d="M36 13c-10 1-18 8-20 18-.8 5 1.5 8 5.5 7C30 35 36 24 36 13z"/><path d="M21 37l-7 7"/></svg>',
};

/* SVG personalizado do ícone da classe (campo "SVG do ícone" do admin):
   só desenho entra. Remove script, foreignObject, iframe/object/embed,
   style, animações SMIL, atributos on*, href/src externos ou
   javascript: e qualquer coisa executável. A mesma função existe no
   js/admin.js (sanitiza ao salvar) — manter as duas iguais. */
function sanitizeSvgIcon(svg) {
  let s = String(svg || "").trim();
  if (!s) return "";
  const m = s.match(/<svg[\s>][\s\S]*<\/svg\s*>/i);
  if (!m) return "";
  s = m[0];
  s = s.replace(/<!--[\s\S]*?-->/g, "").replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "");
  s = s.replace(/<\s*(script|foreignObject|iframe|object|embed|style|link|meta|base|form|animate|animateTransform|animateMotion|set|mpath|handler|listener)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "");
  s = s.replace(/<\s*(script|foreignObject|iframe|object|embed|style|link|meta|base|form|input|button|animate|animateTransform|animateMotion|set|mpath|handler|listener)\b[^>]*\/?>/gi, "");
  s = s.replace(/<\s*\/?\s*a\b[^>]*>/gi, "");
  /* atributos: fora on*, src e href que não seja âncora interna (#id) */
  s = s.replace(/\s([a-zA-Z_:][\w:.-]*)\s*=\s*("[^"]*"|'[^']*'|[^\s"'`=<>]+)/g, (full, name, rawVal) => {
    const n = name.toLowerCase();
    const val = rawVal.replace(/^["']|["']$/g, "").trim();
    if (n.startsWith("on")) return "";
    if (n === "src") return "";
    if ((n === "href" || n === "xlink:href") && !val.startsWith("#")) return "";
    if (/^(javascript|vbscript|data\s*:\s*text\/html)/i.test(val.replace(/[\s\u0000-\u0020]+/g, ""))) return "";
    if (n === "style" && /(url\s*\(|expression|javascript|behavior|-moz-binding)/i.test(val)) return "";
    return full;
  });
  return s;
}
/* Ícone do card da classe, na ordem de prioridade: imagem do ícone
   (icon_image) > SVG personalizado (icon_svg) > preset do select. */
function classIconHTML(c) {
  if (c && String(c.icon_image || "").trim()) {
    return `<img class="class-icon-img" src="${escapeHtml(aolImg(String(c.icon_image).trim()))}" alt="">`;
  }
  const custom = sanitizeSvgIcon(c && c.icon_svg);
  if (custom) return custom;
  return CLASS_ICONS[(c && (c.icon || c.id))] || "";
}

let CLASSES = [
  { id: "mago", name: "Mago", icon: "mago", img: "", tag: "Dano mágico • Longo alcance",
    desc: "Domine as artes arcanas com o Mago: cajado de cristal azul, chamas espectrais e feitiços capazes de rasgar o labirinto em luz e fogo." },
  { id: "curandeiro", name: "Curandeiro", icon: "curandeiro", img: "", tag: "Cura • Suporte",
    desc: "Restaure o grupo como Curandeiro: vestes brancas e verdes, cajado de cristal esmeralda e magia de cura que mantém os aliados de pé na batalha." },
  { id: "assassino", name: "Assassino", icon: "assassino", img: "", tag: "Dano físico • Agilidade",
    desc: "Ataque das sombras como Assassino: couro leve, lâminas rápidas e precisão mortal antes que o inimigo perceba o golpe." },
  { id: "guerreiro", name: "Guerreiro", icon: "guerreiro", img: "", tag: "Tanque • Linha de frente",
    desc: "Seja a muralha do grupo como Guerreiro: armadura prateada e capa vermelha, força bruta para esmagar a linha de frente inimiga." },
  { id: "arcano", name: "Arcano", icon: "arcano", img: "", tag: "Magia angelical • Penas de luz",
    desc: "Desperte o Arcano: magia angelical em branco, azul e ouro, penas de luz ao redor do cajado alado e runas sagradas que protegem e devastam." },
];

let MAPS = [
  { id: "red-forest", name: "Red Forest", img: "assets/red-forest.webp",
    desc: "Uma floresta encantada de árvores vermelhas gigantes e cogumelos colossais banhados pela luz do sol: explore as trilhas da Red Forest, enfrente suas criaturas e descubra os segredos escondidos entre as raízes." },
  { id: "ninho", name: "Ninho da Aranha", img: "https://3lutwtkpckpqa3yv.public.blob.vercel-storage.com/uploads/wiki/1797476742224-1000109186.webp",
    desc: "Desça às profundezas de uma caverna tomada por teias, ovos venenosos e névoa verde: o Ninho da Aranha é uma dungeon para 8 jogadores, com um grande desafio esperando no coração do ninho." },
];

let DUNGEONS = [
  { id: "ninho", name: "Ninho da Aranha", img: "https://3lutwtkpckpqa3yv.public.blob.vercel-storage.com/uploads/wiki/1797476742224-1000109186.webp",
    desc: "Desça às profundezas de uma caverna tomada por teias, ovos venenosos e névoa verde: o Ninho da Aranha é uma dungeon para 8 jogadores, com um grande desafio esperando no coração do ninho.",
    desc2: "Reúna seu grupo e encare as dungeons mais perigosas de Adventure of Liberty: chefes colossais, armadilhas mortais e recompensas lendárias esperam por vocês." },
];

let TEAM = [
  { name: "CRIS", role: "CEO • MODELADOR • DESIGNER", img: "",
    desc: "O Cris é o CEO do AOL — e muito mais: modelador, designer e a cabeça por trás de tudo. É ele quem cria o mundo de Adventure of Liberty, dos personagens aos mapas e chefes." },
  { name: "KAUE - OZY", role: "WEBDESIGNER • DESIGNER DA WIKI", img: "",
    desc: "O Kaue é o WebDesigner e o Designer da Wiki do AOL: cuida dos sites, da wiki e de toda a parte online do jogo, mantendo a comunidade conectada com o mundo de Adventure of Liberty." },
];

let DOWNLOADS = [
  { title: "Versão Para Computador", btn_label: "Em breve", btn_link: "" },
  { title: "Versão Para Android", btn_label: "Em breve", btn_link: "" },
];

let FAQ = [
  { q: "O que é Adventure of Liberty?", a: "Adventure of Liberty (AOL) é um MMORPG épico em desenvolvimento pela equipe AOL: explore mapas encantados como a Red Forest, encare dungeons desafiadoras com o seu grupo e lute pela liberdade em um mundo de fantasia." },
  { q: "Como participo do Alpha Fechado?", a: "É pelo Discord oficial do AOL que tudo acontece: os convites, as novidades do Alpha, a formação de grupos e o suporte passam por lá. Toque em qualquer botão “Entre no Discord” do site, entre no servidor e acompanhe os anúncios da equipe." },
  { q: "Em quais plataformas dá para jogar?", a: "O AOL terá versão para computador e versão para Android — os dois cards estão na seção Download deste site. Fique de olho no Discord e nas Novidades para saber quando cada versão for liberada." },
  { q: "Quais classes existem no jogo?", a: "São cinco classes lendárias: Mago, Curandeiro, Assassino, Guerreiro e Arcano — cada uma com versão masculina e feminina. Veja a seção Classes para conhecer o estilo e as habilidades de cada uma." },
  { q: "Dá para jogar com amigos?", a: "Sim — o AOL foi feito para jogar em grupo. O Ninho da Aranha, por exemplo, é uma dungeon para até 8 jogadores, com um grande desafio no coração do ninho. Monte seu grupo pelo Discord oficial." },
  { q: "Montarias e asas já estão disponíveis?", a: "Ainda não: montarias e asas continuam inativas nesta fase do projeto. Elas estão nos planos da equipe e serão anunciadas nas Novidades e no Discord quando forem ativadas." },
  { q: "O jogo terá português?", a: "Sim: a tradução completa EN/PT entra no jogo a caminho do Alpha 1.0.0, e o login com conta Google (nick, e-mail e data de nascimento) fica 100% funcional. Na fase final do Alpha, o servidor será apenas em inglês." },
  { q: "Onde acompanho as novidades e aprendo a jogar?", a: "Em três lugares: a página Novidades deste site, com as design notes; a Wiki oficial do AOL, com guias do jogo; e o Discord, onde a equipe e a comunidade estão todos os dias." },
];

let NOVIDADES = [
  { date: "07/12/2026", slug: "rumo-ao-alpha-1-0-0", title: "RUMO AO ALPHA 1.0.0", img: "assets/hero-cta.webp",
    summary: "ATUALIZAÇÃO DO PROJETO",
    full: "O AOL está a caminho do Alpha 1.0.0, a maior atualização do jogo até agora.\nNesta fase, a tradução completa EN/PT entra no jogo e o login com conta Google — com nick, e-mail e data de nascimento — fica 100% funcional.\nOs personagens masculino e feminino já estão prontos. Montarias e asas continuam inativas por enquanto, e uma nova dungeon para 8 jogadores está em desenvolvimento.\nNa fase final do Alpha, o servidor será apenas em inglês. Obrigado a todos que estão acompanhando a jornada de Adventure of Liberty!" },
  { date: "07/12/2026", slug: "ninho-da-aranha-a-dungeon-de-8-jogadores", title: "NINHO DA ARANHA: A DUNGEON DE 8 JOGADORES", img: "https://3lutwtkpckpqa3yv.public.blob.vercel-storage.com/uploads/wiki/1797476742224-1000109186.webp",
    summary: "DESIGN NOTES — DUNGEONS",
    full: "Design notes do Ninho da Aranha, a dungeon que já aparece no site e no jogo.\nA ideia central: descer às profundezas de uma caverna tomada por teias, ovos venenosos e névoa verde, em grupo de até 8 jogadores, até o coração do ninho.\nO cenário foi pensado para leitura rápida em combate: o verde venenoso marca o perigo, as plataformas de pedra marcam o caminho seguro e o chefe espera no centro da arena.\nEm breve, mais detalhes de mecânicas e recompensas." },
  { date: "07/12/2026", slug: "red-forest-o-primeiro-mapa", title: "RED FOREST: O PRIMEIRO MAPA", img: "assets/red-forest.webp",
    summary: "DESIGN NOTES — MAPAS",
    full: "Design notes da Red Forest, o primeiro mapa de Adventure of Liberty.\nUma floresta encantada de árvores vermelhas gigantes e cogumelos colossais, banhada pela luz do sol: o contraste entre o vermelho das copas e o verde do chão virou a identidade visual do mapa.\nCada trilha guarda criaturas, segredos e recompensas — explore sem pressa e preste atenção nas raízes das árvores mais antigas." },
];

let LEGAL = {
  termos: { title: "Termos de Serviço",
    body: `<p>Responsável pelo projeto: Christiano Farias. Contato oficial: contato@adventureofliberty.com. Site oficial: adventureofliberty.com.</p><h4>1. Aceitação dos termos</h4><p>Ao criar uma conta, acessar ou utilizar o Adventure Of Liberty (AOL), o jogador declara que leu e concorda com estes Termos de Serviço, com a Política de Privacidade e com as demais políticas oficiais do projeto. Caso não concorde, deverá deixar de utilizar os serviços do AOL.</p><h4>2. Sobre o Adventure Of Liberty</h4><p>Adventure Of Liberty é um MMORPG independente, desenvolvido e administrado por seu responsável legal. O projeto pode oferecer criação e gerenciamento de contas, personagens, exploração de mapas, combates, missões, progressão, interação entre jogadores, guildas, itens, equipamentos, moedas, recompensas e eventos. As funcionalidades poderão ser modificadas, ampliadas ou descontinuadas conforme a evolução do projeto.</p><h4>3. Cadastro e segurança da conta</h4><p>O jogador é responsável por fornecer informações verdadeiras quando solicitadas, manter suas credenciais em segurança, não compartilhar sua senha, comunicar atividades suspeitas e não acessar contas de terceiros sem autorização. O jogador será responsável pelas atividades realizadas por meio de sua conta, observadas situações de acesso não autorizado e a legislação aplicável. A equipe do AOL nunca solicitará a senha pessoal do jogador.</p><h4>4. Idade e responsabilidade</h4><p>O uso do AOL deverá respeitar a classificação indicativa aplicável e a legislação do país do jogador. Jogadores menores de idade deverão observar as exigências de autorização e acompanhamento de seus responsáveis legais, quando aplicáveis. O tratamento de dados de crianças e adolescentes seguirá as exigências legais e o princípio do melhor interesse.</p><h4>5. Propriedade intelectual</h4><p>Nome, identidade visual, logotipos, personagens, criaturas, mapas, ambientes, modelos 3D, texturas, animações, interfaces, elementos gráficos, músicas e efeitos sonoros originais, códigos, sistemas, textos e materiais oficiais do AOL são protegidos pela legislação de propriedade intelectual e pertencem aos respectivos titulares. Estes termos não concedem ao jogador propriedade sobre elementos do jogo. É proibida a reprodução, distribuição, comercialização ou utilização não autorizada de materiais protegidos.</p><h4>6. Itens e moedas virtuais</h4><p>Itens, personagens, equipamentos, moedas, recompensas e demais elementos digitais são disponibilizados para utilização dentro do jogo e não representam propriedade financeira ou participação societária no projeto. Salvo autorização expressa, é proibido comercializar contas ou itens por dinheiro real fora dos canais autorizados, explorar falhas para duplicar itens ou moedas, manipular recompensas ou obter vantagens fraudulentas. O AOL poderá corrigir, ajustar ou remover itens e moedas obtidos irregularmente. Alterações de balanceamento poderão ocorrer durante a evolução do jogo.</p><h4>7. Disponibilidade dos serviços</h4><p>O AOL poderá passar por manutenções programadas, atualizações, correções de segurança, reinicializações, indisponibilidades técnicas e alterações em servidores ou funcionalidades. O responsável buscará manter os serviços disponíveis e seguros, mas não garante funcionamento ininterrupto. Sempre que possível, manutenções programadas serão comunicadas antecipadamente.</p><h4>8. Modificações e atualizações</h4><p>O jogo poderá receber novas funcionalidades, alterações de mecânicas, balanceamentos, correções e mudanças estruturais, que poderão afetar o funcionamento de determinados sistemas e conteúdos.</p><h4>9. Encerramento de contas</h4><p>O AOL poderá restringir, suspender ou encerrar contas em situações de violação destes termos, fraude, exploração de vulnerabilidades, ameaças à segurança ou outras condutas incompatíveis com a utilização legítima do serviço. Sempre que possível, a medida será proporcional à gravidade e permitirá contestação pelos canais oficiais. O jogador poderá solicitar o encerramento de sua conta, observadas as obrigações legais de retenção de informações.</p><h4>10. Alterações dos termos</h4><p>Estes termos poderão ser atualizados conforme mudanças no projeto, na legislação ou nos serviços. Alterações relevantes serão comunicadas pelos canais oficiais.</p><h4>11. Legislação aplicável</h4><p>Estes termos serão interpretados conforme a legislação brasileira, respeitadas as normas obrigatórias aplicáveis ao jogador em seu país. Nada nestes termos elimina direitos que não possam ser afastados pela legislação aplicável.</p><h4>12. Site, Alpha Fechado, votação e downloads</h4><p>Este é o site oficial do AOL, um jogo em Alpha Fechado e em desenvolvimento: informações, datas e recursos podem mudar. Use o site de forma lícita e respeitosa; é proibido tentar invadir, sobrecarregar ou prejudicar o site, fraudar votações ou usar automação para votar várias vezes. Downloads são para uso pessoal no teste do jogo, sem garantia de funcionamento em todos os aparelhos. O painel administrativo é restrito à equipe autorizada. Você pode compartilhar o site e publicar conteúdo sobre o jogo de forma não comercial com crédito ao AOL; uso comercial exige autorização prévia pelo e-mail oficial.</p><p>Última atualização: 16 de dezembro de 2026.</p>` },
  privacidade: { title: "Política de Privacidade",
    body: `<p>Responsável pelo projeto: Christiano Farias. Contato oficial: contato@adventureofliberty.com. Site oficial: adventureofliberty.com.</p><h4>1. Introdução</h4><p>Esta Política explica quais dados pessoais poderão ser coletados, como poderão ser utilizados, armazenados, protegidos e compartilhados durante a utilização dos serviços do AOL.</p><h4>2. Responsável pelo tratamento</h4><p>Controlador: Christiano Farias, responsável pelo projeto Adventure Of Liberty (AOL). País: Brasil. Encarregado pelo tratamento de dados pessoais (LGPD, art. 41) e canal de privacidade: Christiano Farias, pelo e-mail contato@adventureofliberty.com. Contato para privacidade: contato@adventureofliberty.com. O responsável determinará as finalidades e os meios essenciais do tratamento de dados pessoais relacionados ao projeto, conforme a legislação aplicável.</p><h4>3. Dados que poderão ser coletados</h4><p>• Dados de conta: nome de usuário, endereço de e-mail, identificadores internos e</p><p>informações necessárias à autenticação.</p><p>• Dados de jogo: personagens, classes, progressão, inventário, equipamentos, moedas,</p><p>recompensas, histórico de atividades e interações.</p><p>• Dados técnicos: endereço IP, informações do dispositivo, sistema operacional, versão</p><p>do jogo, registros técnicos e de conexão, erros e desempenho.</p><p>• Dados de comunidade: mensagens nos canais do jogo, denúncias, registros de</p><p>moderação, participação em eventos e conteúdos enviados voluntariamente.</p><p>• Dados de pagamento: se houver compras, registros de transações, identificadores de</p><p>pedidos e informações necessárias à confirmação. Dados completos de cartões deverão ser processados pelos provedores de pagamento, quando aplicável, e não armazenados pelo AOL sem necessidade e estrutura adequada.</p><h4>4. Finalidades do tratamento</h4><p>Os dados poderão ser utilizados para criar e administrar contas; permitir acesso ao jogo; salvar personagens e progresso; sincronizar informações multiplayer; prevenir fraudes e trapaças; investigar violações; garantir segurança; prestar suporte; processar compras, quando disponíveis; organizar eventos; melhorar desempenho e estabilidade; e cumprir obrigações legais.</p><h4>5. Bases legais</h4><p>O tratamento poderá ocorrer conforme as bases legais aplicáveis, incluindo execução de contrato ou procedimentos preliminares, cumprimento de obrigação legal, exercício regular de direitos, legítimo interesse quando permitido e adequadamente avaliado, e consentimento quando necessário.</p><h4>6. Compartilhamento de informações</h4><p>Os dados poderão ser compartilhados com prestadores essenciais ao funcionamento do AOL, como hospedagem e infraestrutura, bancos de dados, autenticação, pagamento, segurança, comunicação e suporte. Esses prestadores deverão tratar os dados conforme suas funções, contratos e obrigações legais. O AOL não comercializa dados pessoais dos jogadores.</p><h4>7. Transferência internacional</h4><p>Alguns prestadores poderão armazenar ou processar informações em outros países. Quando isso ocorrer, serão observados os requisitos legais aplicáveis às transferências internacionais de dados.</p><h4>8. Segurança das informações</h4><p>O AOL buscará adotar medidas técnicas e administrativas adequadas para proteger os dados contra acessos não autorizados, vazamentos, alterações indevidas, perda, destruição ou utilização irregular. Nenhum sistema conectado à internet pode garantir segurança absoluta.</p><h4>9. Retenção dos dados</h4><p>Os dados serão mantidos pelo período necessário às finalidades informadas, considerando funcionamento da conta, prestação dos serviços, segurança, prevenção de fraudes, obrigações legais e exercício regular de direitos. Quando não forem mais necessários, poderão ser eliminados ou anonimizados, ressalvadas as hipóteses legais de conservação.</p><h4>10. Direitos dos jogadores</h4><p>Nos termos da LGPD, os titulares poderão solicitar, quando aplicável: confirmação do tratamento; acesso; correção; anonimização ou eliminação de dados desnecessários ou tratados em desconformidade; portabilidade nos termos regulamentares; informações sobre compartilhamento; revogação do consentimento; e eliminação de dados tratados com consentimento, ressalvadas as hipóteses legais. Solicitações: contato@adventureofliberty.com.</p><h4>11. Crianças e adolescentes</h4><p>O tratamento de dados pessoais de crianças e adolescentes observará o melhor interesse e as exigências legais. Quando exigido, será obtido consentimento específico e destacado de pelo menos um dos pais ou responsável legal.</p><h4>12. Cookies e tecnologias semelhantes</h4><p>O site e os serviços associados poderão utilizar cookies ou tecnologias semelhantes para funcionalidades, segurança, preferências e análise de utilização. Quando necessário, serão disponibilizadas informações e opções de consentimento ou gerenciamento.</p><h4>12.1 Como este site trata dados hoje</h4><p>Navegação e segurança: provedores de hospedagem e banco de dados podem registrar dados técnicos da visita (IP, navegador, dispositivo, páginas, data e hora) para entregar o site, prevenir abuso e diagnosticar falhas.</p><p>Contagem própria de visitas: contamos de forma anônima e agregada páginas visitadas, cliques em botões importantes (Download, Discord), país de forma agregada e quantidade de tickets. Não usamos Google Analytics nem rastreadores de terceiros, não guardamos seu IP e não criamos perfil: o visitante único do dia é um código irreversível diário. Números agregados por até 120 dias, respeitando Do Not Track.</p><p>Preferências e votação: guardamos no seu navegador idioma, escolha de cookies, cópia local de traduções automáticas e, ao votar em eventos, um identificador aleatório e a opção escolhida, para contar um voto por navegador.</p><p>Suporte (ticket): ao enviar um ticket tratamos nome, e-mail da conta, nome no jogo, título, tópico, descrição, Discord/telefone se você informar e mídias anexadas, só para atender o pedido; o ticket é enviado por e-mail à equipe e as mídias ficam em armazenamento privado com link temporário. Nunca envie sua senha.</p><p>Comunidade e painel: dados enviados voluntariamente no Discord são tratados para responder e moderar; contas do painel são só da equipe autorizada. O site público não vende produtos hoje e não pede dados de pagamento nem dados sensíveis.</p><p>Bases legais (art. 7º da LGPD): funcionamento/segurança e contagem anônima, legítimo interesse (IX); preferências, votação e ticket, medidas a seu pedido (V); obrigações legais (II); cookies opcionais, se um dia existirem, só com consentimento (I) — hoje não há cookies opcionais de análise ou publicidade. Se ocorrer incidente com risco relevante, comunicaremos ANPD e afetados (art. 48).</p><h4>13. Alterações da política</h4><p>Esta política poderá ser atualizada para refletir mudanças no funcionamento do AOL, nos serviços utilizados ou na legislação.</p><h4>14. Contato</h4><p>Para questões relacionadas à privacidade: contato@adventureofliberty.com.</p><p>Última atualização: 16 de dezembro de 2026.</p>` },
  conduta: { title: "Código de Conduta",
    body: `<p>Responsável pelo projeto: Christiano Farias. Contato oficial: contato@adventureofliberty.com. Site oficial: adventureofliberty.com.</p><h4>1. Respeito à comunidade</h4><p>O AOL busca proporcionar um ambiente agradável, seguro e respeitoso. Todos os jogadores deverão tratar os demais membros da comunidade com respeito.</p><h4>2. Condutas proibidas</h4><p>Não serão permitidos: assédio ou perseguição; ameaças e intimidação; discriminação e discurso de ódio; divulgação de informações pessoais de terceiros sem autorização; spam excessivo; publicidade não autorizada; fraudes e tentativas de golpe; falsidade de identidade; conteúdo ilegal; incentivo à violência contra pessoas; e exploração de vulnerabilidades.</p><h4>3. Chat e comunicação</h4><p>Os canais deverão ser utilizados de maneira responsável. É proibido utilizar o chat para ameaçar, perseguir, enganar ou prejudicar outros jogadores.</p><h4>4. Nomes de personagens e guildas</h4><p>Nomes ofensivos, discriminatórios, fraudulentos ou que violem direitos de terceiros poderão ser alterados ou removidos.</p><h4>5. Conteúdo compartilhado</h4><p>Imagens, desenhos, vídeos e outros conteúdos enviados à comunidade deverão respeitar direitos autorais, privacidade e as regras do projeto.</p><h4>6. Criadores de conteúdo</h4><p>Participantes de programas oficiais deverão respeitar as regras da comunidade e as condições específicas de cada programa. Tags ou benefícios oficiais não concedem imunidade contra penalidades.</p><h4>7. Denúncias</h4><p>Jogadores poderão comunicar comportamentos inadequados pelos canais oficiais. Denúncias deverão ser feitas de boa-fé e acompanhadas de informações que permitam a análise. Denúncias falsas deliberadas também poderão gerar penalidades.</p><h4>8. Aplicação</h4><p>A equipe poderá aplicar medidas proporcionais à gravidade da conduta, conforme a Política de Banimentos e Penalidades.</p><p>Última atualização: 16 de dezembro de 2026.</p>` },
  banimentos: { title: "Política de Banimentos",
    body: `<p>Responsável pelo projeto: Christiano Farias. Contato oficial: contato@adventureofliberty.com. Site oficial: adventureofliberty.com.</p><h4>1. Objetivo</h4><p>Esta política estabelece critérios para proteger a integridade do AOL e garantir uma experiência justa aos jogadores.</p><h4>2. Infrações</h4><p>• Trapaças: hacks, bots não autorizados, exploração intencional de bugs, manipulação de</p><p>dados e automação proibida.</p><p>• Fraudes: roubo de contas, golpes envolvendo itens, falsificação de comprovantes e</p><p>manipulação de pagamentos.</p><p>• Comportamento inadequado: assédio, discriminação, ameaças, divulgação indevida de</p><p>informações e abuso dos canais de comunicação.</p><p>• Abuso de sistemas: duplicação de itens, exploração de falhas econômicas, abuso de</p><p>recompensas e manipulação de eventos.</p><h4>3. Penalidades</h4><p>Conforme a gravidade e as circunstâncias, poderão ser aplicadas: advertência; silenciamento temporário; restrição de funcionalidades; suspensão temporária; remoção de itens obtidos irregularmente; ou banimento permanente. A sequência não é obrigatória. Infrações graves poderão resultar em suspensão ou banimento imediato.</p><h4>4. Critérios de avaliação</h4><p>A equipe poderá considerar gravidade, reincidência, intenção, impacto na comunidade, prejuízo à economia do jogo e evidências disponíveis.</p><h4>5. Recursos</h4><p>O jogador poderá solicitar revisão pelo canal oficial contato@adventureofliberty.com ou pelo sistema de suporte do site (página Suporte). O pedido deverá incluir nome da conta, penalidade recebida e motivos da contestação. A revisão será realizada conforme as informações disponíveis e os procedimentos internos.</p><h4>6. Evidências</h4><p>O AOL poderá utilizar registros técnicos, informações de conexão, registros de atividades e denúncias para investigar infrações, respeitando a legislação aplicável.</p><h4>7. Abuso de denúncias</h4><p>Denúncias falsas deliberadas, perseguição ou manipulação do sistema de moderação poderão resultar em penalidades.</p><h4>8. Segurança</h4><p>Em situações que representem risco à segurança dos jogadores, servidores ou infraestrutura, medidas preventivas poderão ser aplicadas imediatamente.</p><p>Última atualização: 16 de dezembro de 2026.</p>` },
  compras: { title: "Compras e Reembolsos",
    body: `<p>Responsável pelo projeto: Christiano Farias. Contato oficial: contato@adventureofliberty.com. Site oficial: adventureofliberty.com.</p><h4>1. Introdução</h4><p>Esta política regula eventuais compras de produtos e conteúdos digitais disponibilizados pelo AOL. Compras dependerão da implementação de sistemas oficiais de pagamento.</p><h4>2. Compras virtuais</h4><p>Poderão ser disponibilizados moedas virtuais, itens cosméticos, equipamentos, montarias, mascotes, pacotes especiais, benefícios e serviços digitais. Características e preços deverão ser informados antes da conclusão da compra.</p><h4>3. Moedas virtuais</h4><p>As moedas virtuais destinam-se exclusivamente à utilização dentro do AOL. Salvo informação expressa em contrário, não possuem conversão oficial em dinheiro real, não representam depósitos financeiros, não geram rendimentos, não podem ser resgatadas em dinheiro e não podem ser transferidas para fora do jogo.</p><h4>4. Confirmação de compras</h4><p>As transações deverão ser realizadas exclusivamente pelos canais oficiais. O jogador deverá conferir produto, quantidade, preço e condições antes de concluir a operação.</p><h4>5. Reembolsos</h4><p>Os pedidos serão avaliados conforme a legislação aplicável e as condições do meio de pagamento. No Brasil, serão respeitados os direitos do Código de Defesa do Consumidor, inclusive o direito de arrependimento quando aplicável às contratações fora do estabelecimento comercial. Nenhuma disposição elimina direitos obrigatórios do consumidor.</p><h4>6. Compras não reconhecidas</h4><p>O jogador deverá comunicar transações não reconhecidas pelos canais oficiais. O AOL poderá solicitar informações necessárias à investigação, sem exigir dados completos de cartões ou senhas bancárias.</p><h4>7. Fraudes e estornos</h4><p>Transações fraudulentas poderão ser investigadas e gerar medidas de segurança. Restrições de conta relacionadas a contestação de pagamento deverão considerar as circunstâncias e os direitos do consumidor.</p><h4>8. Disponibilidade dos produtos</h4><p>Produtos virtuais poderão sofrer ajustes de balanceamento e funcionamento. Alterações deverão respeitar as condições da oferta e os direitos dos consumidores.</p><h4>9. Encerramento do jogo</h4><p>Caso o AOL seja encerrado, o responsável deverá observar as obrigações legais e contratuais relativas a compras, serviços não prestados e eventuais reembolsos.</p><p>Última atualização: 16 de dezembro de 2026.</p>` },
  conteudo: { title: "Conteúdo dos Jogadores",
    body: `<p>Responsável pelo projeto: Christiano Farias. Contato oficial: contato@adventureofliberty.com. Site oficial: adventureofliberty.com.</p><h4>1. Objetivo</h4><p>Esta política estabelece regras para conteúdos enviados, publicados ou compartilhados pelos jogadores no AOL, incluindo desenhos, ilustrações, imagens, vídeos, sugestões, criações, nomes, mensagens, conteúdos de eventos e materiais de concursos.</p><h4>2. Propriedade dos conteúdos</h4><p>O jogador continua sendo titular dos direitos sobre suas criações originais, respeitados os direitos de terceiros. O envio de conteúdo não transfere automaticamente sua propriedade intelectual ao AOL.</p><h4>3. Autorização de utilização</h4><p>Ao publicar conteúdo em funcionalidades do jogo, o jogador concede ao AOL licença não exclusiva, gratuita e limitada à hospedagem, reprodução técnica, exibição e distribuição necessárias para disponibilizar o conteúdo na funcionalidade escolhida. Essa autorização não transfere propriedade. Utilizações promocionais externas, publicidade, campanhas comerciais ou outras formas de exploração além da finalidade original dependerão de autorização específica, quando necessária.</p><h4>4. Eventos e concursos</h4><p>Eventos poderão possuir regulamentos próprios. Quando um concurso envolver transformar desenhos em mascotes, criaturas, itens ou outros elementos do jogo, o regulamento deverá explicar critérios de participação, seleção, recompensas, possíveis adaptações artísticas, créditos ao criador e autorizações necessárias para implementação. A participação não implica cessão automática de todos os direitos autorais.</p><h4>5. Conteúdo proibido</h4><p>Não serão aceitos conteúdos que violem direitos autorais; utilizem marcas ou imagens de terceiros sem autorização; contenham ameaças ou assédio; sejam discriminatórios; exponham informações pessoais indevidamente; sejam ilegais; ou tenham finalidade fraudulenta.</p><h4>6. Moderação</h4><p>O AOL poderá remover ou restringir conteúdos que violem esta política ou a legislação aplicável. Sempre que possível, o responsável será informado sobre a medida.</p><h4>7. Denúncias de direitos autorais</h4><p>Titulares poderão comunicar utilizações não autorizadas por contato@adventureofliberty.com. A comunicação deverá identificar o conteúdo e demonstrar, quando possível, a titularidade dos direitos.</p><h4>8. Responsabilidade pelo envio</h4><p>O jogador declara possuir os direitos ou autorizações necessárias para publicar o conteúdo. O sistema não poderá ser utilizado para violar direitos de terceiros.</p><h4>9. Contato</h4><p>Dúvidas e solicitações: contato@adventureofliberty.com.</p><p>Última atualização: 16 de dezembro de 2026.</p>` },
  cookies: { title: "Política de Cookies",
    body: `<h4>1. O que são cookies e tecnologias semelhantes</h4><p>Cookies são pequenos arquivos salvos no seu navegador. Este site usa principalmente armazenamento local do navegador (localStorage/sessionStorage), uma tecnologia semelhante, para lembrar preferências e manter funções essenciais. Nesta política, chamamos tudo isso de “cookies” para facilitar.</p><h4>2. O que usamos hoje: só o essencial</h4><p>Hoje não usamos cookies opcionais de análise, publicidade ou rastreamento de terceiros. Os registros essenciais são: sua escolha neste banner; o idioma escolhido; a cópia local de traduções automáticas quando você usa outro idioma; o identificador aleatório e o registro do seu voto em eventos, para contar um voto por navegador; e, só para a equipe autorizada, a sessão do painel administrativo e o acesso temporário durante manutenção.</p><p>Esses registros ficam no seu navegador até você mudar a escolha ou apagar os dados do site nas configurações do navegador; a sessão de manutenção dura só a sessão do navegador. Sem eles, preferências como idioma e escolha de cookies não seriam lembradas e a votação poderia ser duplicada.</p><p>Contagem anônima sem cookies: além dos registros essenciais acima, contamos visitas e cliques importantes de forma anônima e agregada, com tecnologia própria do AOL e sem salvar cookie novo no seu navegador. Não usamos Google Analytics nem rastreadores de terceiros e não identificamos você. Se o seu navegador enviar o sinal Do Not Track, a contagem não acontece.</p><h4>3. Serviços externos</h4><p>Fontes, tradução automática ao escolher outro idioma, vídeos ou arquivos incorporados e links para o Discord são serviços de terceiros: ao carregar ou interagir com eles, esses serviços podem registrar dados técnicos e usar cookies próprios, conforme as políticas deles. Não controlamos esses cookies de terceiros.</p><h4>4. Suas escolhas e revogação</h4><p>No banner, “Aceitar tudo” registra o seu consentimento para cookies opcionais caso eles venham a existir; “Somente o Essencial” e “Negar tudo” registram a recusa dos opcionais. Como hoje não há cookies opcionais, as três opções mantêm apenas os registros essenciais descritos acima. Você pode mudar ou revogar a escolha quando quiser em “Gerenciar cookies”, no rodapé, e apagar os registros locais limpando os dados deste site no navegador. Se um dia formos usar cookies opcionais, eles só serão ativados depois do seu consentimento livre e específico, e esta política será atualizada antes.</p><p>Responsável: Christiano Farias. Dúvidas sobre cookies e privacidade: contato@adventureofliberty.com.</p><p>Última atualização: 16 de dezembro de 2026.</p>` },
  lgpd: { title: "LGPD — Seus Direitos",
    body: `<h4>Seus direitos (art. 18 da LGPD)</h4><p>Você tem direito a: confirmação da existência de tratamento; acesso aos seus dados; correção de dados incompletos, inexatos ou desatualizados; anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desconformidade com a LGPD; portabilidade, observados os segredos comercial e industrial; eliminação dos dados pessoais tratados com o seu consentimento; informação sobre as entidades com as quais compartilhamos seus dados; informação sobre a possibilidade de não fornecer consentimento e as consequências da negativa; revogação do consentimento; e revisão de decisões tomadas unicamente com base em tratamento automatizado que afetem seus interesses.</p><h4>Como exercer</h4><p>Para exercer qualquer direito, fale com o encarregado Christiano Farias pelo e-mail contato@adventureofliberty.com (ou pelo Discord oficial), dizendo que o pedido é sobre privacidade/LGPD. Podemos pedir informações proporcionais para confirmar a sua identidade e proteger dados de terceiros, e responderemos dentro dos prazos da LGPD e da regulamentação da ANPD. Para cookies, você também pode mudar ou revogar a escolha em “Gerenciar cookies”, no rodapé, e apagar preferências locais limpando os dados deste site no navegador.</p><h4>Reclamação à ANPD</h4><p>Você pode apresentar petição ou reclamação à Autoridade Nacional de Proteção de Dados (ANPD) a qualquer momento, nos canais oficiais do órgão, sem prejuízo de falar antes conosco pelo e-mail contato@adventureofliberty.com ou pelo Discord.</p><p>Última atualização: 16 de dezembro de 2026.</p>` },
};

let SECTION_TEXTS = {
  classes: { eyebrow: "Escolha o seu destino", heading: "Classes", intro: "Em Adventure of Liberty, cinco classes lendárias aguardam por você — cada uma com versão masculina e feminina. Domine as artes arcanas como Mago, restaure seus aliados como Curandeiro, ataque das sombras como Assassino, esmague a linha de frente como Guerreiro ou desperte a magia angelical do Arcano, cercado por penas de luz.", hint: "Novas Classes em Desenvolvimento" },
  dungeons: { eyebrow: "Desafios para 8 jogadores", heading: "Dungeons" },
  equipe: { eyebrow: "Quem faz o jogo", heading: "Equipe", intro: "Conheça as pessoas por trás de Adventure of Liberty: uma equipe pequena e apaixonada por MMORPG, construindo o AOL dia após dia." },
  mapas: { eyebrow: "Explore o mundo", heading: "Mapas" },
  download: { eyebrow: "Download AOL — Versão Alpha", heading: "Download" },
  conta: { eyebrow: "Sua jornada começa aqui", heading: "Crie sua conta", intro: "Crie sua conta de Adventure of Liberty e entre no reino com o seu nome de herói. A mesma conta vale no site e no jogo — e, se esquecer a senha, você recupera pelo e-mail em poucos instantes.", button_label: "Criar conta", recover_label: "Recuperar senha", manage_label: "Gerenciar Conta", note: "Já tem conta e esqueceu a senha? Recupere na página da conta." },
  faq: { eyebrow: "Dúvidas frequentes", heading: "FAQ", intro: "Tudo o que você precisa saber sobre o Adventure of Liberty e o Alpha Fechado. Não achou a sua dúvida? Pergunte no Discord oficial — é lá que tudo acontece." },
  novidades: { eyebrow: "", heading: "Novidades", intro: "Design notes, atualizações e bastidores de Adventure of Liberty: o que mudou, o que está sendo construído e o que vem a seguir no AOL." },
};

let FOOTER = {
  about: "Adventure of Liberty é um MMORPG épico em desenvolvimento: explore mapas encantados, encare dungeons com o seu grupo e lute pela liberdade.",
  tagline: "É no Discord que tudo acontece: novidades do Alpha, grupo para dungeons, suporte e a comunidade do AOL.",
  note: "Feito pela equipe AOL. Adventure of Liberty e o logotipo AOL são marcas do projeto AOL. Responsável: Christiano Farias.",
  contact: "Contato oficial, privacidade e direitos autorais: contato@adventureofliberty.com",
  copyright: "© 2026 AOL — Adventure of Liberty. Todos os direitos reservados.",
};

let COOKIE_TEXT = {
  title: "Sua privacidade, sua escolha",
  text: "Usamos armazenamento local essencial para o site funcionar e lembrar suas preferências (idioma e esta escolha). Não usamos cookies opcionais de análise ou publicidade, e contamos visitas de forma anônima e agregada, sem identificar você. Responsável: Christiano Farias — privacidade: contato@adventureofliberty.com. Você pode aceitar, manter somente o essencial ou negar os opcionais; sua escolha fica registrada e pode ser alterada em “Gerenciar cookies”, no rodapé.",
};

let MENU = null; // null = usa o menu estático do HTML
let SERVER_STATUS = { status: "online", label: "Online" };
let SERVER_STYLE_DATA = {};

/* ---------- util ---------- */
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
/* Imagens do banco podem vir como "assets/..." — em URLs de detalhe (/novidades/<slug> etc.) o caminho relativo quebraria, então sempre absolutiza. */
function aolImg(u) { const s = String(u || ""); return s.startsWith("assets/") ? "/" + s : s; }
const isNovidadesPage = () => document.body.dataset.page === "novidades";
/* URLs limpas: nada de .html nem #secao nos links. Seções da home vivem em
   /equipe, /classes, /mapas, /dungeons, /download e /faq. */
const SECTION_PATHS = { inicio: "/", equipe: "/equipe", classes: "/classes", mapas: "/mapas", dungeons: "/dungeons", download: "/download", faq: "/faq" };
const SECTION_IDS = { "/": "inicio", "/inicio": "inicio", "/equipe": "equipe", "/classes": "classes", "/mapas": "mapas", "/dungeons": "dungeons", "/download": "download", "/faq": "faq" };

/* ---------- ordem das seções (aba "Ordem Site" do painel) ----------
   O dono ordena as seções de cada página no painel; a ordem fica em
   site_content, chave "section_order": { pagina: [ids...] }. Sem a
   chave (ou sem a página nela), vale a ordem padrão abaixo — a mesma
   do HTML. Menu e rodapé ficam fixos fora da ordenação; o hero entra.
   Páginas de detalhe (novidade/evento/youtuber/post) têm um bloco só
   e ficam fora. A última ordem conhecida fica em cache local para
   aplicar já no carregamento, sem a página "pular" depois. */
const SECTION_ORDER_DEFAULTS = {
  home: ["hero", "download", "conta", "classes", "dungeons", "equipe", "ultima-novidade", "mapas", "faq", "final"],
  novidades: ["hero", "novidades"],
  dev: ["hero", "dev"],
  eventos: ["hero", "eventos"],
  youtubers: ["hero", "youtubers"],
  apoiadores: ["hero", "apoiadores"],
  suporte: ["hero", "suporte"],
};
const SECTION_ORDER_PATHS = {
  "/": "home", "/inicio": "home", "/download": "home", "/classes": "home",
  "/dungeons": "home", "/equipe": "home", "/mapas": "home", "/faq": "home",
  "/novidades": "novidades", "/dev": "dev", "/eventos": "eventos",
  "/youtubers": "youtubers", "/apoiadores": "apoiadores", "/suporte": "suporte",
};
const SECTION_ORDER_CACHE_KEY = "aol-section-order";
function sectionOrderPage() {
  const path = location.pathname.replace(/\.html$/, "").replace(/\/$/, "") || "/";
  return SECTION_ORDER_PATHS[path] || null;
}
/* Junta a ordem salva com a padrão: id desconhecido é ignorado e
   seção faltante volta na posição padrão relativa — nenhuma seção
   some, mesmo se a configuração estiver velha ou incompleta. */
function resolveSectionOrder(defaults, config) {
  const known = new Set(defaults);
  const result = [];
  (Array.isArray(config) ? config : []).forEach(id => {
    if (known.has(id) && !result.includes(id)) result.push(id);
  });
  defaults.forEach((id, i) => {
    if (result.includes(id)) return;
    let prev = null;
    for (let j = i - 1; j >= 0; j--) if (result.includes(defaults[j])) { prev = defaults[j]; break; }
    if (prev) { result.splice(result.indexOf(prev) + 1, 0, id); return; }
    let next = null;
    for (let j = i + 1; j < defaults.length; j++) if (result.includes(defaults[j])) { next = defaults[j]; break; }
    if (next) result.splice(result.indexOf(next), 0, id);
    else result.push(id);
  });
  return result;
}
/* Move as seções [data-order-section] para a ordem pedida, sempre
   antes do rodapé. Só mexe no DOM se a ordem atual for diferente —
   assim o refresh de 5s não reinicia vídeo/carrossel nem tira o foco
   de quem está preenchendo o formulário de suporte. Mover o nó
   preserva listeners, estado e valores digitados. */
function applySectionOrder(config) {
  const page = sectionOrderPage();
  if (!page) return false;
  const defaults = SECTION_ORDER_DEFAULTS[page];
  const desired = resolveSectionOrder(defaults, config && config[page]);
  const els = {};
  $$("[data-order-section]").forEach(el => { els[el.dataset.orderSection] = el; });
  const present = desired.filter(id => els[id]);
  const current = $$("[data-order-section]").map(el => el.dataset.orderSection)
    .filter(id => present.includes(id));
  if (current.join(",") === present.join(",")) { refreshSectionBlends(); return false; }
  const footer = document.querySelector("footer");
  present.forEach(id => {
    if (footer) footer.parentNode.insertBefore(els[id], footer);
    else document.body.appendChild(els[id]);
  });
  /* A ordem mudou: o gradiente de cima de quem não personalizou passa
     a mesclar a cor da seção que ficou acima agora. */
  refreshSectionBlends();
  return true;
}
function cachedSectionOrder() {
  try {
    const raw = localStorage.getItem(SECTION_ORDER_CACHE_KEY);
    const cfg = raw ? JSON.parse(raw) : null;
    return (cfg && typeof cfg === "object") ? cfg : null;
  } catch (e) { return null; }
}
function cacheSectionOrder(config) {
  try {
    if (config && typeof config === "object") localStorage.setItem(SECTION_ORDER_CACHE_KEY, JSON.stringify(config));
    else localStorage.removeItem(SECTION_ORDER_CACHE_KEY);
  } catch (e) { /* sem cache: a ordem do banco ainda aplica ao carregar */ }
}
const cleanHref = h => {
  if (!h) return "/";
  h = normalizeWikiUrl(h);
  if (h === "novidades.html" || h === "/novidades.html") return "/novidades";
  if (h === "index.html" || h === "/index.html") return "/";
  if (h.startsWith("index.html#")) return SECTION_PATHS[h.slice(11)] || "/";
  if (h.startsWith("#")) return SECTION_PATHS[h.slice(1)] || h;
  return h;
};
const sectionHref = h => cleanHref(h);

/* ---------- botões das seções (aba "Seções" do painel) ----------
   Todos os botões de link das seções são editáveis no painel: texto,
   destino (rota /dev, âncora #faq ou link https://), mesma aba ou
   nova, posição (acima do conteúdo / abaixo do título / abaixo do
   conteúdo), alinhamento, estilo e ordem. A configuração fica em
   site_content, chave "section_buttons": { secao: [botões] }.
   Sem a chave, valem os padrões abaixo (os botões que o site já
   tinha). Botões funcionais (baixar arquivo nos cards, votar,
   enviar ticket, setas de carrossel, cookies/pop-up) não entram
   aqui: executam ação, não são link de seção. */
/* section-buttons-pure:start */
const SECTION_BUTTON_KEYS = ["hero", "download", "conta", "classes", "dungeons", "equipe", "mapas", "faq",
  "novidades", "progresso", "eventos", "youtubers", "apoiadores", "suporte", "footer"];
const SECTION_BUTTONS_DEFAULTS = {
  hero: [{ id: "hero-principal", label: "Jogar agora", href: "/conta", target: "_self", position: "bottom", align: "center", style: "hero" }],
  download: [],
  conta: [],
  classes: [{ id: "classes-dev", label: "Novas Classes em Desenvolvimento", href: "/dev", target: "_self", position: "bottom", align: "center", style: "hero" }],
  dungeons: [],
  equipe: [],
  mapas: [],
  faq: [],
  novidades: [],
  progresso: [],
  eventos: [],
  youtubers: [],
  apoiadores: [],
  suporte: [],
  footer: [{ id: "footer-discord", label: "Entre no Discord", href: "https://discord.gg/CAfmBDkgA", target: "_blank", position: "bottom", align: "left", style: "discord" }],
};
/* Destino aceito: âncora (#faq), rota interna (/dev), link http(s) ou
   e-mail (mailto:). javascript:/data: e afins nunca viram botão. */
function sectionButtonHrefOk(href) {
  const h = String(href || "").trim();
  return /^(#[\w-]+|\/(?!\/)[^\s]*|https?:\/\/[^\s]+|mailto:[^\s]+)$/i.test(h);
}
/* Normaliza a config (do banco ou do painel): só seções conhecidas,
   botão sem texto ou sem destino válido sai, enums caem no padrão. */
function normalizeSectionButtons(config) {
  const out = {};
  const src = (config && typeof config === "object") ? config : {};
  SECTION_BUTTON_KEYS.forEach(key => {
    const list = Array.isArray(src[key]) ? src[key] : [];
    out[key] = list.filter(b => b && String(b.label || "").trim() && sectionButtonHrefOk(b.href)).map((b, i) => ({
      id: String(b.id || (key + "-" + (i + 1))).trim() || (key + "-" + (i + 1)),
      label: String(b.label).trim(),
      href: String(b.href).trim(),
      target: b.target === "_blank" ? "_blank" : "_self",
      position: ["top", "title", "bottom"].includes(b.position) ? b.position : "bottom",
      align: ["left", "center", "right"].includes(b.align) ? b.align : "center",
      style: ["hero", "gold", "ghost", "discord"].includes(b.style) ? b.style : "gold",
    }));
  });
  return out;
}
/* section-buttons-pure:end */
let SECTION_BUTTONS = normalizeSectionButtons(SECTION_BUTTONS_DEFAULTS);
const SECTION_BUTTON_SELECTORS = {
  hero: "#inicio.hero", download: "#download", conta: "#conta", classes: "#classes", dungeons: "#dungeons",
  equipe: "#equipe", mapas: "#mapas", faq: "#faq", novidades: "#novidades", progresso: "#dev",
  eventos: "#eventos", youtubers: "#youtubers", apoiadores: "#apoiadores", suporte: "#suporte",
  footer: "footer",
};
function sectionButtonHTML(b) {
  const cls = { hero: "btn btn-hero", gold: "btn btn-gold", ghost: "btn btn-ghost", discord: "btn btn-discord" }[b.style];
  const dia = b.style === "hero"
    ? '<i class="dia dia-l" aria-hidden="true"></i>' : "";
  const diaR = b.style === "hero"
    ? '<i class="dia dia-r" aria-hidden="true"></i>' : "";
  const target = b.target === "_blank" ? ' target="_blank" rel="noopener"' : "";
  return `<a class="${cls}" href="${escapeHtml(sectionHref(b.href))}"${target}>${dia}<span>${escapeHtml(b.label)}</span>${diaR}</a>`;
}
/* Desenha os botões de cada seção presente na página, agrupados por
   posição. Recomeça do zero a cada render (refresh de 5s), então
   editar/remover no painel reflete sem duplicar botão antigo. */
function renderSectionButtons() {
  $$(".section-buttons").forEach(el => el.remove());
  SECTION_BUTTON_KEYS.forEach(key => {
    /* Hero com slides: o botão é de CADA slide (applyHeroSlideCta),
       nunca o botão compartilhado da seção — senão "Jogue agora"
       sobressai em todos os slides a cada render/refresh. */
    if (key === "hero" && document.querySelector("#heroBg")) return;
    const buttons = SECTION_BUTTONS[key] || [];
    if (!buttons.length) return;
    const section = document.querySelector(SECTION_BUTTON_SELECTORS[key]);
    if (!section) return;
    const container = key === "footer"
      ? (section.querySelector(".foot-grid > div") || section)
      : (section.querySelector(".wrap, .hero-content") || section);
    ["top", "title", "bottom"].forEach(position => {
      const group = buttons.filter(b => b.position === position);
      if (!group.length) return;
      /* Um grupo por alinhamento, na ordem dos botões. */
      const aligns = [];
      group.forEach(b => { if (!aligns.includes(b.align)) aligns.push(b.align); });
      aligns.forEach(align => {
        const row = document.createElement("div");
        row.className = "section-buttons align-" + align;
        row.dataset.buttonsSection = key;
        row.dataset.buttonsPosition = position;
        row.innerHTML = group.filter(b => b.align === align).map(sectionButtonHTML).join("");
        if (position === "top") {
          container.insertBefore(row, container.firstChild);
        } else if (position === "title") {
          const title = container.querySelector("h1, h2");
          let anchor = title;
          if (title && title.nextElementSibling && title.nextElementSibling.classList.contains("gold-line")) {
            anchor = title.nextElementSibling;
          }
          if (anchor) anchor.after(row);
          else container.insertBefore(row, container.firstChild);
        } else {
          container.appendChild(row);
        }
      });
    });
  });
  if (typeof SLIDES !== "undefined" && SLIDES[slide]) applyHeroSlideCta(SLIDES[slide]);
}
/* Palavras com link: [Vídeo](https://...) vira link clicável em qualquer texto. */
/* Texto rico: [palavra](url) vira link, quebra de linha vira linha nova,
   **negrito** e *itálico* formatam. O escape vem antes de tudo, então
   nenhuma tag colada pelo usuário vira HTML de verdade. */
const linkifyHtml = s => escapeHtml(s)
  .replace(/\\n/g, "<br>")
  .replace(/\n/g, "<br>")
  .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a class="inline-link" href="$2" target="_blank" rel="noopener">$1</a>')
  .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
  .replace(/\*([^*]+)\*/g, "<em>$1</em>");
/* Ao abrir /equipe, /classes... rola até a seção (só uma vez, no carregamento). */
let pathScrolled = false;
function scrollToPathSection() {
  if (pathScrolled) return;
  const id = SECTION_IDS[location.pathname.replace(/\/$/, "") || "/"];
  if (!id) return;
  pathScrolled = true;
  if (id === "inicio") { scrollTo(0, 0); return; }
  const el = document.getElementById(id);
  if (el) setTimeout(() => el.scrollIntoView({ behavior: "auto", block: "start" }), 250);
}
/* Na home, clicar num link de seção rola suave sem recarregar a página. */
document.addEventListener("click", e => {
  const a = e.target.closest('a[href^="/"]');
  if (!a) return;
  const id = SECTION_IDS[a.getAttribute("href")];
  if (!id) return;
  /* Só intercepta no documento da home (/, /equipe, /classes...). As outras
     páginas (Novidades, Eventos...) têm o próprio hero com id="inicio", e
     sem este guarda clicar em Início lá só rolava o topo, trocava a URL
     para "/" e a página continuava na Novidades — o bug relatado. */
  if (!SECTION_IDS[location.pathname.replace(/\/$/, "") || "/"]) return;
  if (!document.getElementById("inicio")) return;
  e.preventDefault();
  if (id === "inicio") scrollTo({ top: 0, behavior: "smooth" });
  else { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: "smooth" }); }
  try { history.replaceState(null, "", a.getAttribute("href")); } catch (err) {}
});

/* ---------- menu (estático no HTML; refeito quando o Supabase traz o menu) ---------- */
function bindMenu() {
  const burger = $("#hamburger"), panel = $("#mobilePanel");
  /* GECO recolhido no scroll: topo social/conta some, logo encolhe. */
  const gecoNav = $(".geco-nav");
  if (gecoNav && !gecoNav.dataset.scrollBound) {
    gecoNav.dataset.scrollBound = "1";
    let ticking = false;
    const onScroll = () => {
      if (ticking) return; ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        gecoNav.classList.toggle("geco-scrolled", (window.scrollY || 0) > 40);
      });
    };
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }
  /* Drawer igual em todas as páginas (Kaue 29/12): ao abrir, sempre
     Novidades · Conteúdos▾ · Download · Loja · Suporte · Usuário▾ · Discord,
     com Conteúdos/Usuário e os subgrupos (O jogo/Comunidade)
     fechados — sem herdar o estado expandido da abertura anterior
     (era o que deixava o drawer do Personagem diferente). */
  const resetMobilePanel = () => {
    if (!panel) return;
    $$(".mobile-drop.open, .nav-subgroup.open, .mobile-drop.pinned, .nav-subgroup.pinned", panel)
      .forEach(d => d.classList.remove("open", "pinned"));
    $$(".mobile-drop-btn, .nav-sub-btn", panel)
      .forEach(b => b.setAttribute("aria-expanded", "false"));
  };
  if (burger && !burger.dataset.bound) {
    burger.dataset.bound = "1";
    burger.addEventListener("click", () => {
      const open = panel.classList.toggle("open");
      if (open) resetMobilePanel();
      burger.setAttribute("aria-expanded", open);
    });
  }
  $$("#mobilePanel a").forEach(a => {
    if (a.dataset.bound) return; a.dataset.bound = "1";
    a.addEventListener("click", () => {
      panel.classList.remove("open");
      if (burger) burger.setAttribute("aria-expanded", "false");
    });
  });
  $$(".nav-drop-btn").forEach(btn => {
    if (btn.dataset.bound) return; btn.dataset.bound = "1";
    btn.addEventListener("click", e => {
      e.preventDefault(); e.stopPropagation();
      const drop = btn.closest(".nav-drop");
      const open = !drop.classList.contains("open");
      drop.classList.toggle("open", open);
      /* Fechar no clique vence hover/foco até o mouse sair (igual Usuário). */
      drop.classList.toggle("closed", !open);
      btn.setAttribute("aria-expanded", open);
      if (!open) $$(".nav-subgroup.open", drop).forEach(sub => { sub.classList.remove("open"); const sb = $(".nav-sub-btn", sub); if (sb) sb.setAttribute("aria-expanded", "false"); });
    });
    const dropEl = btn.closest(".nav-drop");
    if (dropEl && !dropEl.dataset.leaveBound) { dropEl.dataset.leaveBound = "1"; dropEl.addEventListener("mouseleave", () => dropEl.classList.remove("closed")); }
  });
  $$(".nav-sub-btn").forEach(b => {
    if (b.dataset.bound) return; b.dataset.bound = "1";
    b.addEventListener("click", e => {
      e.preventDefault(); e.stopPropagation();
      const sub = b.closest(".nav-subgroup");
      const open = sub.classList.toggle("open");
      b.setAttribute("aria-expanded", open);
    });
  });
  $$(".mobile-drop-btn").forEach(b => {
    if (b.dataset.bound) return; b.dataset.bound = "1";
    b.addEventListener("click", () => {
      const drop = b.closest(".mobile-drop");
      const open = drop.classList.toggle("open");
      b.setAttribute("aria-expanded", open);
      /* Fechar Conteúdos/Usuário recolhe os subgrupos: reabrir
         mostra O jogo/Comunidade fechados, igual em toda página. */
      if (!open) $$(".nav-subgroup.open, .nav-subgroup.pinned", drop).forEach(sub => {
        sub.classList.remove("open", "pinned");
        const sb = $(".nav-sub-btn", sub);
        if (sb) sb.setAttribute("aria-expanded", "false");
      });
    });
  });
}
document.addEventListener("click", e => {
  $$(".nav-drop.open").forEach(d => { if (!d.contains(e.target)) { d.classList.remove("open"); const b = $(".nav-drop-btn", d); if (b) b.setAttribute("aria-expanded", "false"); $$(".nav-subgroup.open", d).forEach(s=>{s.classList.remove("open"); const sb=$(".nav-sub-btn",s); if(sb) sb.setAttribute("aria-expanded","false");}); } });
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") $$(".nav-drop.open").forEach(d => { d.classList.remove("open"); d.classList.add("closed"); const b = $(".nav-drop-btn", d); if (b) { b.setAttribute("aria-expanded", "false"); b.blur(); } $$(".nav-subgroup.open", d).forEach(sub => { sub.classList.remove("open"); const sb = $(".nav-sub-btn", sub); if (sb) sb.setAttribute("aria-expanded", "false"); }); });
});

/* Estilo individual do item/subitem do menu (editado no painel, igual ao
   menu da Wiki): bold, font (token), color, hover_color e bg_color são
   opcionais — ausentes, nenhum estilo extra é gerado e o visual é o
   atual. As cores vão como variáveis CSS (--item-color/--item-hover/
   --item-bg) para o hover do css/style.css continuar funcionando por
   cima da cor escolhida. Manter MENU_FONT_CSS igual ao do js/admin.js. */
const MENU_FONT_CSS = {
  "cinzel": '"Cinzel",Georgia,serif',
  "cinzel-decorative": '"Cinzel Decorative","Cinzel",Georgia,serif',
  "body": 'system-ui,-apple-system,"Segoe UI",Arial,sans-serif',
};
const menuColorOk = v => /^(?:#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})|[a-z]+|rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*(?:,\s*[\d.]+\s*)?\))$/i.test(String(v || "").trim());
function menuItemStyle(it) {
  if (!it) return "";
  const parts = [];
  if (it.bold) parts.push("font-weight:900");
  if (MENU_FONT_CSS[it.font]) parts.push(`font-family:${MENU_FONT_CSS[it.font]}`);
  if (menuColorOk(it.color)) parts.push(`--item-color:${String(it.color).trim()}`);
  if (menuColorOk(it.hover_color)) parts.push(`--item-hover:${String(it.hover_color).trim()}`);
  if (menuColorOk(it.bg_color)) parts.push(`--item-bg:${String(it.bg_color).trim()}`);
  return parts.length ? ` style="${escapeHtml(parts.join(";"))}"` : "";
}
let lastMenuHtml = "";
/* Menu GECO (Kaue 29/12): mesmo com o menu salvo no painel na
   ordem antiga, o topo é sempre Novidades · Conteúdos · Download
   (sem Início: o logo leva ao início; Novidades fora do dropdown)
   (esquerda do logo) e Loja · Suporte · Usuário▾ (direita), com
   o Usuário só Criar conta · Gerenciar Conta. A Loja entra aqui
   (fonte/fallback) se o menu do banco ainda não a tiver — quando
   o dono salvar a Loja no painel, o rótulo/estilo dele valem.
   Rótulos e estilos editados no painel são preservados. */
function menuSideKey(it) {
  const href = String((it && it.href) || "").replace(/\.html$/, "");
  const kids = (it && Array.isArray(it.children)) ? it.children : [];
  if (href === "/novidades") return 0;
  if (kids.some(c => /(wiki\.adventureofliberty\.com|\.vercel\.app)|\/eventos/.test(String(c.href || "")))) return 1;
  if (href === "/download") return 2;
  if (href === "/loja") return 3;
  if (href === "/suporte") return 4;
  if (kids.some(c => String(c.href || "").replace(/\.html$/, "") === "/gerenciar-conta")) return 5;
  return 6;
}
function normalizeMenuItems(items) {
  const hrefOf = it => String((it && it.href) || "").replace(/\.html$/, "");
  /* Sem Início (logo leva ao início) e Novidades no lugar dele,
     fora do dropdown Conteúdos — mesmo se o menu salvo no painel
     ainda tiver o formato antigo. Rótulo/estilo salvos preservados. */
  let novidades = null;
  const list = (Array.isArray(items) ? items : []).filter(it => {
    if (!it) return false;
    if ((hrefOf(it) === "/" || hrefOf(it) === "/inicio") && !(it.children && it.children.length)) return false;
    if (hrefOf(it) === "/novidades" && !(it.children && it.children.length)) {
      if (!novidades) novidades = it;
      return false;
    }
    if (Array.isArray(it.children)) {
      it = Object.assign({}, it, { children: it.children.filter(c => {
        if (hrefOf(c) === "/novidades") { if (!novidades) novidades = c; return false; }
        return true;
      }) });
    }
    return it;
  }).map(it => {
    if (it && Array.isArray(it.children) && it.children.some(c => hrefOf(c) === "/novidades")) {
      return Object.assign({}, it, { children: it.children.filter(c => {
        if (hrefOf(c) === "/novidades") { if (!novidades) novidades = c; return false; }
        return true;
      }) });
    }
    return it;
  });
  list.unshift(novidades || { label: "Novidades", href: "/novidades", children: [] });
  /* Mini Jogos dentro de Conteúdos (Kaue 02/01): entra mesmo se o
     menu salvo no painel ainda não tiver, sem duplicar se já tiver. */
  const conteudos = list.find(it => it && Array.isArray(it.children) &&
    it.children.some(c => /(wiki\.adventureofliberty\.com|\.vercel\.app)|\/eventos/.test(String(c.href || ""))));
  if (conteudos) {
    conteudos.children = conteudos.children.filter(c => hrefOf(c) !== "/mini-jogos");
    const evIdx = conteudos.children.findIndex(c => hrefOf(c) === "/eventos");
    conteudos.children.splice(evIdx >= 0 ? evIdx + 1 : conteudos.children.length, 0,
      { label: "Mini Jogos", href: "/mini-jogos" });
  }
  const usuario = list.find(it => it && Array.isArray(it.children) &&
    it.children.some(c => hrefOf(c) === "/gerenciar-conta"));
  if (usuario) {
    const ordem = ["/conta", "/gerenciar-conta"];
    usuario.children = usuario.children
      .filter(c => hrefOf(c) !== "/personagem")
      .slice().sort((a, b) => {
        const ia = ordem.indexOf(hrefOf(a)), ib = ordem.indexOf(hrefOf(b));
        return (ia < 0 ? ordem.length : ia) - (ib < 0 ? ordem.length : ib);
      });
    if (!usuario.children.some(c => hrefOf(c) === "/conta")) {
      usuario.children.unshift({ label: "Criar conta", href: "/conta" });
    }
  }
  if (!list.some(it => hrefOf(it) === "/loja")) {
    list.push({ label: "Loja", href: "/loja", children: [] });
  }
  return list
    .map((it, i) => [menuSideKey(it), i, it])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .map(x => x[2]);
}
function renderMenu() {
  if (!MENU || !Array.isArray(MENU.items) || !MENU.items.length) return;
  const navLeft = $("#navLinksLeft"), navRight = $("#navLinksRight"), panel = $("#mobilePanel");
  /* Sem mudança no menu, não reconstrói o HTML: reconstruir a cada
     atualização fazia o blur do menu repintar/piscar (listra preta). */
  const menuItems = normalizeMenuItems(MENU.items);
  const menuSig = JSON.stringify([menuItems, LINKS.discord]);
  if (menuSig === lastMenuHtml && navLeft && navLeft.children.length) return;
  lastMenuHtml = menuSig;
  const linkHtml = it => {
    const target = it.target ? ` target="${it.target}" rel="noopener"` : "";
    return `<a href="${escapeHtml(sectionHref(it.href))}"${target}${menuItemStyle(it)}>${escapeHtml(it.label)}</a>`;
  };
  /* Item com filhos e href "#" (Conteúdos, Usuário): botão que abre/fecha
     no clique, sem navegar. Item com href real mantém rótulo clicável. Filhos podem ter
     filhos (Comunidade dentro de Conteúdos): viram dropdown aninhado (botão que expande/recolhe). */
  const childHtml = it => {
    if (it.children && it.children.length) {
      return `<div class="nav-subgroup"><button type="button" class="nav-sub-btn" aria-haspopup="true" aria-expanded="false"${menuItemStyle(it)}>${escapeHtml(it.label)} <span class="caret" aria-hidden="true">▸</span></button><div class="nav-sub-menu">${it.children.map(linkHtml).join("")}</div></div>`;
    }
    return linkHtml(it);
  };
  const dropHtml = (it, cls) => {
    const clickable = it.href && it.href !== "#";
    const head = clickable
      ? `<span class="${cls}-head"><a href="${escapeHtml(sectionHref(it.href))}"${menuItemStyle(it)}>${escapeHtml(it.label)}</a><button type="button" class="${cls}-btn ${cls}-caret" aria-haspopup="true" aria-expanded="false" aria-label="${escapeHtml(it.label)}"><span class="caret">▾</span></button></span>`
      : `<button type="button" class="${cls}-btn" aria-haspopup="true" aria-expanded="false"${menuItemStyle(it)}>${escapeHtml(it.label)} <span class="caret">▾</span></button>`;
    return `<div class="${cls}">${head}<div class="${cls}-menu">${it.children.map(childHtml).join("")}</div></div>`;
  };
  const itemHtml = (it, cls) => (it.children && it.children.length) ? dropHtml(it, cls) : linkHtml(it);
  if (navLeft) navLeft.innerHTML = menuItems.filter(it => menuSideKey(it) <= 2).map(it => itemHtml(it, "nav-drop")).join("");
  if (navRight) navRight.innerHTML = menuItems.filter(it => menuSideKey(it) > 2).map(it => itemHtml(it, "nav-drop")).join("");
  if (panel) {
    const social = $(".geco-follow");
    /* Preserva conta/carrinho/idioma (js/menu-carrinho.js move os nós
       p/ dentro do drawer): reconstruir o painel sem guardar a caixa
       apagava usuário e idioma e duplicava o carrinho (Kaue 30/12). */
    const tools = panel.querySelector(":scope > .aol-drawer-tools");
    panel.innerHTML = menuItems.map(it => itemHtml(it, "mobile-drop")).join("") +
      `<a href="${escapeHtml(LINKS.discord)}" target="_blank" rel="noopener">Discord — AOL Oficial</a>` +
      (social ? `<div class="geco-drawer-social">${social.innerHTML}</div>` : "");
    if (tools) panel.insertBefore(tools, panel.firstChild);
  }
  bindMenu();
}

/* ---------- bolinha de status do servidor (no menu) ---------- */
const STATUS_META = {
  online: { label: "Server On", cls: "online" },
  offline: { label: "Server Off", cls: "offline" },
  maintenance: { label: "Manutenção", cls: "maintenance" },
};
function renderServerBall() {
  const navInner = $(".nav-inner");
  if (!navInner) return;
  let ball = $("#serverBall");
  if (!ball) {
    ball = document.createElement("button");
    ball.type = "button"; ball.id = "serverBall"; ball.className = "server-ball";
    ball.innerHTML = `<span class="server-dot" aria-hidden="true"></span><span class="server-label"></span>`;
    /* GECO: bolinha na ponta direita, antes do idioma/hamburger. */
    const tools = $(".geco-tools");
    if (tools) tools.insertBefore(ball, tools.firstChild);
    else navInner.appendChild(ball);
    ball.addEventListener("click", () => ball.classList.toggle("show-label"));
  }
  const meta = STATUS_META[SERVER_STATUS.status] || STATUS_META.online;
  ball.dataset.status = meta.cls;
  ball.setAttribute("aria-label", "Status do servidor: " + meta.label);
  ball.setAttribute("title", meta.label);
  $(".server-label", ball).textContent = meta.label;
  /* Estilo editável da bolinha (aba "Seções", chave "servidor"): fundo,
     gradientes e cor do texto valem aqui; sem personalização, o CSS
     padrão continua idêntico. */
  if (typeof applySectionStyle === "function") {
    applySectionStyle(ball, SERVER_STYLE_DATA, { defaultBg: "rgba(0,0,0,.35)", textVar: "--server-text" });
  }
}

/* ---------- hero slideshow ---------- */
const heroBg = $("#heroBg"), heroKicker = $("#heroKicker"), heroTitle = $("#heroTitle"),
      heroText = $("#heroText"), heroThumbs = $("#heroThumbs"),
      heroLogo = $(".hero-logo");
let SLIDES = isNovidadesPage() ? NEWS_HERO_SLIDES : HERO_SLIDES;
let slide = 0, timer = null, pausedUntil = 0, embersDone = false;
/* Botão branco do hero por slide: cta_label/cta_href do slide vencem;
   slide sem cta_label volta ao botão da seção (Jogue agora). Apagar o
   cta_label no painel (vazio explícito) esconde o botão naquele slide. */
function applyHeroSlideCta(s) {
  const content = document.querySelector(".hero-content");
  if (!content) return;
  let row = content.querySelector(".hero-slide-cta");
  if (!row) {
    row = document.createElement("div");
    row.className = "hero-slide-cta";
    row.innerHTML = '<a class="btn btn-hero" href="/conta"><i class="dia dia-l" aria-hidden="true"></i><span></span><i class="dia dia-r" aria-hidden="true"></i></a>';
    content.appendChild(row);
  }
  const a = row.querySelector("a");
  const labelEl = a.querySelector("span");
  /* Só o slide atual manda: texto/destino dele; campo ausente usa o
     padrão da seção; texto vazio explícito esconde o botão do slide. */
  const fallback = (SECTION_BUTTONS.hero || [])[0] || { label: "Jogue agora", href: "/conta" };
  const hasLabel = s && s.cta_label !== undefined && s.cta_label !== null;
  const label = hasLabel ? String(s.cta_label).trim() : String(fallback.label || "").trim();
  if (!label) { row.style.display = "none"; return; }
  const href = (s && s.cta_href && sectionButtonHrefOk(s.cta_href)) ? s.cta_href : fallback.href;
  row.style.display = "";
  labelEl.textContent = label;
  a.setAttribute("href", sectionHref(href || "/conta"));
}
function renderSlide(i, restart = true) {
  if (!heroBg || !SLIDES.length) return;
  slide = (i + SLIDES.length) % SLIDES.length;
  const s = SLIDES[slide];
  const heroVideo = $("#heroVideo");
  const isVid = mediaKind(s.img) === "video";
  const slideImg = (!isVid && s.img_mobile && window.matchMedia("(max-width:760px)").matches) ? s.img_mobile : s.img;
  const heroSection = heroBg.closest(".hero");
  if (heroSection) {
    heroSection.classList.toggle("hero-slide-apoiador", s.variant === "apoiador" || s.cta_href === "/apoiadores");
    heroSection.classList.toggle("hero-slide-video", isVid);
  }
  if (heroLogo) heroLogo.style.visibility = s.hide_logo ? "hidden" : "";
  if (heroLogo && s.hide_logo) heroLogo.style.display = "none";
  else if (heroLogo && heroLogo.dataset.dbLogo !== "none") heroLogo.style.display = "";
  {
    if (!s.img) {
      heroBg.style.backgroundImage = "none";
      if (heroVideo) { heroVideo.pause(); heroVideo.style.display = "none"; }
    } else if (isVid && heroVideo) {
      if (s.poster) {
        heroBg.style.backgroundImage = `url(${aolImg(normalizeMediaUrl(s.poster))})`;
        heroVideo.poster = aolImg(normalizeMediaUrl(s.poster));
      }
      /* O fundo fica como pôster até o primeiro quadro do vídeo (o vídeo
         é mudo, em loop e cobre o hero; se falhar, a imagem continua lá). */
      const conn = navigator.connection || {};
      const economizar = conn.saveData || /^(slow-)?2g$/.test(conn.effectiveType || "") ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (economizar) { heroVideo.pause(); heroVideo.style.display = "none"; }
      else {
        heroVideo.style.display = "";
        if (heroVideo.getAttribute("src") !== aolImg(normalizeMediaUrl(s.img))) heroVideo.src = aolImg(normalizeMediaUrl(s.img));
        heroVideo.play().catch(() => {});
      }
    } else {
      if (heroVideo) { heroVideo.pause(); heroVideo.style.display = "none"; }
      heroBg.style.backgroundImage = `url(${aolImg(normalizeMediaUrl(slideImg))})`;
      /* Capa inteira no hero de Novidades: mesma imagem desfocada atrás. */
      if (isNovidadesPage()) heroBg.style.setProperty("--news-hero-img", `url(${aolImg(normalizeMediaUrl(slideImg))})`);
    }
  }
  /* Arte que já traz a logo embutida (hero-mundo/logo/cta/conta-hero ou
     slide sem título vindo do painel sobre essa arte): nenhum título
     tipográfico por cima — a logo da arte é o título. */
  const logoArt = /hero-mundo|logo-aol|hero-cta|conta-hero|wallpaperaol|wallpaper-aol/i.test(String(s.img || "") + " " + String(s.poster || ""));
  if (heroSection) heroSection.classList.toggle("hero-logo-art", logoArt);
  /* Título vazio explícito no painel = arte já traz a logo: nenhum título
     tipográfico por cima (era o "LUTE PELA LIBERDADE" sobre a logo). */
  const blankTitle = s.title !== undefined && s.title !== null && !String(s.title).trim();
  const heroTitleFallback = (isNovidadesPage() || logoArt || blankTitle) ? "" : "LUTE PELA LIBERDADE";
  const heroKickerFallback = (isNovidadesPage() || logoArt || blankTitle) ? "" : "AOL — Adventure of Liberty";
  let heroTitleText = (logoArt || blankTitle) ? "" : (s.title || heroTitleFallback);
  let heroKickerText = (logoArt || blankTitle) ? "" : (s.kicker || heroKickerFallback);
  /* Novidades: título fixo da página na origem (sem pin brigando com o
     slide, sem título da notícia duplicando o texto da capa, sem resumo
     cortado no meio da palavra). A arte/click do slide continuam. */
  if (isNovidadesPage()) { heroTitleText = "Novidades"; heroKickerText = "Adventure of Liberty"; }
  if (heroKicker) { heroKicker.textContent = heroKickerText; heroKicker.style.display = heroKickerText ? "" : "none"; }
  if (heroTitle) { heroTitle.textContent = heroTitleText; heroTitle.style.display = heroTitleText ? "" : "none"; }
  if (heroLogo && logoArt) heroLogo.style.display = "none";
  if (heroText) {
    const heroTextValue = isNovidadesPage()
      ? "Design notes, atualizações e bastidores de Adventure of Liberty: o que mudou, o que está sendo construído e o que vem a seguir no AOL."
      : (s.text || "");
    heroText.textContent = heroTextValue; heroText.style.display = heroTextValue ? "" : "none";
  }
  applyHeroSlideCta(s);
  /* Slide de notícia (hero automática de Novidades): clicar no conteúdo
     abre a notícia. Slides comuns não têm href e não ganham clique. */
  const heroContent = $(".hero-content");
  if (heroContent) {
    heroContent.dataset.href = s.href || "";
    heroContent.style.cursor = s.href ? "pointer" : "";
    heroContent.title = s.href ? "Abrir notícia: " + (s.title || "") : "";
  }
  $$("button", heroThumbs).forEach((b, j) => b.classList.toggle("active", j === slide));
  /* Com um único slide não há para onde navegar: as setas "<" ">" e as
     miniaturas ficam escondidas. */
  const heroNav = $(".hero-nav");
  if (heroNav) heroNav.style.display = SLIDES.length > 1 ? "" : "none";
  if (restart) startAuto();
}
function startAuto() {
  clearInterval(timer);
  if (reducedMotion || SLIDES.length <= 1) return;
  timer = setInterval(() => { if (Date.now() < pausedUntil) return; renderSlide(slide + 1, false); }, 6000);
}
function pauseAuto(ms = 12000) { pausedUntil = Date.now() + ms; }
function initHero() {
  if (!heroBg) return;
  const heroContent = $(".hero-content");
  if (heroContent && !heroContent.dataset.hrefBound) {
    heroContent.dataset.hrefBound = "1";
    heroContent.addEventListener("click", e => {
      if (e.target.closest("a, button")) return;
      if (heroContent.dataset.href) window.location.href = heroContent.dataset.href;
    });
  }
  heroThumbs.innerHTML = "";
  SLIDES.forEach((s, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.setAttribute("aria-label", "Ver destaque " + (s.thumb || s.title || ""));
    const thumbImg = s.poster || (mediaKind(s.img) === "video" ? "" : s.img);
    b.innerHTML = thumbImg ? `<img src="${aolImg(normalizeMediaUrl(thumbImg))}" alt="${escapeHtml(s.thumb || s.title || "")}" loading="lazy" decoding="async" onerror="this.outerHTML='<span class=hero-thumb-label>${escapeHtml(s.thumb || s.title || "Slide")}</span>'">` : `<span class="hero-thumb-label">${escapeHtml(s.thumb || s.title || "")}</span>`;
    b.addEventListener("click", () => { pauseAuto(); renderSlide(i); });
    heroThumbs.appendChild(b);
  });
  const heroSection = heroBg.closest(".hero");
  if (heroSection && !heroSection.dataset.swipeBound) {
    heroSection.dataset.swipeBound = "1";
    let touchX = null;
    heroSection.addEventListener("touchstart", e => { touchX = e.changedTouches[0].clientX; pauseAuto(); }, { passive: true });
    heroSection.addEventListener("touchend", e => {
      if (touchX === null) return;
      const dx = e.changedTouches[0].clientX - touchX; touchX = null;
      if (Math.abs(dx) > 42) renderSlide(slide + (dx < 0 ? 1 : -1));
    }, { passive: true });
    heroSection.addEventListener("mouseenter", () => pauseAuto(60000));
    heroSection.addEventListener("mouseleave", () => { pausedUntil = 0; startAuto(); });
    heroSection.addEventListener("focusin", () => pauseAuto(60000));
    heroSection.addEventListener("focusout", () => { pausedUntil = 0; startAuto(); });
  }
  const prev = $("#heroPrev"), next = $("#heroNext");
  if (prev && !prev.dataset.bound) { prev.dataset.bound = "1"; prev.addEventListener("click", () => { pauseAuto(); renderSlide(slide - 1); }); }
  if (next && !next.dataset.bound) { next.dataset.bound = "1"; next.addEventListener("click", () => { pauseAuto(); renderSlide(slide + 1); }); }
  renderSlide(slide);
}

/* Brasas flutuantes: em todo .embers da página (hero inicial e heroes das
   páginas Eventos/Youtubers/Apoiadores), não só no #embers. */
function initEmbers() {
  if (embersDone) return;
  embersDone = true;
  $$(".embers").forEach(embers => {
    for (let i = 0; i < 16; i++) {
      const e = document.createElement("span"); e.className = "ember";
      e.style.left = (Math.random() * 100) + "%";
      e.style.animationDuration = (7 + Math.random() * 8) + "s";
      e.style.animationDelay = (-Math.random() * 12) + "s";
      embers.appendChild(e);
    }
  });
}

/* ---------- classes ---------- */
const className = $("#className"), classTag = $("#classTag"),
      classDesc = $("#classDesc"), classGrid = $("#classGrid");
let classTimer = null, classPausedUntil = 0, classIdx = 0;
/* Proporção real de cada vídeo de classe (ex.: "1050 / 834"), lida dos
   metadados e guardada em cache: o card já nasce no tamanho certo, sem
   pular de tamanho quando o vídeo carrega. */
const classVideoRatios = {};
function preloadClassVideoRatios() {
  CLASSES.forEach(c => {
    if (!c || mediaKind(c.img) !== "video" || classVideoRatios[c.img]) return;
    const v = document.createElement("video");
    v.preload = "metadata";
    v.src = aolImg(normalizeMediaUrl(c.img));
    v.addEventListener("loadedmetadata", () => {
      if (v.videoWidth && v.videoHeight) classVideoRatios[c.img] = v.videoWidth + " / " + v.videoHeight;
    }, { once: true });
  });
}
function renderClass(i) {
  if (!classGrid || !CLASSES.length) return;
  classIdx = (i + CLASSES.length) % CLASSES.length;
  const c = CLASSES[classIdx];
  const artWrap = $(".class-art");
  if (artWrap) {
    artWrap.innerHTML = mediaHTML(c.img, "", c.name + " — masculino e feminino lado a lado", true);
    const art = artWrap.firstElementChild;
    if (art) {
      art.id = "classArt";
      art.classList.remove("epic-ltr"); void art.offsetWidth; art.classList.add("epic-ltr");
      /* Vídeo: o card acompanha a proporção real do vídeo, lida dos
         metadados — sem zoom cortando as bordas e sem vão. Imagem: volta
         ao modo antigo (contain, 520px). */
      artWrap.style.aspectRatio = "";
      artWrap.style.maxWidth = "";
      if (art.tagName === "VIDEO") {
        artWrap.classList.add("has-video");
        /* Proporção já conhecida (cache): aplica na hora, sem esperar os
           metadados; senão, o padrão 3/2 vale até o vídeo carregar. */
        if (classVideoRatios[c.img]) artWrap.style.aspectRatio = classVideoRatios[c.img];
        const fit = () => {
          if (art.videoWidth && art.videoHeight) {
            const r = art.videoWidth / art.videoHeight;
            classVideoRatios[c.img] = art.videoWidth + " / " + art.videoHeight;
            artWrap.style.aspectRatio = art.videoWidth + " / " + art.videoHeight;
            if (r < 1) {
              const cap = window.innerWidth <= 900 ? 420 : 520;
              artWrap.style.maxWidth = Math.round(cap * r) + "px";
            }
          }
        };
        if (art.readyState >= 1) fit();
        else art.addEventListener("loadedmetadata", fit, { once: true });
      } else {
        artWrap.classList.remove("has-video");
      }
    }
  }
  if (classDesc) { classDesc.classList.remove("epic-ltr"); void classDesc.offsetWidth; classDesc.classList.add("epic-ltr"); }
  if (className) className.textContent = c.name;
  if (classTag) classTag.textContent = c.tag || "";
  if (classDesc) classDesc.innerHTML = linkifyHtml(c.desc || "");
  $$("button", classGrid).forEach((b, j) => b.classList.toggle("active", j === classIdx));
}
function initClasses() {
  if (!classGrid) return;
  classGrid.innerHTML = "";
  CLASSES.forEach((c, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML = `<span class="class-icon" aria-hidden="true">${classIconHTML(c)}</span><span class="class-name">${escapeHtml(c.name)}</span>`;
    b.addEventListener("click", () => { classPausedUntil = Date.now() + 12000; renderClass(i); });
    classGrid.appendChild(b);
  });
  preloadClassVideoRatios();
  renderClass(classIdx);
  if (!classTimer && !reducedMotion) classTimer = setInterval(() => {
    if (Date.now() < classPausedUntil) return; renderClass(classIdx + 1);
  }, 10000);
}

/* ---------- equipe (coverflow 3D: nome em cima, imagem vertical,
   título embaixo — sem descrição no card) ---------- */
const teamStage = $("#teamStage"), teamDots = $("#teamDots");
let teamIdx = 0, teamTimer = null, teamPausedUntil = 0, teamBuiltSig = "";
/* Flip "sticky" (clique) vs transitório (hover): teamFlippedIdx é o índice
   do card virado (-1 = nenhum) e teamClickFlip diz se o verso foi aberto
   por clique. A pausa do avanço NÃO vive numa flag: ela é derivada no
   tick (ponteiro sobre o carrossel, card virado no DOM ou cooldown após
   a última interação) — flag travada travava o avanço para sempre. */
let teamFlippedIdx = -1, teamClickFlip = false, teamHoverIdx = -1, teamSideMoveAt = 0;
function teamCardMedia(m) {
  const html = m.img ? mediaHTML(m.img, "", "", true) : "";
  if (html) return html;
  return `<div class="cf-ph" aria-hidden="true"><img src="/assets/favicon-2026.png" alt="AOL" class="cf-logo-ph"></div>`;
}
function renderTeam(i) {
  if (!teamStage || !TEAM.length) return;
  teamIdx = ((i % TEAM.length) + TEAM.length) % TEAM.length;
  $$(".cf-card", teamStage).forEach(card => {
    const d = +card.dataset.idx - teamIdx;
    const cls = d === 0 ? "cf-pos-0" : d === 1 ? "cf-pos-1" : d === -1 ? "cf-pos-n1"
      : d === 2 ? "cf-pos-2" : d === -2 ? "cf-pos-n2" : d >= 3 ? "cf-pos-3" : d <= -3 ? "cf-pos-n3" : "cf-hidden";
    /* Preserva o verso aberto: reescrever o className não pode apagar
       "flipped" nem a pausa enquanto um card estiver virado. */
    card.className = "cf-card cf-flip " + cls + (+card.dataset.idx === teamFlippedIdx ? " flipped" : "");
  });
  if (teamDots) $$("span,button", teamDots).forEach((d, j) => d.classList.toggle("active", j === teamIdx));
}
/* Pausa o avanço automático enquanto a descrição está aberta (clique ou
   hover no card). Navegar (setas/dots/outro card) fecha a descrição e
   retoma o avanço para a direita. O timer é um setTimeout que se
   reagenda sozinho: parado (sem mouse, sem clique), o card troca a cada
   5s limpos; cada interação rearma o relógio para 5s depois dela. */
/* Pausa derivada só do que o usuário está fazendo: um card virado
   (lendo a descrição, por clique ou hover) ou o cooldown de 5s após
   a última interação. O ponteiro parado sobre o carrossel NÃO pausa
   (igual aos Youtubers): com o mouse parado sobre o palco, o avanço
   travava por tempo indeterminado e o usuário nunca via o deslize. */
function teamIsPaused() {
  if (teamStage && teamStage.querySelector(".cf-card.flipped")) return true;
  return Date.now() < teamPausedUntil;
}
function teamArm(delay) {
  if (teamTimer) clearTimeout(teamTimer);
  teamTimer = setTimeout(teamTick, delay == null ? 5000 : delay);
}
function teamTick() {
  if (TEAM.length <= 1) return;
  /* Rede de segurança: ponteiro fora do carrossel e um flip por hover
     preso (mouseleave perdido) — desvira e retoma em vez de travar. */
  const flow = $("#teamFlow");
  if (flow && !flow.matches(":hover") && !teamClickFlip && teamFlippedIdx >= 0) {
    const c = teamStage.querySelector(`.cf-card[data-idx="${teamFlippedIdx}"]`);
    if (c) teamFlipCard(c, false);
  }
  if (teamIsPaused()) { teamArm(1000); return; }
  /* Mesmo caminho do clique na seta ">": atualiza o índice ativo e
     deixa a transição CSS do coverflow deslizar os cards — sem recriar
     nenhum elemento, então a animação é idêntica à da seta. */
  teamGo(teamIdx + 1);
}
function teamResume(delay) { teamPausedUntil = Date.now() + (delay || 5000); teamArm(delay || 5000); }
function teamUnflip() {
  if (teamStage) $$(".cf-card", teamStage).forEach(c => c.classList.remove("flipped"));
  teamFlippedIdx = -1; teamClickFlip = false;
  teamHoverIdx = -1;
}
function teamGo(i) { teamUnflip(); teamResume(5000); renderTeam(i); }
/* Flip único, usado por clique e hover: virar pausa o avanço; desvirar
   retoma. O flip por clique é "sticky" (só outro clique desfaz); o flip
   por hover é transitório (o mouseleave desfaz, salvo se houver flip por
   clique no mesmo card). */
function teamFlipCard(card, flip, sticky) {
  if (!card) return;
  const idx = +card.dataset.idx;
  if (flip) {
    teamUnflip();
    card.classList.add("flipped");
    teamFlippedIdx = idx;
    teamClickFlip = !!sticky;
    teamHoverIdx = sticky ? -1 : idx;
  } else {
    card.classList.remove("flipped");
    if (teamFlippedIdx === idx) { teamFlippedIdx = -1; teamClickFlip = false; }
    if (teamHoverIdx === idx) teamHoverIdx = -1;
    if (teamFlippedIdx < 0) teamResume(5000);
  }
}
function buildTeamCards() {
  const sig = JSON.stringify(TEAM.map(m => [m.name, m.role, m.img || "", m.desc || ""]));
  if (sig === teamBuiltSig) return;
  teamBuiltSig = sig;
  /* Reconstruir NÃO zera a pausa nem perde o verso aberto: o índice do
     card virado (e se o flip foi por clique) sobrevive à reconstrução e
     o flip é reaplicado no card novo logo abaixo. */
  const flippedIdx = teamFlippedIdx, clickFlip = teamClickFlip;
  teamStage.innerHTML = TEAM.map((m, i) => {
    const desc = String(m.desc || "").trim();
    const back = desc ? linkifyHtml(desc) : escapeHtml(m.role || "");
    return `<article class="cf-card cf-flip" data-idx="${i}" role="button" aria-label="${escapeHtml(m.name)}">`
      + `<div class="cf-inner"><div class="cf-face cf-front">`
      + `<div class="cf-name">${escapeHtml(m.name)}</div>`
      + `<div class="cf-media">${teamCardMedia(m)}</div>`
      + (m.role ? `<div class="cf-title">${escapeHtml(m.role)}</div>` : "")
      + `</div><div class="cf-face cf-back">`
      + `<div class="cf-back-eyebrow">O que faz</div>`
      + `<div class="cf-back-name">${escapeHtml(m.name)}</div>`
      + `<div class="cf-back-desc">${back}</div>`
      + `<div class="cf-back-hint">Clique para voltar</div>`
      + `</div></div></article>`;
  }).join("");
  if (flippedIdx >= 0 && flippedIdx < TEAM.length) {
    const flippedCard = teamStage.querySelector(`.cf-card[data-idx="${flippedIdx}"]`);
    if (flippedCard) {
      flippedCard.classList.add("flipped");
      teamFlippedIdx = flippedIdx; teamClickFlip = clickFlip; teamHoverIdx = clickFlip ? -1 : flippedIdx;
    } else { teamFlippedIdx = -1; teamClickFlip = false; teamHoverIdx = -1; }
  }
  if (teamDots) teamDots.innerHTML = TEAM.map(() => `<button type="button" class="cf-dot" aria-label="Ir para o card"></button>`).join("");
  const hoverable = window.matchMedia("(hover:hover)").matches;
  $$(".cf-card", teamStage).forEach(card => {
    card.addEventListener("click", () => {
      const idx = +card.dataset.idx;
      if (idx !== teamIdx) { teamGo(idx); return; }
      /* Card virado por hover + clique = vira flip "sticky" (fica virado
         ao tirar o mouse, para ler a descrição). Card virado por clique
         + clique = desvira e retoma o avanço. Card na frente: vira o
         verso como flip "sticky". */
      if (teamFlippedIdx === idx) {
        if (teamClickFlip) teamFlipCard(card, false);
        else teamFlipCard(card, true, true);
      } else teamFlipCard(card, true, true);
    });
    if (hoverable) {
      card.addEventListener("mouseenter", () => {
        if (teamClickFlip) return;
        /* Flip por hover IMEDIATO (sem atraso): exatamente a mesma
           animação de virar do clique, só que sem clicar. Card lateral:
           vem para o centro E vira no mesmo hover. O flip é aplicado
           ANTES de centralizar, para o render preservar "flipped" no
           className — o card desliza para o centro já mostrando o verso,
           sem precisar de um 2º hover. */
        const idx = +card.dataset.idx;
        if (idx !== teamIdx) {
          teamSideMoveAt = Date.now();
          teamFlipCard(card, true, false);
          renderTeam(idx);
        } else if (!card.classList.contains("flipped")) {
          teamFlipCard(card, true, false);
        }
        teamHoverIdx = idx;
      });
      card.addEventListener("mouseleave", (e) => {
        if (teamClickFlip) return;
        const idx = +card.dataset.idx;
        /* O card deslizou para o centro e saiu de baixo do ponteiro:
           esse mouseleave é espúrio (o ponteiro não se moveu, o card
           é que se moveu). Ignora se o ponteiro ainda está dentro do
           palco dos cards — o flip só é desfeito ao sair do palco
           (o mouseleave do fluxo trata disso). */
        if (e.clientX !== undefined && teamStage) {
          const r = teamStage.getBoundingClientRect();
          if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return;
        }
        /* Cobre o deslize inteiro (550ms) + margem. */
        if (Date.now() - teamSideMoveAt < 700) return;
        if (teamHoverIdx === idx && card.classList.contains("flipped")) teamFlipCard(card, false);
      });
    }
  });
  $$(".cf-dot", teamDots).forEach((d, j) => d.addEventListener("click", () => teamGo(j)));
  const flow = $("#teamFlow");
  if (flow) flow.classList.toggle("cf-single", TEAM.length <= 1);
}
function initTeam() {
  if (!teamStage) return;
  buildTeamCards();
  if (teamIdx >= TEAM.length) teamIdx = 0;
  const prev = $("#teamPrev"), next = $("#teamNext");
  if (prev && !prev.dataset.bound) { prev.dataset.bound = "1"; prev.addEventListener("click", () => teamGo(teamIdx - 1)); }
  if (next && !next.dataset.bound) { next.dataset.bound = "1"; next.addEventListener("click", () => teamGo(teamIdx + 1)); }
  /* Mouse por cima do carrossel pausa o avanço; sair do carrossel
     desvira um flip por hover e retoma (o flip por clique não é
     desfeito aqui). A pausa é derivada no tick — aqui só é preciso
     desvirar e rearmar o relógio. */
  const flow = $("#teamFlow");
  if (flow && !flow.dataset.hoverbound) {
    flow.dataset.hoverbound = "1";
    flow.addEventListener("mouseleave", () => {
      if (!teamClickFlip && teamFlippedIdx >= 0) {
        const c = teamStage.querySelector(`.cf-card[data-idx="${teamFlippedIdx}"]`);
        if (c) teamFlipCard(c, false);
      } else if (teamFlippedIdx < 0) teamResume(5000);
    });
    /* Ponteiro saiu da janela: mesmo efeito do mouseleave do carrossel,
       para um flip por hover nunca ficar preso com o avanço parado. */
    document.addEventListener("mouseleave", () => {
      if (!teamClickFlip && teamFlippedIdx >= 0) {
        const c = teamStage.querySelector(`.cf-card[data-idx="${teamFlippedIdx}"]`);
        if (c) teamFlipCard(c, false);
      }
    });
  }
  if (!teamStage.dataset.keybound) {
    teamStage.dataset.keybound = "1";
    teamStage.addEventListener("keydown", e => {
      if (e.key === "ArrowLeft") teamGo(teamIdx - 1);
      if (e.key === "ArrowRight") teamGo(teamIdx + 1);
    });
    document.addEventListener("keydown", e => {
      if (TEAM.length <= 1) return;
      const r = teamStage.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      if (e.key === "ArrowLeft") teamGo(teamIdx - 1);
      if (e.key === "ArrowRight") teamGo(teamIdx + 1);
    });
    let tx = null;
    teamStage.addEventListener("touchstart", e => { tx = e.changedTouches[0].clientX; }, { passive: true });
    teamStage.addEventListener("touchend", e => {
      if (tx === null) return;
      const dx = e.changedTouches[0].clientX - tx; tx = null;
      if (Math.abs(dx) > 40) teamGo(teamIdx + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }
  renderTeam(teamIdx);
  if (TEAM.length > 1) teamArm(5000);
}

/* ---------- dungeons ---------- */
function renderDungeons() {
  const grid = $("#dungeonGrid");
  if (!grid || !DUNGEONS.length) return;
  grid.innerHTML = DUNGEONS.map(d => `
    <div class="dungeon-img reveal visible">${mediaHTML(d.img, "epic-img visible", d.name, true)}</div>
    <div class="dungeon-text reveal visible">
      <h3>${escapeHtml(d.name)}</h3>
      <p>${linkifyHtml(d.desc || "")}</p>
      ${d.desc2 ? `<p>${linkifyHtml(d.desc2)}</p>` : ""}
    </div>`).join("");
}

/* ---------- mapas ---------- */
const mapBgImg = $("#mapBgImg"), mapBgVideo = $("#mapBgVideo"), mapName = $("#mapName"), mapDesc = $("#mapDesc"), mapThumbs = $("#mapThumbs");
function setMapMedia(url) {
  if (!url) {
    if (mapBgVideo) { mapBgVideo.pause(); mapBgVideo.style.display = "none"; }
    if (mapBgImg) { mapBgImg.style.display = "none"; }
    return;
  }
  if (mediaKind(url) === "video" && mapBgVideo) {
    mapBgImg.style.display = "none";
    mapBgVideo.style.display = "";
    if (mapBgVideo.getAttribute("src") !== aolImg(normalizeMediaUrl(url))) mapBgVideo.src = aolImg(normalizeMediaUrl(url));
    mapBgVideo.play().catch(() => {});
  } else {
    if (mapBgVideo) { mapBgVideo.pause(); mapBgVideo.style.display = "none"; }
    mapBgImg.style.display = "";
    mapBgImg.src = aolImg(normalizeMediaUrl(url));
  }
}
function initMaps() {
  if (!mapBgImg || !mapThumbs) return;
  mapThumbs.innerHTML = "";
  MAPS.forEach((m, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.innerHTML = mediaHTML(m.img, "", m.name, true);
    b.addEventListener("click", () => {
      mapBgImg.classList.add("fading");
      setTimeout(() => { setMapMedia(m.img); if (mapName) mapName.textContent = m.name; if (mapDesc) mapDesc.innerHTML = linkifyHtml(m.desc || ""); mapBgImg.classList.remove("fading"); }, 250);
      $$("button", mapThumbs).forEach((x, j) => x.classList.toggle("active", j === i));
    });
    if (i === 0) b.classList.add("active");
    mapThumbs.appendChild(b);
  });
  if (MAPS.length) { setMapMedia(MAPS[0].img); if (mapName) mapName.textContent = MAPS[0].name; if (mapDesc) mapDesc.innerHTML = linkifyHtml(MAPS[0].desc || ""); }
}

/* ---------- download ---------- */
/* Atributo download no botão de cada card: o clique baixa o arquivo em vez
   de navegar. Só vale para link de arquivo real — "#" e caminhos de página
   (o placeholder atual "#download") não ganham o atributo, pois não há
   arquivo para baixar; quando o admin cadastrar o link do arquivo, o nome
   do arquivo vem da URL. */
function downloadAttr(link) {
  const href = String(link || "");
  if (!href || href.startsWith("#") || href === "/download") return "";
  const file = href.split("/").pop().split(/[?#]/)[0];
  return file && file.includes(".") ? ` download="${escapeHtml(file)}"` : " download";
}
/* Wallpaper/posições/toggle do Download (painel, arrastar na prévia):
   wallpaper troca a imagem de .dl-bg e wallpaper_position é o foco
   (object-position %); layout.texts/cards são offsets em vw (clamp)
   aplicados via variáveis CSS; show_card_backgrounds=false tira só o
   fundo/moldura dos cards. Sem config, visual padrão intacto. */
function applyDownloadLayout(d) {
  const sec = $("#download");
  if (!sec || !d) return;
  const num = (v, fb) => { const n = parseFloat(v); return Number.isFinite(n) ? n : fb; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const img = sec.querySelector(".dl-bg img");
  if (img) {
    const wp = String(d.wallpaper || "").trim();
    const src = wp ? aolImg(wp) : "/assets/media/download-fundo-desktop.webp";
    const mob = sec.querySelector("#dlBgMobile");
    if (mob) mob.srcset = wp ? src : "/assets/media/download-fundo-mobile.webp";
    if (img.getAttribute("src") !== src) img.src = src;
    const pos = d.wallpaper_position || {};
    img.style.objectPosition = `${clamp(num(pos.x, 50), 0, 100)}% ${clamp(num(pos.y, 50), 0, 100)}%`;
  }
  const lay = d.layout || {};
  const setVars = (prefix, o) => {
    sec.style.setProperty(`--dl-${prefix}-x`, clamp(num(o && o.x, 0), -15, 15));
    sec.style.setProperty(`--dl-${prefix}-y`, clamp(num(o && o.y, 0), -12, 12));
  };
  setVars("texts", lay.texts);
  setVars("cards", lay.cards);
  (Array.isArray(lay.buttons) ? lay.buttons : []).forEach((b, i) => setVars(`btn${i}`, b));
  (Array.isArray(lay.buttons) ? lay.buttons : []).forEach((b, i) => sec.style.setProperty(`--dl-btn${i}-s`, clamp(num(b && b.s, 100), 50, 150) / 100));
  sec.classList.toggle("dl-no-card-bg", d.show_card_backgrounds === false);
}

const DL_ICONS = [
  '<img src="/assets/media/icone-computador.webp" alt="" aria-hidden="true" loading="lazy">',
  '<img src="/assets/media/icone-android.webp" alt="" aria-hidden="true" loading="lazy">'
];
function renderDownloads() {
  const grid = $("#downloadGrid");
  if (!grid) return;
  const DL_DEFAULTS = [
    { title: "Versão Para Computador", img: "/assets/media/download-fundo-desktop.webp" },
    { title: "Versão Para Android", img: "/assets/media/download-fundo-mobile.webp" }
  ];
  grid.innerHTML = DOWNLOADS.map((c, i) => `
    <article class="dl-card reveal visible">
      ${mediaHTML(c.img || (DL_DEFAULTS[i] && DL_DEFAULTS[i].img) || "", "", c.title || (DL_DEFAULTS[i] && DL_DEFAULTS[i].title) || "", true)}
      <div class="dl-body"><span class="dl-icon" aria-hidden="true">${DL_ICONS[i] || DL_ICONS[0]}</span><div class="dl-text">${`<h3>${escapeHtml(String(c.title||"").trim() || (DL_DEFAULTS[i] && DL_DEFAULTS[i].title) || "")}</h3>`}${c.desc ? `<p>${escapeHtml(c.desc)}</p>` : ""}${String(c.btn_link || "").trim() && !String(c.btn_link).includes("alpha-download-2026-12-19") ? `<a class="btn btn-gold dl-btn-pos" style="--dl-btn-x:var(--dl-btn${i}-x,0);--dl-btn-y:var(--dl-btn${i}-y,0);--dl-btn-s:var(--dl-btn${i}-s,1)" href="${escapeHtml(c.btn_link)}"${downloadAttr(c.btn_link)}>${escapeHtml(String(c.btn_label || "Baixar").trim() || "Baixar")}</a>` : `<span class="btn btn-gold dl-btn-pos" aria-disabled="true" style="--dl-btn-x:var(--dl-btn${i}-x,0);--dl-btn-y:var(--dl-btn${i}-y,0);--dl-btn-s:var(--dl-btn${i}-s,1);opacity:.65;pointer-events:none">${escapeHtml(String(c.btn_label || "Em breve").trim() || "Em breve")}</span>`}</div></div>
    </article>`).join("");
}

/* ---------- FAQ (abre uma, fecha a outra) ---------- */
function initFaq() {
  const faqGrid = $("#faqGrid");
  if (!faqGrid) return;
  faqGrid.innerHTML = "";
  FAQ.forEach(f => {
    const card = document.createElement("article"); card.className = "faq-card reveal visible";
    card.innerHTML = `<button type="button"><span>${escapeHtml(f.q)}</span><span aria-hidden="true">+</span></button><div class="answer"><p>${linkifyHtml(f.a)}</p></div>`;
    card.querySelector("button").addEventListener("click", () => {
      /* Igual ao espaço: abre só esta e fecha qualquer outra aberta. */
      const wasOpen = card.classList.contains("open");
      $$(".faq-card.open", faqGrid).forEach(c => {
        c.classList.remove("open");
        const a = c.querySelector(".answer"); if (a) a.style.maxHeight = "0px";
      });
      if (!wasOpen) {
        card.classList.add("open");
        const ans = card.querySelector(".answer");
        if (ans) ans.style.maxHeight = ans.scrollHeight + "px";
      }
    });
    faqGrid.appendChild(card);
  });
}

/* Estilo editável de uma seção (painel admin, aba "Seções"):
   data.section_style = { background_color (o miolo), background_image,
   text_color, gradient_top_enabled/color/height (gradiente de CIMA),
   gradient_bottom_enabled/color/height (gradiente de BAIXO),
   background_size, background_position }.
   Sem personalização, vale o padrão do CSS: topo mescla a cor da seção
   acima (--prev, atualizado por refreshSectionBlends quando a ordem
   muda na aba "Ordem Site") nos primeiros 150px (90px em .blend-short)
   e a base é sólida. Campo ausente LIMPA o estilo inline (volta ao
   padrão), para "Remover estilo" valer sem recarregar.
   Legado: gradient_enabled + gradient_color1/color2 (gradiente de tela
   cheia antigo) continua renderizando igual e tem prioridade; o novo
   editor só o substitui quando o dono liga o gradiente de cima/baixo.
   Com imagem de fundo, o gradiente vai POR CIMA da imagem (primeira
   camada), como sempre foi. As páginas (evento, notícia, youtuber...)
   usam o mesmo helper via window.aolApplySectionStyle. */
/* Cor de fundo padrão (miolo) de cada bloco ordenável — espelho do CSS,
   para o blend de cima acompanhar a vizinha mesmo sem estilo salvo. */
const SECTION_DEFAULT_BG = {
  hero: "#0d0a08", download: "#000000",
  classes: "#e7dec6", dungeons: "#f2eee3", equipe: "#e7dec6",
  mapas: "#173f3a", faq: "#f2eee3", novidades: "#f2eee3",
  dev: "#f2eee3", eventos: "#f2eee3", youtubers: "#f2eee3",
  apoiadores: "#f2eee3", suporte: "#f2eee3",
};
const sectionStyleData = new WeakMap();
function sectionEffectiveBg(el) {
  const st = sectionStyleData.get(el) || {};
  if (st.background_color) return String(st.background_color).trim();
  const id = el.dataset && el.dataset.orderSection;
  if (id && SECTION_DEFAULT_BG[id]) return SECTION_DEFAULT_BG[id];
  try {
    const v = getComputedStyle(el).getPropertyValue("--bg").trim();
    if (v && !v.startsWith("var(")) return v;
  } catch (e) { /* sem computed: cai no pergaminho */ }
  return "#f2eee3";
}
/* Atualiza o --prev (cor do gradiente de cima padrão) de cada seção
   com blend para a cor de fundo da seção imediatamente acima na ordem
   atual da página. Seção sem blend no HTML (download, dev, suporte,
   hero, ticker) não ganha blend novo; topo personalizado no painel
   (--grad-top inline) não é tocado. */
function refreshSectionBlends() {
  const els = $$("[data-order-section]");
  els.forEach((el, i) => {
    if (el.dataset.blendTop === undefined) {
      el.dataset.blendTop = el.style.getPropertyValue("--prev") ? "1" : "";
    }
    if (el.dataset.blendTop && i > 0) {
      el.style.setProperty("--prev", sectionEffectiveBg(els[i - 1]));
    }
    /* O topo padrão do gradiente sobre a imagem acompanha a vizinha. */
    syncSectionOverlay(el);
  });
}
/* Gradiente sobre a camada de imagem interna (Download/Mapas): o
   background da seção fica atrás de .dl-bg/.map-bg, então sem isto o
   gradiente de baixo (e o de cima personalizado) some atrás da imagem.
   O pseudo-elemento .section::after (css/style.css) pinta por cima da
   imagem e atrás do conteúdo (.wrap z-index 2). */
const sectionOverlayData = new WeakMap();
function syncSectionOverlay(el) {
  const o = sectionOverlayData.get(el);
  if (!o || !o.hasImageLayer) {
    el.style.removeProperty("--grad-top-overlay");
    el.style.removeProperty("--grad-bottom-overlay");
    el.style.removeProperty("--grad-overlay-top-h");
    el.style.removeProperty("--grad-overlay-bottom-h");
    return;
  }
  const top = o.topMode === "custom" ? o.topColor
    : o.topMode === "prev" ? (el.style.getPropertyValue("--prev").trim() || null)
    : null;
  if (top) {
    el.style.setProperty("--grad-top-overlay", top);
    el.style.setProperty("--grad-overlay-top-h", gradientHeightPx(o.topH, 150) + "px");
  } else {
    el.style.removeProperty("--grad-top-overlay");
    el.style.removeProperty("--grad-overlay-top-h");
  }
  if (o.bottomColor) {
    el.style.setProperty("--grad-bottom-overlay", o.bottomColor);
    el.style.setProperty("--grad-overlay-bottom-h", gradientHeightPx(o.bottomH, 150) + "px");
  } else {
    el.style.removeProperty("--grad-bottom-overlay");
    el.style.removeProperty("--grad-overlay-bottom-h");
  }
}
function gradientHeightPx(v, fallback) {
  const n = parseInt(String(v == null ? "" : v).replace(/px$/i, ""), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(600, Math.max(0, n));
}
/* Monta o linear-gradient topo -> miolo -> base. top/bottom null =
   desligado (usa a cor do miolo, sem mescla visível). */
function sectionGradientCSS(bg, top, topH, bottom, bottomH) {
  const t = top || bg, b = bottom || bg;
  const th = top ? gradientHeightPx(topH, 150) : 0;
  const bh = bottom ? gradientHeightPx(bottomH, 150) : 0;
  return `linear-gradient(180deg, ${t} 0, ${bg} ${th}px, ${bg} calc(100% - ${bh}px), ${b} 100%)`;
}
/* Gradiente POR CIMA da imagem de fundo: transparente no miolo (a
   imagem aparece), mesclando só nas bordas. Cor com opacidade <100%
   (rgba) deixa a imagem transparecer também na mescla. top/bottom
   null = aquele lado desligado (transparente). */
function sectionOverlayGradientCSS(top, topH, bottom, bottomH) {
  const th = top ? gradientHeightPx(topH, 150) : 0;
  const bh = bottom ? gradientHeightPx(bottomH, 150) : 0;
  return `linear-gradient(180deg, ${top || "transparent"} 0, transparent ${th}px, transparent calc(100% - ${bh}px), ${bottom || "transparent"} 100%)`;
}
function legacyGradientCSS(st) {
  if (!st.gradient_enabled || !st.gradient_color1 || !st.gradient_color2) return "";
  const c1 = String(st.gradient_color1).trim(), c2 = String(st.gradient_color2).trim();
  if (!c1 || !c2) return "";
  if (st.gradient_type === "radial") return `radial-gradient(circle, ${c1}, ${c2})`;
  const angle = String(st.gradient_angle || "180deg").trim() || "180deg";
  return `linear-gradient(${angle}, ${c1}, ${c2})`;
}
function applySectionStyle(el, data, opts) {
  if (!el || !data || typeof data !== "object") return;
  opts = opts || {};
  const st = (data.section_style && typeof data.section_style === "object") ? data.section_style : {};
  sectionStyleData.set(el, st);
  const bg = st.background_color ? String(st.background_color).trim() : "";
  const isSection = !!(el.classList && el.classList.contains("section"));
  const isHero = !!(el.classList && el.classList.contains("hero"));
  /* Miolo: --bg alimenta o gradiente do CSS das seções; backgroundColor
     cobre elementos que não são .section (hero, menu, rodapé, bolinha).
     Sem cor personalizada, limpa o inline e volta o padrão do CSS. */
  if (bg) el.style.setProperty("--bg", bg); else el.style.removeProperty("--bg");
  el.style.backgroundColor = bg;
  el.style.color = st.text_color || "";
  ["--footer-text", "--footer-heading", "--menu-text", "--hero-text", "--hero-text-soft", "--server-text"]
    .forEach(v => { if (v !== opts.textVar && v !== opts.headingTextVar) el.style.removeProperty(v); });
  if (opts.textVar) {
    if (st.text_color) el.style.setProperty(opts.textVar, String(st.text_color).trim());
    else el.style.removeProperty(opts.textVar);
  }
  if (opts.headingTextVar) {
    if (st.text_color) el.style.setProperty(opts.headingTextVar, String(st.text_color).trim());
    else el.style.removeProperty(opts.headingTextVar);
  }
  const legacy = legacyGradientCSS(st);
  const topOn = st.gradient_top_enabled === true;
  const topOff = st.gradient_top_enabled === false;
  const bottomOn = st.gradient_bottom_enabled === true && !!String(st.gradient_bottom_color || "").trim();
  const bottomOff = st.gradient_bottom_enabled === false;
  /* Variáveis do gradiente (caminho sem imagem nas seções: o CSS monta
     sozinho e o topo padrão acompanha a vizinha via --prev). */
  if (topOn) {
    /* Sem cor: topo continua acompanhando a vizinha (--prev), só a
       altura muda. */
    if (String(st.gradient_top_color || "").trim()) el.style.setProperty("--grad-top", String(st.gradient_top_color).trim());
    else el.style.removeProperty("--grad-top");
    el.style.setProperty("--grad-top-h", gradientHeightPx(st.gradient_top_height, el.classList && el.classList.contains("blend-short") ? 90 : 150) + "px");
  } else if (topOff) {
    el.style.setProperty("--grad-top", "var(--bg)");
    el.style.removeProperty("--grad-top-h");
  } else {
    el.style.removeProperty("--grad-top");
    el.style.removeProperty("--grad-top-h");
  }
  if (bottomOn) {
    el.style.setProperty("--grad-bottom", String(st.gradient_bottom_color).trim());
    el.style.setProperty("--grad-bottom-h", gradientHeightPx(st.gradient_bottom_height, 150) + "px");
  } else {
    el.style.removeProperty("--grad-bottom");
    el.style.removeProperty("--grad-bottom-h");
  }
  /* Topo efetivo: personalizado, padrão acompanhando a vizinha
     (--prev) onde a seção tem blend, ou desligado. Fora das seções
     (rodapé/menu/hero/bolinha) não há vizinha: topo ligado sem cor
     não inventa mescla nenhuma. */
  if (el.dataset && el.dataset.blendTop === undefined) {
    el.dataset.blendTop = el.style.getPropertyValue("--prev") ? "1" : "";
  }
  const topColor = String(st.gradient_top_color || "").trim();
  const hasPrev = !!(el.style.getPropertyValue("--prev").trim());
  const topMode = legacy || topOff ? null
    : topColor ? "custom"
    : (el.dataset && el.dataset.blendTop) || (topOn && hasPrev) ? "prev"
    : null;
  const topH = topOn ? st.gradient_top_height
    : (el.classList && el.classList.contains("blend-short") ? 90 : 150);
  const bottomColor = !legacy && bottomOn ? String(st.gradient_bottom_color).trim() : null;
  /* Camada de imagem interna (Download/Mapas) cobre o background da
     seção: o gradiente vai no pseudo-elemento, por cima da imagem e
     atrás do conteúdo. Sem camada interna, o background já resolve. */
  const hasImageLayer = !!(el.querySelector && el.querySelector(".dl-bg, .map-bg"));
  sectionOverlayData.set(el, {
    hasImageLayer, topMode, topColor, topH,
    bottomColor, bottomH: st.gradient_bottom_height,
  });
  syncSectionOverlay(el);
  const effBg = bg || opts.defaultBg || sectionEffectiveBg(el);
  const top = topMode === "custom" ? topColor
    : topMode === "prev" ? (el.style.getPropertyValue("--prev").trim() || effBg)
    : null;
  if (isHero) {
    /* Hero: a imagem/vídeo vive em .hero-bg (filho absoluto), então o
       background do próprio hero ficaria atrás dela. A imagem escolhida
       no painel vai numa camada própria (::before, sobre o .hero-bg) e
       o gradiente no ::after, por cima da imagem e atrás do conteúdo
       (.hero-content/.hero-nav têm z-index 3). Sem personalização, as
       variáveis somem e o hero fica idêntico ao padrão. */
    if (st.background_image) {
      el.style.setProperty("--hero-style-image", `url(${aolImg(st.background_image)})`);
      el.style.setProperty("--hero-style-size", st.background_size || "cover");
      el.style.setProperty("--hero-style-position", st.background_position || "center");
    } else {
      el.style.removeProperty("--hero-style-image");
      el.style.removeProperty("--hero-style-size");
      el.style.removeProperty("--hero-style-position");
    }
    const heroGradient = legacy || (top || bottomColor)
      ? (legacy || sectionOverlayGradientCSS(top, topH, bottomColor, st.gradient_bottom_height))
      : "";
    if (heroGradient) el.style.setProperty("--hero-style-gradient", heroGradient);
    else el.style.removeProperty("--hero-style-gradient");
    el.style.backgroundImage = "";
    el.style.backgroundSize = "";
    el.style.backgroundPosition = "";
    refreshSectionBlends();
    return;
  }
  const layers = [];
  if (legacy) layers.push(legacy);
  else if (st.background_image) {
    /* Imagem de fundo escolhida no painel: gradiente como primeira
       camada (por cima da imagem), transparente no miolo para a
       imagem aparecer; só as bordas mesclam. Vale para seções e
       também para rodapé/menu/bolinha. */
    layers.push(sectionOverlayGradientCSS(top, topH, bottomColor, st.gradient_bottom_height));
  } else if (!isSection && (top || bottomColor)) {
    /* Fora das seções o CSS não monta o gradiente sozinho (rodapé,
       menu e bolinha têm fundo sólido/vidro no CSS): monta aqui a
       camada topo -> miolo -> base. Sem gradiente personalizado,
       nenhuma camada entra e o visual padrão fica intacto. */
    layers.push(sectionGradientCSS(effBg, top, topH, bottomColor, st.gradient_bottom_height));
  }
  if (st.background_image) layers.push(`url(${aolImg(st.background_image)})`);
  if (layers.length) {
    el.style.backgroundImage = layers.join(", ");
    if (layers.length > 1) {
      el.style.backgroundSize = `cover, ${st.background_size || "cover"}`;
      el.style.backgroundPosition = `center, ${st.background_position || "center"}`;
    } else if (st.background_image) {
      el.style.backgroundSize = st.background_size || "";
      el.style.backgroundPosition = st.background_position || "";
    } else {
      el.style.backgroundSize = "";
      el.style.backgroundPosition = "";
    }
  } else {
    el.style.backgroundImage = "";
    el.style.backgroundSize = "";
    el.style.backgroundPosition = "";
  }
  /* A cor desta seção pode ser o topo padrão da vizinha de baixo. */
  refreshSectionBlends();
}
window.aolApplySectionStyle = applySectionStyle;
window.aolRefreshSectionBlends = refreshSectionBlends;
/* ---------- textos das seções / rodapé / cookies ---------- */
function setText(id, value) { const el = document.getElementById(id); if (el && value != null) el.textContent = value; }
/* Eyebrow apagado no painel (string vazia/só espaços) = oculto no site;
   undefined (chave ausente no banco) mantém o texto padrão do HTML. */
function setEyebrow(id, value) { const el = document.getElementById(id); if (!el || value === undefined) return; el.textContent = String(value || "").trim(); el.hidden = !el.textContent; el.style.display = el.hidden ? "none" : ""; }
/* Campo apagado no painel (vazio) = elemento some, sem fallback;
   undefined (nunca salvo) mantém o padrão do HTML. */
function setTextOrHide(id, value) { const el = document.getElementById(id); if (!el || value === undefined) return; el.textContent = String(value || ""); el.hidden = !String(value || "").trim(); el.style.display = el.hidden ? "none" : ""; }
function applySectionTexts() {
  const t = SECTION_TEXTS;
  setEyebrow("classesEyebrow", t.classes.eyebrow); setText("classesHeading", t.classes.heading);
  setText("classesIntro", t.classes.intro);
  setEyebrow("dungeonsEyebrow", t.dungeons.eyebrow); setText("dungeonsHeading", t.dungeons.heading);
  setEyebrow("equipeEyebrow", t.equipe.eyebrow); setText("equipeHeading", t.equipe.heading);
  setText("equipeIntro", t.equipe.intro);
  setEyebrow("mapasEyebrow", t.mapas.eyebrow); setText("mapasHeading", /^mapas$/i.test(String(t.mapas.heading||"").trim()) ? "Mapas & Dungeons" : t.mapas.heading);
  setEyebrow("dlEyebrow", t.download.eyebrow); setText("dlHeading", t.download.heading);
  if (t.conta) {
    setEyebrow("contaEyebrow", t.conta.eyebrow); setTextOrHide("contaHeading", t.conta.heading);
    setTextOrHide("contaIntro", t.conta.intro); setTextOrHide("contaNote", t.conta.note);
    const contaGold = document.querySelector("#conta .conta-head .gold-line"); if (contaGold) contaGold.style.display = (t.conta.eyebrow !== undefined && t.conta.heading !== undefined && t.conta.intro !== undefined && !String(t.conta.eyebrow || "").trim() && !String(t.conta.heading || "").trim() && !String(t.conta.intro || "").trim()) ? "none" : "";
    const contaRecover = document.getElementById("contaRecover");
    if (contaRecover && t.conta.recover_label !== undefined) {
      const rlbl = document.getElementById("contaRecoverLabel");
      if (rlbl) rlbl.textContent = String(t.conta.recover_label || "");
      contaRecover.hidden = !String(t.conta.recover_label || "").trim(); contaRecover.style.display = contaRecover.hidden ? "none" : "";
    }
    /* Página /conta (visual): hero, cor da seção e boas-vindas
       editáveis no painel (conta.pagina). Não toca no formulário. */
    const pg = t.conta.pagina;
    if (pg) {
      const heroImg = document.getElementById("contaHeroImg");
      if (heroImg && pg.hero_image !== undefined) {
        if (String(pg.hero_image || "").trim()) { heroImg.removeAttribute("srcset"); heroImg.src = aolImg(String(pg.hero_image).trim()); }
        else { heroImg.src = "/assets/media/conta-hero-pagina.webp"; heroImg.srcset = "/assets/media/conta-hero-pagina-mobile.webp 1080w, /assets/media/conta-hero-pagina.webp 1920w"; }
      }
      const sec = document.getElementById("conta");
      if (sec && pg.section_color !== undefined) {
        if (String(pg.section_color || "").trim()) sec.style.setProperty("--conta-section-color", String(pg.section_color).trim());
        else sec.style.removeProperty("--conta-section-color");
      }
      setTextOrHide("contaWelcomeTitle", pg.welcome_title);
      const wt = document.getElementById("contaWelcomeText");
      if (wt && pg.welcome_text !== undefined) {
        const raw = String(pg.welcome_text || "");
        wt.hidden = !raw.trim();
        if (raw.trim()) wt.innerHTML = raw.split(/\n\s*\n/).map(p => "<p>" + p.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/\n/g,"<br>") + "</p>").join("");
      }
      const help = document.getElementById("contaHelpBtn");
      if (help && pg.help_label !== undefined) { help.textContent = String(pg.help_label || ""); help.hidden = !String(pg.help_label || "").trim(); help.style.display = help.hidden ? "none" : ""; }
    }
    const gr = t.conta.gerenciar;
    if (gr) { setTextOrHide("gerenciarTitle", gr.title); setTextOrHide("gerenciarIntro", gr.intro); }
    const contaManageCard = document.getElementById("contaManageCard");
    if (contaManageCard && t.conta.manage_label !== undefined) {
      const mlbl = document.getElementById("contaManageLabel"); if (mlbl) mlbl.textContent = String(t.conta.manage_label || "");
      const mttl = document.getElementById("contaManageTitle"); if (mttl) mttl.textContent = String(t.conta.manage_label || "");
      contaManageCard.hidden = !String(t.conta.manage_label || "").trim(); contaManageCard.style.display = contaManageCard.hidden ? "none" : "";
    }
    const contaBtn = document.getElementById("contaBtn");
    if (contaBtn && t.conta.button_label !== undefined) {
      const lbl = document.getElementById("contaBtnLabel");
      if (lbl) lbl.textContent = String(t.conta.button_label || "");
      contaBtn.hidden = !String(t.conta.button_label || "").trim(); contaBtn.style.display = contaBtn.hidden ? "none" : "";
    }
  }
  setEyebrow("faqEyebrow", t.faq.eyebrow); setText("faqHeading", t.faq.heading);
  setText("faqIntro", t.faq.intro);
  setEyebrow("novEyebrow", t.novidades.eyebrow); setText("novHeading", t.novidades.heading);
  setText("novIntro", t.novidades.intro);
  setText("footAbout", FOOTER.about); setText("footTagline", FOOTER.tagline);
  setText("footNote", FOOTER.note); setText("footCopyright", FOOTER.copyright); setText("footContact", FOOTER.contact);
  setText("cookieTitle", COOKIE_TEXT.title); setText("cookieText", COOKIE_TEXT.text);
  $$(".discord-ico").forEach(a => { a.href = LINKS.discord; });
  /* Sociais do topo GECO: YouTube/Instagram só aparecem com link
     real salvo no painel (Links principais); sem link, o YouTube
     leva à página de Youtubers e o Instagram fica oculto. */
  $$('[data-social="youtube"]').forEach(a => {
    if (LINKS.youtube) { a.href = LINKS.youtube; a.target = "_blank"; a.rel = "noopener"; }
    else { a.href = "/youtubers"; a.removeAttribute("target"); }
  });
  $$('[data-social="instagram"]').forEach(a => {
    if (LINKS.instagram) { a.href = LINKS.instagram; a.hidden = false; }
    else a.hidden = true;
  });
  $$('a[href="https://wiki.adventureofliberty.com"]').forEach(a => { a.href = LINKS.wiki; });
  const footQuick = $("#footQuickLinks");
  if (footQuick && MENU) {
    /* Acesso rápido = todas as páginas, uma vez cada. Só entram itens-folha
       (sem filhos): cabeçalhos de grupo (Conteúdos, O Jogo, Comunidade,
       Usuário) não são páginas e repetiriam o destino de um filho
       (Conteúdos->Novidades, Usuário->Criar Conta). Dedupe por href. */
    const seen = new Set(); const flat = [];
    const walk = items => (items || []).forEach(it => {
      if (it.children && it.children.length) { walk(it.children); return; }
      const href = sectionHref(it.href || "#");
      const key = href.replace(/\/$/, "") || "/";
      if (!it.label || href === "#" || seen.has(key)) return;
      seen.add(key); flat.push(it);
    });
    walk(MENU.items);
    footQuick.innerHTML = flat.map(it => {
      const target = it.target === "_blank" ? ` target="_blank" rel="noopener"` : "";
      return `<li><a href="${escapeHtml(sectionHref(it.href))}"${target}>${escapeHtml(it.label)}</a></li>`;
    }).join("");
  }
  const footCommunity = $("#footCommunityLinks");
  if (footCommunity) {
    /* Youtubers/Apoiadores já estão no Acesso rápido: aqui só o Discord,
       para nenhuma página se repetir no rodapé. */
    footCommunity.innerHTML =
      `<li><a href="${escapeHtml(LINKS.discord)}" target="_blank" rel="noopener">Discord</a></li>`;
  }
}

/* ---------- novidades (do Supabase, com fallback local) ---------- */
const newsList = $("#newsList");
/* ---------- mídia: links compartilhados, código embed ou upload direto ----------
   O painel aceita colar o link de compartilhamento (YouTube, Vimeo, Drive,
   Giphy) ou o código <iframe> de incorporação, e também enviar o arquivo
   direto para o Storage. Estas funções normalizam tudo para o formato que
   o site sabe exibir; as páginas de notícia/evento/post usam as mesmas
   funções globais (window.aolVideoHTML / window.aolGifURL). */
function extractIframeSrc(raw) {
  const m = String(raw || "").match(/<iframe[^>]*\ssrc=["']([^"']+)["']/i);
  return m ? m[1] : null;
}
function youtubeId(url) {
  const src = extractIframeSrc(url) || String(url || "");
  const m = src.match(/(?:youtube\.com\/(?:watch\?[^#]*?v=|embed\/|shorts\/|live\/)|music\.youtube\.com\/watch\?[^#]*?v=|youtu\.be\/)([\w-]{6,})/)
    || src.match(/youtube\.com\/attribution_link\?[^#]*?v%3D([\w-]{6,})/)
    || src.match(/youtube\.com\/attribution_link\?[^#]*?u=(?:%2F|\/)watch\?v=([\w-]{6,})/);
  return m ? m[1] : null;
}
function vimeoId(url) {
  const src = extractIframeSrc(url) || String(url || "");
  const m = src.match(/vimeo\.com\/(?:video\/|channels\/[^\/]+\/|groups\/[^\/]+\/videos\/)?(\d{6,})/);
  return m ? m[1] : null;
}
function drivePreviewUrl(url) {
  const m = String(url || "").match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  return m ? `https://drive.google.com/file/d/${m[1]}/preview` : null;
}
/* Link de página do Giphy (giphy.com/gifs/...) vira a URL direta do gif. */
function gifUrl(url) {
  const u = String(url || "").trim();
  const m = u.match(/giphy\.com\/gifs\/(?:[^\/?#]*-)?([a-zA-Z0-9]+)\/?(?:[?#]|$)/);
  if (m) return `https://media.giphy.com/media/${m[1]}/giphy.gif`;
  return u;
}
/* Tipo de mídia pela extensão ou pelo endereço: imagem, gif, vídeo
   (.mp4/.webm/.mov) ou áudio (.mp3/.wav/.ogg/.m4a). Um campo de mídia aceita
   qualquer um deles — o site escolhe a tag certa (<img>, <video> ou
   <audio>) em vez de tratar tudo como imagem, que era o que fazia gif,
   mp4 e wav não aparecerem nas páginas. */
function mediaKind(url) {
  const raw = String(url || "");
  const u = raw.trim().toLowerCase().split(/[?#]/)[0];
  if (/\.(mp4|webm|mov|mkv|avi)$/.test(u)) return "video";
  if (/\.(mp3|wav|ogg|oga|m4a|flac)$/.test(u)) return "audio";
  if (/\.gif$/.test(u) || /giphy\.com\/gifs\//.test(raw)) return "gif";
  if (youtubeId(raw) || vimeoId(raw) || drivePreviewUrl(raw)) return "video";
  return "image";
}
/* Normaliza um link colado da internet para a URL direta da mídia: página
   do Giphy vira media.giphy.com; link de arquivo do Google Drive vira
   download direto (funciona em <img> e <video>); o resto passa como está. */
function normalizeMediaUrl(url) {
  const u = String(url || "").trim();
  if (!u) return u;
  const g = gifUrl(u);
  if (g !== u) return g;
  const dm = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  if (dm) return `https://drive.google.com/uc?export=download&id=${dm[1]}`;
  return u;
}
/* HTML da mídia conforme o tipo. `decorative` = sem controles, tocando em
   loop e sem som (fundo de hero, mapa, arte de classe, capa de notícia). */
function mediaHTML(url, cls, alt, decorative) {
  const raw = String(url || "").trim();
  if (!raw) return "";
  const kind = mediaKind(raw);
  const src = escapeHtml(aolImg(normalizeMediaUrl(raw)));
  const c = cls ? ` class="${cls}"` : "";
  const a = alt ? ` alt="${escapeHtml(alt)}"` : ` alt=""`;
  if (kind === "video") {
    return decorative
      ? `<video${c} src="${src}" autoplay muted loop playsinline preload="metadata"${a}></video>`
      : `<video${c} src="${src}" controls preload="metadata"${a}></video>`;
  }
  if (kind === "audio") return `<audio${c} src="${src}" controls preload="metadata"></audio>`;
  return `<img${c} src="${src}"${a} loading="lazy" decoding="async">`;
}
window.aolMediaHTML = mediaHTML;
window.aolMediaKind = mediaKind;
window.aolNormalizeMediaURL = normalizeMediaUrl;
const ALLOWED_EMBED_HOSTS = /^(https:\/\/)?(www\.youtube\.com|www\.youtube-nocookie\.com|player\.vimeo\.com|drive\.google\.com)\//;
function videoHTML(url) {
  const raw = String(url || "").trim();
  if (!raw) return "";
  if (mediaKind(raw) === "audio") return `<audio class="news-block-audio" src="${escapeHtml(aolImg(normalizeMediaUrl(raw)))}" controls preload="metadata"></audio>`;
  const yt = youtubeId(raw);
  if (yt) return `<div class="news-block-video"><iframe src="https://www.youtube.com/embed/${yt}" title="Vídeo" frameborder="0" allowfullscreen loading="lazy"></iframe></div>`;
  const vm = vimeoId(raw);
  if (vm) return `<div class="news-block-video"><iframe src="https://player.vimeo.com/video/${vm}" title="Vídeo" frameborder="0" allowfullscreen loading="lazy"></iframe></div>`;
  const drive = drivePreviewUrl(raw);
  if (drive) return `<div class="news-block-video"><iframe src="${escapeHtml(drive)}" title="Vídeo" frameborder="0" allowfullscreen loading="lazy"></iframe></div>`;
  const src = extractIframeSrc(raw);
  if (src && ALLOWED_EMBED_HOSTS.test(src)) return `<div class="news-block-video"><iframe src="${escapeHtml(src)}" title="Vídeo" frameborder="0" allowfullscreen loading="lazy"></iframe></div>`;
  return `<video class="news-block-video" src="${escapeHtml(aolImg(normalizeMediaUrl(raw)))}" controls preload="metadata"></video>`;
}
window.aolVideoHTML = videoHTML;
window.aolGifURL = gifUrl;
function blockHTML(b) {
  const content = String(b.content || "");
  if (b.type === "title") {
    return `<h4 class="news-block-title">${linkifyHtml(content)}</h4>`;
  }
  if (b.type === "image" || b.type === "gif") {
    return mediaHTML(b.type === "gif" ? gifUrl(content) : content, "news-block-img", "");
  }
  if (b.type === "video") {
    return videoHTML(content);
  }
  return `<p>${linkifyHtml(content)}</p>`;
}
function newsBlocks(full) {
  const text = String(full || "");
  try {
    const parsed = JSON.parse(text);
    if (parsed && Array.isArray(parsed.blocks) && parsed.blocks.length) return parsed.blocks;
  } catch (e) { /* texto simples */ }
  return text.split("\n").filter(p => p.trim()).map(p => ({ type: "text", content: p }));
}
/* Cada notícia abre a sua própria página (/novidades/<slug>).
   Página Novidades: busca com filtros dentro da barra (esquerda,
   dropdown) e numeração de páginas no lugar dos filtros soltos —
   5 por página, URL /novidades/?page=1|2|3 (aceita ?pagina= antigo,
   ?q=/?busca= e ?filtro=). Slugs/compartilhar intactos. */
const NEWS_PER_PAGE = 5;
const newsState = { list: [], page: 1, q: "", filter: "todas" };
function newsParams() {
  const u = new URLSearchParams(location.search);
  newsState.page = Math.max(1, parseInt(u.get("page") || u.get("pagina") || "1", 10) || 1);
  newsState.q = u.get("q") || u.get("busca") || "";
  const f = (u.get("filtro") || u.get("filter") || "todas").toLowerCase();
  newsState.filter = ["imagem", "video", "sem-midia"].includes(f) ? f : "todas";
}
function newsSyncUrl(push) {
  const u = new URLSearchParams();
  u.set("page", String(newsState.page));
  if (newsState.q) u.set("q", newsState.q);
  if (newsState.filter !== "todas") u.set("filtro", newsState.filter);
  const url = "/novidades/?" + u.toString();
  try { push ? history.pushState(null, "", url) : history.replaceState(null, "", url); } catch (e) {}
}
const newsNorm = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function newsFiltered() {
  const q = newsNorm(newsState.q.trim());
  return newsState.list.filter(n => {
    if (newsState.filter === "imagem" && (!n.img || mediaKind(n.img) !== "image")) return false;
    if (newsState.filter === "video" && (!n.img || mediaKind(n.img) !== "video")) return false;
    if (newsState.filter === "sem-midia" && n.img) return false;
    if (q && !newsNorm(n.title + " " + (n.summary || "") + " " + (n.slug || "")).includes(q)) return false;
    return true;
  });
}
function ensureNewsToolbar() {
  if (!isNovidadesPage() || document.getElementById("newsToolbar")) return;
  const bar = document.createElement("div");
  bar.className = "news-toolbar"; bar.id = "newsToolbar";
  bar.innerHTML =
    '<div class="news-search">' +
      '<div class="news-filter-wrap">' +
        '<button type="button" class="news-filter-btn" id="newsFilterBtn" aria-haspopup="true" aria-expanded="false">Filtros <span aria-hidden="true">▾</span></button>' +
        '<div class="news-filter-panel" id="newsFilterPanel" hidden role="menu">' +
          [["todas", "Todas"], ["imagem", "Com imagem"], ["video", "Com vídeo"], ["sem-midia", "Sem mídia"]]
            .map(([v, label]) => `<button type="button" role="menuitemradio" data-news-filter="${v}">${label}</button>`).join("") +
        "</div></div>" +
      '<input type="search" id="newsSearchInput" placeholder="Buscar nas novidades…" aria-label="Buscar nas novidades">' +
    "</div>" +
    '<nav class="news-pagination" id="newsPagination" aria-label="Páginas de novidades"></nav>';
  newsList.parentNode.insertBefore(bar, newsList);
  const input = bar.querySelector("#newsSearchInput");
  input.value = newsState.q;
  let debounce = null;
  input.addEventListener("input", () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => { newsState.q = input.value; newsState.page = 1; newsSyncUrl(false); renderNewsPage(); }, 220);
  });
  const btn = bar.querySelector("#newsFilterBtn"), panel = bar.querySelector("#newsFilterPanel");
  btn.addEventListener("click", e => {
    e.stopPropagation();
    const open = panel.hidden;
    panel.hidden = !open; btn.setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("click", e => {
    if (!panel.hidden && !bar.contains(e.target)) { panel.hidden = true; btn.setAttribute("aria-expanded", "false"); }
  });
  panel.querySelectorAll("[data-news-filter]").forEach(b => b.addEventListener("click", () => {
    newsState.filter = b.dataset.newsFilter; newsState.page = 1;
    panel.hidden = true; btn.setAttribute("aria-expanded", "false");
    newsSyncUrl(false); renderNewsPage();
  }));
  bar.querySelector("#newsPagination").addEventListener("click", e => {
    const a = e.target.closest("a[data-news-page]");
    if (!a) return;
    e.preventDefault();
    newsState.page = Math.max(1, parseInt(a.dataset.newsPage, 10) || 1);
    newsSyncUrl(true); renderNewsPage();
    const sec = document.getElementById("novidades");
    if (sec) sec.scrollIntoView({ behavior: "smooth" });
  });
  addEventListener("popstate", () => {
    if (!isNovidadesPage()) return;
    newsParams();
    const input2 = document.getElementById("newsSearchInput");
    if (input2) input2.value = newsState.q;
    renderNewsPage();
  });
}
function renderNewsPage() {
  const filtered = newsFiltered();
  const pages = Math.max(1, Math.ceil(filtered.length / NEWS_PER_PAGE));
  if (newsState.page > pages) newsState.page = pages;
  const start = (newsState.page - 1) * NEWS_PER_PAGE;
  renderNewsCards(filtered.slice(start, start + NEWS_PER_PAGE));
  if (!filtered.length) {
    newsList.innerHTML = '<p class="news-empty">Nenhuma novidade encontrada para essa busca/filtro.</p>';
  }
  document.querySelectorAll("[data-news-filter]").forEach(b => {
    const active = b.dataset.newsFilter === newsState.filter;
    b.classList.toggle("active", active);
    b.setAttribute("aria-checked", String(active));
  });
  const pag = document.getElementById("newsPagination");
  if (pag) {
    const link = (p, label, cls) => {
      const u = new URLSearchParams(); u.set("page", String(p));
      if (newsState.q) u.set("q", newsState.q);
      if (newsState.filter !== "todas") u.set("filtro", newsState.filter);
      return `<a class="news-page-btn${cls || ""}" data-news-page="${p}" href="/novidades/?${u.toString()}"${p === newsState.page ? ' aria-current="page"' : ""}>${label}</a>`;
    };
    let html = newsState.page > 1 ? link(newsState.page - 1, "‹", " news-page-nav") : "";
    for (let p = 1; p <= pages; p++) html += link(p, String(p), p === newsState.page ? " active" : "");
    if (newsState.page < pages) html += link(newsState.page + 1, "›", " news-page-nav");
    pag.innerHTML = html;
  }
}
function renderNews(list) {
  if (!newsList) return;
  if (isNovidadesPage()) {
    newsState.list = Array.isArray(list) ? list : [];
    newsParams(); ensureNewsToolbar(); renderNewsPage();
    return;
  }
  renderNewsCards(list);
}
function renderNewsCards(list) {
  if (!newsList) return;
  newsList.innerHTML = "";
  list.forEach(n => {
    const href = "/novidades/" + encodeURIComponent(n.slug || "");
    const card = document.createElement("article"); card.className = "news-card reveal visible";
    const img = n.img ? `<a class="news-thumb" href="${href}" aria-label="Abrir notícia: ${escapeHtml(n.title)}">${mediaHTML(n.img, "epic-img visible", n.title, true)}</a>` : "";
    card.innerHTML = `${img}<div class="news-body"><time>${escapeHtml(n.date || "")}</time><h3><a href="${href}">${escapeHtml(n.title)}</a></h3><p>${linkifyHtml(n.summary || "")}</p>
      <a class="btn" href="${href}">Leia o conteúdo completo</a></div>`;
    newsList.appendChild(card);
  });
}
/* As 3 últimas notícias, da mesma fonte da Novidades (Supabase
   news_posts, publicadas, mais recentes primeiro). Sem hardcode: o
   ticker lê os dados vivos e se atualiza sozinho quando uma notícia é
   publicada (a mais antiga sai da lista). */
let newsFromDb = false;
async function fetchNewsList() {
  try {
    const rows = await sbGet("/rest/v1/news_posts?select=slug,title,excerpt,content,published_at,cover_image_url&status=eq.published&order=created_at.desc");
    if (!rows.length) throw new Error("sem novidades publicadas");
    newsFromDb = true;
    return rows.map(r => ({
      date: r.published_at ? new Date(r.published_at).toLocaleDateString(window.aolLocale ? window.aolLocale() : "pt-BR") : "",
      slug: r.slug, title: r.title, summary: r.excerpt || "", full: r.content || "", img: r.cover_image_url || "",
    }));
  } catch (e) { newsFromDb = false; return NOVIDADES; }
}
/* Hero da página Novidades AUTOMÁTICA: as 3 notícias publicadas mais
   recentes (capa, título, data e resumo), clicáveis para a notícia.
   Publicou uma nova, ela entra sozinha e a mais antiga sai — sem
   edição manual. Se a busca falhar ou houver menos de 3 publicadas,
   fica o hero atual (slides manuais do painel/fallback). */
let newsHeroAuto = false, newsHeroSig = "";
function applyNewsHero(list) {
  if (!isNovidadesPage() || !newsFromDb || !Array.isArray(list) || list.length < 3) return;
  const slides = list.slice(0, 3).map(n => ({
    img: n.img || "assets/hero-cta.webp",
    kicker: "Novidades" + (n.date ? " • " + n.date : ""),
    title: n.title || "",
    text: String(n.summary || "").trim().slice(0, 180) || "Clique para ler a notícia completa.",
    thumb: n.title || "",
    href: "/novidades/" + encodeURIComponent(n.slug || ""),
  }));
  const sig = JSON.stringify(slides.map(s => [s.href, s.img, s.title]));
  if (sig === newsHeroSig) return;
  newsHeroSig = sig;
  newsHeroAuto = true;
  NEWS_HERO_SLIDES = slides;
  SLIDES = slides;
  slide = 0;
  initHero();
}
let lastNewsSig = "";
async function loadNews() {
  const list = await fetchNewsList();
  lastNewsList = list;
  /* Só recria os cards quando a lista muda de verdade (slug): sem
     piscar a cada checagem de 5s. */
  const sig = JSON.stringify(list.map(n => n.slug));
  if (sig !== lastNewsSig) {
    lastNewsSig = sig;
    renderNews(list);
  }
  renderTicker(list);
  applyNewsHero(list);
  return list;
}

/* ---------- barra "Últimas Notícias" (ticker): configuração editável ----------
   site_content, chave "ticker" (editada na aba "Seções" do painel).
   Sem registro, valem os padrões abaixo e a barra funciona como hoje. */
const TICKER_DEFAULTS = {
  title: "Últimas Notícias",
  title_text_color: "",
  title_bg_color: "",
  news_bg_color: "",
  news_bg_image: "",
  news_text_color: "",
  speed: 70,
  count: 3,
  show_logo: true,
};
let TICKER_CFG = { ...TICKER_DEFAULTS };
let lastNewsList = NOVIDADES;
/* Últimas Novidades flutuante: UMA placa grande "Confira as
   Últimas Novidades" fixa no lado ESQUERDO, sobreposta à hero de
   início e acompanhando a rolagem nas páginas públicas. O interior
   da placa é transparente na imagem: o blur semi-transparente
   (glassmorphism, backdrop-filter no CSS) aparece dentro dela.
   Clicável -> /novidades, levitação bem leve no CSS. Sem card de
   baixo/marquee (removido a pedido do Kaue em 2026-12-19). X fecha
   só até o próximo carregamento — atualizar a página mostra de
   novo, sempre (sem memória). */
function applyTickerConfig(cfg) {
  /* Configuração antiga do painel (ticker) não se aplica mais ao
     flutuante; mantida só para compatibilidade da leitura. */
  TICKER_CFG = { ...TICKER_DEFAULTS, ...(cfg && typeof cfg === "object" ? cfg : {}) };
  ensureNewsFloat();
}
let newsFloatEl = null;
/* Fechado só neste carregamento (memória, sem storage): atualizar a
   página ou acessar de novo mostra a placa outra vez, sempre. */
let newsFloatClosed = false;
const NEWS_FLOAT_KEY = "aol2-news-float-closed";
function isHomePath() {
  const p = location.pathname.replace(/\.html$/, "").replace(/\/$/, "");
  return p === "" || p === "/index" || p === "/aol2";
}
function ensureNewsFloat() {
  if (newsFloatClosed) return null;
  /* Kaue 30/12: home sempre reaparece ao atualizar; nas outras
     páginas, fechou = não reaparece (persistido). */
  if (!isHomePath()) {
    try { if (localStorage.getItem(NEWS_FLOAT_KEY) === "1") return null; } catch (e) {}
  }
  if (newsFloatEl) return newsFloatEl;
  const path = location.pathname.replace(/\.html$/, "");
  if (path.startsWith("/admin") || path === "/manutencao") return null;
  const el = document.createElement("div");
  el.className = "aol-news-float";
  el.id = "aolNewsFloat";
  el.setAttribute("aria-label", "Confira as últimas novidades");
  el.innerHTML =
    '<button class="float-close" type="button" aria-label="Fechar últimas novidades">&times;</button>' +
    '<a class="float-title" href="/novidades" aria-label="Confira as últimas novidades">' +
      '<span class="float-glass" aria-hidden="true"></span>' +
      '<img src="/assets/media/confira-ultimas-novidades.webp" alt="Confira as Últimas Novidades"></a>';
  el.querySelector(".float-close").addEventListener("click", () => {
    newsFloatClosed = true;
    try { localStorage.setItem(NEWS_FLOAT_KEY, "1"); } catch (e) {}
    el.remove();
    newsFloatEl = null;
  });
  document.body.appendChild(el);
  newsFloatEl = el;
  return el;
}
function renderTicker() {
  /* Nome mantido (chamado no boot e a cada atualização de notícias):
     hoje só garante a placa flutuante, sem marquee. */
  ensureNewsFloat();
}

/* Cookies (LGPD) + pop-up legal: js/cookies.js, com delegação de
   eventos e estado fora do DOM (re-render não mata os botões). */

/* ---------- reveal on scroll + parallax (rAF, transform/opacity) ---------- */
/* Sem IntersectionObserver, tudo aparece direto (nunca deixar imagens invisíveis). */
const hasIO = typeof IntersectionObserver !== "undefined";
const io = hasIO ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target); } }), { threshold: .12 }) : null;
if (io) $$(".reveal").forEach(el => io.observe(el));
/* surgimento épico esquerda → direita com blur, em todas as imagens exceto as do hero */
const epicIO = hasIO ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("visible"); epicIO.unobserve(e.target); } }), { threshold: .15 }) : null;
function observeEpicImages() {
  $$("section:not(.hero) img, footer img").forEach(img => {
    if (img.classList.contains("epic-img") || img.id === "classArt" || img.id === "mapBgImg" || img.closest(".plx-bg")) return;
    img.classList.add("epic-img");
    if (epicIO) epicIO.observe(img); else img.classList.add("visible");
  });
}
observeEpicImages();
/* Fallback de segurança: se o IntersectionObserver não disparar, revela na
   rolagem tudo que já está na tela — nenhuma imagem pode ficar invisível. */
let revealFallbackScheduled = false;
function revealInView() {
  $$(".reveal:not(.visible), .epic-img:not(.visible)").forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.top < innerHeight * 0.92 && r.bottom > 0) el.classList.add("visible");
  });
}
function scheduleRevealInView() {
  if (revealFallbackScheduled) return; revealFallbackScheduled = true;
  requestAnimationFrame(() => { revealFallbackScheduled = false; revealInView(); });
}
addEventListener("scroll", scheduleRevealInView, { passive: true });
addEventListener("resize", scheduleRevealInView);
setTimeout(revealInView, 600);
setTimeout(revealInView, 2000);
if (!hasIO) revealInView();
const railLinks = $$(".side-rail a");
const railSections = ["inicio", "equipe", "classes", "mapas", "dungeons", "download", "faq"]
  .map(id => document.getElementById(id)).filter(Boolean);
let ticking = false;
function onScroll() {
  if (ticking || reducedMotion) return; ticking = true;
  requestAnimationFrame(() => {
    const y = scrollY;
    if (heroBg && !isNovidadesPage()) heroBg.style.backgroundPosition = `center ${y * .25}px`;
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

/* ---------- conteúdo remoto (Supabase) + polling ---------- */
let lastRemoteHash = "";
function applySiteContent(rows) {
  const byKey = {};
  (rows || []).forEach(r => { byKey[r.key] = r.data || {}; });
  const d = byKey;
  /* Manutenção ligada com a aba aberta (checagem de 5s): o visitante vai
     para /manutencao; o admin continua e ganha a faixa no rodapé. */
  if (byKey.manutencao) {
    const m = byKey.manutencao;
    if (m.enabled === true && !isStaffVisitor()) { goMaintenancePage(); return; }
    if (m.enabled === true && isStaffVisitor()) showMaintenanceBanner();
    else hideMaintenanceBanner();
  }
  if (d.hero) {
    if (Array.isArray(d.hero.slides) && d.hero.slides.length) HERO_SLIDES = d.hero.slides;
    if (heroLogo) {
      if (d.hero.logo) { heroLogo.dataset.dbLogo = ""; heroLogo.style.display = ""; heroLogo.src = aolImg(d.hero.logo); }
      else { heroLogo.dataset.dbLogo = "none"; heroLogo.style.display = "none"; }
    }
  }
  /* Slides manuais só valem como fallback: com a hero automática ativa
     (3 últimas notícias), a atualização remota não volta pro manual. */
  if (!newsHeroAuto && d.news_hero && Array.isArray(d.news_hero.slides) && d.news_hero.slides.length) NEWS_HERO_SLIDES = d.news_hero.slides;
  if (d.classes) {
    if (Array.isArray(d.classes.items) && d.classes.items.length) CLASSES = d.classes.items;
    SECTION_TEXTS.classes = { ...SECTION_TEXTS.classes, eyebrow: d.classes.eyebrow, heading: d.classes.heading, intro: d.classes.intro, hint: d.classes.hint };
    applySectionStyle($("#classes"), d.classes);
  }
  if (d.dungeons) {
    if (Array.isArray(d.dungeons.items) && d.dungeons.items.length) DUNGEONS = d.dungeons.items;
    SECTION_TEXTS.dungeons = { ...SECTION_TEXTS.dungeons, eyebrow: d.dungeons.eyebrow, heading: d.dungeons.heading };
    applySectionStyle($("#dungeons"), d.dungeons);
  }
  if (d.equipe) {
    if (Array.isArray(d.equipe.members) && d.equipe.members.length) TEAM = d.equipe.members;
    SECTION_TEXTS.equipe = { ...SECTION_TEXTS.equipe, eyebrow: d.equipe.eyebrow, heading: d.equipe.heading, intro: d.equipe.intro };
    applySectionStyle($("#equipe"), d.equipe);
  }
  if (d.mapas) {
    if (Array.isArray(d.mapas.items) && d.mapas.items.length) MAPS = d.mapas.items;
    SECTION_TEXTS.mapas = { ...SECTION_TEXTS.mapas, eyebrow: d.mapas.eyebrow, heading: d.mapas.heading };
    applySectionStyle($("#mapas"), d.mapas);
  }
  if (d.download) {
    if (Array.isArray(d.download.cards) && d.download.cards.length) DOWNLOADS = d.download.cards;
    SECTION_TEXTS.download = { ...SECTION_TEXTS.download, eyebrow: d.download.eyebrow, heading: d.download.heading };
    applySectionStyle($("#download"), d.download);
    applyDownloadLayout(d.download);
  }
  if (d.conta) {
    SECTION_TEXTS.conta = { ...SECTION_TEXTS.conta, eyebrow: d.conta.eyebrow, heading: d.conta.heading, intro: d.conta.intro, button_label: d.conta.button_label, recover_label: d.conta.recover_label, manage_label: d.conta.manage_label, note: d.conta.note, pagina: d.conta.pagina, gerenciar: d.conta.gerenciar };
    applySectionStyle($("#conta"), d.conta);
  }
  if (d.faq) {
    if (Array.isArray(d.faq.items) && d.faq.items.length) FAQ = d.faq.items;
    SECTION_TEXTS.faq = { ...SECTION_TEXTS.faq, eyebrow: d.faq.eyebrow, heading: d.faq.heading, intro: d.faq.intro };
    applySectionStyle($("#faq"), d.faq);
  }
  if (d.novidades) {
    SECTION_TEXTS.novidades = { ...SECTION_TEXTS.novidades, eyebrow: d.novidades.eyebrow, heading: d.novidades.heading, intro: d.novidades.intro };
    applySectionStyle($("#novidades"), d.novidades);
  }
  /* Estilos do topo/menu/rodapé/servidor (aba "Seções"): valem em
     todas as páginas que carregam o main.js. Chave ausente = sem
     personalização (limpa qualquer inline anterior). O hero editável
     é o da página inicial; o de Novidades tem slides próprios. */
  if (!isNovidadesPage()) {
    applySectionStyle($("#inicio.hero"), d.hero || {}, {
      defaultBg: "#000000", textVar: "--hero-text", headingTextVar: "--hero-text-soft",
    });
  }
  applySectionStyle($(".nav"), d.menu || {}, {
    defaultBg: "rgba(20,14,10,.55)", textVar: "--menu-text",
  });
  applySectionStyle($("#mobilePanel"), d.menu || {}, {
    defaultBg: "rgba(20,14,10,.55)", textVar: "--menu-text",
  });
  if (d.footer) FOOTER = { ...FOOTER, ...d.footer };
  applySectionStyle($("footer"), d.footer || {}, {
    defaultBg: "#0b0a08", textVar: "--footer-text", headingTextVar: "--footer-heading",
  });
  SERVER_STYLE_DATA = d.servidor || {};
  if (d.ticker) applyTickerConfig(d.ticker);
  if (d.links) LINKS = { discord: d.links.discord || LINKS.discord, wiki: normalizeWikiUrl(d.links.wiki) || LINKS.wiki, youtube: d.links.youtube || "", instagram: d.links.instagram || "" };
  if (d.menu) MENU = d.menu;
  if (d.legal) LEGAL = d.legal;
  if (d.cookies) COOKIE_TEXT = { ...COOKIE_TEXT, ...d.cookies };
  if ("section_buttons" in d) SECTION_BUTTONS = normalizeSectionButtons(d.section_buttons);
  else SECTION_BUTTONS = normalizeSectionButtons(SECTION_BUTTONS_DEFAULTS);
  if ("section_order" in d) { cacheSectionOrder(d.section_order); applySectionOrder(d.section_order); }
  else { cacheSectionOrder(null); applySectionOrder(null); }
  SLIDES = isNovidadesPage() ? NEWS_HERO_SLIDES : HERO_SLIDES;
}
function applySettings(rows) {
  const s = (rows || [])[0];
  if (!s) return;
  const status = s.game_status === "offline" ? "offline" : s.game_status === "maintenance" ? "maintenance" : "online";
  const label = s.game_status_label || (status === "online" ? "Server On" : status === "offline" ? "Server Off" : "Manutenção");
  SERVER_STATUS = { status, label };
}
function renderAll() {
  bindMenu();
  renderMenu();
  renderServerBall();
  initHero();
  initEmbers();
  initClasses();
  initTeam();
  renderDungeons();
  initMaps();
  renderDownloads();
  initFaq();
  applySectionTexts();
  renderSectionButtons();
  if (window.aolSyncCookiesLegal) window.aolSyncCookiesLegal();
  observeEpicImages();
  revealInView();
  scrollToPathSection();
}
async function loadRemote() {
  try {
    const [rows, settings] = await Promise.all([
      sbGet("/rest/v1/site_content?select=key,data").catch(() => null),
      sbGet("/rest/v1/site_settings?select=game_status,game_status_label&id=eq.main").catch(() => null),
    ]);
    const hash = JSON.stringify([rows, settings]);
    if (hash === lastRemoteHash) return false;
    lastRemoteHash = hash;
    if (rows) applySiteContent(rows);
    if (settings) applySettings(settings);
    renderAll();
    return true;
  } catch (e) { return false; }
}

/* ---------- boot: conteúdo local primeiro, depois o do Supabase ---------- */
applySectionOrder(cachedSectionOrder());
renderAll();
renderTicker(NOVIDADES); /* ticker com o fallback até o Supabase responder */
loadNews();
loadRemote().then(() => loadNews());
async function refreshRemote() {
  await loadRemote();
  /* Notícias (e o ticker) se atualizam a cada 5s e por BroadcastChannel:
     publicar uma notícia nova tira a mais antiga da lista sozinha. */
  await loadNews();
}
setInterval(refreshRemote, 5000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshRemote(); });
window.addEventListener("focus", refreshRemote);
window.addEventListener("pageshow", refreshRemote);
/* O painel avisa na hora que salvou algo: as abas do site abertas
   atualizam sem esperar a próxima checagem de 5s. */
if ("BroadcastChannel" in window) {
  try {
    const aolChannel = new BroadcastChannel("aol-site");
    aolChannel.onmessage = () => refreshRemote();
  } catch (e) { /* navegador sem BroadcastChannel: vale a checagem de 5s */ }
}

/* Crédito no final do rodapé, em todas as páginas com rodapé. */
(function () {
  var bottom = document.querySelector(".foot-bottom");
  if (!bottom || bottom.querySelector(".foot-credit")) return;
  var credit = document.createElement("span");
  credit.className = "foot-credit";
  credit.textContent = "Site desenvolvido por Ozy";
  bottom.appendChild(credit);
})();
