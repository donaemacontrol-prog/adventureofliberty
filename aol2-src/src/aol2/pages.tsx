// AOL2 transplantado — páginas internas: Novidades (notas de desenvolvimento),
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
  Share2,
  Sparkles,
  Ticket,
  Trophy,
  Clapperboard,
} from "lucide-react";
import { ART, resolveImage } from "./assets";
import type { Aol2Content } from "../api";
import { concursoAtivo } from "./home";
import {
  ChapterHead,
  NewsCover,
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

/* Hero centralizado local (DEV e Suporte): o PageHero do core alinha à
   esquerda; aqui título/eyebrow/intro ficam centralizados e legíveis
   sobre a arte oficial, com véu escuro reforçado. `still` desliga o
   ken-burns (DEV: zero repaint contínuo, mira 60–120fps). */
function CenteredHero({ eyebrow, title, intro, bg, still = false }: { eyebrow: string; title: ReactNode; intro?: string; bg: string; still?: boolean }) {
  return (
    <section className="relative overflow-hidden">
      <img src={bg} alt="" aria-hidden="true" decoding="async" className={`${still ? "" : "a2-ken "}absolute inset-0 h-full w-full object-cover`} />
      <div className="absolute inset-0 bg-gradient-to-b from-[rgba(13,10,8,.55)] via-[rgba(13,10,8,.18)] to-[rgba(13,10,8,.9)]" />
      <div className="a2-wrap a2-hero-in relative flex min-h-[54dvh] flex-col items-center justify-end gap-4 pb-12 pt-36 md:min-h-[58dvh] md:pb-14 text-center md:pb-20">
        <span className="a2-eyebrow flex items-center justify-center gap-3" style={{ textShadow: "0 2px 14px rgba(0,0,0,.85)" }}>
          <i className="inline-block h-2 w-2 rotate-45 bg-[var(--a2-gold)]" aria-hidden="true" />
          {eyebrow}
          <i className="inline-block h-2 w-2 rotate-45 bg-[var(--a2-gold)]" aria-hidden="true" />
        </span>
        <h1
          className="a2-giant mx-auto max-w-4xl text-4xl leading-[1.08] text-[var(--a2-parch)] sm:text-5xl lg:text-6xl"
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
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/^#{1,3}\s+/gm, "")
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

/* Render da notícia: blocos do painel (imagem/vídeo/título/texto) +
   markdown (negrito, itálico, links, listas, títulos #/##/###, ---).
   Antes o SPA achatava tudo em texto puro: imagens sumiam e ** vazava. */
function inlineMd(text: string, keyBase: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g);
  return parts.map((part, i) => {
    const k = `${keyBase}-${i}`;
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={k} className="font-bold text-[#1c1710]">{part.slice(2, -2)}</strong>;
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) return <em key={k}>{part.slice(1, -1)}</em>;
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
    if (link) return <a key={k} href={link[2]} target="_blank" rel="noreferrer" className="font-semibold text-[#8a6420] underline decoration-[rgba(138,100,32,.5)] underline-offset-4 hover:text-[#1c1710]">{link[1]}</a>;
    return <span key={k}>{part}</span>;
  });
}
function mdLines(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const lines = text.split(/\n/);
  let list: string[] = [];
  const flush = () => {
    if (!list.length) return;
    const items = list; list = [];
    out.push(
      <ul key={`${keyBase}-ul-${out.length}`} className="mt-4 space-y-2.5">
        {items.map((li, i) => (
          <li key={i} className="flex gap-3 text-base leading-[1.75] text-[#2c2618] md:text-lg">
            <i aria-hidden="true" className="mt-[.65em] h-2 w-2 shrink-0 rotate-45 bg-[var(--a2-gold)]" />
            <span>{inlineMd(li, `${keyBase}-li-${i}`)}</span>
          </li>
        ))}
      </ul>,
    );
  };
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line) { flush(); return; }
    if (/^(-{3,}|\*{3,})$/.test(line)) { flush(); out.push(<div key={`${keyBase}-hr-${i}`} className="a2-rule my-10" />); return; }
    const h = line.match(/^(#{1,3})\s+(.+)$/);
    if (h) {
      flush();
      const level = h[1].length;
      out.push(level === 1
        ? <h2 key={`${keyBase}-h-${i}`} className="a2-giant mt-12 text-3xl leading-[1.15] text-[#1c1710] md:text-4xl">{inlineMd(h[2], `${keyBase}-h-${i}`)}</h2>
        : level === 2
          ? <h3 key={`${keyBase}-h-${i}`} className="a2-giant mt-10 border-b border-[rgba(138,100,32,.45)] pb-3 text-2xl leading-[1.2] text-[#6e4f14] md:text-[1.9rem]">{inlineMd(h[2], `${keyBase}-h-${i}`)}</h3>
          : <h4 key={`${keyBase}-h-${i}`} className="a2-giant mt-8 text-xl leading-snug text-[#1c1710] md:text-2xl">{inlineMd(h[2], `${keyBase}-h-${i}`)}</h4>);
      return;
    }
    const li = line.match(/^[-*•]\s+(.+)$/);
    if (li) { list.push(li[1]); return; }
    flush();
    const onlyBold = line.match(/^\*\*([^*]+)\*\*$/);
    if (onlyBold && onlyBold[1].length <= 60) {
      out.push(<p key={`${keyBase}-tag-${i}`} className="mt-5 inline-block border border-[rgba(138,100,32,.55)] bg-[rgba(232,179,60,.18)] px-3.5 py-1.5 font-[family-name:var(--font-rune)] text-xs font-bold uppercase tracking-[.2em] text-[#6e4f14]">{onlyBold[1]}</p>);
      return;
    }
    out.push(<p key={`${keyBase}-p-${i}`} className="mt-6 text-base leading-[1.85] text-[#2c2618] md:text-lg">{inlineMd(line, `${keyBase}-p-${i}`)}</p>);
  });
  flush();
  return out;
}
function NewsBody({ item }: { item: Item }) {
  const raw = (item.content ?? "").trim();
  let blocks: { type?: string; content?: string }[] | null = null;
  if (raw.startsWith("{")) {
    try {
      const parsed = JSON.parse(raw) as { blocks?: { type?: string; content?: string }[] };
      if (Array.isArray(parsed.blocks) && parsed.blocks.length) blocks = parsed.blocks;
    } catch { /* texto puro */ }
  }
  if (!blocks) return <>{mdLines(raw || item.description, "news")}</>;
  return (
    <>
      {blocks.map((b, i) => {
        const content = String(b.content ?? "").trim();
        if (!content) return null;
        const type = (b.type ?? "text").toLowerCase();
        if (type === "image" || type === "gif") {
          const src = content.startsWith("assets/") ? `/${content}` : content;
          return (
            <figure key={i} className="mt-10 overflow-hidden border border-[rgba(138,100,32,.45)] bg-[#0d0a08]">
              <img src={src} alt="" loading="lazy" decoding="async" className="block h-auto w-full object-contain" />
            </figure>
          );
        }
        if (type === "video") {
          const src = content.startsWith("assets/") ? `/${content}` : content;
          return <video key={i} src={src} controls preload="metadata" className="mt-10 block w-full border border-[rgba(138,100,32,.45)] bg-black" />;
        }
        if (type === "title") {
          return <h3 key={i} className="a2-giant mt-12 border-b border-[rgba(138,100,32,.45)] pb-3 text-2xl leading-[1.2] text-[#6e4f14] md:text-[1.9rem]">{inlineMd(content.replace(/^#{1,3}\s+/, ""), `title-${i}`)}</h3>;
        }
        return <div key={i}>{mdLines(content, `block-${i}`)}</div>;
      })}
    </>
  );
}
function newsHref(n: Item): string {
  return n.slug ? `/novidades/${encodeURIComponent(n.slug)}` : "/novidades";
}
function ShareNews({ item, dark = false }: { item: Item; dark?: boolean }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${window.location.origin}${newsHref(item)}`;
    try {
      if (navigator.share) { await navigator.share({ title: item.title, url }); return; }
      throw new Error("sem share nativo");
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
      try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { window.prompt("Copie o link da notícia:", url); }
    }
  };
  return (
    <button type="button" onClick={share} className={`inline-flex items-center gap-2 font-[family-name:var(--font-rune)] text-xs font-bold uppercase tracking-[.18em] transition-colors ${dark ? "text-[var(--a2-gold2)] hover:text-white" : "text-[#8a6420] hover:text-[#1c1710]"}`}>
      <Share2 size={15} /> {copied ? "Link copiado!" : "Compartilhar"}
    </button>
  );
}

export function Novidades({ settings, items, nav, content }: { settings: Settings; items: Item[]; nav: Nav; content: Aol2Content }) {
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
        <section className="relative overflow-hidden bg-[var(--a2-ink)]">
          {/* Capa inteira (contain), sem corte, abaixo do menu flutuante. */}
          <div className="relative mx-auto w-full max-w-[1200px] px-3 pt-28 sm:px-5 md:pt-32">
            <NewsCover src={open.image} detail className="block h-auto max-h-[62dvh] w-full border border-[var(--a2-line)] bg-[#0d0a08] object-contain" />
          </div>
          <div className="a2-wrap a2-hero-in relative flex flex-col items-start justify-end gap-5 pb-16 pt-10">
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
              <NewsBody item={open} />
              <div className="mt-10"><ShareNews item={open} /></div>
              {open.link ? (
                <a href={open.link} target="_blank" rel="noreferrer" className="a2-btn a2-btn-gold gold-sweep mt-10">
                  {settings.newsCtaText} <ExternalLink size={16} />
                </a>
              ) : null}
              <div className="a2-rule my-12" />
              <nav aria-label="Novidade anterior e próxima" className="grid gap-4 sm:grid-cols-2">
                {prev ? (
                  <a href={newsHref(prev)} className="a2-card block border border-[rgba(138,100,32,.45)] bg-[rgba(255,252,240,.6)] p-5 text-left">
                    <span className="inline-flex items-center gap-2 font-[family-name:var(--font-rune)] text-[11px] uppercase tracking-[.24em] text-[var(--a2-gold2)]">
                      <ArrowLeft size={13} /> Mais recente
                    </span>
                    <span className="a2-giant mt-2 block text-lg leading-snug text-[#1c1710]">{prev.title}</span>
                  </a>
                ) : <span />}
                {next ? (
                  <a href={newsHref(next)} className="a2-card block border border-[rgba(138,100,32,.45)] bg-[rgba(255,252,240,.6)] p-5 text-right">
                    <span className="inline-flex items-center gap-2 font-[family-name:var(--font-rune)] text-[11px] uppercase tracking-[.24em] text-[var(--a2-gold2)]">
                      Anterior <ArrowRight size={13} />
                    </span>
                    <span className="a2-giant mt-2 block text-lg leading-snug text-[#1c1710]">{next.title}</span>
                  </a>
                ) : null}
              </nav>
            </article>
            <aside className="h-fit border border-[var(--a2-line)] bg-[var(--a2-ink2)] p-6 lg:sticky lg:top-28">
              <h2 className="a2-eyebrow">Notas de desenvolvimento</h2>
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
        eyebrow={content.novidades.eyebrow}
        title={<>{content.novidades.heading}</>}
        intro={settings.newsIntro || "Notas de desenvolvimento, atualizações e bastidores de Adventure of Liberty: o que mudou, o que está sendo construído e o que vem a seguir no AOL."}
        bg={content.novidades.heroBg || ART.capaRaid}
      />
      <section
        className="texture-parchment a2-sec-parch py-16 md:py-20"
        style={content.novidades.wallpaper ? { backgroundImage: `linear-gradient(rgba(242,238,227,.93), rgba(242,238,227,.96)), url(${content.novidades.wallpaper})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}
      >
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
            <ol className="mt-12 flex flex-col gap-12 md:gap-16">
              {filtered.map((n, i) => {
                /* Godlike intercalado: capa esquerda/texto direita,
                   próxima espelhada. Entrada cruzada: a capa surge do
                   lado dela, o texto do lado oposto (stagger curto).
                   Mobile empilha sempre capa em cima, texto embaixo. */
                const mirrored = i % 2 === 1;
                return (
                <li key={n.id}>
                  <article className={`group grid items-center gap-7 border-b border-[rgba(138,100,32,.4)] pb-12 md:gap-12 md:pb-16 ${mirrored ? "md:grid-cols-[1fr_360px]" : "md:grid-cols-[360px_1fr]"}`}>
                    <Reveal from={mirrored ? "right" : "left"} delay={Math.min(i, 5) * 40} className={mirrored ? "md:order-2" : ""}>
                    <a
                      href={newsHref(n)}
                      aria-label={`Ler: ${n.title}`}
                      className="a2-card a2-lift relative mx-auto block aspect-square w-full max-w-md overflow-hidden border border-[rgba(138,100,32,.45)] text-left md:h-[360px] md:w-[360px] md:max-w-none"
                      style={{ aspectRatio: "1 / 1", background: "radial-gradient(120% 120% at 50% 35%, #3a2d1a 0%, #171210 58%, #0d0a08 100%)" }}
                    >
                      <NewsCover
                        src={n.image}
                        className="pointer-events-none absolute inset-0 h-full w-full object-contain transition-[filter] duration-500 group-hover:brightness-110"
                      />
                      <span className="absolute left-4 top-4 bg-[rgba(13,10,8,.82)] px-3 py-1.5 font-[family-name:var(--font-rune)] text-[11px] font-bold uppercase tracking-[.2em] text-[var(--a2-gold2)]">
                        {newsType(n.title)}
                      </span>
                    </a>
                    </Reveal>
                    <Reveal from={mirrored ? "left" : "right"} delay={Math.min(i, 5) * 40 + 110} className={mirrored ? "md:order-1" : ""}>
                    <div className={`flex flex-col justify-center gap-4 px-1 py-2 md:px-2 ${mirrored ? "items-start md:items-end md:text-right" : "items-start"}`}>
                      <p className="flex flex-wrap items-center gap-4 font-[family-name:var(--font-rune)] text-[11px] uppercase tracking-[.24em] text-[#5f5747]">
                        <span className="inline-flex items-center gap-1.5"><CalendarDays size={13} className="text-[#8a6420]" />{n.subtitle}</span>
                        <span className="inline-flex items-center gap-1.5"><Clock3 size={13} className="text-[#8a6420]" />{readingTime(n.description)}</span>
                      </p>
                      <h2 className="a2-giant break-words pb-1 text-2xl leading-[1.16] text-[#1c1710] md:text-[2rem] md:leading-[1.12]"><a href={newsHref(n)} className="hover:text-[#6e4f14]">{n.title}</a></h2>
                      <p className="line-clamp-2 max-w-2xl break-words leading-relaxed text-[#5f5747]">{cleanSummary(n.description)}</p>
                      <span className="mt-1 inline-flex flex-wrap items-center gap-x-6 gap-y-2">
                        <a href={newsHref(n)} className="inline-flex items-center gap-2 font-[family-name:var(--font-rune)] text-xs font-bold uppercase tracking-[.18em] text-[#8a6420] transition-colors hover:text-[#1c1710]">
                          Ler a novidade <ArrowRight size={15} className="transition-transform duration-300 group-hover:translate-x-1" />
                        </a>
                        <ShareNews item={n} />
                      </span>
                    </div>
                    </Reveal>
                  </article>
                </li>
                );
              })}
            </ol>
          )}
        </div>
      </section>
    </div>
  );
}

