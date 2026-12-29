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
  KeyRound,
  Monitor,
  Play,
  Search,
  Settings2,
  Smartphone,
  Swords,
  UserPlus,
  X,
} from "lucide-react";
import { ART, resolveImage } from "./assets";
import {
  ChapterHead,
  PeopleShowcase,
  DiscordIcon,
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
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const resize = () => {
      canvas.width = canvas.offsetWidth * dpr;
      canvas.height = canvas.offsetHeight * dpr;
    };
    resize();
    window.addEventListener("resize", resize);
    const N = Math.min(64, Math.max(28, Math.floor(canvas.offsetWidth / 26)));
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
        const grad = ctx.createRadialGradient(p.x * w, p.y * h, 0, p.x * w, p.y * h, p.r * dpr * 4);
        grad.addColorStop(0, `rgba(255,217,122,${a})`);
        grad.addColorStop(0.45, `rgba(232,179,60,${a * 0.45})`);
        grad.addColorStop(1, "rgba(232,179,60,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, p.r * dpr * 4, 0, Math.PI * 2);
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
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
}

function Hero({ settings, nav }: { settings: Settings; nav: Nav }) {
  const [par, setPar] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setPar(Math.min(window.scrollY, 900)));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <section id="inicio" className="relative flex min-h-[100dvh] flex-col overflow-hidden">
      <div className="absolute inset-0" style={{ transform: `translateY(${par * 0.28}px)` }}>
        <img
          src={ART.hero}
          alt="Os cinco heróis de cabelos brancos diante do reino dourado de Liberty, com o dragão vermelho sobre o cristal azul"
          className="a2-ken h-[112%] w-full object-cover object-[68%_center] md:object-center"
          fetchPriority="high"
        />
      </div>
      <div className="absolute inset-0 bg-gradient-to-r from-[rgba(13,10,8,.88)] via-[rgba(13,10,8,.42)] to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-b from-[rgba(13,10,8,.55)] via-transparent to-[var(--a2-ink)]" />
      <Embers />
      <span aria-hidden="true" className="a2-vert absolute right-5 top-1/2 hidden -translate-y-1/2 lg:block">
        Adventure of Liberty — Alpha
      </span>

      <div className="a2-wrap a2-hero-in relative flex flex-1 flex-col items-start justify-center gap-6 pb-36 pt-36 md:pb-40">
        <span className="a2-eyebrow flex items-center gap-3 !text-[13px]">
          <i className="inline-block h-2 w-2 rotate-45 bg-[var(--a2-gold)]" aria-hidden="true" />
          AOL — Adventure of Liberty
        </span>
        <h1 className="a2-giant max-w-3xl text-[13.5vw] leading-[.92] text-[var(--a2-parch)] sm:text-7xl lg:text-[6.2rem]">
          Lute pela
          <br />
          <span className="a2-gold-text">Liberdade</span>
        </h1>
        <p className="max-w-xl text-base leading-relaxed text-[#efe3c2] md:text-lg">{settings.heroSubtitle}</p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => nav.go("conta")} className="a2-btn a2-btn-gold gold-sweep">
            <Play size={17} /> Jogar agora
          </button>
          <button type="button" onClick={() => nav.go("home", "download")} className="a2-btn a2-btn-ghost gold-sweep">
            <Download size={17} /> Download — Versão Alpha
          </button>
        </div>
        <ul className="flex flex-wrap gap-2" aria-label="Destaques do jogo">
          {["Alpha Fechado", "PC + Android", "MMORPG épico", "5 classes", "Dungeon para 8"].map((c) => (
            <li key={c} className="a2-chip">
              <i aria-hidden="true" />
              {c}
            </li>
          ))}
        </ul>
      </div>

      <div className="absolute inset-x-0 bottom-0">
        <div className="a2-wrap flex items-end justify-end gap-6 pb-7">
          <span className="a2-scrollcue hidden flex-col items-center gap-1 text-[var(--a2-gold2)] md:flex" aria-hidden="true">
            <span className="a2-vert">Role</span>
            <ChevronDown size={18} />
          </span>
        </div>
        <div className="a2-rule" />
      </div>
    </section>
  );
}

