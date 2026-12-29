// AOL2 transplantado — SOMENTE mídias oficiais já existentes no site
// (caminhos /assets/... servidos pelo próprio domínio). Nenhuma mídia do
// espaço, nenhum import de imagem local. As chaves são as mesmas do fonte
// do espaço; cada uma aponta para o equivalente oficial mais próximo.

const heroMundo = "/assets/hero-mundo.webp";
const bannerEventos = "/assets/banner-eventos.webp";
const bannerYoutubers = "/assets/banner-youtubers.webp";
const bannerApoiadores = "/assets/banner-apoiadores.webp";
const heroCta = "/assets/hero-cta.webp";
const heroClasses = "/assets/hero-classes.webp";
const heroRedForest = "/assets/hero-red-forest.webp";
// Uploads OFICIAIS de Mapas/Dungeons (os mesmos do site antigo, editáveis
// no admin): site_content.mapas.items[id="red-forest"].img e
// site_content.dungeons.items[id="ninho"].img — api.ts lê essas chaves
// ao vivo; estes são só os padrões oficiais quando o banco não responde.
const mapaRedForestOficial = "/assets/red-forest.webp";
const dungeonNinhoOficial =
  "https://3lutwtkpckpqa3yv.public.blob.vercel-storage.com/uploads/wiki/1797476742224-1000109186.webp";
const redForest = "/assets/red-forest.webp";
const logoAol2026 = "/assets/logo-aol-2026.webp";
const capaRaidAranha = "/assets/media/capa-raid-aranha.webp";
const conjuntoArcano = "/assets/media/conjunto-arcano-1.webp";
const contaHeroPagina = "/assets/media/conta-hero-pagina.webp";
const downloadDesktop = "/assets/media/download-fundo-desktop.webp";
const downloadMobile = "/assets/media/download-fundo-mobile.webp";
const confiraNovidades = "/assets/media/confira-ultimas-novidades.webp";
const downloadFundo = "/assets/download-fundo.webp";

