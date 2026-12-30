// AOL2 transplantado do espaço para o site oficial (29/12/2026).
// Sem Loja e sem painel de edição do espaço. Conta/Gerenciar são as
// páginas reais do oficial (/conta e /gerenciar-conta). Rotas por
// pathname com pushState/popstate.
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { api, DEFAULT_CONTENT, SEED_HERO_SLIDES, type Aol2Content, type SiteData } from "../api";
import { ART } from "./assets";
import {
  CookieBanner,
  Footer,
  Header,
  LEGAL_DOCS,
  type Lang,
  type LegalId,
  type Nav,
  type Route,
} from "./core";
import { Home } from "./home";
import { Apoiadores, Dev, Eventos, Legal, Novidades, Suporte, YoutuberPosts, Youtubers } from "./pages";

const TITLES: Partial<Record<Route, string>> = {
  home: "AOL — Adventure of Liberty | MMORPG de fantasia épica",
  novidades: "Novidades | AOL — Adventure of Liberty",
  eventos: "Eventos | AOL — Adventure of Liberty",
  dev: "DEV — Progresso do jogo | AOL — Adventure of Liberty",
  youtubers: "Youtubers | AOL — Adventure of Liberty",
  youtuber: "Canal | AOL — Adventure of Liberty",
  apoiadores: "Apoiadores | AOL — Adventure of Liberty",
  suporte: "Suporte | AOL — Adventure of Liberty",
  legal: "Institucional | AOL — Adventure of Liberty",
};

const ROUTE_PATH: Partial<Record<Route, string>> = {
  home: "/",
  novidades: "/novidades",
  eventos: "/eventos",
  dev: "/dev",
  youtubers: "/youtubers",
  apoiadores: "/apoiadores",
  suporte: "/suporte",
};

// Seções da home com URL própria no oficial.
const SECTION_ANCHORS: Record<string, string> = {
  "/equipe": "equipe",
  "/classes": "classes",
  "/mapas": "mapas",
  "/dungeons": "dungeons",
  "/download": "download",
  "/faq": "faq",
};

type ParsedRoute = { route: Route; legalDoc?: LegalId; youtuberSlug?: string; anchor?: string };

function parsePath(pathname: string): ParsedRoute {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/") return { route: "home" };
  const anchor = SECTION_ANCHORS[path];
  if (anchor) return { route: "home", anchor };
  const legal = LEGAL_DOCS.find((d) => `/${d.id}` === path);
  if (legal) return { route: "legal", legalDoc: legal.id };
  if (path.startsWith("/youtubers/")) {
    return { route: "youtuber", youtuberSlug: decodeURIComponent(path.slice("/youtubers/".length)) };
  }
  const entry = (Object.entries(ROUTE_PATH) as [Route, string][]).find(([, p]) => p === path);
  if (entry) return { route: entry[0] };
  return { route: "home" };
}

/* Sem splash "carregando" a cada página: a página renderiza na hora e a
   busca (só as novidades no Supabase; o resto é seed) roda em segundo
   plano. Ordem: 1) cache da última visita (localStorage) como
   initialData — com staleTime de 5 min nem busca de novo; cache velho
   renderiza igual e atualiza atrás. 2) Primeira visita: FALLBACK_SITE
   como placeholderData (settings espelham o seed de api.ts, que não é
   exportado; items vazio — as seções já se escondem sem itens) até a
   busca voltar. Ideal futuro: api.ts exportar o seed e apagar o espelho. */
const SITE_CACHE_KEY = "aol2-site-cache-v1";

const FALLBACK_SITE: SiteData = {
  settings: {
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
  },
  items: [],
  heroSlides: SEED_HERO_SLIDES,
  content: DEFAULT_CONTENT,
};

type CachedSite = { at: number; data: SiteData };