/* -------------------------------- Eventos -------------------------------- */
export function Eventos({ nav, content }: { nav: Nav; content: Aol2Content }) {
  // Estado calculado pela data: ativo até 31/12/2026 (23h59 Brasília).
  const ativo = concursoAtivo();
  const ev = content.eventos;
  const feat = ev.featured;
  // Chip/eyebrow antigos do admin ("Encerrado em 23/12") não vencem a
  // data real do Kaue: ativo até 31/12/2026. Valor novo editado vence.
  const featChip = feat.chip && !/23\/12/.test(feat.chip) ? feat.chip : ativo ? "Ativo até 31/12/2026" : "Encerrado em 31/12/2026";
  const featEyebrow = feat.eyebrow && !(ativo && /anterior/i.test(feat.eyebrow)) ? feat.eyebrow : ativo ? "Evento ativo" : "Evento anterior";
  return (
    <div className="a2-page">
      <PageHero
        eyebrow={ev.eyebrow}
        title={<>{ev.heading}</>}
        intro={ev.intro}
        bg={ev.banner || ART.bannerEventos}
      />
      <section className="texture-parchment a2-sec-parch py-16 md:py-24">
        <div className="a2-wrap">
          <Reveal>
            {/* Kaue 29/12: capa à esquerda + descrição à direita no
                desktop/tablet; mobile empilha, capa inteira sem corte. */}
            <article className="a2-card grid overflow-hidden border border-[var(--a2-line)] bg-[#120d0a] md:grid-cols-[1.15fr_1fr]">
              <div className="relative overflow-hidden bg-[#0d0a08] md:min-h-[320px]">
                <img src={feat.image || ART.keyart} alt="Herói de cabelos brancos e o dragão vermelho sobre o reino" loading="lazy" decoding="async" className="zoomable block h-auto w-full object-contain md:absolute md:inset-0 md:h-full" />
                <span className={`absolute left-5 top-5 px-3 py-1.5 font-[family-name:var(--font-rune)] text-[11px] font-bold uppercase tracking-[.2em] ${ativo ? "bg-[var(--a2-red)] text-white" : "bg-[#3a332a] text-[#e8dcc0]"}`}>
                  {featChip}
                </span>
              </div>
              <div className="flex min-w-0 flex-col items-start justify-center gap-4 p-7 md:p-8 lg:p-10">
                <p className="a2-eyebrow flex items-center gap-2"><Trophy size={15} /> {featEyebrow}</p>
                <h2 className="a2-giant text-3xl leading-tight text-[var(--a2-parch)] md:text-4xl">
                  {feat.title || "Concurso AOL — seu desenho vira um mascote exclusivo"}
                </h2>
                <p className="leading-relaxed text-[var(--a2-dim)]">
                  {feat.text ||
                    `O desenho vencedor vira um mascote exclusivo e um ponto de surgimento dentro do jogo. ${
                      ativo
                        ? "Participe até 31 de dezembro de 2026 — o regulamento completo vive na página oficial do evento."
                        : "O concurso foi encerrado em 31 de dezembro de 2026 — o regulamento e o resultado vivem na página oficial do evento."
                    }`}
                </p>
                <p className="flex flex-wrap gap-2">
                  <span className="a2-chip"><i aria-hidden="true" />{ativo ? "Estado: ativo" : "Estado: encerrado"}</span>
                  <span className="a2-chip"><CalendarDays size={13} />Prazo: 31/12/2026</span>
                </p>
                <a
                  href={`${OFFICIAL}/eventos/concurso-aol`}
                  target="_blank"
                  rel="noreferrer"
                  className="a2-btn a2-btn-ghost gold-sweep mt-2 !px-6 !py-3.5"
                >
                  {ativo ? "Participar no oficial" : "Ver o evento no oficial"} <ExternalLink size={15} />
                </a>
              </div>
            </article>
          </Reveal>
          {ev.events.length ? (
            <div className="mt-10 grid gap-6 xl:grid-cols-2">
              {ev.events.map((e) => {
                const ended = e.endsAt ? new Date(e.endsAt).getTime() < Date.now() : e.status === "ended";
                const upcoming = e.startsAt ? new Date(e.startsAt).getTime() > Date.now() : e.status === "upcoming";
                const state = ended ? "Encerrado" : upcoming ? "Em breve" : "Ativo";
                const fmt = (iso: string) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "");
                return (
                  <Reveal key={`${e.slug}-${e.title}`} className="h-full">
                    {/* Idem destaque: capa esquerda + descrição direita
                        (sm+); mobile empilha com a capa inteira. */}
                    <article className={`a2-card group grid h-full overflow-hidden border border-[var(--a2-line)] bg-[#120d0a] ${e.banner ? "sm:grid-cols-[240px_1fr]" : ""}`}>
                      {e.banner ? (
                        <div className="relative overflow-hidden bg-[#0d0a08] sm:min-h-[220px]">
                          <img src={e.banner} alt={e.title} loading="lazy" decoding="async" className="block h-auto w-full object-contain transition-[filter] duration-500 group-hover:brightness-110 sm:absolute sm:inset-0 sm:h-full" />
                        </div>
                      ) : null}
                      <div className="flex min-w-0 flex-col items-start justify-center gap-3 p-6">
                        <p className="flex flex-wrap gap-2">
                          <span className="a2-chip"><i aria-hidden="true" />{state}</span>
                          {e.endsAt ? <span className="a2-chip"><CalendarDays size={13} />Até {fmt(e.endsAt)}</span> : null}
                        </p>
                        <h3 className="a2-giant text-2xl text-[var(--a2-parch)]">{e.title}</h3>
                        {e.subtitle ? <p className="font-[family-name:var(--font-rune)] text-xs uppercase tracking-[.2em] text-[var(--a2-gold2)]">{e.subtitle}</p> : null}
                        {e.excerpt ? <p className="leading-relaxed text-[var(--a2-dim)]">{e.excerpt}</p> : null}
                        {e.slug ? (
                          <a href={`${OFFICIAL}/eventos/${encodeURIComponent(e.slug)}`} target="_blank" rel="noreferrer" className="a2-btn a2-btn-ghost gold-sweep !px-5 !py-2.5">
                            Ver evento <ExternalLink size={14} />
                          </a>
                        ) : null}
                      </div>
                    </article>
                  </Reveal>
                );
              })}
            </div>
          ) : null}
          <Reveal delay={120} className="mt-6">
            <div className="flex flex-col items-start justify-between gap-5 border border-dashed border-[rgba(138,100,32,.55)] p-7 md:flex-row md:items-center md:p-9">
              <div>
                <p className="a2-eyebrow">{ativo ? "Não perca o prazo" : "Em breve"}</p>
                <h3 className="a2-giant mt-2 text-2xl text-[#1c1710] md:text-3xl">
                  {ativo ? "Envie seu desenho até 31/12/2026" : "Nenhum evento ativo agora"}
                </h3>
                <p className="mt-2 max-w-xl text-[#5f5747]">
                  {ativo
                    ? "Depois de 31 de dezembro de 2026 as participações fecham. Os anúncios do resultado saem primeiro nas Novidades e no Discord oficial."
                    : ev.emptyText || "Quando o próximo evento abrir, ele aparece aqui com prazo e contagem — sem urgência inventada. Os anúncios saem primeiro nas Novidades e no Discord oficial."}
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
      <div className="a2-dev-bar" data-on={on} style={{ "--a2-pct": String(Math.min(100, Math.max(0, percent)) / 100) } as React.CSSProperties} />
    </div>
  );
}

