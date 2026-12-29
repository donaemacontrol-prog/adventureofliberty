// AOL2 transplantado — páginas internas: Novidades (design notes),
// Eventos, DEV, Youtubers, Apoiadores, Suporte e legais. Conta e
// Gerenciar Conta são as páginas reais do oficial (links /conta e
// /gerenciar-conta via App2); o Suporte monta o ticket e envia por
// e-mail para a equipe.
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ExternalLink,
  Play,
  Search,
  Sparkles,
  Ticket,
  Trophy,
  Clapperboard,
} from "lucide-react";
import { ART, resolveImage } from "./assets";
import {
  ChapterHead,
  LEGAL_DOCS,
  OFFICIAL,
  PageHero,
  Reveal,
  itemsOf,
  norm,
  type Item,
  type LegalId,
  type Nav,
  type Settings,
} from "./core";

/* Hero centrado local (DEV e Suporte): o PageHero do core alinha à
   esquerda; aqui título/eyebrow/intro ficam centrados e legíveis sobre
   a arte oficial, com véu escuro reforçado. */
function CenteredHero({ eyebrow, title, intro, bg }: { eyebrow: string; title: ReactNode; intro?: string; bg: string }) {
  return (
    <section className="relative overflow-hidden">
      <img src={bg} alt="" aria-hidden="true" className="a2-ken absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-b from-[rgba(13,10,8,.82)] via-[rgba(13,10,8,.62)] to-[var(--a2-ink)]" />
      <div className="a2-wrap a2-hero-in relative flex min-h-[62dvh] flex-col items-center justify-end gap-5 pb-16 pt-40 text-center md:pb-20">
        <span className="a2-eyebrow flex items-center justify-center gap-3" style={{ textShadow: "0 2px 14px rgba(0,0,0,.85)" }}>
          <i className="inline-block h-2 w-2 rotate-45 bg-[var(--a2-gold)]" aria-hidden="true" />
          {eyebrow}
          <i className="inline-block h-2 w-2 rotate-45 bg-[var(--a2-gold)]" aria-hidden="true" />
        </span>
        <h1
          className="a2-giant mx-auto max-w-4xl text-5xl leading-[1.08] text-[var(--a2-parch)] sm:text-6xl lg:text-7xl"
          style={{ textShadow: "0 4px 28px rgba(0,0,0,.9), 0 2px 8px rgba(0,0,0,.85)" }}
        >
          {title}
        </h1>
        {intro ? (
          <p className="mx-auto max-w-2xl text-base leading-relaxed text-[#f3e9cf] md:text-lg" style={{ textShadow: "0 2px 14px rgba(0,0,0,.9)" }}>
            {intro}
          </p>
        ) : null}
      </div>
    </section>
  );
}

/* ------------------------------- Novidades ------------------------------- */
function newsType(title: string): string {
  const t = norm(title);
  if (t.includes("concurso")) return "Evento";
  if (t.includes("raid") || t.includes("dungeon") || t.includes("ninho")) return "Dungeon";
  if (t.includes("red forest") || t.includes("mapa")) return "Mundo";
  if (t.includes("conjunto") || t.includes("arcano")) return "Conjunto";
  if (t.includes("alpha")) return "Alpha";
  return "Atualização";
}
/* Resumo da lista sem URL crua: remove links http(s)/www e markdown
   [texto](url) -> texto, só na renderização do resumo. */
