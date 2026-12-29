// AOL2 transplantado — fonte de dados própria do site oficial.
// Sem seed.json entregue: o seed embutido abaixo usa os textos padrão já
// publicados no site oficial (js/main.js do repo oficial). As novidades
// vêm ao vivo do Supabase oficial (news_posts publicados, chave
// publishable pública — a mesma já exposta no site); se a busca falhar,
// ficam as novidades do seed.

export type Settings = {
  heroSubtitle: string;
  classesIntro: string;
  classesHint: string;
  godsIntro: string;
  newsIntro: string;
  newsCtaText: string;
  faqIntro: string;
  discordCtaText: string;
  socialDiscord: string;
  // Sociais do topo GECO (links.youtube/instagram do painel);
  // vazios = YouTube cai em /youtubers e Instagram some.
  socialYoutube?: string;
  socialInstagram?: string;
  wikiUrl: string;
  contactEmail: string;
  logoImage: string;
  footerAbout: string;
  footerNote: string;
  cookieBannerTitle: string;
  cookieBannerText: string;
  // Bolinha de status do menu (site_settings.game_status, igual ao
  // js/main.js das páginas estáticas). Opcional: cache antigo do SPA
  // pode não ter os campos — o Header cai no padrão "online".
  gameStatus?: "online" | "offline" | "maintenance";
  gameStatusLabel?: string;
};

export type Item = {
  id: number;
  kind: "class" | "realm" | "god" | "game_mode" | "download" | "news" | "faq";
  title: string;
  subtitle: string;
  description: string;
  image: string;
  link: string;
  sort: number;
  slug?: string;
  content?: string;
};

/** Slide do hero da home — editável no admin (aba Hero), chave clara:
 *  site_content.hero.slides[] com img, img_mobile, poster, kicker, title,
 *  text, cta_label, cta_href, thumb (mesmos campos do site antigo). */
export type HeroSlide = {
  img: string;
  imgMobile?: string;
  poster?: string;
  kicker: string;
  title: string;
  text: string;
  chips: string[];
  ctaLabel: string;
  ctaHref: string;
  thumb: string;
};

export type SiteData = { settings: Settings; items: Item[]; heroSlides: HeroSlide[]; content: Aol2Content };

/** Slides padrão oficiais (antes): 1 principal, 2 Seja um apoiador,
 *  3 vídeo. O admin sobrescreve via site_content.hero.slides. */
export const SEED_HERO_SLIDES: HeroSlide[] = [
  {
    img: "/assets/hero-mundo.webp",
    kicker: "AOL — Adventure of Liberty",
    title: "Lute pela Liberdade",
    text: "Embarque em uma aventura lendária em Adventure of Liberty: explore mapas encantados, encare dungeons desafiadoras com o seu grupo e lute pela liberdade neste MMORPG épico.",
    chips: ["Alpha Fechado", "PC + Android", "MMORPG Épico"],
    ctaLabel: "Jogar agora",
    ctaHref: "/conta",
    thumb: "Mundo AOL",
  },
  {
    img: "/assets/media/hero-apoiador.webp",
    imgMobile: "/assets/media/hero-apoiador-mobile.webp",
    kicker: "Apoiadores",
    title: "Seja um Apoiador",
    text: "Ajude Liberty a continuar de pé — e entre para a história do jogo.",
    chips: [],
    ctaLabel: "Seja um Apoiador",
    ctaHref: "/apoiadores",
    thumb: "Apoiador",
  },
  {
    img: "/assets/hero-video.mp4",
    poster: "/assets/hero-mundo.webp",
    kicker: "AOL — Adventure of Liberty",
    title: "Adventure of Liberty",
    text: "Embarque em uma aventura lendária!",
    chips: [],
    ctaLabel: "Jogar agora",
    ctaHref: "/conta",
    thumb: "Vídeo",
  },
];

/* ------------------------------------------------------------------ */
/* Conteúdo editável do AOL 2 — site_content ao vivo (admin AOL 2).    */
/* Chaves: hero (+aol2/slides), download (+aol2/cards), conta          */
/* (+aol2_cards), classes, mapas, dungeons, equipe, novidades (+aol2), */
/* eventos (+aol2), progresso, youtubers, apoiadores, suporte, faq,    */
/* menu (aol2_logo/items), links, footer (aol2_logo). Tabelas:         */
/* youtubers, youtuber_posts, supporters, events. Campo vazio/ausente  */
/* = fallback na arte/texto oficial atual (DEFAULT_CONTENT).           */
/* ------------------------------------------------------------------ */
export type Aol2Card = { title: string; text: string; href: string; img: string };
export type Aol2DownloadCard = { title: string; desc: string; btnLabel: string; btnLink: string; img: string };
export type Aol2Channel = { id?: number | string; name: string; slug: string; channelUrl: string; text: string; img: string; banner: string };
export type Aol2Post = { title: string; excerpt: string; cover: string; slug: string; youtuberId?: number | string; date: string };
export type Aol2Supporter = { name: string; role: string; text: string; img: string };
export type Aol2Event = { title: string; subtitle: string; excerpt: string; banner: string; slug: string; startsAt: string; endsAt: string; status: string };
export type Aol2DevCategory = { name: string; items: { title: string; percent: number; description: string; image: string }[] };
export type Aol2FaqCategory = { name: string; questions: { q: string; a: string }[] };

