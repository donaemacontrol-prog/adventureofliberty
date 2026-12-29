// AOL2 transplantado — Home portal MMORPG: hero cinematográfico, classes
// em lâminas, mundo em sticky-scroll, download, conta, equipe, novidade
// em destaque, evento, FAQ e CTA final. Sem marquee e sem stats (Kaue).
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Play,
  Search,
  Swords,
  X,
} from "lucide-react";
import { ART, CLASS_VIDEOS, resolveImage } from "./assets";
import { fixText, type Aol2Content, type HeroSlide } from "../api";
import {
  ChapterHead,
  DiscordIcon,
  NewsCover,
  Reveal,
  itemsOf,
  norm,
  useWide,
  type Item,
  type Nav,
  type Settings,
} from "./core";

const CLASS_ROLE: Record<string, string> = {
  Mago: "Dano mágico • Longo alcance",
  Curandeiro: "Cura • Suporte do grupo",
  Assassino: "Furtividade • Dano preciso",
  Guerreiro: "Linha de frente • Força bruta",
  Arcano: "Magia angelical • Penas de luz",
};
const CLASS_ACCENT: Record<string, string> = {
  Mago: "#5db9ff",
  Curandeiro: "#7be0a3",
  Assassino: "#c8102e",
  Guerreiro: "#ff8a3c",
  Arcano: "#ffd97a",
};