function cleanSummary(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\(https?:\/\/[^)\s]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\bwww\.\S+/g, "")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}
function readingTime(text: string): string {
  const words = text.split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.ceil(words / 180))} min de leitura`;
}

export function Novidades({ settings, items, nav }: { settings: Settings; items: Item[]; nav: Nav }) {
  const news = useMemo(
    () => itemsOf(items, "news").slice().sort((a, b) => b.sort - a.sort || b.id - a.id),
    [items],
  );
  const [query, setQuery] = useState("");
  const [type, setType] = useState("Todas");
  const [openId, setOpenId] = useState<number | null>(null);
  const types = ["Todas", ...Array.from(new Set(news.map((n) => newsType(n.title))))];
  const filtered = news.filter(
    (n) =>
      (type === "Todas" || newsType(n.title) === type) &&
      (!query.trim() || norm(`${n.title} ${n.description}`).includes(norm(query.trim()))),
  );
  const open = news.find((n) => n.id === openId) ?? null;
  const openIdx = open ? news.indexOf(open) : -1;
  const prev = openIdx > 0 ? news[openIdx - 1] : null;
  const next = openIdx >= 0 && openIdx < news.length - 1 ? news[openIdx + 1] : null;

  if (open) {
    return (
      <div className="a2-page">
        <section className="relative overflow-hidden">
          <img src={resolveImage(open.image)} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-[rgba(13,10,8,.78)] via-[rgba(13,10,8,.55)] to-[var(--a2-ink)]" />
          <div className="a2-wrap a2-hero-in relative flex min-h-[68dvh] flex-col items-start justify-end gap-5 pb-16 pt-40">
            <button
              type="button"
              onClick={() => setOpenId(null)}
              className="inline-flex items-center gap-2 font-[family-name:var(--font-rune)] text-xs font-bold uppercase tracking-[.18em] text-[var(--a2-gold2)] hover:text-white"
            >
              <ArrowLeft size={15} /> Voltar para Novidades
            </button>
            <span className="flex flex-wrap gap-2">
              <span className="a2-chip"><i aria-hidden="true" />{newsType(open.title)}</span>
              <span className="a2-chip"><CalendarDays size={13} />{open.subtitle}</span>
              <span className="a2-chip"><Clock3 size={13} />{readingTime(open.description)}</span>
            </span>
            <h1 className="a2-giant max-w-4xl break-words text-4xl leading-[1.14] text-[var(--a2-parch)] sm:text-5xl lg:text-6xl">{open.title}</h1>
          </div>
        </section>
        <section className="texture-parchment a2-sec-parch py-16 md:py-20">
          <div className="a2-wrap grid gap-12 lg:grid-cols-[1fr_320px]">
            <article className="max-w-3xl">
              {open.description.split(/\n+/).filter(Boolean).map((p, i) => (
                <p key={i} className={`leading-[1.85] text-[#2c2618] ${i === 0 ? "text-lg md:text-xl" : "mt-6 text-base md:text-lg"}`}>
                  {p}
                </p>
              ))}
              {open.link ? (
                <a href={open.link} target="_blank" rel="noreferrer" className="a2-btn a2-btn-gold gold-sweep mt-10">
                  {settings.newsCtaText} <ExternalLink size={16} />
                </a>
              ) : null}
              <div className="a2-rule my-12" />
              <nav aria-label="Novidade anterior e próxima" className="grid gap-4 sm:grid-cols-2">
                {prev ? (
                  <button type="button" onClick={() => setOpenId(prev.id)} className="a2-card border border-[rgba(138,100,32,.45)] bg-[rgba(255,252,240,.6)] p-5 text-left">
                    <span className="inline-flex items-center gap-2 font-[family-name:var(--font-rune)] text-[11px] uppercase tracking-[.24em] text-[var(--a2-gold2)]">
                      <ArrowLeft size={13} /> Mais recente
                    </span>
                    <span className="a2-giant mt-2 block text-lg leading-snug text-[#1c1710]">{prev.title}</span>
                  </button>
                ) : <span />}
                {next ? (
                  <button type="button" onClick={() => setOpenId(next.id)} className="a2-card border border-[rgba(138,100,32,.45)] bg-[rgba(255,252,240,.6)] p-5 text-right">
                    <span className="inline-flex items-center gap-2 font-[family-name:var(--font-rune)] text-[11px] uppercase tracking-[.24em] text-[var(--a2-gold2)]">
                      Anterior <ArrowRight size={13} />
                    </span>
                    <span className="a2-giant mt-2 block text-lg leading-snug text-[#1c1710]">{next.title}</span>
                  </button>
                ) : null}
              </nav>
            </article>
            <aside className="h-fit border border-[var(--a2-line)] bg-[var(--a2-ink2)] p-6 lg:sticky lg:top-28">
              <h2 className="a2-eyebrow">Design notes</h2>
              <p className="mt-3 leading-relaxed text-[var(--a2-dim)]">
                Atualizações e bastidores de Adventure of Liberty: o que mudou, o que está sendo construído e o que
                vem a seguir no AOL.
              </p>
              <button type="button" onClick={() => nav.go("dev")} className="mt-5 inline-flex items-center gap-2 font-[family-name:var(--font-rune)] text-xs font-bold uppercase tracking-[.18em] text-[var(--a2-gold2)] hover:text-white">
                Progresso do DEV <ArrowRight size={14} />
              </button>
            </aside>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="a2-page">
      <PageHero
        eyebrow="Novidades de Liberty"
        title={<>Novidades</>}
        intro={settings.newsIntro || "Design notes, atualizações e bastidores de Adventure of Liberty: o que mudou, o que está sendo construído e o que vem a seguir no AOL."}
        bg={ART.capaRaid}
      />
      <section className="texture-parchment a2-sec-parch py-16 md:py-20">
        <div className="a2-wrap">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
            <div className="relative w-full max-w-md">
              <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--a2-gold2)]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar nas novidades…"
                aria-label="Buscar nas novidades"
                className="a2-input !pl-11"
              />
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por tipo">
              {types.map((t) => {
                const count = t === "Todas" ? news.length : news.filter((n) => newsType(n.title) === t).length;
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={type === t}
                    onClick={() => setType(t)}
                    className={`border px-4 py-2.5 font-[family-name:var(--font-rune)] text-xs font-bold uppercase tracking-[.16em] transition-colors ${
                      type === t
                        ? "border-[#8a6420] bg-[rgba(232,179,60,.22)] text-[#6e4f14]"
                        : "border-[rgba(138,100,32,.45)] text-[#5f5747] hover:border-[#8a6420] hover:text-[#1c1710]"
                    }`}
                  >
                    {t} <span className="opacity-70">({count})</span>
                  </button>
                );
              })}
            </div>
          </div>
          <p className="mt-4 text-sm text-[#5f5747]" aria-live="polite">
            {filtered.length} {filtered.length === 1 ? "novidade encontrada" : "novidades encontradas"}, da mais recente para a mais antiga.
          </p>

          {filtered.length === 0 ? (
            <div className="mt-10 border border-dashed border-[var(--a2-line)] p-10 text-center">
              <p className="a2-giant text-2xl text-[#1c1710]">Nenhuma novidade encontrada</p>
              <p className="mx-auto mt-2 max-w-md text-[#5f5747]">Ajuste a busca ou limpe os filtros para ver todas as novidades.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setType("Todas");
                }}
                className="a2-btn a2-btn-ghost mt-6 !px-6 !py-3"
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            <ol className="mt-10 flex flex-col">
              {filtered.map((n, i) => (
                <Reveal as="li" key={n.id} delay={Math.min(i, 5) * 70}>
                  <article
                    className={`group grid gap-0 border-[rgba(138,100,32,.4)] md:grid-cols-[300px_1fr] ${i === 0 ? "border-y" : "border-b"}`}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenId(n.id)}
                      aria-label={`Ler: ${n.title}`}
                      className="relative mx-auto block aspect-square w-full max-w-md overflow-hidden text-left md:h-[300px] md:w-[300px] md:max-w-none"
                      style={{ aspectRatio: "1 / 1", background: "radial-gradient(120% 120% at 50% 35%, #3a2d1a 0%, #171210 58%, #0d0a08 100%)" }}
                    >
                      <img
                        src={resolveImage(n.image)}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 h-full w-full object-cover object-center"
                        style={{ objectFit: "cover" }}
                      />
                      <span className="absolute left-4 top-4 bg-[rgba(13,10,8,.82)] px-3 py-1.5 font-[family-name:var(--font-rune)] text-[11px] font-bold uppercase tracking-[.2em] text-[var(--a2-gold2)] backdrop-blur">
                        {newsType(n.title)}
                      </span>
                    </button>
                    <div className="flex flex-col items-start justify-center gap-3 p-6 md:p-9">
                      <p className="flex flex-wrap items-center gap-4 font-[family-name:var(--font-rune)] text-[11px] uppercase tracking-[.24em] text-[#5f5747]">
                        <span className="inline-flex items-center gap-1.5"><CalendarDays size={13} className="text-[#8a6420]" />{n.subtitle}</span>
                        <span className="inline-flex items-center gap-1.5"><Clock3 size={13} className="text-[#8a6420]" />{readingTime(n.description)}</span>
                      </p>
                      <h2 className="a2-giant break-words pb-1 text-2xl leading-[1.16] text-[#1c1710] md:text-[2rem] md:leading-[1.12]">{n.title}</h2>
                      <p className="line-clamp-2 max-w-2xl break-words leading-relaxed text-[#5f5747]">{cleanSummary(n.description)}</p>
                      <button
                        type="button"
                        onClick={() => setOpenId(n.id)}
                        className="mt-1 inline-flex items-center gap-2 font-[family-name:var(--font-rune)] text-xs font-bold uppercase tracking-[.18em] text-[#8a6420] transition-colors hover:text-[#1c1710]"
                      >
                        Ler a novidade <ArrowRight size={15} className="transition-transform duration-300 group-hover:translate-x-1" />
                      </button>
                    </div>
                  </article>
                </Reveal>
              ))}
            </ol>
          )}
        </div>
      </section>
    </div>
  );
}