function readSiteCache(): CachedSite | null {
  try {
    const raw = localStorage.getItem(SITE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedSite>;
    const settings = parsed.data?.settings;
    if (
      typeof parsed.at !== "number" ||
      !settings ||
      typeof settings.socialDiscord !== "string" ||
      typeof settings.logoImage !== "string" ||
      !Array.isArray(parsed.data?.items)
    ) {
      return null;
    }
    return { at: parsed.at, data: parsed.data as SiteData };
  } catch {
    return null;
  }
}

const NEWS_POPUP_KEY = "aol2-news-float-closed";

/** Popup "Confira as últimas novidades": fechar persiste (localStorage),
 *  mesma chave do site oficial — não volta depois de fechado. */
function NewsPopup({ nav, route, confiraImage }: { nav: Nav; route: Route; confiraImage?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let closed = false;
    try {
      /* Kaue 30/12: home sempre reaparece ao atualizar; outras
         páginas, fechou = não reaparece. */
      closed = route !== "home" && localStorage.getItem(NEWS_POPUP_KEY) === "1";
    } catch {
      closed = false;
    }
    if (closed) return;
    const t = window.setTimeout(() => setOpen(true), 2500);
    return () => window.clearTimeout(t);
  }, [route]);
  if (!open || route === "novidades") return null;
  const dismiss = () => {
    try {
      localStorage.setItem(NEWS_POPUP_KEY, "1");
    } catch {
      /* armazenamento indisponível: fecha só nesta visita */
    }
    setOpen(false);
  };
  return (
    /* Kaue 29/12: só a imagem (transparente, proporção natural) + X.
       Sem quadrado/caixa/borda/fundo/sombra em volta. */
    <div className="a2-modal fixed bottom-3 left-3 z-[84] w-[min(320px,calc(100vw-1.5rem))] border-0 bg-transparent shadow-none md:bottom-6 md:left-6">
      <button
        type="button"
        onClick={() => {
          dismiss();
          nav.go("novidades");
        }}
        className="block w-full cursor-pointer border-0 bg-transparent p-0 text-left shadow-none"
        aria-label="Confira as últimas novidades do AOL"
      >
        <img
          src={confiraImage || ART.confiraNovidades}
          alt="Confira as últimas novidades"
          className="block h-auto w-full bg-transparent object-contain"
          loading="lazy"
          decoding="async"
        />
      </button>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Fechar aviso de novidades"
        className="absolute right-1 top-1 flex h-9 w-9 cursor-pointer items-center justify-center border-0 bg-transparent text-[var(--a2-parch)] shadow-none drop-shadow-[0_2px_6px_rgba(0,0,0,.9)] transition-[color,transform] duration-300 hover:scale-110 hover:text-[var(--a2-gold2)]"
      >
        <X size={20} />
      </button>
    </div>
  );
}