export const ASSETS: Record<string, string> = {
  // Paisagens/figuras do espaço -> artes oficiais de mundo/CTA/classes.
  "hero-bg": heroMundo,
  warrior: heroClasses,
  "dark-god": heroCta,
  "gamemode-god": heroRedForest,
  "realm-castle": heroMundo,
  "realm-lava": capaRaidAranha,
  "realm-forest": redForest,
  "realm-snow": heroMundo,
  "viking-chief": heroClasses,
  "battle-fire": heroCta,
  "demo-wiking": heroClasses,
  "demo-wizard": heroClasses,
  // Classes sem arte individual oficial -> hero das cinco classes
  // (Arcano individual usa o conjunto oficial do Arcano).
  "class-warrior": heroClasses,
  "class-assassin": heroClasses,
  "class-necromancer": heroClasses,
  "class-fire-mage": heroClasses,
  "class-light-mage": heroClasses,
  "class-archer": heroClasses,
  "class-mago": heroClasses,
  "class-curandeiro": heroClasses,
  "class-assassino": heroClasses,
  "class-guerreiro": heroClasses,
  "class-arcano": conjuntoArcano,
  "class-mago-duo": "/assets/media/1797136829568-mago.webp",
  "class-curandeiro-duo": "/assets/media/1797136842587-curandeiro.webp",
  "class-assassino-duo": "/assets/media/1797136857208-assassino.webp",
  "class-guerreiro-duo": "/assets/media/1797136871370-guerreiro.webp",
  "class-arcano-duo": "/assets/media/1797136880956-arcano.webp",
  // Identidade e mundo.
  "aol-logo": logoAol2026,
  "aol-logo-2026": logoAol2026,
  "aol-hero": heroMundo,
  "aol-keyart": heroMundo,
  "hero-keyart": heroMundo,
  "hero-classes": heroClasses,
  "hero-cta-gates": heroCta,
  "map-red-forest": redForest,
  "map-red-forest-clean": mapaRedForestOficial,
  "dungeon-spider": dungeonNinhoOficial,
  "dungeon-spider-clean": dungeonNinhoOficial,
  // Equipe oficial (site_content "equipe" do oficial; OZY é vídeo).
  "team-cris": "/assets/media/1797005482595-file-000000008408820e84edbe9386374bb3.webp",
  "team-kaue": "https://ytndnv4rux3qqrjt.public.blob.vercel-storage.com/uploads/1797898309492-from-klickpin-com-green-sunrise-moments-.mp4",
  "team-laplace-bardo": "/assets/media/1797005616710-file-00000000aa80820e9dfb5a44872e1879.webp",
  "team-hina": "/assets/media/1797084442781-gemini-generated-image-2.webp",
  "team-demon-kurt": "/assets/media/1797003929050-retrato-infernal-com-chifres-rubros.webp",
  "team-everton": "/assets/media/1797110295173-34d3d24b-ae2e-4c11-9f87-9739e2f8018d.webp",
  "team-rynzuk": "https://ytndnv4rux3qqrjt.public.blob.vercel-storage.com/uploads/1797898072063-espadachim-animeyty-sobsfdf-ceu-azul-som.webp",
  "team-boudiccea": "/assets/media/1797112774607-a10d263e-6b09-4270-9bdd-633adf653955.webp",
  // Conta (home): artes oficiais de fundo dos 3 cards.
  "conta-criar": contaHeroPagina,
  "conta-recuperar": heroClasses,
  "conta-gerenciar": heroCta,
  // Download PC/Android oficiais.
  "download-pc": downloadDesktop,
  "download-mobile": downloadMobile,
  // Chaves já oficiais no espaço -> caminho oficial direto.
  "oficial-hero-mundo": heroMundo,
  "oficial-banner-eventos": bannerEventos,
  "oficial-banner-youtubers": bannerYoutubers,
  "oficial-banner-apoiadores": bannerApoiadores,
  "oficial-capa-raid": capaRaidAranha,
  "oficial-conjunto-arcano": conjuntoArcano,
  "oficial-conta-hero": contaHeroPagina,
  "oficial-hero-cta": heroCta,
  // Apoiadores/Youtubers sem arte individual na lista oficial ->
  // banner oficial da seção.
  "apoiador-black-doom": "/assets/media/1797177679143-senhor-da-tempestade-violeta.webp",
  "apoiador-dao": "/assets/media/1797185436910-aec8c74d-be80-4a68-936a-3ba4d4bfbc54.webp",
  "apoiador-prado": "/assets/media/1797281192988-file-00000000a3fc820e8074075e61af583d.webp",
  "youtuber-rynzuk": "/assets/media/1797004091345-retrato-anime-de-energia-azul-sombria.webp",
  "youtuber-dotzkurt": "/assets/media/1797004035544-retrato-infernal-com-chifres-rubros.webp",
  "youtuber-dotzkurt-banner": "/assets/media/1797004943041-img-20261210-wa0016.webp",
};