function Classes({ settings, items }: { settings: Settings; items: Item[] }) {
  const classes = itemsOf(items, "class");
  const wide = useWide(1024);
  const [open, setOpen] = useState(0);
  if (classes.length === 0) return null;
  const active = classes[Math.min(open, classes.length - 1)] ?? classes[0];
  return (
    <section id="classes" className="texture-parchment a2-sec-parch relative overflow-hidden py-24 md:py-32">
      <div className="a2-wrap">
        <div className="flex flex-wrap items-end justify-between gap-8">
          <ChapterHead
            tone="light"
            eyebrow="Escolha o seu destino"
            title={
              <>
                Cinco classes
                <br />
                <span className="a2-gold-text">lendárias</span>
              </>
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
          {/* Desktop: lâminas expansíveis */}
          {wide ? (
          <div className="flex h-[560px] gap-2" role="tablist" aria-label="Classes do AOL">
            {classes.map((c, i) => {
              const isOpen = i === open;
              const accent = CLASS_ACCENT[c.title] ?? "#e8b33c";
              return (
                <article
                  key={c.id}
                  data-open={isOpen}
                  className="a2-blade group relative min-w-0 overflow-hidden border border-[var(--a2-line)] bg-[#120d0a]"
                  style={{ flex: isOpen ? "3.4 1 0%" : "1 1 0%" }}
                  onMouseEnter={() => setOpen(i)}
                >
                  <img
                    src={resolveImage(c.image)}
                    alt={`${c.title} — versões masculina e feminina`}
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 h-full w-full object-contain object-bottom p-4 pb-24"
                    style={{ filter: isOpen ? "none" : "saturate(.55) brightness(.72)" }}
                  />
                  <div
                    className="absolute inset-0"
                    style={{ background: `linear-gradient(to top, rgba(13,10,8,.96) 8%, transparent 55%), radial-gradient(90% 60% at 50% 100%, ${accent}33, transparent 70%)` }}
                  />
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isOpen}
                    aria-label={`Ver a classe ${c.title}`}
                    onClick={() => setOpen(i)}
                    onFocus={() => setOpen(i)}
                    className="absolute inset-0 z-10 h-full w-full cursor-pointer"
                  />
                  <span
                    aria-hidden="true"
                    className="a2-giant absolute left-4 top-4 text-lg"
                    style={{ color: accent }}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {!isOpen ? (
                    <span className="a2-vert pointer-events-none absolute bottom-24 left-1/2 -translate-x-1/2 whitespace-nowrap text-sm font-bold text-[var(--a2-parch)]">
                      {c.title}
                    </span>
                  ) : null}
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] p-6 transition-all duration-700"
                    style={{ opacity: isOpen ? 1 : 0, transform: isOpen ? "translateY(0)" : "translateY(16px)" }}
                  >
                    <p className="font-[family-name:var(--font-rune)] text-[11px] uppercase tracking-[.3em]" style={{ color: accent }}>
                      {CLASS_ROLE[c.title] ?? c.subtitle}
                    </p>
                    <h3 className="a2-giant mt-1 text-4xl text-[var(--a2-parch)]">{c.title}</h3>
                    <p className="mt-2 max-w-md leading-relaxed text-[#e8dcc0]">{c.description}</p>
                  </div>
                </article>
              );
            })}
          </div>

          ) : (
          /* Mobile/tablet: acordeão cinematográfico */
          <div className="flex flex-col gap-2">
            {classes.map((c, i) => {
              const isOpen = i === open;
              const accent = CLASS_ACCENT[c.title] ?? "#e8b33c";
              return (
                <article key={c.id} className="relative overflow-hidden border border-[var(--a2-line)] bg-[#120d0a]">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpen(i)}
                    className="relative flex min-h-16 w-full items-center gap-4 px-5 py-3 text-left"
                  >
                    <span className="a2-giant text-base" style={{ color: accent }}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="a2-giant text-2xl text-[var(--a2-parch)]">{c.title}</span>
                    <ChevronDown
                      size={20}
                      className={`ml-auto text-[var(--a2-gold2)] transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  <div
                    className="grid transition-all duration-700"
                    style={{ gridTemplateRows: isOpen ? "1fr" : "0fr", opacity: isOpen ? 1 : 0 }}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <div className="relative">
                        <img
                          src={resolveImage(c.image)}
                          alt={`${c.title} — versões masculina e feminina`}
                          loading="lazy"
                          decoding="async"
                          className="h-72 w-full object-contain object-bottom p-4"
                        />
                        <div
                          className="pointer-events-none absolute inset-0"
                          style={{ background: `radial-gradient(90% 70% at 50% 100%, ${accent}30, transparent 70%)` }}
                        />
                      </div>
                      <div className="px-5 pb-6">
                        <p className="font-[family-name:var(--font-rune)] text-[11px] uppercase tracking-[.3em]" style={{ color: accent }}>
                          {CLASS_ROLE[c.title] ?? c.subtitle}
                        </p>
                        <p className="mt-2 leading-relaxed text-[#e8dcc0]">{c.description}</p>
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

function Mundo({ items, nav }: { items: Item[]; nav: Nav }) {
  const forest = itemsOf(items, "game_mode")[0];
  const spider = itemsOf(items, "realm")[0] ?? itemsOf(items, "game_mode")[1];
  const panels = [
    {
      id: "mapas",
      tag: "Mapa • O primeiro mapa",
      title: forest?.title ?? "RED FOREST",
      text: forest?.description ?? "",
      img: ART.forestClean,
      alt: "Red Forest — floresta de árvores vermelhas gigantes e cogumelos colossais",
      cta: "Ler a novidade do mapa",
      route: "novidades" as const,
    },
    {
      id: "dungeons",
      tag: "Dungeon • 8 jogadores",
      title: spider?.title ?? "NINHO DA ARANHA",
      text: spider?.description ?? "",
      img: ART.spiderClean,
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
          eyebrow="Explore o mundo"
          title={
            <>
              Mapas &amp; <span className="a2-gold-text">Dungeons</span>
            </>
          }
          intro="Da floresta vermelha ao coração do ninho: o mundo de Liberty nasceu para ser explorado em grupo."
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
              className="absolute inset-0 h-full w-full object-cover transition-all duration-[1100ms]"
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
                className="h-1 transition-all duration-500"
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
              className="flex flex-col justify-center px-5 py-16 md:px-12 lg:min-h-[100dvh] lg:py-24 xl:px-20"
            >
              <Reveal>
                {!wide ? (
                <button
                  type="button"
                  onClick={() => setLightbox(i)}
                  aria-label={`Ampliar arte de ${p.title}`}
                  className="a2-frame group relative mb-10 block w-full overflow-hidden border border-[var(--a2-line)]"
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
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/92 p-4 backdrop-blur" role="dialog" aria-modal="true" aria-label={`Arte ampliada: ${panels[lightbox]?.title}`}>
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

function DownloadConta({ items, nav }: { items: Item[]; nav: Nav }) {
  const downloads = itemsOf(items, "download");
  const contaCards = [
    { icon: UserPlus, title: "Criar conta", text: "Entre no reino com o seu nome de herói.", action: () => nav.go("conta") },
    { icon: KeyRound, title: "Recuperar senha", text: "Recupere pelo e-mail em poucos instantes.", action: () => nav.go("conta") },
    { icon: Settings2, title: "Gerenciar Conta", text: "Personagem, moedas, amigos e segurança.", action: () => nav.go("gerenciar") },
  ];
  return (
    <section id="download" className="texture-stone relative overflow-hidden bg-[var(--a2-ink2)] py-24 md:py-32">
      <div className="a2-wrap">
        <ChapterHead
          eyebrow="Download"
          title={
            <>
              Sua jornada
              <br />
              <span className="a2-gold-text">começa aqui</span>
            </>
          }
          intro="Baixe direto, sem página intermediária: a Versão Alpha do AOL para computador e para Android."
        />
        <div className="mt-14 grid gap-5 md:grid-cols-2">
          {downloads.map((d, i) => (
            <Reveal key={d.id} delay={i * 120}>
              <article className="a2-card group relative overflow-hidden border border-[var(--a2-line)] bg-[#120d0a]">
                <div className="relative overflow-hidden">
                  <img
                    src={resolveImage(d.image)}
                    alt={d.subtitle}
                    loading="lazy"
                    decoding="async"
                    className="zoomable aspect-[16/9] w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#120d0a] via-transparent to-transparent" />
                  <span className="absolute left-5 top-5 flex h-12 w-12 items-center justify-center border border-[var(--a2-line)] bg-[rgba(13,10,8,.7)] text-[var(--a2-gold2)] backdrop-blur">
                    {i === 0 ? <Monitor size={22} /> : <Smartphone size={22} />}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-4 p-6 md:p-7">
                  <div>
                    <p className="a2-eyebrow">Versão Alpha</p>
                    <h3 className="a2-giant mt-1.5 text-2xl text-[var(--a2-parch)] md:text-3xl">{d.subtitle}</h3>
                  </div>
                  <a href={d.link} target="_blank" rel="noreferrer" className="a2-btn a2-btn-gold gold-sweep !px-6 !py-3.5">
                    <Download size={16} /> {i === 0 ? "Baixar para PC" : "Baixar para Android"}
                  </a>
                </div>
              </article>
            </Reveal>
          ))}
        </div>

        <Reveal delay={80} className="mt-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h3 className="a2-giant text-3xl text-[var(--a2-parch)] md:text-4xl">
              Crie sua <span className="a2-gold-text">conta</span>
            </h3>
            <p className="max-w-lg text-[var(--a2-dim)]">
              A mesma conta vale no site e no jogo — e, se esquecer a senha, você recupera pelo e-mail.
            </p>
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-3">
            {contaCards.map((c) => (
              <button
                key={c.title}
                type="button"
                onClick={c.action}
                className="a2-card group border border-[var(--a2-line)] bg-[rgba(13,10,8,.55)] p-6 text-left"
              >
                <c.icon size={26} className="text-[var(--a2-gold2)] transition-transform duration-300 group-hover:-translate-y-1" />
                <span className="a2-giant mt-4 block text-xl text-[var(--a2-parch)]">{c.title}</span>
                <span className="mt-2 block leading-relaxed text-[var(--a2-dim)]">{c.text}</span>
                <span className="mt-4 inline-flex items-center gap-2 font-[family-name:var(--font-rune)] text-xs font-bold uppercase tracking-[.18em] text-[var(--a2-gold2)]">
                  Abrir <ArrowRight size={14} className="transition-transform duration-300 group-hover:translate-x-1" />
                </span>
              </button>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Equipe({ settings, items }: { settings: Settings; items: Item[] }) {
  const team = itemsOf(items, "god");
  if (team.length === 0) return null;
  return (
    <section id="equipe" className="texture-parchment a2-sec-parch relative overflow-hidden py-24 md:py-32">
      <PeopleShowcase
        tone="light"
        eyebrow="Quem faz o jogo"
        title={
          <>
            A <span className="a2-gold-text">Equipe</span>
          </>
        }
        intro={settings.godsIntro}
        people={team.map((m) => ({
          name: m.title,
          role: m.subtitle,
          text: m.description,
          image: resolveImage(m.image),
        }))}
      />
    </section>
  );
}

function NovidadeEvento({ items, nav }: { items: Item[]; nav: Nav }) {
  const news = itemsOf(items, "news").slice().sort((a, b) => b.sort - a.sort);
  const latest = news[0];
  return (
    <section className="a2-sec-teal relative overflow-hidden py-24 md:py-32">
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
            <article className="a2-card group grid overflow-hidden border border-[var(--a2-line)] bg-[#120d0a] lg:grid-cols-[1.25fr_1fr]">
              <div className="relative min-h-64 overflow-hidden">
                <img
                  src={resolveImage(latest.image)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="zoomable absolute inset-0 h-full w-full object-cover"
                />
                <span className="absolute left-5 top-5 bg-[var(--a2-red)] px-3 py-1.5 font-[family-name:var(--font-rune)] text-[11px] font-bold uppercase tracking-[.2em] text-white">
                  {latest.subtitle}
                </span>
              </div>
              <div className="flex flex-col items-start justify-center gap-4 p-7 md:p-10">
                <h3 className="a2-giant text-3xl leading-tight text-[var(--a2-parch)] md:text-4xl">{latest.title}</h3>
                <p className="leading-relaxed text-[var(--a2-dim)]">{latest.description}</p>
                <button type="button" onClick={() => nav.go("novidades")} className="a2-btn a2-btn-gold gold-sweep mt-2 !px-6 !py-3.5">
                  Ler as novidades <ArrowRight size={16} />
                </button>
              </div>
            </article>
          </Reveal>
        ) : null}
        <Reveal delay={160} className="mt-6">
          <div className="flex flex-col items-start justify-between gap-5 border border-[var(--a2-line)] bg-[rgba(13,10,8,.45)] p-6 md:flex-row md:items-center md:p-8">
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center border border-[var(--a2-line)] text-[var(--a2-gold2)]">
                <Swords size={22} />
              </span>
              <div>
                <p className="a2-eyebrow">Eventos do AOL</p>
                <h3 className="a2-giant mt-1 text-2xl text-[var(--a2-parch)]">Concurso AOL — encerrado</h3>
                <p className="mt-1 max-w-xl text-[#d9e4dc]">
                  O desenho vencedor vira um pet exclusivo e um spawn dentro do jogo. O concurso foi encerrado em
                  23/12 — acompanhe os próximos eventos.
                </p>
              </div>
            </div>
            <button type="button" onClick={() => nav.go("eventos")} className="a2-btn a2-btn-ghost gold-sweep shrink-0 !px-6 !py-3.5">
              Ver eventos <ArrowRight size={16} />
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
        <div className="mt-6 grid gap-3 lg:grid-cols-2">
          {filtered.map((f, i) => {
            const isOpen = open === i;
            return (
              <article
                key={f.id}
                className={`border transition-colors duration-300 ${isOpen ? "border-[rgba(232,179,60,.75)] bg-[rgba(232,179,60,.06)]" : "border-[var(--a2-line)] bg-[rgba(13,10,8,.5)]"}`}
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
                <div className="grid transition-all duration-500" style={{ gridTemplateRows: isOpen ? "1fr" : "0fr", opacity: isOpen ? 1 : 0 }}>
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

function FaqSection({ settings, items, nav }: { settings: Settings; items: Item[]; nav: Nav }) {
  return (
    <section id="faq" className="relative bg-[var(--a2-ink)] py-24 md:py-32">
      <div className="a2-wrap">
        <ChapterHead
          eyebrow="Dúvidas frequentes"
          title={
            <>
              Perguntas <span className="a2-gold-text">frequentes</span>
            </>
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
      <div className="a2-wrap relative flex min-h-[78dvh] flex-col items-center justify-center gap-6 py-28 text-center">
        <Reveal className="flex flex-col items-center gap-6">
          <span className="a2-eyebrow">Alpha Fechado</span>
          <h2 className="a2-giant max-w-4xl text-5xl text-[var(--a2-parch)] sm:text-6xl lg:text-7xl">
            Sua lenda
            <br />
            <span className="a2-gold-text">começa agora</span>
          </h2>
          <p className="max-w-xl leading-relaxed text-[#efe3c2]">
            Garanta seu lugar, monte seu grupo e lute pela liberdade em Adventure of Liberty.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => nav.go("conta")} className="a2-btn a2-btn-gold gold-sweep">
              <Play size={17} /> Jogar agora
            </button>
            <button type="button" onClick={() => nav.go("eventos")} className="a2-btn a2-btn-ghost gold-sweep">
              Ver eventos <ArrowRight size={16} />
            </button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function Home({ settings, items, nav }: { settings: Settings; items: Item[]; nav: Nav }) {
  return (
    <>
      <Hero settings={settings} nav={nav} />
      <Classes settings={settings} items={items} />
      <Mundo items={items} nav={nav} />
      <DownloadConta items={items} nav={nav} />
      <Equipe settings={settings} items={items} />
      <NovidadeEvento items={items} nav={nav} />
      <FaqSection settings={settings} items={items} nav={nav} />
      <FinalCta nav={nav} />
    </>
  );
}