export function App2() {
  const [cached] = useState<CachedSite | null>(() => readSiteCache());
  const site = useQuery({
    queryKey: ["aol2-site"],
    queryFn: () => api.getSite(),
    // Render imediato: cache da última visita ou fallback; a busca
    // atualiza em segundo plano sem splash (ver FALLBACK_SITE acima).
    initialData: cached?.data,
    initialDataUpdatedAt: cached?.at,
    placeholderData: FALLBACK_SITE,
    // Tempo real (Kaue 30/12): tudo do painel reflete no site aberto
    // sem refresh — refetch a cada 5s, ao focar e ao reconectar. O
    // cache local só pinta a primeira tela; nunca segura dado velho.
    staleTime: 0,
    gcTime: 30 * 60_000,
    refetchInterval: 5_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  // Painel salvou (BroadcastChannel): atualiza na hora, sem esperar os 5s.
  const refetchSite = site.refetch;
  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    try {
      const ch = new BroadcastChannel("aol-site");
      ch.onmessage = () => { void refetchSite(); };
      return () => ch.close();
    } catch { return; }
  }, [refetchSite]);

  // Persiste o resultado real (nunca o placeholder) para a próxima
  // página/visita abrir instantânea, sem buscar no Supabase de novo.
  const { data: siteData, dataUpdatedAt, isPlaceholderData, isSuccess } = site;
  useEffect(() => {
    if (!isSuccess || isPlaceholderData || !siteData) return;
    try {
      localStorage.setItem(
        SITE_CACHE_KEY,
        JSON.stringify({ at: dataUpdatedAt || Date.now(), data: siteData }),
      );
    } catch {
      /* armazenamento cheio/indisponível: segue sem cache */
    }
  }, [isSuccess, isPlaceholderData, siteData, dataUpdatedAt]);
  const initial = parsePath(window.location.pathname);
  if (!initial.anchor && window.location.hash.length > 1) {
    initial.anchor = decodeURIComponent(window.location.hash.slice(1));
  }
  const [route, setRoute] = useState<Route>(initial.route);
  const [legalDoc, setLegalDoc] = useState<LegalId>(initial.legalDoc ?? "termos");
  const [youtuberSlug, setYoutuberSlug] = useState(initial.youtuberSlug ?? "rynzuk");
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const stored = localStorage.getItem("aol-lang");
      return stored === "en" ? "EN" : stored === "es" ? "ES" : stored === "fil" ? "FIL" : "PT";
    } catch { return "PT"; }
  });
  const setLang = (next: Lang) => {
    if (next === lang) return;
    try { localStorage.setItem("aol-lang", next === "PT" ? "pt-BR" : next.toLowerCase()); } catch {}
    window.location.reload();
  };
  const [cookiesOpen, setCookiesOpen] = useState(false);
  const pendingAnchor = useRef<string | null>(initial.anchor ?? null);

  const applyParsed = useCallback((parsed: ParsedRoute) => {
    if (parsed.legalDoc) setLegalDoc(parsed.legalDoc);
    if (parsed.youtuberSlug) setYoutuberSlug(parsed.youtuberSlug);
    pendingAnchor.current = parsed.anchor ?? null;
    setRoute(parsed.route);
    if (!parsed.anchor) window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  useEffect(() => {
    const onPop = () => applyParsed(parsePath(window.location.pathname));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [applyParsed]);

  const go = useCallback(
    (next: Route, anchor?: string) => {
      // Conta/Gerenciar: páginas reais do oficial (sistema do amigo).
      if (next === "conta") {
        window.location.href = "/conta";
        return;
      }
      if (next === "gerenciar") {
        window.location.href = "/gerenciar-conta";
        return;
      }
      let path = ROUTE_PATH[next] ?? "/";
      if (next === "youtuber") {
        const slug = anchor ?? "rynzuk";
        setYoutuberSlug(slug);
        path = `/youtubers/${encodeURIComponent(slug)}`;
        anchor = undefined;
      }
      if (next === "legal") path = `/${legalDoc}`;
      const url = anchor ? `${path}#${anchor}` : path;
      if (window.location.pathname + window.location.hash !== url) {
        window.history.pushState(null, "", url);
      }
      pendingAnchor.current = anchor ?? null;
      const sameRoute = next === route;
      setRoute(next);
      if (!anchor) {
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      } else if (sameRoute) {
        // Âncora direta do menu já estando na página: rola agora, sem
        // depender da troca de rota (que não acontece).
        pendingAnchor.current = null;
        window.setTimeout(() => {
          document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 30);
      }
    },
    [legalDoc, route],
  );

  const goLegal = useCallback((id: LegalId) => {
    setLegalDoc(id);
    const url = `/${id}`;
    if (window.location.pathname !== url) window.history.pushState(null, "", url);
    pendingAnchor.current = null;
    setRoute("legal");
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  useEffect(() => {
    document.title = TITLES[route] ?? TITLES.home!;
    const anchor = pendingAnchor.current;
    if (anchor) {
      pendingAnchor.current = null;
      const t = window.setTimeout(() => {
        document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
      return () => window.clearTimeout(t);
    }
  }, [route]);

  const nav: Nav = { go, route };

  // Sem tela de "carregando": com cache/fallback sempre há o que mostrar
  // enquanto busca. Só cai aqui se a busca falhar E não houver dado
  // nenhum (o placeholder sai em erro) — api.getSite nem lança hoje,
  // pois a busca de novidades tem fallback próprio no seed.
  if (!site.data) {
    return (
      <div className="a2 flex min-h-[100dvh] flex-col items-center justify-center gap-5 px-6 text-center">
        <img src={ART.logo} alt="AOL — Adventure of Liberty" className="w-[min(320px,80vw)] object-contain" />
        <h1 className="a2-giant text-3xl text-[var(--a2-parch)]">Reino não encontrado</h1>
        <p className="max-w-md leading-relaxed text-[var(--a2-dim)]">
          Não foi possível carregar o conteúdo agora. Tente de novo em instantes.
        </p>
        <button type="button" onClick={() => site.refetch()} className="a2-btn a2-btn-gold gold-sweep">
          Tentar de novo
        </button>
      </div>
    );
  }

  const { settings, items } = site.data;
  const content: Aol2Content = site.data.content ?? DEFAULT_CONTENT;

  return (
    <div className="a2 min-h-[100dvh]">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:bg-[var(--a2-gold)] focus:px-4 focus:py-2 focus:font-bold focus:text-black"
      >
        Pular para o conteúdo
      </a>
      <Header settings={settings} nav={nav} lang={lang} setLang={setLang} content={content} />
      <main id="conteudo" key={route}>
        {route === "home" ? <Home settings={settings} items={items} nav={nav} heroSlides={site.data.heroSlides ?? SEED_HERO_SLIDES} content={content} /> : null}
        {route === "novidades" ? <Novidades settings={settings} items={items} nav={nav} content={content} /> : null}
        {route === "eventos" ? <Eventos nav={nav} content={content} /> : null}
        {route === "dev" ? <Dev nav={nav} content={content} /> : null}
        {route === "youtubers" ? <Youtubers nav={nav} content={content} /> : null}
        {route === "youtuber" ? <YoutuberPosts slug={youtuberSlug} nav={nav} content={content} /> : null}
        {route === "apoiadores" ? <Apoiadores settings={settings} content={content} /> : null}
        {route === "suporte" ? <Suporte settings={settings} nav={nav} content={content} /> : null}
        {route === "legal" ? <Legal doc={legalDoc} setDoc={goLegal} /> : null}
      </main>
      <Footer
        content={content}
        settings={settings}
        nav={nav}
        onLegal={goLegal}
        onCookies={() => setCookiesOpen(true)}
      />
      <CookieBanner settings={settings} forceOpen={cookiesOpen} onClose={() => setCookiesOpen(false)} />
      <NewsPopup nav={nav} route={route} confiraImage={content.novidades.confiraImage} />
    </div>
  );
}