/* -------------------------------- Eventos -------------------------------- */
export function Eventos({ nav }: { nav: Nav }) {
  return (
    <div className="a2-page">
      <PageHero
        eyebrow="Eventos do AOL"
        title={<>Eventos</>}
        intro="Eventos especiais de Adventure of Liberty: participe, vote e acompanhe tudo o que está acontecendo no jogo."
        bg={ART.bannerEventos}
      />
      <section className="texture-parchment a2-sec-parch py-16 md:py-24">
        <div className="a2-wrap">
          <Reveal>
            <article className="a2-card grid overflow-hidden border border-[var(--a2-line)] bg-[#120d0a] lg:grid-cols-[1.2fr_1fr]">
              <div className="relative min-h-72 overflow-hidden">
                <img src={ART.keyart} alt="Herói de cabelos brancos e o dragão vermelho sobre o reino" loading="lazy" decoding="async" className="zoomable absolute inset-0 h-full w-full object-cover" />
                <span className="absolute left-5 top-5 bg-[#3a332a] px-3 py-1.5 font-[family-name:var(--font-rune)] text-[11px] font-bold uppercase tracking-[.2em] text-[#e8dcc0]">
                  Encerrado em 23/12
                </span>
              </div>
              <div className="flex flex-col items-start justify-center gap-4 p-7 md:p-10">
                <p className="a2-eyebrow flex items-center gap-2"><Trophy size={15} /> Evento anterior</p>
                <h2 className="a2-giant text-3xl leading-tight text-[var(--a2-parch)] md:text-4xl">
                  Concurso AOL — seu desenho vira um pet exclusivo
                </h2>
                <p className="leading-relaxed text-[var(--a2-dim)]">
                  O desenho vencedor vira um pet exclusivo e um spawn dentro do jogo. O concurso foi encerrado em 23 de
                  dezembro, às 22h59 — o regulamento e o resultado vivem na página oficial do evento.
                </p>
                <a
                  href={`${OFFICIAL}/eventos/concurso-aol`}
                  target="_blank"
                  rel="noreferrer"
                  className="a2-btn a2-btn-ghost gold-sweep mt-2 !px-6 !py-3.5"
                >
                  Ver o evento no oficial <ExternalLink size={15} />
                </a>
              </div>
            </article>
          </Reveal>
          <Reveal delay={120} className="mt-6">
            <div className="flex flex-col items-start justify-between gap-5 border border-dashed border-[rgba(138,100,32,.55)] p-7 md:flex-row md:items-center md:p-9">
              <div>
                <p className="a2-eyebrow">Em breve</p>
                <h3 className="a2-giant mt-2 text-2xl text-[#1c1710] md:text-3xl">Nenhum evento ativo agora</h3>
                <p className="mt-2 max-w-xl text-[#5f5747]">
                  Quando o próximo evento abrir, ele aparece aqui com prazo e contagem — sem urgência inventada. Os
                  anúncios saem primeiro nas Novidades e no Discord oficial.
                </p>
              </div>
              <button type="button" onClick={() => nav.go("novidades")} className="a2-btn a2-btn-gold gold-sweep shrink-0 !px-6 !py-3.5">
                Acompanhar novidades <ArrowRight size={16} />
              </button>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}

/* ---------------------------------- DEV ---------------------------------- */
/* Percentuais reais lidos do site oficial (adventureofliberty.com/dev,
   chave "progresso" do site_content) em 28/12/2026. Como no oficial, a %
   de cada categoria é a média dos itens dela e o progresso geral é a
   média de todos os itens — calculados aqui, nunca digitados. */
const DEV_CATEGORIES: { name: string; items: { title: string; percent: number; description: string }[] }[] = [
  { name: "Mundo", items: [
    { title: "Red Forest", percent: 90, description: "O primeiro mapa do jogo, com suas árvores vermelhas gigantes." },
    { title: "Ninho da Aranha (Dungeon)", percent: 65, description: "Dungeon para 8 jogadores nas profundezas tomadas por teias." },
    { title: "Novos mapas", percent: 20, description: "Novas regiões do mundo em criação." },
    { title: "Liberty City", percent: 50, description: "Cidade principal de Adventure of Liberty." },
    { title: "Umbrakar", percent: 40, description: "Um novo mapa lendário, com novas aventuras para os heróis de Liberty, aguardem, em breve disponível no jogo, fiquem atentos às novidades!" },
  ]},
  { name: "História", items: [
    { title: "História principal", percent: 45, description: "A trama central de Adventure of Liberty." },
    { title: "Quests", percent: 45, description: "Missões e objetivos espalhados pelo mundo." },
  ]},
  { name: "Classes", items: [
    { title: "Guerreiro", percent: 85, description: "Tanque de linha de frente, armadura prateada e capa vermelha." },
    { title: "Mago", percent: 70, description: "Dano mágico de longo alcance com cajado de cristal." },
    { title: "Curandeiro", percent: 65, description: "Cura e suporte para manter o grupo de pé." },
    { title: "Assassino", percent: 75, description: "Ataques rápidos e precisos vindos das sombras." },
    { title: "Arcano", percent: 90, description: "Magia angelical em branco, azul e ouro." },
    { title: "Necromante", percent: 0, description: "Em desenvolvimento" },
    { title: "Dracomante", percent: 0, description: "Em desenvolvimento" },
    { title: "Vampiro", percent: 0, description: "Em desenvolvimento" },
    { title: "Orc", percent: 0, description: "Em desenvolvimento" },
    { title: "Troll", percent: 0, description: "Em desenvolvimento" },
    { title: "Xamã", percent: 0, description: "Em desenvolvimento" },
    { title: "Paladino", percent: 0, description: "Em desenvolvimento" },
  ]},
  { name: "Mobs", items: [
    { title: "Red Fungo", percent: 100, description: "O primeiro mob do jogo, habitante da Red Forest." },
    { title: "Aranhas do Ninho", percent: 100, description: "As criaturas que guardam o Ninho da Aranha." },
    { title: "Bosses", percent: 30, description: "Chefões colossais das dungeons e do mundo." },
    { title: "Aliens", percent: 100, description: "" },
    { title: "Demon Kurt", percent: 100, description: "" },
  ]},
];
const devAvg = (items: { percent: number }[]) =>
  items.length ? Math.round(items.reduce((s, i) => s + i.percent, 0) / items.length) : 0;

function DevBar({ percent, label, big = false }: { percent: number; label: string; big?: boolean }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setOn(true);
      return;
    }
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          setOn(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      role="progressbar"
      aria-label={`${label}: ${percent}%`}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`w-full overflow-hidden rounded-full border border-[rgba(138,100,32,.45)] bg-[rgba(20,18,14,.14)] ${big ? "h-5" : "h-3.5"}`}
    >
      <div className="a2-dev-bar" data-on={on} style={{ "--a2-pct": `${percent}%` } as React.CSSProperties} />
    </div>
  );
}