export type Aol2Content = {
  hero: { bgImage: string; logo: string; eyebrow: string; heading: string; subtitle: string; primaryLabel: string; secondaryLabel: string };
  download: { eyebrow: string; heading: string; intro: string; chip: string; wallpaper: string; cards: Aol2DownloadCard[] };
  conta: { eyebrow: string; heading: string; intro: string; cards: Aol2Card[] };
  classes: { eyebrow: string; heading: string; intro: string };
  mapas: { eyebrow: string; heading: string };
  dungeons: { eyebrow: string; heading: string; intro: string };
  equipe: { eyebrow: string; heading: string; intro: string };
  novidades: { eyebrow: string; heading: string; intro: string; heroBg: string; confiraImage: string; wallpaper: string };
  eventos: {
    eyebrow: string; heading: string; intro: string; banner: string; emptyText: string;
    featured: { image: string; chip: string; eyebrow: string; title: string; text: string };
    events: Aol2Event[];
  };
  progresso: { eyebrow: string; title: string; subtitle: string; heroImage: string; showOverall: boolean; categories: Aol2DevCategory[] };
  youtubers: { eyebrow: string; heading: string; intro: string; banner: string; channels: Aol2Channel[]; posts: Aol2Post[] };
  apoiadores: {
    eyebrow: string; heading: string; intro: string; banner: string;
    supportEnabled: boolean; supportTitle: string; supportText: string; supportNotice: string;
    supportQrImage: string; supportLogo: string; supportPixCode: string; supporters: Aol2Supporter[];
  };
  suporte: { eyebrow: string; title: string; subtitle: string; heroImage: string; faqCategories: Aol2FaqCategory[] };
  faq: { eyebrow: string; heading: string; intro: string };
  menu: { logo: string; items: { label: string; href: string }[] };
  links: { discord: string; wiki: string; youtube: string; instagram: string };
  footer: { logo: string; about: string; tagline: string; note: string; contact: string; copyright: string };
};

export const DEFAULT_CONTENT: Aol2Content = {
  hero: { bgImage: "", logo: "", eyebrow: "", heading: "", subtitle: "", primaryLabel: "", secondaryLabel: "" },
  download: {
    eyebrow: "Download", heading: "Sua jornada começa aqui",
    intro: "Baixe direto, sem página intermediária: a Versão Alpha do AOL para computador e para Android.",
    chip: "Versão Alpha", wallpaper: "", cards: [],
  },
  conta: {
    eyebrow: "", heading: "Crie sua conta",
    intro: "A mesma conta vale no site e no jogo — e, se esquecer a senha, você recupera pelo e-mail.",
    cards: [
      { title: "Criar conta", text: "Entre no reino com o seu nome de herói.", href: "/conta", img: "/assets/media/icones/icone-criar-conta.svg" },
      { title: "Recuperar senha", text: "Recupere pelo e-mail em poucos instantes.", href: "/conta#senha", img: "/assets/media/icones/icone-recuperar-senha.svg" },
      { title: "Gerenciar Conta", text: "Personagem, moedas, amigos e segurança.", href: "/gerenciar-conta", img: "/assets/media/icones/icone-gerenciar-conta.svg" },
    ],
  },
  classes: { eyebrow: "Escolha o seu destino", heading: "", intro: "" },
  mapas: { eyebrow: "Explore o mundo", heading: "Mapas" },
  dungeons: { eyebrow: "Explore o mundo", heading: "Dungeons", intro: "Da floresta vermelha ao coração do ninho: o mundo de Liberty nasceu para ser explorado em grupo." },
  equipe: { eyebrow: "Quem faz o jogo", heading: "", intro: "" },
  novidades: { eyebrow: "Novidades de Liberty", heading: "Novidades", intro: "", heroBg: "", confiraImage: "", wallpaper: "" },
  eventos: {
    eyebrow: "Eventos do AOL", heading: "Eventos",
    intro: "Eventos especiais de Adventure of Liberty: participe, vote e acompanhe tudo o que está acontecendo no jogo.",
    banner: "", emptyText: "",
    featured: { image: "", chip: "", eyebrow: "", title: "", text: "" },
    events: [],
  },
  progresso: { eyebrow: "DEV", title: "", subtitle: "Acompanhe a criação de Adventure of Liberty", heroImage: "", showOverall: true, categories: [] },
  youtubers: { eyebrow: "Comunidade", heading: "Youtubers", intro: "", banner: "", channels: [], posts: [] },
  apoiadores: {
    eyebrow: "Comunidade", heading: "", intro: "", banner: "",
    supportEnabled: true, supportTitle: "", supportText: "", supportNotice: "",
    supportQrImage: "", supportLogo: "", supportPixCode: "", supporters: [],
  },
  suporte: { eyebrow: "Suporte", title: "Central de Suporte", subtitle: "Encontre a solução ou abra um ticket com a equipe do AOL.", heroImage: "", faqCategories: [] },
  faq: { eyebrow: "Dúvidas frequentes", heading: "", intro: "" },
  menu: { logo: "", items: [] },
  links: { discord: "", wiki: "", youtube: "", instagram: "" },
  footer: { logo: "", about: "", tagline: "", note: "", contact: "", copyright: "" },
};

type Raw = Record<string, unknown>;
const rawObj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const rawArr = (v: unknown): Raw[] => (Array.isArray(v) ? (v as Raw[]) : []);
const str = (v: unknown): string => (typeof v === "string" ? fixText(v.trim()) : "");
const absUrl = (v: unknown): string => {
  const s = typeof v === "string" ? v.trim() : "";
  return s.startsWith("assets/") ? `/${s}` : s;
};
const pick = (saved: string, fallback: string): string => saved || fallback;
/* Domínio oficial da Wiki: valor antigo do painel (.vercel.app) normaliza na leitura. */
const wikiUrl = (v: unknown): string => {
  const s = absUrl(v);
  const m = s.match(/^https?:\/\/[^/]+\.vercel\.app(\/(?:entry|category)\/.*|\/?)$/i);
  return m ? "https://wiki.adventureofliberty.com" + (m[1] && m[1] !== "/" ? m[1] : "") : s;
};

