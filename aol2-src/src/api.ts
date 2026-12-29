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
  wikiUrl: string;
  contactEmail: string;
  logoImage: string;
  footerAbout: string;
  footerNote: string;
  cookieBannerTitle: string;
  cookieBannerText: string;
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
};

export type SiteData = { settings: Settings; items: Item[] };

const SEED_SETTINGS: Settings = {
  heroSubtitle:
    "Embarque em uma aventura lendária em Adventure of Liberty: explore mapas encantados, encare dungeons desafiadoras com o seu grupo e lute pela liberdade neste MMORPG épico.",
  classesIntro:
    "Em Adventure of Liberty, cinco classes lendárias aguardam por você — cada uma com versão masculina e feminina. Domine as artes arcanas como Mago, restaure seus aliados como Curandeiro, ataque das sombras como Assassino, esmague a linha de frente como Guerreiro ou desperte a magia angelical do Arcano, cercado por penas de luz.",
  classesHint: "Novas Classes em Desenvolvimento",
  godsIntro:
    "Conheça as pessoas por trás de Adventure of Liberty: uma equipe pequena e apaixonada por MMORPG, construindo o AOL dia após dia.",
  newsIntro:
    "Design notes, atualizações e bastidores de Adventure of Liberty: o que mudou, o que está sendo construído e o que vem a seguir no AOL.",
  newsCtaText: "Ver novidade",
  faqIntro:
    "Tudo o que você precisa saber sobre o Adventure of Liberty e o Alpha Fechado. Não achou a sua dúvida? Pergunte no Discord oficial — é lá que tudo acontece.",
  discordCtaText: "Entre no Discord",
  socialDiscord: "https://discord.gg/CAfmBDkgA",
  wikiUrl: "https://aolwiki.vercel.app",
  contactEmail: "contato@adventureofliberty.com",
  logoImage: "asset:aol-logo-2026",
  footerAbout:
    "Adventure of Liberty é um MMORPG épico em desenvolvimento: explore mapas encantados, encare dungeons com o seu grupo e lute pela liberdade.",
  footerNote:
    "Feito pela equipe AOL. Adventure of Liberty e o logotipo AOL são marcas do projeto AOL. Responsável: Christiano Farias.",
  cookieBannerTitle: "Sua privacidade, sua escolha",
  cookieBannerText:
    "Usamos armazenamento local essencial para o site funcionar e lembrar suas preferências (idioma e esta escolha). Não usamos cookies opcionais de análise ou publicidade, e contamos visitas de forma anônima e agregada, sem identificar você. Responsável: Christiano Farias — privacidade: contato@adventureofliberty.com. Você pode aceitar, manter somente o essencial ou negar os opcionais; sua escolha fica registrada e pode ser alterada em “Gerenciar cookies”, no rodapé.",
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
    "Sim: a tradução completa EN/PT entra no jogo a caminho do Alpha 1.0.0, e o login com conta Google (nick, e-mail e data de nascimento) fica 100% funcional. Na fase final do Alpha, o servidor será apenas em inglês."),
  item(48, "faq", 8, "Onde acompanho as novidades e aprendo a jogar?",
    "",
    "Em três lugares: a página Novidades deste site, com as design notes; a Wiki oficial do AOL, com guias do jogo; e o Discord, onde a equipe e a comunidade estão todos os dias."),
  // Novidades do seed (fallback; sort maior = mais recente).
  item(51, "news", 3, "RUMO AO ALPHA 1.0.0", "07/12/2026",
    "O AOL está a caminho do Alpha 1.0.0, a maior atualização do jogo até agora.\nNesta fase, a tradução completa EN/PT entra no jogo e o login com conta Google — com nick, e-mail e data de nascimento — fica 100% funcional.\nOs personagens masculino e feminino já estão prontos. Montarias e asas continuam inativas por enquanto, e uma nova dungeon para 8 jogadores está em desenvolvimento.\nNa fase final do Alpha, o servidor será apenas em inglês. Obrigado a todos que estão acompanhando a jornada de Adventure of Liberty!",
    "asset:oficial-hero-cta"),
  item(52, "news", 2, "NINHO DA ARANHA: A DUNGEON DE 8 JOGADORES", "07/12/2026",
    "Design notes do Ninho da Aranha, a dungeon que já aparece no site e no jogo.\nA ideia central: descer às profundezas de uma caverna tomada por teias, ovos venenosos e névoa verde, em grupo de até 8 jogadores, até o coração do ninho.\nO cenário foi pensado para leitura rápida em combate: o verde venenoso marca o perigo, as plataformas de pedra marcam o caminho seguro e o chefe espera no centro da arena.\nEm breve, mais detalhes de mecânicas e recompensas.",
    "asset:oficial-capa-raid"),
  item(53, "news", 1, "RED FOREST: O PRIMEIRO MAPA", "07/12/2026",
    "Design notes da Red Forest, o primeiro mapa de Adventure of Liberty.\nUma floresta encantada de árvores vermelhas gigantes e cogumelos colossais, banhada pela luz do sol: o contraste entre o vermelho das copas e o verde do chão virou a identidade visual do mapa.\nCada trilha guarda criaturas, segredos e recompensas — explore sem pressa e preste atenção nas raízes das árvores mais antigas.",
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
      .map((r, i) =>
        item(
          1000 + i,
          "news",
          rows.length - i, // mais recente primeiro (sort desc nas telas)
          fixText((r.title ?? "").trim()),
          formatDate(r.published_at),
          plainText(r.content ?? "") || stripUrls(fixText((r.excerpt ?? "").trim())),
          (r.cover_image_url ?? "").trim() || "asset:oficial-capa-raid",
        ),
      );
  } catch {
    return null;
  }
}

type ContentRow = { key: string; data: Record<string, unknown> | null };

/** Classes (com o vídeo oficial de cada uma) e Equipe completa vêm do
 * site_content oficial — mesma fonte do js/main.js. Falhou: seed. */
async function fetchOfficialContent(): Promise<{ classes: Item[] | null; team: Item[] | null }> {
  try {
    const res = await fetch(
      "https://sporhpuwzllpdwtrashb.supabase.co/rest/v1/site_content?select=key,data&key=in.(classes,equipe)",
      { headers: { apikey: NEWS_KEY, Authorization: `Bearer ${NEWS_KEY}` } },
    );
    if (!res.ok) return { classes: null, team: null };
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
      .filter((m) => (m.name ?? "").trim())
      .map((m, i) =>
        item(
          31 + i, "god", i + 1,
          fixText(m.name.trim()),
          fixText((m.role ?? "").trim()),
          fixText((m.desc ?? "").trim()),
          (m.img ?? "").trim(),
        ),
      );
    return {
      classes: classes.length ? classes : null,
      team: team.length ? team : null,
    };
  } catch {
    return { classes: null, team: null };
  }
}

export const api = {
  async getSite(): Promise<SiteData> {
    const [news, content] = await Promise.all([fetchOfficialNews(), fetchOfficialContent()]);
    let items = SEED_ITEMS;
    if (content.classes) items = [...items.filter((i) => i.kind !== "class"), ...content.classes];
    if (content.team) items = [...items.filter((i) => i.kind !== "god"), ...content.team];
    if (news) items = [...items.filter((i) => i.kind !== "news"), ...news];
    return { settings: SEED_SETTINGS, items };
  },
};