export function Dev({ nav }: { nav: Nav }) {
  const overall = devAvg(DEV_CATEGORIES.flatMap((c) => c.items));
  const [openCat, setOpenCat] = useState<number | null>(0);
  return (
    <div className="a2-page">
      <CenteredHero
        eyebrow="DEV"
        title={<span className="text-[10.5vw] leading-[1.1] sm:text-6xl lg:text-7xl">Progresso do <span className="a2-gold-text">desenvolvimento</span></span>}
        intro="Acompanhe a criação de Adventure of Liberty"
        bg={ART.classesBg}
      />
      <section className="texture-parchment a2-sec-parch py-16 md:py-24">
        <div className="a2-wrap">
          <Reveal>
            <p className="max-w-3xl text-base leading-relaxed text-[#3d3627] md:text-lg">
              Abra categoria por categoria e acompanhe como o mundo de Adventure of Liberty está sendo construído:
              mapas, dungeons, história, classes e mobs. As barras sobem conforme cada parte do jogo avança — volte
              sempre para conferir o que mudou.
            </p>
          </Reveal>

          <Reveal delay={80} className="mt-12 border border-[rgba(138,100,32,.5)] bg-[rgba(255,252,240,.65)] p-6 md:p-9">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="a2-giant text-2xl text-[#1c1710] md:text-3xl">Progresso geral</h2>
              <p className="a2-giant text-5xl leading-none text-[#8a6420] md:text-6xl" aria-hidden="true">{overall}%</p>
            </div>
            <div className="mt-5">
              <DevBar percent={overall} label="Progresso geral do desenvolvimento" big />
            </div>
            <p className="mt-3 text-sm text-[#5f5747]">
              Média de todos os itens das categorias abaixo, como na página DEV do site oficial.
            </p>
          </Reveal>

          <div className="mt-8 flex flex-col gap-4">
            {DEV_CATEGORIES.map((cat, ci) => {
              const pct = devAvg(cat.items);
              const open = openCat === ci;
              return (
                <Reveal key={cat.name} delay={ci * 70}>
                  <article className="border border-[rgba(138,100,32,.5)] bg-[rgba(255,252,240,.65)]">
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenCat(open ? null : ci)}
                      className="flex w-full flex-col gap-3 p-6 text-left md:p-7"
                    >
                      <span className="flex w-full items-center justify-between gap-4">
                        <span className="a2-giant text-2xl text-[#1c1710] md:text-3xl">{cat.name}</span>
                        <span className="flex items-center gap-3">
                          <span className="a2-giant text-2xl text-[#8a6420]" aria-hidden="true">{pct}%</span>
                          <ChevronDown size={22} className={`text-[#8a6420] transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
                        </span>
                      </span>
                      <DevBar percent={pct} label={`Categoria ${cat.name}`} />
                    </button>
                    <div className="grid transition-all duration-500" style={{ gridTemplateRows: open ? "1fr" : "0fr", opacity: open ? 1 : 0 }}>
                      <div className="min-h-0 overflow-hidden">
                        <ul className="flex flex-col gap-5 border-t border-[rgba(138,100,32,.35)] px-6 py-6 md:px-7">
                          {cat.items.map((item) => (
                            <li key={item.title}>
                              <div className="flex items-baseline justify-between gap-4">
                                <h3 className="font-[family-name:var(--font-rune)] text-[15px] font-bold uppercase tracking-[.08em] text-[#1c1710]">
                                  {item.title}
                                </h3>
                                <span className="font-[family-name:var(--font-rune)] text-sm font-bold text-[#8a6420]" aria-hidden="true">
                                  {item.percent}%
                                </span>
                              </div>
                              <div className="mt-2">
                                <DevBar percent={item.percent} label={item.title} />
                              </div>
                              {item.description ? (
                                <p className="mt-2 text-sm leading-relaxed text-[#5f5747]">{item.description}</p>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>

          <Reveal delay={120} className="mt-10 flex flex-col items-start justify-between gap-5 border border-[rgba(138,100,32,.5)] bg-[#171210] p-6 md:flex-row md:items-center md:p-8">
            <div className="flex items-start gap-4">
              <Sparkles size={26} className="mt-1 shrink-0 text-[var(--a2-gold2)]" />
              <div>
                <h3 className="a2-giant text-2xl text-[var(--a2-parch)]">Design notes</h3>
                <p className="mt-1 max-w-xl text-[var(--a2-dim)]">
                  As atualizações do projeto são publicadas em Novidades e no Discord oficial. Percentuais lidos da
                  página DEV oficial em 28/12/2026.
                </p>
              </div>
            </div>
            <span className="flex flex-wrap gap-3">
              <button type="button" onClick={() => nav.go("novidades")} className="a2-btn a2-btn-gold gold-sweep !px-6 !py-3.5">
                Ler as novidades <ArrowRight size={16} />
              </button>
              <a href={`${OFFICIAL}/dev`} target="_blank" rel="noreferrer" className="a2-btn a2-btn-ghost !px-6 !py-3.5">
                DEV no oficial <ExternalLink size={15} />
              </a>
            </span>
          </Reveal>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------- Youtubers ------------------------------- */
/* Canais, descrições e artes reais do site oficial (tabela youtubers,
   lida em 28/12/2026). Posts do canal: nenhum publicado no oficial até
   essa data — a página interna mostra isso com honestidade. */
export const YOUTUBERS = [
  {
    name: "Rynzuk",
    slug: "rynzuk",
    channelUrl: "https://www.youtube.com/@RynzukAOL/videos",
    text: "Rynzuk é youtuber, trazendo novidades para a comunidade e transformando cada vez mais AOL em um mundo melhor, atualizado e mais unido além de moderar o AOL, trazendo eventos incríveis, suporte ao jogador e novidades diretamente para vocês.",
    img: ART.youtuberRynzuk,
    banner: ART.bannerYoutubers,
  },
  {
    name: "DotzKurt",
    slug: "dotzkurt",
    channelUrl: "https://www.youtube.com/@dotzkurt",
    text: "Kurt é um Influenciador e Moderador oficial do AOL, seu papel é fundamental para compartilhar o desenvolvimento do jogo, interagir com a comunidade, dando suporte de moderação e muito mais, a equipe do Adventure of Liberty agradece muito por seu trabalho de divulgação.",
    img: ART.youtuberDotzkurt,
    banner: ART.youtuberDotzkurtBanner,
  },
];

export function Youtubers({ nav }: { nav: Nav }) {
  return (
    <div className="a2-page">
      <PageHero
        eyebrow="Comunidade"
        title={<>Youtubers</>}
        intro="Os criadores que mostram o AOL para o mundo: conheça os canais, assista aos vídeos e acompanhe as novidades de cada um."
        bg={ART.bannerYoutubers}
      />
      <section className="texture-parchment a2-sec-parch py-16 md:py-24">
        <div className="a2-wrap grid gap-6 md:grid-cols-2">
          {YOUTUBERS.map((c, i) => (
            <Reveal key={c.slug} delay={i * 120}>
              <article className="a2-card group relative overflow-hidden border border-[var(--a2-line)] bg-[#120d0a]">
                <div className="relative overflow-hidden">
                  <img src={c.img} alt={`${c.name} — arte oficial do canal`} loading="lazy" decoding="async" className="aspect-[16/10] w-full bg-[#120d0a] object-contain" />
                  <span className="absolute left-5 top-5 flex h-12 w-12 items-center justify-center bg-[#c8102e] text-white shadow-[0_12px_28px_-8px_rgba(200,16,46,.8)]">
                    <Clapperboard size={24} />
                  </span>
                </div>
                <div className="p-6 md:p-8">
                  <h2 className="a2-giant text-3xl text-[var(--a2-parch)] md:text-4xl">{c.name}</h2>
                  <p className="mt-3 leading-relaxed text-[var(--a2-dim)]">{c.text}</p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <a href={c.channelUrl} target="_blank" rel="noreferrer" className="a2-btn a2-btn-gold gold-sweep !px-6 !py-3.5">
                      <Play size={16} /> Ver Canal
                    </a>
                    <button type="button" onClick={() => nav.go("youtuber", c.slug)} className="a2-btn a2-btn-ghost !px-6 !py-3.5">
                      Vídeos e novidades
                    </button>
                  </div>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </section>
    </div>
  );
}

export function YoutuberPosts({ slug, nav }: { slug: string; nav: Nav }) {
  const channel = YOUTUBERS.find((c) => c.slug === slug) ?? YOUTUBERS[0];
  if (!channel) return null;
  return (
    <div className="a2-page">
      <PageHero eyebrow="Comunidade • Youtubers" title={<>{channel.name}</>} intro={channel.text} bg={channel.banner}>
        <span className="flex flex-wrap gap-3">
          <a href={channel.channelUrl} target="_blank" rel="noreferrer" className="a2-btn a2-btn-gold gold-sweep">
            <Play size={16} /> Ver Canal no YouTube
          </a>
          <button type="button" onClick={() => nav.go("youtubers")} className="a2-btn a2-btn-ghost">
            <ArrowLeft size={16} /> Voltar para Youtubers
          </button>
        </span>
      </PageHero>
      <section className="a2-sec-teal py-16 md:py-24">
        <div className="a2-wrap">
          <ChapterHead
            eyebrow="Do canal"
            title={<>Vídeos e <span className="a2-gold-text">novidades</span></>}
            intro={`Os posts de ${channel.name} publicados no AOL aparecem aqui.`}
          />
          <Reveal delay={100} className="mt-12">
            <div className="flex flex-col items-start gap-5 border border-dashed border-[rgba(232,179,60,.55)] bg-[rgba(13,10,8,.4)] p-7 md:p-10">
              <Clapperboard size={30} className="text-[var(--a2-gold2)]" />
              <h3 className="a2-giant text-2xl text-[var(--a2-parch)] md:text-3xl">
                Nenhum post publicado ainda
              </h3>
              <p className="max-w-2xl leading-relaxed text-[#d9e4dc]">
                Conferido no site oficial em 28/12/2026: {channel.name} ainda não publicou posts nesta seção. Os
                vídeos e novidades do canal estão no YouTube oficial dele — e as novidades do jogo, em Novidades.
              </p>
              <span className="flex flex-wrap gap-3">
                <a href={channel.channelUrl} target="_blank" rel="noreferrer" className="a2-btn a2-btn-gold gold-sweep !px-6 !py-3.5">
                  <Play size={16} /> Ver Canal
                </a>
                <button type="button" onClick={() => nav.go("novidades")} className="a2-btn a2-btn-ghost !px-6 !py-3.5">
                  Novidades do AOL <ArrowRight size={16} />
                </button>
              </span>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------- Apoiadores ------------------------------- */
/* Apoiadores reais do oficial (tabela supporters, 28/12/2026).
   Vitrine local (não o PeopleShowcase do core): o NOME aparece só fora
   do card, à esquerda, em qualquer estado (selecionado ou vizinho);
   sobre a imagem vai apenas o TÍTULO ("O Primeiro" etc.). */
type Supporter = { name: string; role: string; text: string; image: string };
function SupportersShowcase({ people }: { people: Supporter[] }) {
  const [sel, setSel] = useState(0);
  const member = people[Math.min(sel, people.length - 1)] ?? people[0];
  if (!member) return null;
  return (
    <div className="a2-wrap grid items-center gap-14 lg:grid-cols-[1fr_1.1fr]">
      <div>
        <ChapterHead
          eyebrow="Quem ergueu este mundo"
          title={<>Os <span className="a2-gold-text">guardiões</span></>}
          intro="Toque em cada guardião para conhecer quem mantém a chama de Liberty acesa durante os testes do Alpha."
          tone="light"
        />
        <Reveal delay={140} className="mt-10">
          <h3 className="a2-giant break-words text-4xl leading-[1.12] text-[#1c1710] md:text-5xl">{member.name}</h3>
          <p className="mt-4 max-w-lg leading-relaxed text-[#5f5747]">{member.text}</p>
          <div className="mt-8 flex items-center gap-3">
            <button
              type="button"
              aria-label="Apoiador anterior"
              onClick={() => setSel((sel + people.length - 1) % people.length)}
              className="flex h-12 w-12 items-center justify-center border border-[rgba(138,100,32,.5)] text-[#8a6420] transition-colors hover:border-[var(--a2-gold)] hover:text-[#1c1710]"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              aria-label="Próximo apoiador"
              onClick={() => setSel((sel + 1) % people.length)}
              className="flex h-12 w-12 items-center justify-center border border-[rgba(138,100,32,.5)] text-[#8a6420] transition-colors hover:border-[var(--a2-gold)] hover:text-[#1c1710]"
            >
              <ChevronRight size={20} />
            </button>
            <span className="ml-2 font-[family-name:var(--font-rune)] text-sm tracking-[.24em] text-[#5f5747]">
              {String(sel + 1).padStart(2, "0")} / {String(people.length).padStart(2, "0")}
            </span>
          </div>
        </Reveal>
      </div>
      <Reveal delay={100}>
        <div className="relative mx-auto flex max-w-xl items-end justify-center gap-3 md:gap-5">
          {people.map((m, i) => {
            const isSel = i === sel;
            return (
              <button
                key={m.name}
                type="button"
                onClick={() => setSel(i)}
                aria-label={`Ver ${m.name} — ${m.role}`}
                aria-pressed={isSel}
                className="group relative overflow-hidden border text-left transition-all duration-700"
                style={{
                  flex: isSel ? "1.55 1 0%" : "1 1 0%",
                  borderColor: isSel ? "rgba(232,179,60,.8)" : "var(--a2-line)",
                  background: isSel
                    ? "radial-gradient(100% 80% at 50% 100%, rgba(232,179,60,.22), #171210 70%)"
                    : "#120d0a",
                  boxShadow: isSel ? "0 30px 60px -20px rgba(0,0,0,.9)" : "none",
                }}
              >
                <img
                  src={m.image}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-[340px] w-full object-cover object-[center_18%] transition-all duration-700 md:h-[440px]"
                  style={{
                    filter: isSel ? "none" : "saturate(.5) brightness(.65)",
                    // Dao: nome embutido no topo da arte oficial — crop forte
                    // (zoom + deslocamento) esconde o nome; só título no card.
                    transform: m.name === "Dao" ? "scale(1.62) translateY(11%)" : isSel ? "scale(1.03)" : "scale(.97)",
                    objectPosition: m.name === "Dao" ? "center 34%" : undefined,
                  }}
                />
                {/* Só o título sobre a imagem — nunca o nome. */}
                <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[rgba(13,10,8,.92)] via-[rgba(13,10,8,.55)] to-transparent px-2 pb-3 pt-10 text-center font-[family-name:var(--font-rune)] text-[10px] font-bold uppercase leading-tight tracking-[.18em] text-[var(--a2-gold2)] sm:text-[11px]">
                  {m.role}
                </span>
              </button>
            );
          })}
        </div>
      </Reveal>
    </div>
  );
}
export function Apoiadores({ settings }: { settings: Settings }) {
  const supporters = [
    { name: "Black Doom", role: "O Primeiro", text: "O primeiro apoiador oficial de Adventure of Liberty, eternizado entre os que ergueram este mundo.", image: ART.apoiadorBlackDoom },
    { name: "Dao", role: "O Segundo", text: "Guardião que mantém a chama de Liberty acesa durante os testes do Alpha.", image: ART.apoiadorDao },
    { name: "Prado etercronal", role: "O Terceiro", text: "Guardião que mantém a chama de Liberty acesa durante os testes do Alpha.", image: ART.apoiadorPrado },
  ];
  return (
    <div className="a2-page">
      <PageHero
        eyebrow="Comunidade"
        title={<>Apoiadores <span className="a2-gold-text">oficiais</span></>}
        intro="Quem acredita no AOL e ajuda o jogo a crescer: conheça os apoiadores oficiais de Adventure of Liberty."
        bg={ART.bannerApoiadores}
      />
      <section className="texture-parchment a2-sec-parch relative overflow-hidden py-16 md:py-24">
        <SupportersShowcase people={supporters} />
        <div className="a2-wrap">
          <Reveal delay={140} className="mt-16">
            <div className="grid items-center gap-8 border border-[rgba(138,100,32,.55)] bg-[#171210] p-7 md:grid-cols-[1fr_auto] md:p-10">
              <div>
                <p className="a2-eyebrow">Seja um Apoiador</p>
                <h3 className="a2-giant mt-2 text-3xl text-[var(--a2-parch)] md:text-4xl">Grave seu nome entre os que ergueram este mundo</h3>
                <p className="mt-3 max-w-2xl leading-relaxed text-[var(--a2-dim)]">
                  Apoie o AOL durante os testes e seja eternizado. O apoio é feito por Pix (QR Code + copiar e colar)
                  na página oficial de Apoiadores — QR Code válido apenas para o Brasil; fora do Brasil, PayPal via
                  Discord, falando com o Ozy.
                </p>
              </div>
              <span className="flex flex-col gap-3">
                <a href={`${OFFICIAL}/apoiadores`} target="_blank" rel="noreferrer" className="a2-btn a2-btn-gold gold-sweep">
                  Apoiar no site oficial <ExternalLink size={16} />
                </a>
                <a href={settings.socialDiscord} target="_blank" rel="noreferrer" className="a2-btn a2-btn-ghost">
                  Falar com o Ozy no Discord
                </a>
              </span>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="a2-label">{label}</label>
      {children}
      {error ? <p className="mt-1.5 text-sm text-[#ff8f9d]" role="alert">{error}</p> : null}
    </div>
  );
}

const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

/* -------------------------------- Suporte -------------------------------- */
export function Suporte({ settings, nav }: { settings: Settings; nav: Nav }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("Conta e acesso");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (name.trim().length < 2) err.name = "Informe o seu nome ou nick.";
    if (!emailOk(email)) err.email = "Informe um e-mail válido para a resposta.";
    if (message.trim().length < 10) err.message = "Conte o problema com pelo menos 10 caracteres.";
    setErrors(err);
    setDone(Object.keys(err).length === 0);
  };
  return (
    <div className="a2-page">
      <CenteredHero
        eyebrow="Suporte"
        title={<>Central de <span className="a2-gold-text">Suporte</span></>}
        intro="Encontre a solução ou abra um ticket com a equipe do AOL."
        bg={ART.hero}
      />
      <section className="texture-parchment a2-sec-parch py-16 md:py-24">
        <div className="a2-wrap grid items-start gap-10 lg:grid-cols-[1fr_1.15fr]">
          <Reveal className="flex flex-col gap-5">
            <div className="a2-card border border-[var(--a2-line)] bg-[var(--a2-ink2)] p-7">
              <h2 className="a2-giant text-2xl text-[var(--a2-parch)]">Esqueceu a senha?</h2>
              <p className="mt-2 leading-relaxed text-[var(--a2-dim)]">
                Receba um código no e-mail da sua conta e crie uma senha nova agora mesmo.
              </p>
              <button type="button" onClick={() => nav.go("conta")} className="a2-btn a2-btn-gold gold-sweep mt-5 !px-6 !py-3.5">
                Recuperar senha
              </button>
            </div>
            <div className="a2-card border border-[var(--a2-line)] bg-[var(--a2-ink2)] p-7">
              <h2 className="a2-giant text-2xl text-[var(--a2-parch)]">Perguntas frequentes</h2>
              <p className="mt-2 leading-relaxed text-[var(--a2-dim)]">
                Alpha, plataformas, classes e grupo: as respostas mais procuradas estão no FAQ.
              </p>
              <button type="button" onClick={() => nav.go("home", "faq")} className="a2-btn a2-btn-ghost mt-5 !px-6 !py-3.5">
                Abrir o FAQ <ArrowRight size={15} />
              </button>
            </div>
            <div className="border border-[var(--a2-line)] bg-[rgba(13,10,8,.55)] p-7">
              <p className="leading-relaxed text-[var(--a2-dim)]">
                Contato oficial:{" "}
                <a href={`mailto:${settings.contactEmail}`} className="font-semibold text-[var(--a2-gold2)] underline decoration-[rgba(232,179,60,.4)] underline-offset-4 hover:text-white">
                  {settings.contactEmail}
                </a>
                . A equipe nunca pede a sua senha.
              </p>
            </div>
          </Reveal>
          <Reveal delay={120}>
            <div className="a2-frame border border-[var(--a2-line)] bg-[#120d0a] p-6 md:p-9">
              <h2 className="a2-giant flex items-center gap-3 text-3xl text-[var(--a2-parch)]">
                <Ticket size={28} className="text-[var(--a2-gold2)]" /> Abra um ticket
              </h2>
              {done ? (
                <div className="mt-8 flex flex-col items-start gap-4" role="status">
                  <CheckCircle2 size={40} className="text-[var(--a2-gold2)]" />
                  <h3 className="a2-giant text-2xl text-[var(--a2-parch)]">Ticket pronto para enviar!</h3>
                  <p className="leading-relaxed text-[var(--a2-dim)]">
                    Confira o resumo e envie para a equipe pelo seu e-mail — a resposta chega no endereço que você
                    informou. A equipe nunca pede a sua senha.
                  </p>
                  <pre className="w-full whitespace-pre-wrap border border-[var(--a2-line)] bg-[rgba(13,10,8,.7)] p-4 text-sm leading-relaxed text-[#e8dcc0]">
                    {`Assunto: ${subject}\nNome/nick: ${name}\nE-mail: ${email}\n\n${message}`}
                  </pre>
                  <span className="flex flex-wrap gap-3">
                    <a
                      href={`mailto:${settings.contactEmail}?subject=${encodeURIComponent(`[Suporte AOL] ${subject}`)}&body=${encodeURIComponent(`Nome/nick: ${name}\nE-mail: ${email}\n\n${message}`)}`}
                      className="a2-btn a2-btn-gold gold-sweep !px-6 !py-3.5"
                    >
                      Enviar ticket por e-mail <ExternalLink size={15} />
                    </a>
                    <button type="button" onClick={() => setDone(false)} className="a2-btn a2-btn-ghost !px-6 !py-3.5">
                      Editar ticket
                    </button>
                  </span>
                </div>
              ) : (
                <form onSubmit={submit} noValidate className="mt-8 flex flex-col gap-5">
                  <Field label="Nome ou nick" error={errors.name}>
                    <input className="a2-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Como a equipe te chama" maxLength={80} />
                  </Field>
                  <Field label="E-mail" error={errors.email}>
                    <input className="a2-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@exemplo.com" autoComplete="email" maxLength={160} />
                  </Field>
                  <Field label="Assunto">
                    <select className="a2-input" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Assunto do ticket">
                      {["Conta e acesso", "Download e instalação", "Jogo e bugs", "Comunidade e conduta", "Apoiadores e Pix", "Outro"].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Mensagem" error={errors.message}>
                    <textarea
                      className="a2-input min-h-36 resize-y"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Conte o que aconteceu, com o máximo de detalhes…"
                      maxLength={2000}
                    />
                  </Field>
                  <button type="submit" className="a2-btn a2-btn-gold gold-sweep w-full">
                    Preparar ticket
                  </button>
                </form>
              )}
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}

/* --------------------------------- Legal --------------------------------- */
const LEGAL_TEXT: Record<LegalId, { intro: string; sections: [string, string][] }> = {
  termos: {
    intro: "Documento oficial do AOL — Adventure of Liberty. Responsável pelo projeto: Christiano Farias. Contato oficial: contato@adventureofliberty.com.",
    sections: [
      ["Aceitação", "Ao usar o site e o jogo Adventure of Liberty, você aceita estes Termos de Serviço. Se não concordar, não utilize o serviço."],
      ["Sobre o AOL", "Adventure of Liberty é um MMORPG independente em desenvolvimento, com contas, personagens, mapas, combate, guildas e eventos."],
      ["Cadastro e segurança", "Você é responsável pela sua conta e pela sua senha. A equipe do AOL nunca pede a sua senha, nem no jogo, nem no Discord, nem por e-mail."],
      ["Itens e moedas virtuais", "Itens e moedas virtuais não têm propriedade financeira. É proibido vender conta ou item por dinheiro real fora dos canais oficiais."],
      ["Disponibilidade e alterações", "O serviço pode passar por manutenções e alterações, especialmente durante o Alpha Fechado. Estes Termos podem ser atualizados, com a versão vigente publicada nesta página."],
      ["Legislação", "Aplica-se a legislação brasileira. Dúvidas: contato@adventureofliberty.com ou a Central de Suporte."],
    ],
  },
  privacidade: {
    intro: "Como o AOL trata os seus dados, conforme a Lei nº 13.709/2018 (LGPD). Responsável: Christiano Farias. Contato: contato@adventureofliberty.com.",
    sections: [
      ["Dados coletados", "Dados de conta e de jogo (nick, e-mail, data de nascimento), dados técnicos de navegação, dados de comunidade e, quando houver, dados de pagamento via canais oficiais."],
      ["Finalidades e bases legais", "Operar contas e o jogo, dar suporte, manter a comunidade e cumprir obrigações legais, nas bases do art. 7º da LGPD."],
      ["Compartilhamento", "O AOL não vende os seus dados. Compartilhamentos acontecem apenas com provedores necessários à operação (hospedagem, e-mail) e por obrigação legal."],
      ["Seus direitos", "Você pode solicitar acesso, correção, eliminação e demais direitos do art. 18 da LGPD pelo e-mail de contato. Também pode peticionar à ANPD."],
      ["Crianças e adolescentes", "O tratamento de dados de crianças e adolescentes segue o art. 14 da LGPD, com atenção ao melhor interesse."],
      ["Cookies", "Detalhes na Política de Cookies. Suas escolhas podem ser alteradas em “Gerenciar cookies”, no rodapé."],
    ],
  },
  conduta: {
    intro: "As regras de convivência da comunidade de Adventure of Liberty, dentro e fora do jogo.",
    sections: [
      ["Respeito", "Trate todos os jogadores com respeito. O reino é de todos."],
      ["Condutas proibidas", "Assédio, discurso de ódio, doxxing, spam, fraude, exploração de falhas e qualquer conduta ilegal são proibidos."],
      ["Chat, nomes e guildas", "Nomes de personagens e guildas e mensagens no chat devem seguir estas regras; a equipe pode intervir."],
      ["Denúncias e aplicação", "Denuncie pelo Suporte. As penalidades seguem a Política de Banimentos, de advertência a banimento permanente."],
    ],
  },
  banimentos: {
    intro: "Como o AOL aplica penalidades, com critérios claros e direito a recurso.",
    sections: [
      ["Infrações", "Trapaças, fraudes, comportamento abusivo e abuso de sistemas são infrações passíveis de penalidade."],
      ["Penalidades", "Da advertência ao banimento permanente, conforme a gravidade e a reincidência."],
      ["Recursos", "Você pode recorrer pelo e-mail contato@adventureofliberty.com ou pela Central de Suporte, apresentando as suas evidências."],
      ["Segurança", "Abuso de denúncias também é infração. A equipe protege os dados e a segurança das contas envolvidas."],
    ],
  },
  compras: {
    intro: "Regras de compras e reembolsos quando houver pagamento oficial no AOL.",
    sections: [
      ["Compras virtuais", "Compras dependem de pagamento oficial e são confirmadas pelos canais do AOL. Moedas virtuais não se convertem em dinheiro."],
      ["Reembolsos", "Reembolsos seguem o Código de Defesa do Consumidor e as regras do meio de pagamento utilizado."],
      ["Compras não reconhecidas e fraudes", "Compras não reconhecidas, fraudes e estornos indevidos podem levar à suspensão da conta até a apuração."],
      ["Disponibilidade", "Itens e serviços dependem da disponibilidade do jogo, especialmente durante o Alpha."],
    ],
  },
  conteudo: {
    intro: "Regras sobre o conteúdo que você cria e compartilha em Adventure of Liberty.",
    sections: [
      ["Propriedade", "O jogador mantém os direitos sobre o conteúdo que cria."],
      ["Licença de uso", "Ao compartilhar conteúdo nos canais do AOL, você concede uma licença limitada de uso para divulgação do jogo, com crédito quando aplicável."],
      ["Eventos e concursos", "Em eventos como o Concurso AOL (pet e spawn), valem os critérios do regulamento, com créditos ao autor e sem cessão automática de direitos."],
      ["Conteúdo proibido e moderação", "Conteúdo ilegal ou que viole direitos de terceiros é removido. Denúncias de copyright: contato@adventureofliberty.com."],
    ],
  },
  cookies: {
    intro: "Quais cookies e armazenamentos este site usa, e o que cada botão do banner faz.",
    sections: [
      ["Essenciais", "Mantêm o site funcionando e lembram as suas escolhas — incluindo o registro do seu consentimento. Não podem ser desligados."],
      ["Preferências e medição", "Somente com o seu consentimento, ajudam a entender como o site é usado e a melhorar a experiência."],
      ["Suas escolhas", "“Aceitar tudo” ativa todas as categorias; “Somente o essencial” mantém só o necessário; “Negar tudo” recusa o restante, mantendo apenas o estritamente necessário."],
      ["Alterar depois", "Você pode mudar de ideia a qualquer momento em “Gerenciar cookies”, no rodapé, conforme a LGPD."],
    ],
  },
  lgpd: {
    intro: "Os seus direitos como titular de dados pessoais (Lei nº 13.709/2018).",
    sections: [
      ["Direitos do titular", "Confirmação, acesso, correção, anonimização, portabilidade, eliminação, informação sobre compartilhamento e revogação do consentimento (art. 18)."],
      ["Como exercer", "Envie a solicitação para contato@adventureofliberty.com, indicando quem é você e o que deseja. Podemos pedir confirmação de identidade para proteger a sua conta."],
      ["ANPD", "Se entender que o pedido não foi atendido, você pode peticionar à Autoridade Nacional de Proteção de Dados (ANPD)."],
    ],
  },
};

export function Legal({ doc, setDoc }: { doc: LegalId; setDoc: (d: LegalId) => void }) {
  const current = LEGAL_TEXT[doc];
  const label = LEGAL_DOCS.find((d) => d.id === doc)?.label ?? doc;
  return (
    <div className="a2-page">
      <PageHero eyebrow="Institucional" title={<>{label}</>} intro={current.intro} />
      <section className="texture-parchment a2-sec-parch py-14 md:py-20">
        <div className="a2-wrap grid items-start gap-10 lg:grid-cols-[300px_1fr]">
          <nav aria-label="Documentos legais" className="flex flex-col border border-[var(--a2-line)] bg-[var(--a2-ink2)] p-2 lg:sticky lg:top-28">
            {LEGAL_DOCS.map((d) => (
              <button
                key={d.id}
                type="button"
                aria-current={doc === d.id ? "page" : undefined}
                onClick={() => setDoc(d.id)}
                className={`min-h-11 px-4 text-left text-[15px] transition-colors ${
                  doc === d.id ? "bg-[rgba(232,179,60,.14)] font-semibold text-[var(--a2-gold2)]" : "text-[#e8dcc0] hover:bg-[rgba(232,179,60,.07)] hover:text-white"
                }`}
              >
                {d.label}
              </button>
            ))}
          </nav>
          <article className="max-w-3xl">
            {current.sections.map(([h, p], i) => (
              <Reveal key={h} delay={Math.min(i, 4) * 60} className={i > 0 ? "mt-10" : ""}>
                <h2 className="a2-giant text-2xl text-[#1c1710]">
                  <span className="mr-3 text-[#8a6420]">{i + 1}.</span>
                  {h}
                </h2>
                <p className="mt-3 leading-[1.85] text-[#3d3627]">{p}</p>
              </Reveal>
            ))}
            <div className="a2-rule my-12" />
            <p className="text-sm text-[#5f5747]">
              Última atualização: 16 de dezembro de 2026. Versão completa e vigente no site oficial:{" "}
              <a href={`${OFFICIAL}/termos`} target="_blank" rel="noreferrer" className="font-semibold text-[#8a6420] underline decoration-[rgba(138,100,32,.5)] underline-offset-4 hover:text-[#1c1710]">
                adventureofliberty.com
              </a>
              .
            </p>
          </article>
        </div>
      </section>
    </div>
  );
}