function buildContent(byKey: Map<string, Raw>): Aol2Content {
  const d = DEFAULT_CONTENT;
  const hero = rawObj(byKey.get("hero")); const heroA = rawObj(hero.aol2);
  const download = rawObj(byKey.get("download")); const dlA = rawObj(download.aol2);
  const conta = rawObj(byKey.get("conta"));
  const classes = rawObj(byKey.get("classes"));
  const mapas = rawObj(byKey.get("mapas"));
  const dungeons = rawObj(byKey.get("dungeons"));
  const equipe = rawObj(byKey.get("equipe"));
  const novidades = rawObj(byKey.get("novidades")); const novA = rawObj(novidades.aol2);
  const eventos = rawObj(byKey.get("eventos")); const evA = rawObj(eventos.aol2);
  const progresso = rawObj(byKey.get("progresso"));
  const youtubers = rawObj(byKey.get("youtubers"));
  const apoiadores = rawObj(byKey.get("apoiadores"));
  const suporte = rawObj(byKey.get("suporte"));
  const faq = rawObj(byKey.get("faq"));
  const menu = rawObj(byKey.get("menu"));
  const links = rawObj(byKey.get("links"));
  const footer = rawObj(byKey.get("footer"));
  return {
    hero: {
      bgImage: absUrl(heroA.bg_image), logo: absUrl(hero.logo),
      eyebrow: str(heroA.eyebrow), heading: str(heroA.heading), subtitle: str(heroA.subtitle),
      primaryLabel: str(heroA.primary_label), secondaryLabel: str(heroA.secondary_label),
    },
    download: {
      eyebrow: pick(str(download.eyebrow), d.download.eyebrow),
      heading: pick(str(download.heading), d.download.heading),
      intro: pick(str(dlA.intro), d.download.intro),
      chip: pick(str(dlA.chip), d.download.chip),
      wallpaper: absUrl(download.wallpaper),
      cards: rawArr(download.cards).map((c) => ({
        title: str(c.title), desc: str(c.desc), btnLabel: str(c.btn_label),
        btnLink: absUrl(c.btn_link), img: absUrl(c.img),
      })),
    },
    conta: {
      eyebrow: str(conta.eyebrow),
      heading: pick(str(conta.heading), d.conta.heading),
      intro: pick(str(conta.intro), d.conta.intro),
      cards: rawArr(conta.aol2_cards).length
        ? rawArr(conta.aol2_cards).map((c, i) => ({
            title: pick(str(c.title), d.conta.cards[i]?.title ?? ""),
            text: pick(str(c.text), d.conta.cards[i]?.text ?? ""),
            href: pick(absUrl(c.href), d.conta.cards[i]?.href ?? "/conta"),
            img: absUrl(c.img),
          }))
        : d.conta.cards,
    },
    classes: {
      eyebrow: pick(str(classes.eyebrow), d.classes.eyebrow),
      heading: str(classes.heading), intro: str(classes.intro),
    },
    mapas: { eyebrow: pick(str(mapas.eyebrow), d.mapas.eyebrow), heading: pick(str(mapas.heading), d.mapas.heading) },
    dungeons: {
      eyebrow: pick(str(dungeons.eyebrow), d.dungeons.eyebrow),
      heading: pick(str(dungeons.heading), d.dungeons.heading),
      intro: pick(str(dungeons.intro), d.dungeons.intro),
    },
    equipe: {
      eyebrow: pick(str(equipe.eyebrow), d.equipe.eyebrow),
      heading: str(equipe.heading), intro: str(equipe.intro),
    },
    novidades: {
      eyebrow: pick(str(novA.eyebrow), d.novidades.eyebrow),
      heading: pick(str(novA.heading), d.novidades.heading),
      intro: str(novA.intro),
      heroBg: absUrl(novA.hero_bg), confiraImage: absUrl(novA.confira_image),
      wallpaper: absUrl(rawObj(novidades.section_style).background_image),
    },
    eventos: {
      eyebrow: pick(str(eventos.eyebrow), d.eventos.eyebrow),
      heading: pick(str(eventos.heading), d.eventos.heading),
      intro: pick(str(eventos.intro), d.eventos.intro),
      banner: absUrl(eventos.banner_image_url),
      emptyText: str(eventos.empty_text),
      featured: {
        image: absUrl(evA.featured_image), chip: str(evA.featured_chip),
        eyebrow: str(evA.featured_eyebrow), title: str(evA.featured_title), text: str(evA.featured_text),
      },
      events: [],
    },
    progresso: {
      eyebrow: pick(str(progresso.eyebrow), d.progresso.eyebrow),
      title: str(progresso.title),
      subtitle: pick(str(progresso.subtitle), d.progresso.subtitle),
      heroImage: absUrl(progresso.hero_image),
      showOverall: progresso.show_overall !== false,
      categories: rawArr(progresso.categories).map((cat) => ({
        name: str(cat.name),
        items: rawArr(cat.items).map((it) => ({
          title: str(it.title),
          percent: Math.min(100, Math.max(0, Math.round(Number(it.percent)) || 0)),
          description: str(it.description), image: absUrl(it.image),
        })),
      })).filter((c) => c.name && c.items.length),
    },
    youtubers: {
      eyebrow: pick(str(youtubers.eyebrow), d.youtubers.eyebrow),
      heading: pick(str(youtubers.heading), d.youtubers.heading),
      intro: str(youtubers.intro), banner: absUrl(youtubers.banner_image_url),
      channels: [], posts: [],
    },
    apoiadores: {
      eyebrow: pick(str(apoiadores.eyebrow), d.apoiadores.eyebrow),
      heading: str(apoiadores.heading), intro: str(apoiadores.intro),
      banner: absUrl(apoiadores.banner_image_url),
      supportEnabled: apoiadores.support_enabled !== false,
      supportTitle: str(apoiadores.support_title), supportText: str(apoiadores.support_text),
      supportNotice: str(apoiadores.support_notice),
      supportQrImage: absUrl(apoiadores.support_qr_image), supportLogo: absUrl(apoiadores.support_logo),
      /* Código Pix copia-e-cola (admin): só vai para a área de transferência
         pelo botão Copiar — nunca é exibido como texto na página. */
      supportPixCode: str(apoiadores.support_pix_code),
      supporters: [],
    },
    suporte: {
      eyebrow: pick(str(suporte.eyebrow), d.suporte.eyebrow),
      title: pick(str(suporte.title), d.suporte.title),
      subtitle: pick(str(suporte.subtitle), d.suporte.subtitle),
      heroImage: absUrl(suporte.hero_image),
      faqCategories: rawArr(suporte.faq_categories).map((c) => ({
        name: str(c.name),
        questions: rawArr(c.questions).map((q) => ({ q: str(q.q), a: typeof q.a === "string" ? q.a.trim() : "" }))
          .filter((q) => q.q && q.a),
      })).filter((c) => c.name && c.questions.length),
    },
    faq: {
      eyebrow: pick(str(faq.eyebrow), d.faq.eyebrow),
      heading: str(faq.heading), intro: str(faq.intro),
    },
    menu: {
      logo: absUrl(menu.aol2_logo),
      items: rawArr(menu.items).map((m) => ({ label: str(m.label), href: absUrl(m.href) })).filter((m) => m.label && m.href),
    },
    links: { discord: absUrl(links.discord), wiki: wikiUrl(links.wiki), youtube: absUrl(links.youtube), instagram: absUrl(links.instagram) },
    footer: {
      logo: absUrl(footer.aol2_logo), about: str(footer.about), tagline: str(footer.tagline),
      note: str(footer.note), contact: str(footer.contact), copyright: str(footer.copyright),
    },
  };
}