function Embers() {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let running = true;
    const dpr = 1; // 60–120fps: sem supersampling no canvas decorativo
    const resize = () => {
      canvas.width = canvas.offsetWidth * dpr;
      canvas.height = canvas.offsetHeight * dpr;
    };
    resize();
    window.addEventListener("resize", resize);
    const N = Math.min(42, Math.max(18, Math.floor(canvas.offsetWidth / 38)));
    const parts = Array.from({ length: N }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.7 + Math.random() * 2.1,
      s: 0.00016 + Math.random() * 0.0005,
      drift: (Math.random() - 0.5) * 0.00022,
      tw: Math.random() * Math.PI * 2,
    }));
    const tick = (t: number) => {
      if (!running) return;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.y -= p.s;
        p.x += p.drift + Math.sin(t / 1600 + p.tw) * 0.00012;
        if (p.y < -0.02) {
          p.y = 1.02;
          p.x = Math.random();
        }
        const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t / 700 + p.tw));
        // Halo barato: dois círculos sólidos (sem createRadialGradient
        // por partícula/frame — era o maior custo de repaint do hero).
        ctx.fillStyle = `rgba(232,179,60,${a * 0.22})`;
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, p.r * 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255,217,122,${a})`;
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const io = new IntersectionObserver((es) => {
      const vis = es.some((e) => e.isIntersecting);
      if (vis && !running) {
        running = true;
        raf = requestAnimationFrame(tick);
      } else if (!vis) {
        running = false;
        cancelAnimationFrame(raf);
      }
    });
    io.observe(canvas);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 z-[2] h-full w-full" />;
}

function Hero({ settings, nav, slides, content }: { settings: Settings; nav: Nav; slides: HeroSlide[]; content: Aol2Content }) {
  // Hero em slides (como antes): 1 principal, 2 Seja um apoiador, 3 vídeo.
  // Imagens/textos/botões editáveis no admin: site_content.hero.slides[]
  // (img, img_mobile, poster, kicker, title, text, cta_label, cta_href,
  // thumb) — ver api.ts. SÓ o slide ativo é renderizado (key por slide):
  // o botão do slide anterior desmonta antes do próximo entrar, então
  // nenhum botão sobrepõe o seguinte. Arte completa (contain, proporção
  // original) abaixo do menu flutuante, em qualquer dispositivo.
  const list = slides.length ? slides : [];
  const [idx, setIdx] = useState(0);
  /* Transição Valkivid (cima pra baixo): o slide anterior fica como
     camada de mídia saindo por baixo enquanto o novo desce de cima.
     Só a MÍDIA tem duas camadas — texto/botões continuam só do slide
     ativo (nada sobrepõe). A camada antiga desmonta ao fim (~950ms). */
  const [prevIdx, setPrevIdx] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const slide = list[Math.min(idx, Math.max(0, list.length - 1))];
  const reduced =
    typeof window !== "undefined" &&
    (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      Boolean((navigator as { connection?: { saveData?: boolean } }).connection?.saveData));

  useEffect(() => {
    if (paused || reduced || list.length < 2) return;
    const t = window.setInterval(() => go(idx + 1), 6000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, reduced, list.length, idx]);

  useEffect(() => {
    if (prevIdx === null) return;
    const t = window.setTimeout(() => setPrevIdx(null), 980);
    return () => window.clearTimeout(t);
  }, [prevIdx, idx]);

  if (!slide) return null;
  // Grupo Hero do admin (hero.aol2.*) manda no slide 1 quando preenchido;
  // bg_image só troca a arte se for diferente da oficial atual, para não
  // esconder a imagem editada no próprio slide.
  const heroA = content.hero;
  const first = idx === 0;
  const slideImg =
    first && heroA.bgImage && !/hero-mundo\.webp$/i.test(heroA.bgImage) ? heroA.bgImage : slide.img;
  // Textos de cada slide vêm só dos campos daquele slide no admin
  // (kicker/título/chips/texto/botão): campo vazio = some sem espaço,
  // em todos os slides, existentes e futuros.
  const kicker = slide.kicker;
  const title = slide.title;
  const ctaLabel = slide.ctaLabel;
  const isVideo = /\.(mp4|webm|mov)(\?|$)/i.test(slideImg);
  const go = (i: number) => {
    const target = ((i % list.length) + list.length) % list.length;
    if (target === idx) return;
    setPrevIdx(reduced ? null : idx);
    setIdx(target);
  };
  /* Camada de mídia de um slide (atual descendo de cima / anterior
     saindo por baixo). Mesma arte, vídeo e poster de antes. */
  const mediaLayer = (sl: HeroSlide, i: number, layer: "enter" | "exit") => {
    const img = i === 0 && heroA.bgImage && !/hero-mundo\.webp$/i.test(heroA.bgImage) ? heroA.bgImage : sl.img;
    const video = /\.(mp4|webm|mov)(\?|$)/i.test(img);
    return (
      <div
        key={`media-${layer}-${i}`}
        aria-hidden={layer === "exit" || !video ? true : undefined}
        className={`a2-hero-media absolute inset-0 ${layer === "enter" && prevIdx !== null ? "a2-hero-enter" : ""} ${layer === "exit" ? "a2-hero-exit" : ""}`}
        style={{ zIndex: layer === "enter" ? 1 : 0 }}
      >
        <img
          src={video ? sl.poster || img : sl.imgMobile || img}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className="a2-hero-blur hidden"
        />
        {video && !reduced ? (
          <video
            key={img}
            src={img}
            poster={sl.poster}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-label={layer === "enter" ? sl.title : undefined}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        ) : (
          <picture>
            {sl.imgMobile ? <source media="(max-width: 760px)" srcSet={sl.imgMobile} /> : null}
            <img
              src={video ? sl.poster || img : img}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover object-[center_28%]"
              fetchPriority={layer === "enter" && i === 0 ? "high" : undefined}
              loading={layer === "enter" && i === 0 ? undefined : "lazy"}
              decoding="async"
            />
          </picture>
        )}
      </div>
    );
  };

  const cta = ctaLabel ? (
    slide.ctaHref === "/apoiadores" ? (
      <button type="button" onClick={() => nav.go("apoiadores")} className="a2-btn a2-btn-gold gold-sweep">
        <Play size={17} /> {ctaLabel}
      </button>
    ) : (
      <a
        href={slide.ctaHref}
        {...(/^https?:\/\//i.test(slide.ctaHref) ? { target: "_blank", rel: "noreferrer" } : {})}
        className="a2-btn a2-btn-gold gold-sweep"
      >
        <Play size={17} /> {ctaLabel}
      </a>
    )
  ) : null;

  return (
    <section
      id="inicio"
      aria-roledescription="carrossel"
      aria-label="Destaques do AOL"
      className="a2-hero relative flex min-h-[100svh] flex-col overflow-hidden bg-[var(--a2-ink)] md:min-h-[min(100svh,1020px)]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => {
        touchX.current = e.changedTouches[0]?.clientX ?? null;
        setPaused(true);
      }}
      onTouchEnd={(e) => {
        const x = e.changedTouches[0]?.clientX;
        if (touchX.current !== null && x !== undefined) {
          const dx = x - touchX.current;
          if (Math.abs(dx) > 42) go(idx + (dx < 0 ? 1 : -1));
        }
        touchX.current = null;
      }}
    >
      {/* Arte/vídeo do slide como FUNDO do hero inteiro (cover): texto,
          botões, chips e miniaturas vivem sobre a imagem — sem moldura
          flutuando nem caixa/sombra preta separada. */}
      {prevIdx !== null && list[prevIdx] ? mediaLayer(list[prevIdx], prevIdx, "exit") : null}
      {mediaLayer(slide, idx, "enter")}
      {/* Véus só onde precisa: topo sob o menu flutuante e base do texto. */}
      <div aria-hidden="true" className="a2-hero-veil pointer-events-none absolute inset-0 z-[2] bg-gradient-to-b from-[rgba(13,10,8,.62)] via-transparent to-[rgba(13,10,8,.92)]" />
      <div aria-hidden="true" className="a2-hero-veil pointer-events-none absolute inset-0 z-[2] bg-gradient-to-r from-[rgba(13,10,8,.55)] via-transparent to-transparent" />
      <Embers />

      {/* Conteúdo do slide ativo sobre a arte (key: o anterior sai inteiro
          antes de o próximo entrar — nenhum botão sobrepõe o seguinte). */}
      <div key={`content-${idx}`} className="a2-wrap a2-hero-content a2-hero-in relative z-[3] flex flex-1 flex-col items-start justify-end gap-4 pb-6 pt-36 md:gap-5 md:pt-40">
        {kicker ? (
          <span className="a2-eyebrow flex items-center gap-3 !text-[13px] [text-shadow:0_2px_12px_rgba(0,0,0,.9)]">
            <i className="inline-block h-2 w-2 rotate-45 bg-[var(--a2-gold)]" aria-hidden="true" />
            {kicker}
          </span>
        ) : null}
        {title ? (
          <h1 className="a2-giant a2-hero-title max-w-3xl text-[11vw] leading-[1.02] text-[var(--a2-parch)] [text-shadow:0_4px_30px_rgba(0,0,0,.9)] sm:text-6xl lg:text-[4.6rem]">
            {title}
          </h1>
        ) : null}
        {slide.chips.length ? (
          <ul className="flex flex-wrap gap-2" aria-label="Sobre o jogo">
            {slide.chips.map((chip) => (
              <li key={chip} className="a2-chip"><i aria-hidden="true" />{chip}</li>
            ))}
          </ul>
        ) : null}
        {slide.text ? (
          <p className="max-w-xl text-base font-medium leading-relaxed text-[#f7efdb] [text-shadow:0_2px_16px_rgba(0,0,0,.95)] md:text-lg">
            {slide.text}
          </p>
        ) : null}
        <div className="a2-hero-ctas flex flex-wrap items-center gap-3">
          {cta}
          {idx === 0 ? (
            <a href="#download" className="a2-btn a2-btn-ghost gold-sweep">
              <Download size={17} /> {heroA.secondaryLabel || "Download — Versão Alpha"}
            </a>
          ) : null}
        </div>
      </div>

      {/* Miniaturas + setas DENTRO do hero, abaixo do conteúdo, sobre a arte. */}
      {list.length > 1 ? (
        <div className="a2-wrap a2-hero-controls relative z-[3] flex items-center justify-end gap-3 pb-8 md:pb-10">
          <span className="a2-hero-counter mr-auto font-[family-name:var(--font-rune)] text-xs tabular-nums tracking-[.24em] text-[#e8dcc0] [text-shadow:0_2px_10px_rgba(0,0,0,.9)]" aria-live="polite">
            {String(idx + 1).padStart(2, "0")} / {String(list.length).padStart(2, "0")} — {slide.thumb}
          </span>
          <button
            type="button"
            aria-label="Slide anterior"
            onClick={() => go(idx - 1)}
            className="a2-hero-arrow flex h-11 w-11 shrink-0 items-center justify-center border border-[var(--a2-line)] bg-[rgba(13,10,8,.55)] text-[var(--a2-gold2)] backdrop-blur-sm transition-[border-color,color,transform,background-color] duration-300 hover:-translate-x-0.5 hover:border-[var(--a2-gold)] hover:bg-[rgba(232,179,60,.18)] hover:text-white"
          >
            <ChevronLeft size={19} />
          </button>
          <div className="a2-hero-thumbs flex gap-2" role="tablist" aria-label="Slides do hero">
            {list.map((sl, i) => (
              <button
                key={`${sl.thumb}-${i}`}
                type="button"
                role="tab"
                aria-selected={i === idx}
                aria-label={`Ver destaque ${sl.thumb}`}
                onClick={() => go(i)}
                className={`a2-hero-thumb relative h-11 w-14 shrink-0 overflow-hidden border transition-[border-color,opacity,transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-[var(--a2-gold)] sm:w-16 ${
                  i === idx ? "border-[var(--a2-gold)] opacity-100 shadow-[0_0_16px_rgba(232,179,60,.45)]" : "border-[var(--a2-line)] opacity-60 hover:opacity-95"
                }`}
              >
                <img
                  src={/\.(mp4|webm|mov)(\?|$)/i.test(sl.img) ? sl.poster || "" : sl.img}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <span className="absolute inset-x-0 bottom-0 bg-[rgba(13,10,8,.78)] px-1 py-0.5 text-center font-[family-name:var(--font-rune)] text-[9px] font-bold uppercase tracking-[.14em] text-[var(--a2-gold2)]">
                  {sl.thumb}
                </span>
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label="Próximo slide"
            onClick={() => go(idx + 1)}
            className="a2-hero-arrow flex h-11 w-11 shrink-0 items-center justify-center border border-[var(--a2-line)] bg-[rgba(13,10,8,.55)] text-[var(--a2-gold2)] backdrop-blur-sm transition-[border-color,color,transform,background-color] duration-300 hover:translate-x-0.5 hover:border-[var(--a2-gold)] hover:bg-[rgba(232,179,60,.18)] hover:text-white"
          >
            <ChevronRight size={19} />
          </button>
        </div>
      ) : (
        <div className="pb-10" />
      )}
    </section>
  );
}

function classVideo(c: Item): string {
  if (/\.(mp4|webm|mov)(\?|$)/i.test(c.link)) return c.link;
  return CLASS_VIDEOS[c.title] ?? "";
}

function Classes({ settings, items, content }: { settings: Settings; items: Item[]; content: Aol2Content }) {
  const classes = itemsOf(items, "class");
  const wide = useWide(1024);
  const [open, setOpen] = useState(0);
  const [locked, setLocked] = useState<number | null>(null);
  const [hovering, setHovering] = useState(false);
  // Troca automática a cada 10s — para quando o visitante clica (trava
  // aberta em loop), está com o mouse sobre as lâminas ou pede menos movimento.
  useEffect(() => {
    if (locked !== null || hovering || classes.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setOpen((v) => (v + 1) % classes.length), 10000);
    return () => window.clearInterval(t);
  }, [locked, hovering, classes.length]);
  if (classes.length === 0) return null;
  const active = classes[Math.min(open, classes.length - 1)] ?? classes[0];
  const pick = (i: number) => {
    setOpen(i);
    setLocked(i);
  };
  const hover = (i: number) => {
    if (locked === null) setOpen(i);
  };
  const media = (c: Item, isOpen: boolean, mobile = false) => {
    const video = classVideo(c);
    const poster = resolveImage(c.image);
    if (isOpen && video) {
      return (
        <>
          <span aria-hidden="true" className="absolute inset-0" style={{ background: "radial-gradient(100% 80% at 50% 100%, rgba(232,179,60,.18), #120d0a 72%)" }} />
          <video key={video} src={video} poster={poster} autoPlay muted loop playsInline
            preload="auto" aria-label={`Vídeo oficial da classe ${c.title}`}
            className={`absolute inset-0 h-full w-full object-contain ${mobile ? "pb-2" : "pb-28 pt-20"}`} />
        </>
      );
    }
    return (
      <img src={poster} alt={`${c.title} — versões masculina e feminina`} loading="lazy" decoding="async"
        className={`absolute inset-0 h-full w-full object-contain object-bottom ${mobile ? "p-4" : "p-4 pb-24 pt-24"}`}
        style={{ filter: isOpen ? "none" : "saturate(.55) brightness(.72)" }} />
    );
  };
  const topBadge = (c: Item, i: number, accent: string, isOpen: boolean) => (
    <span className={`pointer-events-none absolute inset-x-0 top-0 z-[6] flex flex-col items-center gap-1.5 bg-gradient-to-b from-[rgba(13,10,8,.92)] via-[rgba(13,10,8,.55)] to-transparent px-2 pb-8 pt-4 text-center ${isOpen ? "items-start pl-5 text-left" : ""}`}>
      <img src={resolveImage(c.image)} alt="" aria-hidden="true" loading="lazy" decoding="async"
        className="h-12 w-12 rounded-full border object-cover object-top"
        style={{ borderColor: accent }} />
      {/* Expandida: nome só embaixo (único). Fechada: ícone + nome no topo. Sem numerais. */}
      {!isOpen ? <span className="a2-giant text-[15px] leading-tight text-[var(--a2-parch)]">{c.title}</span> : null}
    </span>
  );
  return (
    <section id="classes" className="texture-parchment a2-sec-parch relative overflow-hidden py-16 md:py-24">
      <div className="a2-wrap">
        <div className="flex flex-wrap items-end justify-between gap-8">
          <ChapterHead
            tone="light"
            eyebrow={content.classes.eyebrow}
            title={
              content.classes.heading ? (
                <>{content.classes.heading}</>
              ) : (
                <>
                  Cinco classes
                  <br />
                  <span className="a2-gold-text">lendárias</span>
                </>
              )
            }
          />
          <Reveal delay={120} className="max-w-md">
            <p className="leading-relaxed text-[#5f5747]">{settings.classesIntro}</p>
            <p className="mt-3 font-[family-name:var(--font-rune)] text-xs uppercase tracking-[.24em] text-[#8a6420]">
              {settings.classesHint}
            </p>
          </Reveal>
        </div>

        <Reveal delay={100} className="mt-14">
          {wide ? (
          <div className="a2-stagger-children flex h-[500px] gap-2" role="tablist" aria-label="Classes do AOL"
            onMouseEnter={() => setHovering(true)} onMouseLeave={() => setHovering(false)}>
            {classes.map((c, i) => {
              const isOpen = i === open;
              const accent = CLASS_ACCENT[c.title] ?? "#e8b33c";
              return (
                <article
                  key={c.id}
                  data-open={isOpen}
                  className="a2-blade a2-lift group relative min-w-0 overflow-hidden border border-[var(--a2-line)] bg-[#120d0a]"
                  style={{ flex: isOpen ? "3.4 1 0%" : "1 1 0%" }}
                  onMouseEnter={() => hover(i)}
                >
                  {media(c, isOpen)}
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{ background: `linear-gradient(to top, rgba(13,10,8,.96) 8%, transparent 55%), radial-gradient(90% 60% at 50% 100%, ${accent}33, transparent 70%)` }}
                  />
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isOpen}
                    aria-label={`Ver a classe ${c.title}`}
                    onClick={() => pick(i)}
                    onFocus={() => hover(i)}
                    className="absolute inset-0 z-10 h-full w-full cursor-pointer"
                  />
                  {topBadge(c, i, accent, isOpen)}
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] p-6 transition-[opacity,transform] duration-700"
                    style={{ opacity: isOpen ? 1 : 0, transform: isOpen ? "translateY(0)" : "translateY(16px)" }}
                  >
                    <p className="font-[family-name:var(--font-rune)] text-[11px] uppercase tracking-[.3em]" style={{ color: accent }}>
                      {CLASS_ROLE[c.title] ?? c.subtitle}
                    </p>
                    {/* Nome único: já vem embutido no vídeo oficial da classe. */}
                    <p className="mt-2 max-w-md leading-relaxed text-[#e8dcc0]">{fixText(c.description)}</p>
                  </div>
                </article>
              );
            })}
          </div>
          ) : (
          <div className="a2-stagger-children flex flex-col gap-2">
            {classes.map((c, i) => {
              const isOpen = i === open;
              const accent = CLASS_ACCENT[c.title] ?? "#e8b33c";
              return (
                <article key={c.id} className="relative overflow-hidden border border-[var(--a2-line)] bg-[#120d0a]">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => pick(i)}
                    className="relative flex min-h-16 w-full items-center gap-4 px-5 py-3 text-left"
                  >
                    <img src={resolveImage(c.image)} alt="" aria-hidden="true" loading="lazy" decoding="async"
                      className="h-11 w-11 shrink-0 rounded-full border object-cover object-top" style={{ borderColor: accent }} />
                    <span className="a2-giant text-2xl text-[var(--a2-parch)]">{c.title}</span>
                    <ChevronDown
                      size={20}
                      className={`ml-auto text-[var(--a2-gold2)] transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  <div
                    className="grid transition-[grid-template-rows,opacity] duration-700"
                    style={{ gridTemplateRows: isOpen ? "1fr" : "0fr", opacity: isOpen ? 1 : 0 }}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <div className="relative h-80">
                        {isOpen ? media(c, true, true) : null}
                        <div
                          className="pointer-events-none absolute inset-0"
                          style={{ background: `radial-gradient(90% 70% at 50% 100%, ${accent}30, transparent 70%)` }}
                        />
                      </div>
                      <div className="px-5 pb-6">
                        <p className="font-[family-name:var(--font-rune)] text-[11px] uppercase tracking-[.3em]" style={{ color: accent }}>
                          {CLASS_ROLE[c.title] ?? c.subtitle}
                        </p>
                        <p className="mt-2 leading-relaxed text-[#e8dcc0]">{fixText(c.description)}</p>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          )}
          <p className="sr-only" aria-live="polite">
            Classe selecionada: {active?.title}
          </p>
        </Reveal>
      </div>
    </section>
  );
}