export function Dev({ nav, content }: { nav: Nav; content: Aol2Content }) {
  const categories = content.progresso.categories.length ? content.progresso.categories : DEV_CATEGORIES;
  const overall = devAvg(categories.flatMap((c) => c.items));
  const [openCat, setOpenCat] = useState<number | null>(0);
  return (
    <div className="a2-page">
      <CenteredHero
        eyebrow={content.progresso.eyebrow}
        title={<span className="text-[10.5vw] leading-[1.1] sm:text-6xl lg:text-7xl">{content.progresso.title || <>Progresso do <span className="a2-gold-text">desenvolvimento</span></>}</span>}
        intro={content.progresso.subtitle}
        bg={content.progresso.heroImage || ART.classesBg}
        still
      />
      <section className="texture-parchment a2-sec-parch py-16 md:py-24">
        <div className="a2-wrap">
          <Reveal>
            <p className="max-w-3xl text-base leading-relaxed text-[#3d3627] md:text-lg">
              Abra categoria por categoria e acompanhe como o mundo de Adventure of Liberty está sendo construído:
              mapas, dungeons, história, classes e mobs. As barras sobem conforme cada parte do jogo avança — volte
              sempre para acompanhar o que mudou.
            </p>
          </Reveal>

          {content.progresso.showOverall ? (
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
          ) : null}

          <div className="mt-8 flex flex-col gap-4">
            {categories.map((cat, ci) => {
              const pct = devAvg(cat.items);
              const open = openCat === ci;
              // Kaue 29/12: ícone do item pequenininho (32px) à esquerda
              // do nome, mesmo tamanho/alinhamento em todas as listas
              // DEV (classes, mapas etc.) — nunca imagem gigante abaixo.
              const hasIcon = cat.items.some(
                (i) => "image" in i && typeof i.image === "string" && i.image,
              );
              return (
                <Reveal key={cat.name} delay={ci * 70}>
                  <article className="a2-dev-cat border border-[rgba(138,100,32,.5)] bg-[rgba(255,252,240,.65)]">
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
                    {open ? (
                      <div className="a2-fade-slide">
                        <ul className="flex flex-col gap-5 border-t border-[rgba(138,100,32,.35)] px-6 py-6 md:px-7">
                          {cat.items.map((item) => {
                            const icon =
                              "image" in item && typeof item.image === "string" && item.image
                                ? item.image
                                : "";
                            return (
                              <li key={item.title}>
                                <div className="flex items-center gap-3">
                                  {hasIcon ? (
                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center" aria-hidden="true">
                                      {icon ? (
                                        <img src={icon} alt="" loading="lazy" decoding="async" className="h-8 w-8 object-contain" />
                                      ) : null}
                                    </span>
                                  ) : null}
                                  <h3 className="min-w-0 flex-1 font-[family-name:var(--font-rune)] text-[15px] font-bold uppercase tracking-[.08em] text-[#1c1710]">
                                    {item.title}
                                  </h3>
                                  <span className="shrink-0 font-[family-name:var(--font-rune)] text-sm font-bold text-[#8a6420]" aria-hidden="true">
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
                            );
                          })}
                        </ul>
                      </div>
                    ) : null}
                  </article>
                </Reveal>
              );
            })}
          </div>

          <Reveal delay={120} className="mt-10 flex flex-col items-start justify-between gap-5 border border-[rgba(138,100,32,.5)] bg-[#171210] p-6 md:flex-row md:items-center md:p-8">
            <div className="flex items-start gap-4">
              <Sparkles size={26} className="mt-1 shrink-0 text-[var(--a2-gold2)]" />
              <div>
                <h3 className="a2-giant text-2xl text-[var(--a2-parch)]">Notas de desenvolvimento</h3>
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

export function Youtubers({ nav, content }: { nav: Nav; content: Aol2Content }) {
  const channels = content.youtubers.channels.length
    ? content.youtubers.channels.map((c) => ({ name: c.name, slug: c.slug, channelUrl: c.channelUrl, text: c.text, img: c.img, banner: c.banner }))
    : YOUTUBERS;
  return (
    <div className="a2-page">
      <PageHero
        eyebrow={content.youtubers.eyebrow}
        title={<>{content.youtubers.heading}</>}
        intro={content.youtubers.intro || "Os criadores que mostram o AOL para o mundo: conheça os canais, assista aos vídeos e acompanhe as novidades de cada um."}
        bg={content.youtubers.banner || ART.bannerYoutubers}
      />
      <section className="texture-parchment a2-sec-parch py-16 md:py-24">
        <div className="a2-wrap grid gap-6 md:grid-cols-2">
          {channels.map((c, i) => (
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

export function YoutuberPosts({ slug, nav, content }: { slug: string; nav: Nav; content: Aol2Content }) {
  const live = content.youtubers.channels;
  const channel = live.length
    ? (() => { const c = live.find((x) => x.slug === slug) ?? live[0]!; return { name: c.name, slug: c.slug, channelUrl: c.channelUrl, text: c.text, img: c.img, banner: c.banner, id: c.id }; })()
    : { ...(YOUTUBERS.find((c) => c.slug === slug) ?? YOUTUBERS[0]!), id: undefined as number | string | undefined };
  const posts = content.youtubers.posts.filter((p) => channel.id === undefined || String(p.youtuberId) === String(channel.id));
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
          {posts.length ? (
            <div className="mt-12 grid gap-6 md:grid-cols-2">
              {posts.map((post) => (
                <Reveal key={`${post.slug}-${post.title}`}>
                  <article className="a2-card group overflow-hidden border border-[var(--a2-line)] bg-[#120d0a]">
                    {post.cover ? (
                      <img src={post.cover} alt={post.title} loading="lazy" decoding="async" className="aspect-square w-full bg-[#0d0a08] object-contain transition-[filter] duration-500 group-hover:brightness-110" />
                    ) : null}
                    <div className="flex flex-col items-start gap-3 p-6">
                      {post.date ? <p className="a2-eyebrow">{post.date}</p> : null}
                      <h3 className="a2-giant text-2xl text-[var(--a2-parch)]">{post.title}</h3>
                      {post.excerpt ? <p className="leading-relaxed text-[var(--a2-dim)]">{post.excerpt}</p> : null}
                      {post.slug ? (
                        <a href={`${OFFICIAL}/youtubers/${encodeURIComponent(channel.slug)}/${encodeURIComponent(post.slug)}`} target="_blank" rel="noreferrer" className="a2-btn a2-btn-gold gold-sweep !px-5 !py-2.5">
                          Ver post <ExternalLink size={14} />
                        </a>
                      ) : null}
                    </div>
                  </article>
                </Reveal>
              ))}
            </div>
          ) : (
          <Reveal delay={100} className="mt-12">
            <div className="flex flex-col items-start gap-5 border border-dashed border-[rgba(232,179,60,.55)] bg-[rgba(13,10,8,.4)] p-7 md:p-10">
              <Clapperboard size={30} className="text-[var(--a2-gold2)]" />
              <h3 className="a2-giant text-2xl text-[var(--a2-parch)] md:text-3xl">
                Nenhum post publicado ainda
              </h3>
              <p className="max-w-2xl leading-relaxed text-[#d9e4dc]">
                Verificado no site oficial em 28/12/2026: {channel.name} ainda não publicou posts nesta seção. Os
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
          )}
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
                className="group relative overflow-hidden border text-left transition-[flex,border-color,box-shadow] duration-700"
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
                  className="h-[340px] w-full object-cover object-[center_18%] transition-[filter,transform] duration-700 md:h-[440px]"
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
export function Apoiadores({ settings, content }: { settings: Settings; content: Aol2Content }) {
  const ap = content.apoiadores;
  const [pixCopied, setPixCopied] = useState(false);
  const copyPix = async () => {
    const code = (ap.supportPixCode || "").trim();
    if (!code) return;
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(code); ok = true; }
    } catch { ok = false; }
    if (!ok) {
      const ta = document.createElement("textarea");
      ta.value = code; ta.setAttribute("readonly", "");
      ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      ta.setSelectionRange(0, code.length);
      try { ok = document.execCommand("copy"); } catch { ok = false; }
      ta.remove();
    }
    if (!ok) return;
    setPixCopied(true);
    window.setTimeout(() => setPixCopied(false), 2600);
  };
  const supporters = ap.supporters.length
    ? ap.supporters.map((x) => ({
        name: x.name,
        role: x.role,
        text: x.text || "Guardião que mantém a chama de Liberty acesa durante os testes do Alpha.",
        image: x.img,
      }))
    : [
    { name: "Black Doom", role: "O Primeiro", text: "O primeiro apoiador oficial de Adventure of Liberty, eternizado entre os que ergueram este mundo.", image: ART.apoiadorBlackDoom },
    { name: "Dao", role: "O Segundo", text: "Guardião que mantém a chama de Liberty acesa durante os testes do Alpha.", image: ART.apoiadorDao },
    { name: "Prado etercronal", role: "O Terceiro", text: "Guardião que mantém a chama de Liberty acesa durante os testes do Alpha.", image: ART.apoiadorPrado },
      ];
  return (
    <div className="a2-page">
      <PageHero
        eyebrow={ap.eyebrow}
        title={ap.heading ? <>{ap.heading}</> : <>Apoiadores <span className="a2-gold-text">oficiais</span></>}
        intro={ap.intro || "Quem acredita no AOL e ajuda o jogo a crescer: conheça os apoiadores oficiais de Adventure of Liberty."}
        bg={ap.banner || ART.bannerApoiadores}
      />
      <section className="texture-parchment a2-sec-parch relative overflow-hidden py-16 md:py-24">
        <SupportersShowcase people={supporters} />
        <div className="a2-wrap">
          {ap.supportEnabled ? (
          <Reveal delay={140} className="mt-16">
            <div className="grid items-center gap-8 border border-[rgba(138,100,32,.55)] bg-[#171210] p-7 md:grid-cols-[1fr_auto] md:p-10">
              <div>
                <p className="a2-eyebrow">Seja um Apoiador</p>
                {ap.supportLogo ? <img src={ap.supportLogo} alt="" aria-hidden="true" loading="lazy" decoding="async" className="mb-4 h-12 w-auto object-contain" /> : null}
                <h3 className="a2-giant mt-2 text-3xl text-[var(--a2-parch)] md:text-4xl">{ap.supportTitle || "Grave seu nome entre os que ergueram este mundo"}</h3>
                <p className="mt-3 max-w-2xl leading-relaxed text-[var(--a2-dim)]">
                  {ap.supportText ||
                    "Apoie o AOL durante os testes e seja eternizado. Aponte a câmera para o QR Code ou copie o código Pix e grave seu nome entre os que ergueram este mundo."}
                </p>
                {ap.supportQrImage ? (
                  <figure className="mt-5 w-fit">
                    <img src={ap.supportQrImage} alt="QR Code Pix para apoiar o AOL" loading="lazy" decoding="async" className="aspect-square w-44 border border-[var(--a2-line)] bg-white object-contain p-2" />
                    <figcaption className="mt-3 border border-[rgba(212,164,55,.65)] bg-[rgba(212,164,55,.14)] px-3 py-2 text-center text-sm font-bold uppercase tracking-[.08em] text-[#ffe9a8]">
                      QR Code válido apenas para o Brasil
                    </figcaption>
                  </figure>
                ) : null}
                {ap.supportNotice ? <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--a2-dim)]">{ap.supportNotice}</p> : null}
              </div>
              <span className="flex flex-col gap-3">
                <button type="button" onClick={copyPix} disabled={!ap.supportPixCode} className="a2-btn a2-btn-gold gold-sweep">
                  {pixCopied ? "Código copiado!" : "Copiar código Pix"}
                </button>
                <a href={settings.socialDiscord} target="_blank" rel="noreferrer" className="a2-btn a2-btn-ghost">
                  Falar com o Ozy no Discord
                </a>
                <small className="max-w-[260px] text-center text-xs leading-relaxed text-[var(--a2-dim)]">
                  Pagamentos de fora do Brasil: fale com o Ozy no Discord.
                </small>
              </span>
            </div>
          </Reveal>
          ) : null}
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
/* FAQ antigo do Suporte (backup oficial 28/12/2026, js/suporte.js —
   FALLBACK.faq_categories): 3 categorias, 12 perguntas de ajuda prática,
   DISTINTAS do FAQ da home (que fala do jogo/Alpha). Não é só ticket:
   a maioria se resolve aqui; o ticket fica para o que não resolver. */
const SUPORTE_FAQ: { name: string; questions: { q: string; a: string }[] }[] = [
  { name: "Ajuda com a conta", questions: [
    { q: "Esqueci minha senha. Como recupero o acesso?", a: "Na tela de login do jogo, use a opção de recuperar a senha e siga as instruções enviadas para o e-mail da conta. Confira também a caixa de spam/lixo eletrônico.\n\nSe o e-mail não chegar ou você não tiver mais acesso a ele, abra um ticket em **Ajuda com a conta → Recuperar conta** informando o nome no jogo e o e-mail cadastrado. Nunca envie a sua senha no ticket." },
    { q: "Como altero a senha ou o e-mail da conta?", a: "Com a conta logada, abra as configurações do jogo e altere a senha ou o e-mail confirmando pelo e-mail atual.\n\nSe você perdeu o acesso ao e-mail antigo, abra um ticket em **Ajuda com a conta → Alterar e-mail** explicando a situação. A equipe pode pedir informações para confirmar que a conta é sua." },
    { q: "Acho que minha conta foi hackeada. O que faço?", a: "Troque a senha imediatamente, se ainda conseguir entrar, e não compartilhe códigos de verificação com ninguém.\n\nDepois abra um ticket em **Ajuda com a conta → Conta hackeada/roubada** contando quando percebeu o problema e o que mudou (itens, gold, personagem). Quanto antes você avisar, maior a chance de recuperar tudo." },
    { q: "Não consigo entrar no jogo. O que pode ser?", a: "Confira se o servidor está online (a bolinha de status fica no menu do site), se a sua internet está estável e se o jogo está atualizado na versão mais recente.\n\nSe aparecer uma mensagem de erro, tire uma foto/print dela e abra um ticket em **Ajuda com a conta → Não consigo entrar**, anexando a imagem." },
  ] },
  { name: "Ajuda com jogo", questions: [
    { q: "O jogo está com lag ou desconectando. Como resolvo?", a: "Feche outros aplicativos, prefira Wi-Fi estável ou rede móvel forte e reinicie o jogo. Evite baixar arquivos grandes enquanto joga.\n\nSe continuar, anote o horário, o mapa onde estava e abra um ticket em **Ajuda com jogo → Lag ou desconexão** — isso ajuda a equipe a encontrar o problema no servidor." },
    { q: "Encontrei um bug ou o personagem travou. E agora?", a: "Tente sair e entrar de novo no personagem. Se ele continuar travado no mapa, não force fechamentos repetidos.\n\nAbra um ticket em **Ajuda com jogo → Bug ou erro no jogo** (ou **Personagem travado**) dizendo onde estava, o que estava fazendo e anexando foto ou vídeo do problema, se conseguir." },
    { q: "Como baixo e instalo o jogo?", a: "O download oficial fica na página **Download** deste site. Baixe somente daqui ou dos links oficiais do Discord — arquivos de outros lugares podem ser falsos e roubar sua conta.\n\nSe a instalação falhar, libere espaço no aparelho, reinicie e tente de novo. Persistindo, abra um ticket em **Ajuda com jogo → Download e instalação** com o modelo do aparelho." },
    { q: "Meu aparelho roda o AOL? Quais são os requisitos?", a: "O AOL está em desenvolvimento e os requisitos podem mudar a cada atualização. Se o jogo fechar sozinho ou ficar muito lento, reduza a qualidade gráfica nas configurações e feche aplicativos em segundo plano.\n\nInforme o modelo do aparelho e a versão do sistema em um ticket de **Ajuda com jogo → Requisitos do aparelho** para a equipe avaliar." },
  ] },
  { name: "Ajuda com itens/inventário", questions: [
    { q: "Um item sumiu do meu inventário. Dá para recuperar?", a: "Primeiro confira se o item não está em outro personagem, no banco/cofre ou equipado. Veja também se ele não foi vendido ou descartado sem querer.\n\nSe realmente sumiu, abra um ticket em **Ajuda com itens/inventário → Item sumiu** com o nome do item, quando você o viu pela última vez e uma imagem, se tiver." },
    { q: "Meu gold zerou ou diminuiu sozinho. O que aconteceu?", a: "Confira compras recentes, reparos, taxas e trocas com outros jogadores — muitas vezes o gold foi gasto sem perceber.\n\nSe não reconhecer a movimentação, abra um ticket em **Ajuda com itens/inventário → Gold zerou ou sumiu** informando o valor aproximado e quando percebeu. Se desconfiar de invasão, troque a senha antes." },
    { q: "Fiz uma compra e o item não chegou. E agora?", a: "Aguarde alguns minutos e reinicie o jogo: entregas podem atrasar. Confira o inventário, o correio do jogo e se o inventário não estava cheio.\n\nSe não chegar, abra um ticket em **Ajuda com itens/inventário → Compra não chegou** com a data, o item comprado e o comprovante (sem dados do cartão)." },
    { q: "Meu inventário está cheio e não consigo pegar itens.", a: "Venda itens comuns, guarde o que é importante no banco/cofre e descarte o que não usa. Itens de missão e equipamentos raros devem ser guardados.\n\nSe algum item importante foi perdido por falta de espaço, abra um ticket em **Ajuda com itens/inventário → Inventário cheio** explicando o que aconteceu." },
  ] },
];

function SuporteFaq({ categories }: { categories: Aol2Content["suporte"]["faqCategories"] }) {
  const cats = categories.length ? categories : SUPORTE_FAQ;
  const [cat, setCat] = useState(0);
  const [open, setOpen] = useState<number | null>(0);
  const [query, setQuery] = useState("");
  const searching = query.trim().length > 0;
  const visible = searching
    ? cats.flatMap((c) => c.questions.map((q) => ({ ...q, cat: c.name }))).filter((q) =>
        norm(`${q.q} ${q.a}`).includes(norm(query.trim())),
      )
    : (cats[cat]?.questions ?? []).map((q) => ({ ...q, cat: cats[cat]?.name ?? "" }));
  return (
    <div>
      <div className="relative max-w-xl">
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--a2-gold2)]" />
        <input
          type="search"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(0); }}
          placeholder="Buscar na ajuda… (senha, lag, item, download)"
          aria-label="Buscar nas perguntas de suporte"
          className="a2-input !pl-11"
        />
      </div>
      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Categorias de ajuda">
        {cats.map((c, i) => (
          <button
            key={c.name}
            type="button"
            aria-pressed={!searching && cat === i}
            onClick={() => { setCat(i); setQuery(""); setOpen(0); }}
            className={`border px-4 py-2.5 font-[family-name:var(--font-rune)] text-xs font-bold uppercase tracking-[.16em] transition-[background-color,border-color,color,transform] duration-300 hover:-translate-y-0.5 ${
              !searching && cat === i
                ? "border-[#8a6420] bg-[rgba(232,179,60,.22)] text-[#6e4f14]"
                : "border-[rgba(138,100,32,.45)] text-[#5f5747] hover:border-[#8a6420] hover:text-[#1c1710]"
            }`}
          >
            {c.name} <span className="opacity-70">({c.questions.length})</span>
          </button>
        ))}
      </div>
      <p className="mt-4 text-sm text-[#5f5747]" aria-live="polite">
        {visible.length} {visible.length === 1 ? "pergunta encontrada" : "perguntas encontradas"}
        {searching ? " em todas as categorias" : ` em ${cats[cat]?.name ?? ""}`}.
      </p>
      {visible.length === 0 ? (
        <div className="mt-8 border border-dashed border-[rgba(138,100,32,.55)] p-8 text-center">
          <p className="a2-giant text-xl text-[#1c1710]">Nenhuma pergunta encontrada</p>
          <p className="mx-auto mt-2 max-w-md text-[#5f5747]">Tente outra palavra — ou abra um ticket abaixo, a equipe responde no seu e-mail.</p>
          <button type="button" onClick={() => setQuery("")} className="a2-btn a2-btn-ghost mt-5 !px-6 !py-3">
            Limpar busca
          </button>
        </div>
      ) : (
        <div className="mt-6 columns-1 gap-3 lg:columns-2">
          {visible.map((q, i) => {
            const isOpen = open === i;
            return (
              <article
                key={`${q.cat}-${q.q}`}
                className={`mb-3 break-inside-avoid border transition-[border-color,background-color] duration-300 ${isOpen ? "border-[rgba(185,130,30,.85)] bg-[rgba(255,252,240,.75)]" : "border-[rgba(138,100,32,.45)] bg-[rgba(255,252,240,.45)]"}`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="flex min-h-14 w-full items-center gap-4 px-5 py-4 text-left"
                >
                  <span className="font-[family-name:var(--font-rune)] text-[15px] font-bold uppercase tracking-[.05em] text-[#1c1710]">
                    {q.q}
                  </span>
                  <ChevronDown size={19} className={`ml-auto shrink-0 text-[#8a6420] transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} />
                </button>
                {isOpen ? (
                  <div className="a2-fade-slide px-5 pb-5">
                    {searching ? (
                      <p className="mb-2 font-[family-name:var(--font-rune)] text-[10px] font-bold uppercase tracking-[.28em] text-[#8a6420]">{q.cat}</p>
                    ) : null}
                    {q.a.split(/\n+/).filter(Boolean).map((para, pi) => (
                      <p key={pi} className={`leading-relaxed text-[#5f5747] ${pi > 0 ? "mt-3" : ""}`}>
                        {para.replace(/\*\*/g, "")}
                      </p>
                    ))}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function Suporte({ settings, nav, content }: { settings: Settings; nav: Nav; content: Aol2Content }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("Ajuda com a conta");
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
        eyebrow={content.suporte.eyebrow}
        title={content.suporte.title === "Central de Suporte" ? <>Central de <span className="a2-gold-text">Suporte</span></> : <>{content.suporte.title}</>}
        intro={content.suporte.subtitle}
        bg={content.suporte.heroImage || ART.hero}
      />
      <section className="texture-parchment a2-sec-parch py-16 md:py-24">
        <div className="a2-wrap">
          <ChapterHead
            tone="light"
            eyebrow="Ajuda prática"
            title={<>Perguntas <span className="a2-gold-text">frequentes</span></>}
            intro="Antes de abrir um ticket, confira as respostas abaixo: a maioria dos problemas de conta, jogo e itens se resolve em poucos minutos. Importante: a equipe do AOL nunca pede a sua senha, nem por ticket, nem pelo Discord."
          />
          <Reveal delay={100} className="mt-12">
            <SuporteFaq categories={content.suporte.faqCategories} />
          </Reveal>

          <div className="mt-16 grid items-start gap-10 lg:grid-cols-[1fr_1.15fr]">
            <Reveal className="flex flex-col gap-5">
              <div className="a2-card border border-[var(--a2-line)] bg-[var(--a2-ink2)] p-7">
                <h2 className="a2-giant text-2xl text-[var(--a2-parch)]">Esqueceu a senha?</h2>
                <p className="mt-2 leading-relaxed text-[var(--a2-dim)]">
                  Receba um código no e-mail da sua conta e crie uma senha nova agora mesmo.
                </p>
                <a href="/conta#senha" className="a2-btn a2-btn-gold gold-sweep mt-5 !px-6 !py-3.5">
                  Recuperar senha
                </a>
              </div>
              <div className="border border-[var(--a2-line)] bg-[rgba(13,10,8,.55)] p-7">
                <p className="leading-relaxed text-[var(--a2-dim)]">
                  Contato oficial:{" "}
                  <a href={`mailto:${settings.contactEmail}`} className="font-semibold text-[var(--a2-gold2)] underline decoration-[rgba(232,179,60,.4)] underline-offset-4 hover:text-white">
                    {settings.contactEmail}
                  </a>
                  . A equipe nunca pede a sua senha. Dúvidas sobre o jogo e o Alpha estão no{" "}
                  <button type="button" onClick={() => nav.go("home", "faq")} className="font-semibold text-[var(--a2-gold2)] underline decoration-[rgba(232,179,60,.4)] underline-offset-4 hover:text-white">
                    FAQ da página inicial
                  </button>
                  .
                </p>
              </div>
            </Reveal>
            <Reveal delay={120}>
              <div className="a2-frame border border-[var(--a2-line)] bg-[#120d0a] p-6 md:p-9">
                <h2 className="a2-giant flex items-center gap-3 text-3xl text-[var(--a2-parch)]">
                  <Ticket size={28} className="text-[var(--a2-gold2)]" /> Não resolveu? Abra um ticket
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
                        {["Ajuda com a conta", "Ajuda com jogo", "Ajuda com itens/inventário", "Outro"].map((s) => (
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
