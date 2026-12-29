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
  "map-red-forest-clean": heroRedForest,
  "dungeon-spider": capaRaidAranha,
  "dungeon-spider-clean": capaRaidAranha,
  // Equipe sem foto oficial equivalente -> hero do mundo.
  "team-cris": "/assets/media/1797005482595-file-000000008408820e84edbe9386374bb3.webp",
  "team-kaue": "/assets/hero-mundo.webp",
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
  { key: "map-red-forest-clean", label: "Mapa — Red Forest (arte limpa)" },
  { key: "map-red-forest", label: "Mapa — Red Forest" },
  { key: "dungeon-spider-clean", label: "Dungeon — Ninho da Aranha (arte limpa)" },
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
  forestClean: heroRedForest,
  spiderClean: capaRaidAranha,
  confiraNovidades,
  downloadFundo,
  apoiadorBlackDoom: "/assets/media/1797177679143-senhor-da-tempestade-violeta.webp",
  apoiadorDao: "/assets/media/1797185436910-aec8c74d-be80-4a68-936a-3ba4d4bfbc54.webp",
  apoiadorPrado: "/assets/media/1797281192988-file-00000000a3fc820e8074075e61af583d.webp",
  youtuberRynzuk: "/assets/media/1797004091345-retrato-anime-de-energia-azul-sombria.webp",
  youtuberDotzkurt: "/assets/media/1797004035544-retrato-infernal-com-chifres-rubros.webp",
  youtuberDotzkurtBanner: "/assets/media/1797004943041-img-20261210-wa0016.webp",
};