function Mundo({ items, nav, content }: { items: Item[]; nav: Nav; content: Aol2Content }) {
  const forest = itemsOf(items, "game_mode")[0];
  const spider = itemsOf(items, "realm")[0] ?? itemsOf(items, "game_mode")[1];
  const panels = [
    {
      id: "mapas",
      tag: forest?.subtitle || "Mapa • O primeiro mapa",
      title: forest?.title ?? "RED FOREST",
      text: forest?.description ?? "",
      img: resolveImage(forest?.image ?? "") || ART.forestClean,
      alt: "Red Forest — floresta de árvores vermelhas gigantes e cogumelos colossais",
      cta: "Ler a novidade do mapa",
      route: "novidades" as const,
    },
    {
      id: "dungeons",
      tag: spider?.subtitle || "Dungeon • 8 jogadores",
      title: spider?.title ?? "NINHO DA ARANHA",
      text: spider?.description ?? "",
      img: resolveImage(spider?.image ?? "") || ART.spiderClean,
      alt: "Ninho da Aranha — caverna verde com a aranha gigante",
      cta: "Ver a Raid da Aranha",
      route: "novidades" as const,
    },
  ];
  const wide = useWide(1024);
  const [active, setActive] = useState(0);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const refs = useRef<(HTMLElement | null)[]>([]);
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es) {
          if (e.isIntersecting) {
            const idx = refs.current.indexOf(e.target as HTMLElement);
            if (idx >= 0) setActive(idx);
          }
        }
      },
      { threshold: 0.55 },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (lightbox === null) return;
      if (e.key === "Escape") setLightbox(null);
      if (e.key === "ArrowRight") setLightbox((v) => (v === null ? v : (v + 1) % panels.length));
      if (e.key === "ArrowLeft") setLightbox((v) => (v === null ? v : (v + panels.length - 1) % panels.length));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <section id="mundo" className="a2-sec-teal relative">
      <div className="a2-wrap pt-24 md:pt-32">
        <ChapterHead
          eyebrow={content.mapas.eyebrow}
          title={
            <>
              {content.mapas.heading} &amp; <span className="a2-gold-text">{content.dungeons.heading}</span>
            </>
          }
          intro={content.dungeons.intro}
        />
      </div>
      <div className="relative mt-14 lg:grid lg:grid-cols-2">
        {wide ? (
        <div className="sticky top-0 h-[100dvh] overflow-hidden" aria-hidden="true">
          {panels.map((p, i) => (
            <img
              key={p.id}
              src={p.img}
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-[1100ms]"
              style={{
                opacity: active === i ? 1 : 0,
                transform: active === i ? "scale(1.02)" : "scale(1.12)",
                transitionTimingFunction: "cubic-bezier(.22,1,.36,1)",
              }}
            />
          ))}
          <div className="absolute inset-0 bg-gradient-to-r from-transparent to-[#173f3a]" />
          <div className="absolute bottom-10 left-10 flex items-center gap-3">
            {panels.map((p, i) => (
              <span
                key={p.id}
                className="h-1 transition-[width,background-color] duration-500"
                style={{ width: active === i ? 56 : 22, background: active === i ? "var(--a2-gold)" : "rgba(242,238,227,.35)" }}
              />
            ))}
          </div>
        </div>
        ) : null}
        <div>
          {panels.map((p, i) => (
            <article
              key={p.id}
              id={p.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              className="flex flex-col justify-center px-5 py-16 md:px-12 lg:min-h-[92dvh] lg:py-20 xl:px-20"
            >
              <Reveal>
                {!wide ? (
                <button
                  type="button"
                  onClick={() => setLightbox(i)}
                  aria-label={`Ampliar arte de ${p.title}`}
                  className="a2-frame a2-lift group relative mb-10 block w-full overflow-hidden border border-[var(--a2-line)]"
                >
                  <img src={p.img} alt={p.alt} loading="lazy" decoding="async" className="aspect-[16/10] w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                  <span className="absolute bottom-3 right-3 bg-[rgba(13,10,8,.75)] px-3 py-1.5 font-[family-name:var(--font-rune)] text-[11px] uppercase tracking-[.2em] text-[var(--a2-gold2)]">
                    Ampliar
                  </span>
                </button>
                ) : null}
                <p className="a2-eyebrow">{p.tag}</p>
                <h3 className="a2-giant mt-3 text-4xl text-[var(--a2-parch)] sm:text-5xl xl:text-6xl">{p.title}</h3>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-[#d9e4dc] md:text-lg">{p.text}</p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <button type="button" onClick={() => nav.go(p.route)} className="a2-btn a2-btn-ghost gold-sweep !px-6 !py-3">
                    {p.cta} <ArrowRight size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightbox(i)}
                    className="hidden items-center gap-2 px-2 font-[family-name:var(--font-rune)] text-xs font-bold uppercase tracking-[.18em] text-[var(--a2-gold2)] hover:text-white lg:inline-flex"
                  >
                    Ampliar arte
                  </button>
                </div>
              </Reveal>
            </article>
          ))}
        </div>
      </div>

      {lightbox !== null ? (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/92 p-4" role="dialog" aria-modal="true" aria-label={`Arte ampliada: ${panels[lightbox]?.title}`}>
          <button type="button" aria-label="Fechar arte ampliada" className="absolute inset-0" onClick={() => setLightbox(null)} />
          <figure className="a2-modal relative max-h-full w-full max-w-6xl">
            <img src={panels[lightbox]?.img} alt={panels[lightbox]?.alt} className="max-h-[82dvh] w-full border border-[var(--a2-line)] object-contain" />
            <figcaption className="mt-4 flex items-center justify-between gap-4">
              <span className="a2-giant text-xl text-[var(--a2-parch)]">{panels[lightbox]?.title}</span>
              <span className="flex gap-2">
                <button type="button" aria-label="Arte anterior" onClick={() => setLightbox((lightbox + panels.length - 1) % panels.length)} className="flex h-11 w-11 items-center justify-center border border-[var(--a2-line)] text-[var(--a2-gold2)] hover:border-[var(--a2-gold)]">
                  <ChevronLeft size={20} />
                </button>
                <button type="button" aria-label="Próxima arte" onClick={() => setLightbox((lightbox + 1) % panels.length)} className="flex h-11 w-11 items-center justify-center border border-[var(--a2-line)] text-[var(--a2-gold2)] hover:border-[var(--a2-gold)]">
                  <ChevronRight size={20} />
                </button>
                <button type="button" aria-label="Fechar" onClick={() => setLightbox(null)} className="flex h-11 w-11 items-center justify-center border border-[var(--a2-line)] text-[var(--a2-parch)] hover:border-[var(--a2-gold)]">
                  <X size={20} />
                </button>
              </span>
            </figcaption>
          </figure>
        </div>
      ) : null}
    </section>
  );
}