async function fetchTable(path: string): Promise<Raw[] | null> {
  try {
    const res = await fetch(`https://sporhpuwzllpdwtrashb.supabase.co/rest/v1/${path}`, {
      headers: { apikey: NEWS_KEY, Authorization: `Bearer ${NEWS_KEY}` },
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as unknown;
    return Array.isArray(rows) ? (rows as Raw[]) : null;
  } catch {
    return null;
  }
}


const SEED_SETTINGS: Settings = {
  heroSubtitle:
    "Embarque em uma aventura lendária em Adventure of Liberty: explore mapas encantados, encare dungeons desafiadoras com o seu grupo e lute pela liberdade neste MMORPG épico.",
  classesIntro:
    "Em Adventure of Liberty, cinco classes lendárias aguardam por você — cada uma com versão masculina e feminina. Domine as artes arcanas como Mago, restaure seus aliados como Curandeiro, ataque das sombras como Assassino, esmague a linha de frente como Guerreiro ou desperte a magia angelical do Arcano, cercado por penas de luz.",
  classesHint: "Novas Classes em Desenvolvimento",
  godsIntro:
    "Conheça as pessoas por trás de Adventure of Liberty: uma equipe pequena e apaixonada por MMORPG, construindo o AOL dia após dia.",
  newsIntro:
    "Notas de desenvolvimento, atualizações e bastidores de Adventure of Liberty: o que mudou, o que está sendo construído e o que vem a seguir no AOL.",
  newsCtaText: "Ver novidade",
  faqIntro:
    "Tudo o que você precisa saber sobre o Adventure of Liberty e o Alpha Fechado. Não achou a sua dúvida? Pergunte no Discord oficial — é lá que tudo acontece.",
  discordCtaText: "Entre no Discord",
  socialDiscord: "https://discord.gg/CAfmBDkgA",
  socialYoutube: "",
  socialInstagram: "",
  wikiUrl: "https://wiki.adventureofliberty.com",
  contactEmail: "contato@adventureofliberty.com",
  logoImage: "asset:aol-logo-2026",
  footerAbout:
    "Adventure of Liberty é um MMORPG épico em desenvolvimento: explore mapas encantados, encare dungeons com o seu grupo e lute pela liberdade.",
  footerNote:
    "Feito pela equipe AOL. Adventure of Liberty e o logotipo AOL são marcas do projeto AOL. Responsável: Christiano Farias.",
  cookieBannerTitle: "Sua privacidade, sua escolha",
  cookieBannerText:
    "Usamos armazenamento local essencial para o site funcionar e lembrar suas preferências (idioma e esta escolha). Não usamos cookies opcionais de análise ou publicidade, e contamos visitas de forma anônima e agregada, sem identificar você. Responsável: Christiano Farias — privacidade: contato@adventureofliberty.com. Você pode aceitar, manter somente o essencial ou negar os opcionais; sua escolha fica registrada e pode ser alterada em “Gerenciar cookies”, no rodapé.",
  gameStatus: "online",
  gameStatusLabel: "Server On",
};

const item = (
  id: number,
  kind: Item["kind"],
  sort: number,
  title: string,
  subtitle: string,
  description: string,
  image = "",
  link = "",
): Item => ({ id, kind, sort, title, subtitle, description, image, link });

const SEED_ITEMS: Item[] = [
  // Classes (ordem e textos oficiais).
  item(1, "class", 1, "Mago", "Dano mágico • Longo alcance",
    "Domine as artes arcanas com o Mago: cajado de cristal azul, chamas espectrais e feitiços capazes de rasgar o labirinto em luz e fogo.",
    "asset:class-mago-duo",
    "/assets/media/1796995940258-video-do-mago-com-cajado-e-giro-360-2.mp4"),
  item(2, "class", 2, "Curandeiro", "Cura • Suporte",
    "Restaure o grupo como Curandeiro: vestes brancas e verdes, cajado de cristal esmeralda e magia de cura que mantém os aliados de pé na batalha.",
    "asset:class-curandeiro-duo",
    "/assets/media/1796964851387-trailer-curandeiro-360-2.mp4"),
  item(3, "class", 3, "Assassino", "Dano físico • Agilidade",
    "Ataque das sombras como Assassino: couro leve, lâminas rápidas e precisão mortal antes que o inimigo perceba o golpe.",
    "asset:class-assassino-duo",
    "/assets/media/1796963746338-trailer-assassino-360-nome-na-frente.mp4"),
  item(4, "class", 4, "Guerreiro", "Tanque • Linha de frente",
    "Seja a muralha do grupo como Guerreiro: armadura prateada e capa vermelha, força bruta para esmagar a linha de frente inimiga.",
    "asset:class-guerreiro-duo",
    "/assets/media/1796964398646-trailer-guerreiro-360-corpo-inteiro-2.mp4"),
  item(5, "class", 5, "Arcano", "Magia angelical • Penas de luz",
    "Desperte o Arcano: magia angelical em branco, azul e ouro, penas de luz ao redor do cajado alado e runas sagradas que protegem e devastam.",
    "asset:class-arcano-duo",
    "/assets/media/1796995952989-video-do-arcano-masculino-com-giro-360.mp4"),
  // Mundo: game_mode[0] = Red Forest, realm[0] = Ninho da Aranha.
  item(11, "game_mode", 1, "RED FOREST", "Mapa • O primeiro mapa",
    "Uma floresta encantada de árvores vermelhas gigantes e cogumelos colossais banhados pela luz do sol: explore as trilhas da Red Forest, enfrente suas criaturas e descubra os segredos escondidos entre as raízes.",
    "asset:map-red-forest-clean"),
  item(12, "realm", 1, "NINHO DA ARANHA", "Dungeon • 8 jogadores",
    "Desça às profundezas de uma caverna tomada por teias, ovos venenosos e névoa verde: o Ninho da Aranha é uma dungeon para 8 jogadores, com um grande desafio esperando no coração do ninho.",
    "asset:dungeon-spider-clean"),
  // Download direto (links oficiais de release).
  item(21, "download", 1, "Download", "Versão Para Computador", "",
    "asset:download-pc",
    "https://github.com/donaemacontrol-prog/adventureofliberty/releases/download/alpha-download-2026-12-19/AdventureOfLiberty_PC.rar"),
  item(22, "download", 2, "Download", "Versão Para Android", "",
    "asset:download-mobile",
    "https://github.com/donaemacontrol-prog/adventureofliberty/releases/download/alpha-download-2026-12-19/AdventureOfLiberty.apk"),
  // Equipe oficial completa (site_content "equipe"; ao vivo sobrescreve).
  item(31, "god", 1, "CRIS", "CEO • MODELADOR • DESIGNER",
    "CEO, Diretor Criativo e Desenvolvedor de Adventure of Liberty. À frente da visão e da direção do projeto, lidera o desenvolvimento e transforma ideias em experiências dentro do jogo.",
    "asset:team-cris"),
  item(32, "god", 2, "OZY", "WEB-DESIGNER • WIKI-DESIGNER",
    "Líder de Web Design e Design da Wiki. Responsável pela identidade visual e pela estrutura digital de Adventure of Liberty, coordena o Web Design dos sites oficiais e o design da Wiki do jogo.",
    "asset:team-kaue"),
  item(33, "god", 3, "LAPLACE - BARDO", "SOUND MAKER • COMPOSITOR",
    "Compositor e Designer de Áudio. Responsável pela identidade sonora de Adventure of Liberty, incluindo trilhas musicais e efeitos sonoros que dão vida ao universo do jogo.",
    "asset:team-laplace-bardo"),
  item(34, "god", 4, "HINA", "WIKI",
    "Responsável pela Wiki Oficial de Adventure of Liberty: organização, atualização e desenvolvimento da Wiki, reunindo as informações essenciais sobre o universo do jogo.",
    "asset:team-hina"),
  item(35, "god", 5, "DEMON KURT", "YOUTUBER • ROTEIRISTA",
    "Influenciador, YouTuber, Moderador e Roteirista. Responsável pela criação de conteúdos, roteiros e produções audiovisuais de Adventure of Liberty.",
    "asset:team-demon-kurt"),
  item(36, "god", 6, "EVERTON", "MODERADOR • EDITOR SITE",
    "Responsável pela gestão e moderação da comunidade de Adventure of Liberty, atuando na criação e divulgação de novidades para o site oficial e na organização de eventos.",
    "asset:team-everton"),
  item(37, "god", 7, "RYNZUK", "YOUTUBER • MODERADOR",
    "YouTuber, Criador de Conteúdo e Moderador. Responsável pela criação e divulgação de conteúdos sobre Adventure of Liberty para a comunidade.",
    "asset:team-rynzuk"),
  item(38, "god", 8, "BOUDICCEA", "MODERADORA",
    "Moderadora do AOL. Com carinho e dedicação, faz parte da equipe responsável por cuidar da comunidade de Adventure of Liberty, acolhendo os jogadores.",
    "asset:team-boudiccea"),
  // FAQ oficial.
  item(41, "faq", 1, "O que é Adventure of Liberty?",
    "",
    "Adventure of Liberty (AOL) é um MMORPG épico em desenvolvimento pela equipe AOL: explore mapas encantados como a Red Forest, encare dungeons desafiadoras com o seu grupo e lute pela liberdade em um mundo de fantasia."),
  item(42, "faq", 2, "Como participo do Alpha Fechado?",
    "",
    "É pelo Discord oficial do AOL que tudo acontece: os convites, as novidades do Alpha, a formação de grupos e o suporte passam por lá. Toque em qualquer botão “Entre no Discord” do site, entre no servidor e acompanhe os anúncios da equipe."),
  item(43, "faq", 3, "Em quais plataformas dá para jogar?",
    "",
    "O AOL terá versão para computador e versão para Android — os dois cards estão na seção Download deste site. Fique de olho no Discord e nas Novidades para saber quando cada versão for liberada."),
  item(44, "faq", 4, "Quais classes existem no jogo?",
    "",
    "São cinco classes lendárias: Mago, Curandeiro, Assassino, Guerreiro e Arcano — cada uma com versão masculina e feminina. Veja a seção Classes para conhecer o estilo e as habilidades de cada uma."),
  item(45, "faq", 5, "Dá para jogar com amigos?",
    "",
    "Sim — o AOL foi feito para jogar em grupo. O Ninho da Aranha, por exemplo, é uma dungeon para até 8 jogadores, com um grande desafio no coração do ninho. Monte seu grupo pelo Discord oficial."),
  item(46, "faq", 6, "Montarias e asas já estão disponíveis?",
    "",
    "Ainda não: montarias e asas continuam inativas nesta fase do projeto. Elas estão nos planos da equipe e serão anunciadas nas Novidades e no Discord quando forem ativadas."),
  item(47, "faq", 7, "O jogo terá português?",
    "",
    "Sim: a tradução completa EN/PT entra no jogo até o Alpha 1.0.0, e o login com conta Google (nick, e-mail e data de nascimento) fica 100% funcional. Na fase final do Alpha, o servidor será apenas em inglês."),
  item(48, "faq", 8, "Onde acompanho as novidades e aprendo a jogar?",
    "",
    "Em três lugares: a página Novidades deste site, com as notas de desenvolvimento; a Wiki oficial do AOL, com guias do jogo; e o Discord, onde a equipe e a comunidade estão todos os dias."),
  // Novidades do seed (fallback; sort maior = mais recente).
  item(51, "news", 3, "RUMO AO ALPHA 1.0.0", "07/12/2026",
    "O AOL está rumo ao Alpha 1.0.0, a maior atualização do jogo até agora.\nNesta fase, a tradução completa EN/PT entra no jogo e o login com conta Google — com nick, e-mail e data de nascimento — fica 100% funcional.\nOs personagens masculino e feminino já estão prontos. Montarias e asas continuam inativas por enquanto, e uma nova dungeon para 8 jogadores está em desenvolvimento.\nNa fase final do Alpha, o servidor será apenas em inglês. Obrigado a todos que estão acompanhando a jornada de Adventure of Liberty!",
    "asset:oficial-hero-cta"),
  item(52, "news", 2, "NINHO DA ARANHA: A DUNGEON DE 8 JOGADORES", "07/12/2026",
    "Notas de desenvolvimento do Ninho da Aranha, a dungeon que já aparece no site e no jogo.\nA ideia central: descer às profundezas de uma caverna tomada por teias, ovos venenosos e névoa verde, em grupo de até 8 jogadores, até o coração do ninho.\nO cenário foi pensado para leitura rápida em combate: o verde venenoso marca o perigo, as plataformas de pedra marcam o caminho seguro e o chefe espera no centro da arena.\nEm breve, mais detalhes de mecânicas e recompensas.",
    "asset:oficial-capa-raid"),
  item(53, "news", 1, "RED FOREST: O PRIMEIRO MAPA", "07/12/2026",
    "Notas de desenvolvimento da Red Forest, o primeiro mapa de Adventure of Liberty.\nUma floresta encantada de árvores vermelhas gigantes e cogumelos colossais, banhada pela luz do sol: o contraste entre o vermelho das copas e o verde do chão virou a identidade visual do mapa.\nCada trilha guarda criaturas, segredos e recompensas — explore sem pressa e preste atenção nas raízes das árvores mais antigas.",
    "asset:map-red-forest"),
];

type NewsRow = {
  slug: string | null;
  title: string | null;
  excerpt: string | null;
  content: string | null;
  published_at: string | null;
  cover_image_url: string | null;
};

const NEWS_URL =
  "https://sporhpuwzllpdwtrashb.supabase.co/rest/v1/news_posts?select=slug,title,excerpt,content,published_at,cover_image_url&status=eq.published&order=created_at.desc";
// Chave publishable pública do Supabase oficial (já exposta no site).
const NEWS_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";

/** Corrige encoding/espaçamento vindo do banco: quebra de parágrafo
 * perdida cola palavras ("LibertyÀ", "aventura.É") — reinsere o espaço. */
export function fixText(raw: string): string {
  return raw
    .replace(/\\[nrt]/g, " ")
    .replace(/([a-zà-öø-ÿ])([A-ZÀ-Þ])/g, "$1 $2")
    .replace(/([.!?…])([A-ZÀ-Þ])/g, "$1 $2")
    .replace(/[ \t]{2,}/g, " ");
}

/** Remove URL crua do texto exibido (link markdown vira só o rótulo). */
function stripUrls(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|www\.)[^)\s]+\)/gi, "$1")
    .replace(/https?:\/\/[^\s<>"')\]]+/gi, "")
    .replace(/\bwww\.[^\s<>"')\]]+/gi, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/** content pode vir como JSON de blocos, HTML ou texto puro.
 * Blocos de mídia (image/video/…) NÃO entram: o content deles é a URL
 * crua do arquivo, que vazava no resumo da novidade. */
function plainText(raw: string): string {
  const text = raw.trim();
  if (text.startsWith("{")) {
    try {
      const parsed = JSON.parse(text) as {
        blocks?: { type?: string; content?: string }[];
      };
      if (Array.isArray(parsed.blocks)) {
        return stripUrls(
          fixText(
            parsed.blocks
              .filter((b) => !/^(image|video|audio|file|embed|gallery)$/i.test(b.type ?? ""))
              .map((b) => (b.content ?? "").trim())
              .filter(Boolean)
              .join("\n\n"),
          ),
        );
      }
    } catch {
      /* não era JSON: segue como texto */
    }
  }
  return stripUrls(
    fixText(
      text
        .replace(/<\/(p|div|h[1-6]|li|br)>/gi, "\n")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&"),
    ),
  );
}

function formatDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

async function fetchOfficialNews(): Promise<Item[] | null> {
  try {
    const res = await fetch(NEWS_URL, {
      headers: { apikey: NEWS_KEY, Authorization: `Bearer ${NEWS_KEY}` },
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as NewsRow[];
    if (!Array.isArray(rows) || rows.length === 0) return null;
    return rows
      .filter((r) => (r.title ?? "").trim())
      .map((r, i) => ({
        ...item(
          1000 + i,
          "news",
          rows.length - i,
          fixText((r.title ?? "").trim()),
          formatDate(r.published_at),
          plainText(r.content ?? "") || stripUrls(fixText((r.excerpt ?? "").trim())),
          (r.cover_image_url ?? "").trim() || "asset:oficial-capa-raid",
        ),
        slug: (r.slug ?? "").trim(),
        content: r.content ?? "",
      }));
  } catch {
    return null;
  }
}

type ContentRow = { key: string; data: Record<string, unknown> | null };

/** Classes (com o vídeo oficial de cada uma), Equipe completa e as
 * imagens oficiais de Red Forest / Ninho da Aranha vêm do site_content
 * oficial — mesma fonte do js/main.js, editável no admin:
 *   Red Forest ....... site_content.mapas.items[id="red-forest"].img
 *   Ninho da Aranha .. site_content.dungeons.items[id="ninho"].img
 *   Hero slides ...... site_content.hero.slides[] (img/textos/botão)
 * Falhou: seed (que já usa os uploads oficiais padrão). */
async function fetchOfficialContent(): Promise<{
  classes: Item[] | null;
  team: Item[] | null;
  world: Item[] | null;
  heroSlides: HeroSlide[] | null;
  content: Aol2Content;
  faqItems: Item[] | null;
}> {
  try {
    const res = await fetch(
      "https://sporhpuwzllpdwtrashb.supabase.co/rest/v1/site_content?select=key,data&key=in.(classes,equipe,mapas,dungeons,hero,download,conta,novidades,eventos,progresso,youtubers,apoiadores,suporte,faq,menu,links,footer)",
      { headers: { apikey: NEWS_KEY, Authorization: `Bearer ${NEWS_KEY}` } },
    );
    if (!res.ok) return { classes: null, team: null, world: null, heroSlides: null, content: DEFAULT_CONTENT, faqItems: null };
    const rows = (await res.json()) as ContentRow[];
    const byKey = new Map(rows.map((r) => [r.key, r.data ?? {}]));
    const rawClasses = (byKey.get("classes")?.items ?? []) as Record<string, string>[];
    const rawTeam = (byKey.get("equipe")?.members ?? []) as Record<string, string>[];
    const isVideo = (u: string) => /\.(mp4|webm|mov)(\?|$)/i.test(u);
    const classes = rawClasses
      .filter((c) => (c.name ?? "").trim())
      .map((c, i) => {
        const img = (c.img ?? "").trim();
        const poster = (c.icon_image ?? "").trim();
        return item(
          1 + i, "class", i + 1,
          fixText(c.name.trim()),
          fixText((c.tag ?? "").trim()),
          fixText((c.desc ?? "").trim()),
          // image = arte/poster; link = vídeo oficial (se img for vídeo)
          isVideo(img) ? poster : img || poster,
          isVideo(img) ? img : "",
        );
      });
    const team = rawTeam
      .filter((m) => (m.name ?? "").trim() && (m as Record<string, unknown>).visivel !== false)
      .map((m, i) =>
        item(
          31 + i, "god", i + 1,
          fixText(m.name.trim()),
          fixText((m.role ?? "").trim()),
          fixText((m.desc ?? "").trim()),
          (m.img ?? "").trim(),
        ),
      );
    // Mundo: só os dois painéis da home, com a imagem do upload oficial
    // editado no admin (nunca arte substituta). Sem img no banco, mantém
    // o padrão oficial do seed.
    const rawMaps = (byKey.get("mapas")?.items ?? []) as Record<string, string>[];
    const rawDungeons = (byKey.get("dungeons")?.items ?? []) as Record<string, string>[];
    const forest =
      rawMaps.find((m) => m.id === "red-forest") ??
      rawMaps.find((m) => /red forest/i.test(m.name ?? ""));
    const spider =
      rawDungeons.find((m) => m.id === "ninho") ??
      rawDungeons.find((m) => /aranha/i.test(m.name ?? "")) ??
      rawMaps.find((m) => m.id === "ninho");
    const world: Item[] = [];
    if (forest && (forest.name ?? "").trim()) {
      world.push(item(11, "game_mode", 1, fixText(forest.name.trim()).toUpperCase(),
        str(forest.tag) || "Mapa • O primeiro mapa", fixText((forest.desc ?? "").trim()),
        (forest.img ?? "").trim() || "asset:map-red-forest-clean"));
    }
    if (spider && (spider.name ?? "").trim()) {
      world.push(item(12, "realm", 1, fixText(spider.name.trim()).toUpperCase(),
        str(spider.tag) || "Dungeon • 8 jogadores", fixText((spider.desc ?? "").trim()),
        (spider.img ?? "").trim() || "asset:dungeon-spider-clean"));
    }
    // Hero slides editáveis: site_content.hero.slides[] (img, img_mobile,
    // poster, kicker, title, text, cta_label, cta_href, thumb). Campo
    // ausente cai no padrão oficial do mesmo índice; cta_label vazio
    // explícito esconde o botão daquele slide (como no site antigo).
    const rawSlides = (byKey.get("hero")?.slides ?? []) as Record<string, string>[];
    const heroSlides = rawSlides
      .filter((sl) => (sl.img ?? "").trim() || (sl.title ?? "").trim())
      .map((sl, i) => {
        const seed = SEED_HERO_SLIDES[Math.min(i, SEED_HERO_SLIDES.length - 1)]!;
        const abs = (u?: string) => {
          const v = (u ?? "").trim();
          return v.startsWith("assets/") ? `/${v}` : v;
        };
        const label = sl.cta_label === undefined || sl.cta_label === null
          ? seed.ctaLabel
          : fixText(String(sl.cta_label).trim());
        // Regra campo vazio (todos os slides): campo ausente = padrão
        // oficial; campo salvo vazio = texto removido, some sem espaço.
        const txt = (v: unknown, seedV: string) =>
          v === undefined || v === null ? seedV : fixText(String(v).trim());
        const rawChips = [sl.chip_1, sl.chip_2, sl.chip_3];
        const chips = rawChips.every((c) => c === undefined || c === null)
          ? seed.chips
          : rawChips.map((c) => fixText(String(c ?? "").trim())).filter(Boolean);
        return {
          img: abs(sl.img) || seed.img,
          imgMobile: abs(sl.img_mobile) || seed.imgMobile,
          poster: abs(sl.poster) || seed.poster,
          kicker: txt(sl.kicker, seed.kicker),
          title: txt(sl.title, seed.title),
          text: txt(sl.text, seed.text),
          chips,
          // Correção do Kaue: "Jogar agora" (não "Jogue agora").
          ctaLabel: /^jogue agora$/i.test(label) ? "Jogar agora" : label,
          ctaHref: (sl.cta_href ?? "").trim() || seed.ctaHref,
          thumb: fixText((sl.thumb ?? "").trim()) || seed.thumb,
        } satisfies HeroSlide;
      });
    const faqRaw = rawArr(rawObj(byKey.get("faq")).items);
    const faqItems = faqRaw
      .filter((f) => str(f.q) && str(f.a))
      .map((f, i) => item(41 + i, "faq", i + 1, str(f.q), "", typeof f.a === "string" ? f.a.trim() : ""));
    return {
      classes: classes.length ? classes : null,
      team: team.length ? team : null,
      world: world.length ? world : null,
      heroSlides: heroSlides.length ? heroSlides : null,
      content: buildContent(byKey),
      faqItems: faqItems.length ? faqItems : null,
    };
  } catch {
    return { classes: null, team: null, world: null, heroSlides: null, content: DEFAULT_CONTENT, faqItems: null };
  }
}

export const api = {
  async getSite(): Promise<SiteData> {
    const [news, content, ytRows, postRows, supporterRows, eventRows, settingsRows] = await Promise.all([
      fetchOfficialNews(),
      fetchOfficialContent(),
      fetchTable("youtubers?select=*&order=sort.asc,created_at.asc"),
      fetchTable("youtuber_posts?select=*&status=eq.published&order=published_at.desc"),
      fetchTable("supporters?select=*&order=sort.asc,created_at.asc"),
      fetchTable("events?select=*&order=starts_at.asc.nullsfirst"),
      // Mesma fonte da bolinha de status das páginas estáticas (main.js).
      fetchTable("site_settings?select=game_status,game_status_label&id=eq.main"),
    ]);
    const c = content.content;
    if (ytRows?.length) {
      c.youtubers.channels = ytRows.filter((y) => str(y.name)).map((y) => ({
        id: (y.id as number | string) ?? undefined,
        name: str(y.name),
        slug: str(y.slug) || str(y.name).toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        channelUrl: absUrl(y.channel_url),
        text: str(y.description),
        img: absUrl(y.avatar_image_url) || absUrl(y.banner_image_url),
        banner: absUrl(y.banner_image_url) || absUrl(y.avatar_image_url),
      }));
    }
    if (postRows?.length) {
      c.youtubers.posts = postRows.filter((p) => str(p.title)).map((p) => ({
        title: str(p.title), excerpt: str(p.excerpt), cover: absUrl(p.cover_image_url),
        slug: str(p.slug), youtuberId: (p.youtuber_id as number | string) ?? undefined,
        date: formatDate(typeof p.published_at === "string" ? p.published_at : null),
      }));
    }
    if (supporterRows?.length) {
      c.apoiadores.supporters = supporterRows.filter((x) => str(x.name)).map((x) => ({
        name: str(x.name), role: str(x.role),
        text: str(x.desc) || str(x.description) || str(x.text),
        img: absUrl(x.img),
      }));
    }
    if (eventRows?.length) {
      c.eventos.events = eventRows.filter((e) => str(e.title)).map((e) => ({
        title: str(e.title), subtitle: str(e.subtitle), excerpt: str(e.excerpt),
        banner: absUrl(e.banner_image_url), slug: str(e.slug),
        startsAt: typeof e.starts_at === "string" ? e.starts_at : "",
        endsAt: typeof e.ends_at === "string" ? e.ends_at : "",
        status: str(e.status),
      }));
      /* Automação (Kaue 29/12): igual às Novidades, o destaque puxa
         sozinho a capa do último evento ATIVO do banco/admin — criar
         um evento novo ativo troca capa/título/prazo sem editar código
         nem o campo manual featured_image. Sem ativo, mantém o manual. */
      const now = Date.now();
      const active = c.eventos.events
        .filter((e) => {
          const starts = e.startsAt ? new Date(e.startsAt).getTime() : NaN;
          const ends = e.endsAt ? new Date(e.endsAt).getTime() : NaN;
          if (Number.isFinite(ends) && ends < now) return false;
          if (Number.isFinite(starts) && starts > now) return false;
          return e.status === "active" || (Number.isFinite(starts) && Number.isFinite(ends));
        })
        .sort((a, b) => (new Date(b.startsAt || 0).getTime() || 0) - (new Date(a.startsAt || 0).getTime() || 0))[0];
      if (active) {
        const isConcurso = /concurso/i.test(`${active.slug} ${active.title}`);
        c.eventos.featured = {
          image:
            active.banner ||
            (isConcurso
              ? "/assets/media/1797105796327-concurso-aol-dragao-e-monstros-esbocados.webp"
              : c.eventos.featured.image),
          chip: active.endsAt
            ? `Ativo até ${new Date(active.endsAt).toLocaleDateString("pt-BR")}`
            : c.eventos.featured.chip,
          eyebrow: "Evento ativo",
          title: isConcurso && c.eventos.featured.title ? c.eventos.featured.title : active.title,
          text:
            isConcurso && c.eventos.featured.text
              ? c.eventos.featured.text
              : active.excerpt || active.subtitle || c.eventos.featured.text,
        };
      }
    }
    let items = SEED_ITEMS;
    if (content.classes) items = [...items.filter((i) => i.kind !== "class"), ...content.classes];
    if (content.team) items = [...items.filter((i) => i.kind !== "god"), ...content.team];
    if (content.world) {
      const kinds = new Set(content.world.map((i) => i.kind));
      items = [...items.filter((i) => !kinds.has(i.kind)), ...content.world];
    }
    if (news) items = [...items.filter((i) => i.kind !== "news"), ...news];
    if (content.faqItems) items = [...items.filter((i) => i.kind !== "faq"), ...content.faqItems];
    // Textos/links/logos do admin vencem o seed; vazio mantém o oficial.
    const settings: Settings = {
      ...SEED_SETTINGS,
      heroSubtitle: c.hero.subtitle || SEED_SETTINGS.heroSubtitle,
      classesIntro: c.classes.intro || SEED_SETTINGS.classesIntro,
      godsIntro: c.equipe.intro || SEED_SETTINGS.godsIntro,
      newsIntro: c.novidades.intro || SEED_SETTINGS.newsIntro,
      faqIntro: c.faq.intro || SEED_SETTINGS.faqIntro,
      socialDiscord: c.links.discord || SEED_SETTINGS.socialDiscord,
      socialYoutube: c.links.youtube || "",
      socialInstagram: c.links.instagram || "",
      wikiUrl: wikiUrl(c.links.wiki) || SEED_SETTINGS.wikiUrl,
      logoImage: c.menu.logo || c.hero.logo || SEED_SETTINGS.logoImage,
      footerAbout: c.footer.about || SEED_SETTINGS.footerAbout,
      footerNote: c.footer.note || SEED_SETTINGS.footerNote,
      gameStatus:
        settingsRows?.[0]?.game_status === "offline"
          ? "offline"
          : settingsRows?.[0]?.game_status === "maintenance"
            ? "maintenance"
            : "online",
      gameStatusLabel:
        str(settingsRows?.[0]?.game_status_label) ||
        (settingsRows?.[0]?.game_status === "offline"
          ? "Server Off"
          : settingsRows?.[0]?.game_status === "maintenance"
            ? "Manutenção"
            : "Server On"),
    };
    return { settings, items, heroSlides: content.heroSlides ?? SEED_HERO_SLIDES, content: c };
  },
};