export const ASSET_OPTIONS: { key: string; label: string }[] = [
  { key: "oficial-hero-mundo", label: "Oficial — hero do mundo (cinco heróis)" },
  { key: "oficial-banner-apoiadores", label: "Oficial — banner Apoiadores" },
  { key: "oficial-banner-eventos", label: "Oficial — banner Eventos" },
  { key: "oficial-banner-youtubers", label: "Oficial — banner Youtubers" },
  { key: "oficial-capa-raid", label: "Oficial — capa Raid da Aranha" },
  { key: "oficial-conjunto-arcano", label: "Oficial — conjunto do Arcano" },
  { key: "oficial-conta-hero", label: "Oficial — hero da Conta" },
  { key: "oficial-hero-cta", label: "Oficial — hero CTA" },
  { key: "aol-logo-2026", label: "Logotipo oficial AOL 2026 (intacto)" },
  { key: "hero-keyart", label: "Mundo do AOL (fundo)" },
  { key: "hero-classes", label: "As cinco classes (fundo)" },
  { key: "hero-cta-gates", label: "Batalha nos portões dourados" },
  { key: "aol-keyart", label: "Herói e dragão" },
  { key: "map-red-forest-clean", label: "Mapa — Red Forest (upload oficial; admin: site_content.mapas.items[red-forest].img)" },
  { key: "map-red-forest", label: "Mapa — Red Forest" },
  { key: "dungeon-spider-clean", label: "Dungeon — Ninho da Aranha (upload oficial; admin: site_content.dungeons.items[ninho].img)" },
  { key: "dungeon-spider", label: "Dungeon — Ninho da Aranha" },
  { key: "class-mago-duo", label: "Classe — Mago (masc. e fem.)" },
  { key: "class-curandeiro-duo", label: "Classe — Curandeiro (masc. e fem.)" },
  { key: "class-assassino-duo", label: "Classe — Assassino (masc. e fem.)" },
  { key: "class-guerreiro-duo", label: "Classe — Guerreiro (masc. e fem.)" },
  { key: "class-arcano-duo", label: "Classe — Arcano (masc. e fem.)" },
  { key: "class-mago", label: "Classe — Mago" },
  { key: "class-curandeiro", label: "Classe — Curandeiro" },
  { key: "class-assassino", label: "Classe — Assassino" },
  { key: "class-guerreiro", label: "Classe — Guerreiro" },
  { key: "class-arcano", label: "Classe — Arcano" },
  { key: "team-cris", label: "Equipe — Cris (sem fundo)" },
  { key: "team-kaue", label: "Equipe — Kaue (sem fundo)" },
  { key: "download-pc", label: "Download — computador" },
  { key: "download-mobile", label: "Download — Android" },
  { key: "realm-castle", label: "Paisagem — castelo" },
  { key: "realm-lava", label: "Paisagem — lava" },
  { key: "realm-forest", label: "Paisagem — floresta" },
  { key: "realm-snow", label: "Paisagem — gelo" },
  { key: "battle-fire", label: "Batalha em chamas" },
  { key: "dark-god", label: "Figura sombria" },
  { key: "gamemode-god", label: "Deus da floresta" },
  { key: "viking-chief", label: "Chefe viking" },
  { key: "warrior", label: "Guerreiro antigo" },
  { key: "demo-wiking", label: "Demo antiga 1" },
  { key: "demo-wizard", label: "Demo antiga 2" },
  { key: "hero-bg", label: "Floresta escura" },
];

export function resolveImage(value: string): string {
  if (!value) return "";
  if (value.startsWith("asset:")) return ASSETS[value.slice(6)] ?? "";
  // Caminhos vindos do banco oficial podem vir relativos ("assets/..."):
  // absolutiza para não quebrar em rotas como /novidades/<slug>.
  if (value.startsWith("assets/")) return `/${value}`;
  return value;
}

/** Vídeos oficiais das classes (site_content "classes" -> items[].img do
 * oficial; icon_image é a arte duo usada de poster/ícone). Mago tem vídeo
 * oficial sim — nenhum caminho inventado. */
export const CLASS_VIDEOS: Record<string, string> = {
  Mago: "/assets/media/1796995940258-video-do-mago-com-cajado-e-giro-360-2.mp4",
  Curandeiro: "/assets/media/1796964851387-trailer-curandeiro-360-2.mp4",
  Assassino: "/assets/media/1796963746338-trailer-assassino-360-nome-na-frente.mp4",
  Guerreiro: "/assets/media/1796964398646-trailer-guerreiro-360-corpo-inteiro-2.mp4",
  Arcano: "/assets/media/1796995952989-video-do-arcano-masculino-com-giro-360.mp4",
};

export const ART = {
  hero: heroMundo,
  forja: conjuntoArcano,
  bannerEventos,
  bannerYoutubers,
  bannerApoiadores,
  capaRaid: capaRaidAranha,
  contaHero: contaHeroPagina,
  heroCtaOficial: heroCta,
  logo: logoAol2026,
  gates: heroCta,
  classesBg: heroClasses,
  keyart: heroMundo,
  forestClean: mapaRedForestOficial,
  spiderClean: dungeonNinhoOficial,
  confiraNovidades,
  downloadFundo,
  apoiadorBlackDoom: "/assets/media/1797177679143-senhor-da-tempestade-violeta.webp",
  apoiadorDao: "/assets/media/1797185436910-aec8c74d-be80-4a68-936a-3ba4d4bfbc54.webp",
  apoiadorPrado: "/assets/media/1797281192988-file-00000000a3fc820e8074075e61af583d.webp",
  youtuberRynzuk: "/assets/media/1797004091345-retrato-anime-de-energia-azul-sombria.webp",
  youtuberDotzkurt: "/assets/media/1797004035544-retrato-infernal-com-chifres-rubros.webp",
  youtuberDotzkurtBanner: "/assets/media/1797004943041-img-20261210-wa0016.webp",
};