function DownloadConta({ items, content }: { items: Item[]; content: Aol2Content }) {
  const downloads = itemsOf(items, "download");
  // Cards de conta SEM banner/arte: superfície sólida épica e o card
  // inteiro é o link (Criar / Recuperar / Gerenciar).
  // Ícones oficiais do Kaue (editáveis no admin em conta.aol2_cards[].img;
  // vazio/arte antiga cai no ícone oficial da posição).
  const contaIcones = ["/assets/media/icones/icone-criar-conta.svg", "/assets/media/icones/icone-recuperar-senha.svg", "/assets/media/icones/icone-gerenciar-conta.svg"];
  const contaCards = content.conta.cards.map((c, i) => ({
    icon: /\.(svg|webp|png|jpe?g)(\?|$)/i.test(c.img || "") && /icone|icon/i.test(c.img || "") ? c.img : contaIcones[i % contaIcones.length]!,
    title: c.title,
    text: c.text,
    href: c.href,
  }));
  return (
    <section
      id="download"
      className="texture-stone relative overflow-hidden bg-[var(--a2-ink2)] py-16 md:py-24"
      style={content.download.wallpaper ? { backgroundImage: `linear-gradient(rgba(13,10,8,.88), rgba(13,10,8,.92)), url(${content.download.wallpaper})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}
    >
      <div className="a2-wrap">
        <ChapterHead
          eyebrow={content.download.eyebrow}
          title={<>{content.download.heading}</>}
          intro={content.download.intro}
        />
        <div className="mt-12 grid gap-5 md:grid-cols-2">
          {downloads.map((d, i) => {
            const card = content.download.cards[i];
            const cardTitle = card?.title || d.subtitle;
            const rawLink = card ? card.btnLink : d.link;
            const cardLink = rawLink && !rawLink.includes("alpha-download-2026-12-19") ? rawLink : "";
            const cardLabel = card?.btnLabel || (cardLink ? (i === 0 ? "Baixar para PC" : "Baixar para Android") : "Em breve");
            // Sem imagem (Kaue): ícone épico grande na identidade do site.
            // Editável no admin pelo campo de imagem do card
            // (download.aol2_cards[].img): "computador"/"pc"/"monitor" ou
            // "android"/"celular"/"smartphone" escolhem o ícone; URL de
            // imagem é ignorada (não vira banner). Sem valor, vale o
            // título/posição do card.
            const iconKey = (card?.img || "").trim().toLowerCase();
            const isAndroid = /android|celular|smartphone|mobile/.test(iconKey)
              ? true
              : /computador|pc|monitor|windows|desktop/.test(iconKey)
                ? false
                : /android/i.test(cardTitle) || i > 0;
            const platformIcon = /\.(svg|webp|png|jpe?g)(\?|$)/i.test(iconKey) && /icone|icon/.test(iconKey)
              ? (card?.img || "")
              : isAndroid ? "/assets/media/icones/icone-android.svg" : "/assets/media/icones/icone-computador.svg";
            return (
            <Reveal key={d.id} delay={i * 120}>
              <article className="a2-card group relative overflow-hidden border border-[var(--a2-line)] bg-[#120d0a]">
                <div className="relative flex aspect-[16/8] items-center justify-center overflow-hidden bg-[radial-gradient(90%_120%_at_50%_0%,#3a2d1a_0%,#1d150d_52%,#0d0a08_100%)] sm:aspect-[16/7]">
                  <span aria-hidden="true" className="a2-conta-glow" />
                  <span aria-hidden="true" className="absolute left-4 top-4 h-2 w-2 rotate-45 bg-[var(--a2-gold)] opacity-70" />
                  <span aria-hidden="true" className="absolute right-4 top-4 h-2 w-2 rotate-45 bg-[var(--a2-gold)] opacity-70" />
                  <span aria-hidden="true" className="absolute bottom-4 left-4 h-2 w-2 rotate-45 bg-[var(--a2-gold)] opacity-70" />
                  <span aria-hidden="true" className="absolute bottom-4 right-4 h-2 w-2 rotate-45 bg-[var(--a2-gold)] opacity-70" />
                  <img src={platformIcon} alt="" width={176} height={176} loading="lazy" className="relative h-40 w-40 object-contain drop-shadow-[0_10px_34px_rgba(232,179,60,.45)] transition-transform duration-500 group-hover:-translate-y-1.5 group-hover:scale-105 md:h-44 md:w-44" />
                  <span className="absolute bottom-4 left-1/2 -translate-x-1/2 font-[family-name:var(--font-rune)] text-[10px] font-bold uppercase tracking-[.34em] text-[rgba(240,199,94,.8)]">
                    {isAndroid ? "Android" : "Computador"}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-4 p-6 md:p-7">
                  <div>
                    <p className="a2-eyebrow">{content.download.chip}</p>
                    <h3 className="a2-giant mt-1.5 text-2xl text-[var(--a2-parch)] md:text-3xl">{cardTitle}</h3>
                  </div>
                  {cardLink ? (
                    <a href={cardLink} target="_blank" rel="noreferrer" className="a2-btn a2-btn-gold gold-sweep !px-6 !py-3.5">
                      <Download size={16} /> {cardLabel}
                    </a>
                  ) : (
                    <span aria-disabled="true" className="a2-btn a2-btn-gold !px-6 !py-3.5" style={{ opacity: 0.65, pointerEvents: "none" }}>
                      <Download size={16} /> {cardLabel}
                    </span>
                  )}
                  {card?.desc ? <p className="w-full leading-relaxed text-[var(--a2-dim)]">{card.desc}</p> : null}
                </div>
              </article>
            </Reveal>
            );
          })}
        </div>

        <Reveal delay={80} className="mt-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h3 className="a2-giant text-3xl text-[var(--a2-parch)] md:text-4xl">{content.conta.heading}</h3>
            <p className="max-w-lg text-[var(--a2-dim)]">{content.conta.intro}</p>
          </div>
          <div className="a2-stagger-children mt-8 grid gap-5 sm:grid-cols-3">
            {contaCards.map((c) => (
              <a
                key={c.title}
                href={c.href}
                aria-label={`${c.title} — ${c.text}`}
                className="a2-card a2-conta-card group relative flex min-h-56 flex-col items-start overflow-hidden border border-[var(--a2-line)] bg-[linear-gradient(160deg,#211a14_0%,#120d0a_58%,#0d0a08_100%)] p-6"
              >
                <span aria-hidden="true" className="a2-conta-glow" />
                <img src={c.icon} alt="" width={96} height={96} loading="lazy" className="relative h-24 w-24 object-contain drop-shadow-[0_8px_26px_rgba(232,179,60,.4)] transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105" />
                <span className="a2-giant relative mt-5 block text-xl text-[var(--a2-parch)]">{c.title}</span>
                <span className="relative mt-2 block leading-relaxed text-[#e8dcc0]">{c.text}</span>
                <span className="relative mt-auto inline-flex items-center gap-2 pt-6 font-[family-name:var(--font-rune)] text-xs font-bold uppercase tracking-[.18em] text-[var(--a2-gold2)]">
                  Abrir
                  <ArrowRight size={15} className="transition-transform duration-300 group-hover:translate-x-1.5" />
                </span>
              </a>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Equipe({ settings, items, content }: { settings: Settings; items: Item[]; content: Aol2Content }) {
  const team = itemsOf(items, "god");
  const [sel, setSel] = useState(0);
  // Trava de clique igual às Classes (Kaue): sem clique, hover abre;
  // clicou num membro, ele fica aberto e hover nos outros NÃO troca —
  // só outro clique troca.
  const [locked, setLocked] = useState<number | null>(null);
  if (team.length === 0) return null;
  const idx = Math.min(sel, team.length - 1);
  const pickMember = (i: number) => {
    setSel(i);
    setLocked(i);
  };
  const hoverMember = (i: number) => {
    if (locked === null) setSel(i);
  };
  const member = team[idx] ?? team[0]!;
  // Esquerda: função + descrição (+ setas/contador). Direita: TODOS os
  // membros em cards só com imagem + nome; o selecionado abre maior.
  return (
    <section id="equipe" className="texture-parchment a2-sec-parch relative overflow-hidden py-16 md:py-24">
      <div className="a2-wrap grid items-center gap-12 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
        <div>
          <ChapterHead
            tone="light"
            eyebrow={content.equipe.eyebrow}
            title={
              content.equipe.heading ? (
                <>{content.equipe.heading}</>
              ) : (
                <>
                  <span className="text-[#1c1710]">A</span> <span className="a2-gold-text">Equipe</span>
                </>
              )
            }
            intro={settings.godsIntro}
          />
          <Reveal delay={140} className="mt-10">
            <div key={member.id} className="a2-fade-slide">
              <p className="font-[family-name:var(--font-rune)] text-[11px] font-bold uppercase tracking-[.3em] text-[#8a6420]">
                {fixText(member.subtitle)}
              </p>
              <p className="mt-4 max-w-lg text-base leading-relaxed text-[#5f5747] md:text-lg">
                {fixText(member.description).replace(/\s*\n+\s*/g, " ")}
              </p>
            </div>
            <div className="mt-8 flex items-center gap-3">
              <button
                type="button"
                aria-label="Membro anterior da equipe"
                onClick={() => pickMember((idx + team.length - 1) % team.length)}
                className="flex h-12 w-12 items-center justify-center border border-[rgba(138,100,32,.5)] text-[#8a6420] transition-[border-color,color,transform] duration-300 hover:-translate-x-0.5 hover:border-[var(--a2-gold)] hover:text-[#1c1710]"
              >
                <ChevronLeft size={20} />
              </button>
              <button
                type="button"
                aria-label="Próximo membro da equipe"
                onClick={() => pickMember((idx + 1) % team.length)}
                className="flex h-12 w-12 items-center justify-center border border-[rgba(138,100,32,.5)] text-[#8a6420] transition-[border-color,color,transform] duration-300 hover:translate-x-0.5 hover:border-[var(--a2-gold)] hover:text-[#1c1710]"
              >
                <ChevronRight size={20} />
              </button>
              <span className="ml-2 font-[family-name:var(--font-rune)] text-sm tabular-nums tracking-[.24em] text-[#5f5747]" aria-live="polite">
                {String(idx + 1).padStart(2, "0")} / {String(team.length).padStart(2, "0")}
              </span>
            </div>
          </Reveal>
        </div>
        <Reveal delay={100}>
          <div className="a2-stagger-children flex items-stretch justify-center gap-2 md:gap-3" role="tablist" aria-label="Membros da equipe">
            {team.map((m, i) => {
              const isSel = i === idx;
              const img = resolveImage(m.image);
              const isVideo = /\.(mp4|webm|mov)(\?|$)/i.test(img);
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={isSel}
                  aria-label={`Ver ${fixText(m.title)} — ${fixText(m.subtitle)}`}
                  onClick={() => pickMember(i)}
                  onMouseEnter={() => hoverMember(i)}
                  onFocus={() => hoverMember(i)}
                  className="a2-team-card group relative min-w-0 overflow-hidden border text-left"
                  style={{
                    flex: isSel ? "3.2 1 0%" : "1 1 0%",
                    borderColor: isSel ? "rgba(185,130,30,.9)" : "rgba(138,100,32,.4)",
                    background: isSel
                      ? "radial-gradient(100% 80% at 50% 100%, rgba(232,179,60,.28), #171210 72%)"
                      : "#171210",
                    boxShadow: isSel ? "0 30px 60px -20px rgba(60,40,5,.55)" : "none",
                  }}
                >
                  {isVideo ? (
                    <video
                      key={isSel ? "on" : "off"}
                      src={img}
                      autoPlay={isSel}
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      aria-hidden="true"
                      className="h-[340px] w-full object-cover object-top transition-[filter,transform] duration-700 md:h-[430px]"
                      style={{ filter: isSel ? "none" : "saturate(.45) brightness(.62)", transform: isSel ? "scale(1.02)" : "scale(1)" }}
                    />
                  ) : img ? (
                    <img
                      src={img}
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      decoding="async"
                      className="h-[340px] w-full object-cover object-top transition-[filter,transform] duration-700 md:h-[430px]"
                      style={{ filter: isSel ? "none" : "saturate(.45) brightness(.62)", transform: isSel ? "scale(1.02)" : "scale(1)" }}
                    />
                  ) : (
                    <span className="block h-[340px] w-full md:h-[430px]" aria-hidden="true" />
                  )}
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[rgba(13,10,8,.94)] via-[rgba(13,10,8,.55)] to-transparent px-1.5 pb-3 pt-12 text-center">
                    <span
                      className={`a2-giant block text-[var(--a2-parch)] ${isSel ? "text-lg md:text-2xl" : "a2-team-name-sm text-[11px]"}`}
                    >
                      {fixText(m.title)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/** Resumo curto da novidade (sem URL crua, sem o texto inteiro). */
function newsSummary(text: string, max = 230): string {
  const clean = fixText(text)
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/^#{1,3}\s+/gm, "")
    .replace(/https?:\/\/[^\s<>"')\]]+/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return `${(end > max * 0.45 ? cut.slice(0, end + 1) : cut.slice(0, cut.lastIndexOf(" "))).trim()}…`;
}

/** Concurso AOL: ativo até 31/12/2026 (23h59, horário de Brasília);
 *  depois disso o estado vira "encerrado" sozinho, sem editar código. */
export const CONCURSO_FIM = new Date("2026-12-31T23:59:59-03:00");
export function concursoAtivo(now = new Date()): boolean {
  return now.getTime() <= CONCURSO_FIM.getTime();
}

function NovidadeEvento({ items, nav }: { items: Item[]; nav: Nav }) {
  const news = itemsOf(items, "news").slice().sort((a, b) => b.sort - a.sort);
  const latest = news[0];
  const eventoAtivo = concursoAtivo();
  return (
    <section className="a2-sec-teal relative overflow-hidden py-16 md:py-24">
      <div className="a2-wrap">
        <ChapterHead
          eyebrow="Novidades de Liberty"
          title={
            <>
              Última <span className="a2-gold-text">novidade</span>
            </>
          }
        />
        {latest ? (
          <Reveal delay={100} className="mt-12">
            <article className="a2-card group grid overflow-hidden border border-[var(--a2-line)] bg-[#120d0a] lg:grid-cols-[440px_1fr]">
              <div className="relative aspect-square w-full overflow-hidden bg-[radial-gradient(120%_120%_at_50%_35%,#3a2d1a_0%,#171210_58%,#0d0a08_100%)]">
                {/* Capa quadrada e inteira (contain), desktop e celular. */}
                <NewsCover
                  src={latest.image}
                  className="pointer-events-none absolute inset-0 h-full w-full object-contain transition-[filter] duration-500 group-hover:brightness-110"
                />
                <span className="absolute left-5 top-5 bg-[var(--a2-red)] px-3 py-1.5 font-[family-name:var(--font-rune)] text-[11px] font-bold uppercase tracking-[.2em] text-white">
                  {latest.subtitle}
                </span>
              </div>
              <div className="flex flex-col items-start justify-center gap-5 p-8 md:p-12">
                <h3 className="a2-giant text-3xl leading-tight text-[var(--a2-parch)] md:text-4xl">{fixText(latest.title)}</h3>
                <p className="leading-relaxed text-[var(--a2-dim)]">{newsSummary(latest.description)}</p>
                <a href={latest.slug ? `/novidades/${encodeURIComponent(latest.slug)}` : "/novidades"} className="a2-btn a2-btn-gold gold-sweep mt-2 !px-6 !py-3.5">
                  Ler a novidade <ArrowRight size={16} />
                </a>
              </div>
            </article>
          </Reveal>
        ) : null}
        <Reveal delay={160} className="mt-4">
          <div className="flex items-center gap-3 border border-[var(--a2-line)] bg-[rgba(13,10,8,.45)] px-4 py-2.5">
            <Swords size={16} className="shrink-0 text-[var(--a2-gold2)]" />
            <p className="min-w-0 flex-1 truncate text-sm text-[#d9e4dc]">
              <strong className="font-[family-name:var(--font-rune)] uppercase tracking-[.12em] text-[var(--a2-parch)]">
                Concurso AOL — {eventoAtivo ? "ativo até 31/12/2026" : "encerrado em 31/12/2026"}
              </strong>
              <span className="hidden sm:inline"> · O desenho vencedor vira um mascote exclusivo e um ponto de surgimento dentro do jogo.</span>
            </p>
            <button type="button" onClick={() => nav.go("eventos")} className="a2-btn a2-btn-ghost gold-sweep shrink-0 !px-4 !py-2 !text-xs">
              Ver eventos <ArrowRight size={13} />
            </button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function FaqBlock({ settings, items, nav }: { settings: Settings; items: Item[]; nav: Nav }) {
  const faqs = itemsOf(items, "faq");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<number | null>(0);
  const filtered = faqs.filter(
    (f) => !query.trim() || norm(`${f.title} ${f.description}`).includes(norm(query.trim())),
  );
  return (
    <div>
      <div className="relative max-w-xl">
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--a2-gold2)]" />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(0);
          }}
          placeholder="Buscar nas perguntas… (sem acento também funciona)"
          aria-label="Buscar nas perguntas frequentes"
          className="a2-input !pl-11"
        />
      </div>
      <p className="mt-3 text-sm text-[var(--a2-dim)]" aria-live="polite">
        {filtered.length} {filtered.length === 1 ? "pergunta encontrada" : "perguntas encontradas"}
      </p>
      {filtered.length === 0 ? (
        <div className="mt-8 border border-dashed border-[var(--a2-line)] p-8 text-center">
          <p className="a2-giant text-xl text-[var(--a2-parch)]">Nenhuma pergunta encontrada</p>
          <p className="mx-auto mt-2 max-w-md text-[var(--a2-dim)]">
            Tente outra palavra — ou pergunte no Discord oficial, é lá que tudo acontece.
          </p>
          <button type="button" onClick={() => setQuery("")} className="a2-btn a2-btn-ghost mt-5 !px-6 !py-3">
            Limpar busca
          </button>
        </div>
      ) : (
        <div className="a2-stagger-children mt-6 columns-1 gap-3 lg:columns-2">
          {filtered.map((f, i) => {
            const isOpen = open === i;
            return (
              <article
                key={f.id}
                className={`a2-lift mb-3 break-inside-avoid border transition-colors duration-300 ${isOpen ? "border-[rgba(232,179,60,.75)] bg-[rgba(232,179,60,.06)]" : "border-[var(--a2-line)] bg-[rgba(13,10,8,.5)]"}`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="flex min-h-14 w-full items-center gap-4 px-5 py-4 text-left"
                >
                  <span className="a2-giant text-sm text-[var(--a2-gold2)]">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-[family-name:var(--font-rune)] text-[15px] font-bold uppercase tracking-[.06em] text-[var(--a2-parch)]">
                    {f.title}
                  </span>
                  <ChevronDown
                    size={19}
                    className={`ml-auto shrink-0 text-[var(--a2-gold2)] transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
                  />
                </button>
                <div className="grid transition-[grid-template-rows,opacity] duration-500" style={{ gridTemplateRows: isOpen ? "1fr" : "0fr", opacity: isOpen ? 1 : 0 }}>
                  <div className="min-h-0 overflow-hidden">
                    <p className="px-5 pb-5 pl-[3.4rem] leading-relaxed text-[var(--a2-dim)]">{f.description}</p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <Reveal className="mt-10 flex flex-col items-start justify-between gap-4 border border-[var(--a2-line)] bg-[rgba(13,10,8,.6)] p-6 md:flex-row md:items-center">
        <p className="max-w-xl text-[var(--a2-dim)]">
          <strong className="text-[var(--a2-parch)]">Não achou a sua dúvida?</strong> Pergunte no Discord oficial — é
          lá que tudo acontece: Alpha, grupos, suporte e comunidade.
        </p>
        <span className="flex flex-wrap gap-3">
          <a href={settings.socialDiscord} target="_blank" rel="noreferrer" className="discord-highlight gold-sweep inline-flex min-h-12 items-center gap-2 px-6 font-[family-name:var(--font-rune)] text-sm font-bold uppercase tracking-[.14em]">
            <DiscordIcon size={18} /> {settings.discordCtaText}
          </a>
          <button type="button" onClick={() => nav.go("suporte")} className="a2-btn a2-btn-ghost !py-3">
            Central de Suporte
          </button>
        </span>
      </Reveal>
    </div>
  );
}

function FaqSection({ settings, items, nav, content }: { settings: Settings; items: Item[]; nav: Nav; content: Aol2Content }) {
  return (
    <section id="faq" className="relative bg-[var(--a2-ink)] py-16 md:py-24">
      <div className="a2-wrap">
        <ChapterHead
          eyebrow={content.faq.eyebrow}
          title={
            content.faq.heading && !/^faq$/i.test(content.faq.heading) ? (
              <>{content.faq.heading}</>
            ) : (
              <>
                Perguntas <span className="a2-gold-text">frequentes</span>
              </>
            )
          }
          intro={settings.faqIntro}
        />
        <Reveal delay={100} className="mt-12">
          <FaqBlock settings={settings} items={items} nav={nav} />
        </Reveal>
      </div>
    </section>
  );
}

function FinalCta({ nav }: { nav: Nav }) {
  return (
    <section className="relative overflow-hidden">
      <img
        src={ART.gates}
        alt="Heroína com espada de cristal azul diante do dragão nos portões dourados da cidadela"
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[var(--a2-ink)] via-[rgba(13,10,8,.35)] to-[rgba(13,10,8,.92)]" />
      <div className="a2-wrap relative flex min-h-[68dvh] flex-col items-center justify-center gap-6 py-20 text-center">
        <Reveal className="a2-stagger-children flex flex-col items-center gap-6">
          <span className="a2-eyebrow">Alpha Fechado</span>
          <h2 className="a2-giant max-w-4xl pb-2 text-4xl leading-[1.3] text-[var(--a2-parch)] sm:text-5xl lg:text-6xl">
            Sua lenda
            <br />
            <span className="a2-gold-text">começa agora</span>
          </h2>
          <p className="max-w-xl leading-relaxed text-[#efe3c2]">
            Garanta seu lugar, monte seu grupo e lute pela liberdade em Adventure of Liberty.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <a href="/conta" className="a2-btn a2-btn-gold gold-sweep">
              <Play size={17} /> Jogar agora
            </a>
            <button type="button" onClick={() => nav.go("eventos")} className="a2-btn a2-btn-ghost gold-sweep">
              Ver eventos <ArrowRight size={16} />
            </button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function Home({ settings, items, nav, heroSlides, content }: { settings: Settings; items: Item[]; nav: Nav; heroSlides: HeroSlide[]; content: Aol2Content }) {
  return (
    <>
      <Hero settings={settings} nav={nav} slides={heroSlides} content={content} />
      <DownloadConta items={items} content={content} />
      <Classes settings={settings} items={items} content={content} />
      <Mundo items={items} nav={nav} content={content} />
      <Equipe settings={settings} items={items} content={content} />
      <NovidadeEvento items={items} nav={nav} />
      <FaqSection settings={settings} items={items} nav={nav} content={content} />
      <FinalCta nav={nav} />
    </>
  );
}
