// AOL2 transplantado — núcleo: tipos, navegação, cabeçalho, rodapé, cookies, primitivas.
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  KeyRound,
  LogOut,
  Menu,
  ScrollText,
  Settings2,
  UserPlus,
  X,
} from "lucide-react";
import type { Aol2Content, Item, Settings } from "../api";
import { ART, resolveImage } from "./assets";

export type { Item, Settings };
export type Kind = Item["kind"];

// Sem "loja" (excluída no transplante). "conta"/"gerenciar" existem só
// como destino de navegação: o App2 redireciona para as páginas reais
// /conta e /gerenciar-conta do oficial.
export type Route =
  | "home" | "novidades" | "eventos" | "dev" | "youtubers" | "youtuber" | "apoiadores"
  | "conta" | "gerenciar" | "suporte" | "legal";

export type Nav = {
  go: (route: Route, anchor?: string) => void;
  route: Route;
};

export const OFFICIAL = "https://www.adventureofliberty.com";

export function itemsOf(items: Item[], kind: Kind): Item[] {
  return items.filter((i) => i.kind === kind).sort((a, b) => a.sort - b.sort || a.id - b.id);
}

export function norm(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function DiscordIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.32 4.37a19.8 19.8 0 0 0-4.93-1.51 13.78 13.78 0 0 0-.64 1.28 18.27 18.27 0 0 0-5.5 0 12.6 12.6 0 0 0-.64-1.28h-.05A19.74 19.74 0 0 0 3.64 4.37C.53 9.05-.32 13.58.1 18.06a19.93 19.93 0 0 0 6.03 3.03c.24-.33.47-.68.67-1.03a12.9 12.9 0 0 1-1.02-.49c.09-.06.17-.13.25-.19a14.2 14.2 0 0 0 12.07 0c.08.06.17.13.25.19-.33.18-.67.35-1.02.49.2.35.43.7.67 1.03a19.84 19.84 0 0 0 6.03-3.03c.5-5.18-.84-9.68-3.71-13.69ZM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42s.95-2.42 2.16-2.42c1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Zm7.97 0c-1.18 0-2.16-1.08-2.16-2.42s.95-2.42 2.16-2.42c1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42Z" />
    </svg>
  );
}

export function YoutubeIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.5A3.02 3.02 0 0 0 .5 6.19C0 8.07 0 12 0 12s0 3.93.5 5.81a3.02 3.02 0 0 0 2.12 2.14c1.88.5 9.38.5 9.38.5s7.5 0 9.38-.5a3.02 3.02 0 0 0 2.12-2.14C24 15.93 24 12 24 12s0-3.93-.5-5.81ZM9.55 15.57V8.43L15.82 12l-6.27 3.57Z" />
    </svg>
  );
}

export function InstagramIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2.16c3.2 0 3.58.01 4.85.07 3.25.15 4.73 1.69 4.88 4.88.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.15 3.18-1.63 4.73-4.88 4.88-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-3.26-.15-4.73-1.7-4.88-4.88C2.18 15.58 2.16 15.2 2.16 12s.01-3.58.07-4.85C2.38 3.97 3.86 2.42 7.15 2.27 8.42 2.21 8.8 2.16 12 2.16M12 0C8.74 0 8.33.01 7.05.07 2.7.27.27 2.69.07 7.05.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.2 4.36 2.62 6.78 6.98 6.98C8.33 23.99 8.74 24 12 24s3.67-.01 4.95-.07c4.35-.2 6.78-2.62 6.98-6.98.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95C23.73 2.7 21.31.27 16.95.07 15.67.01 15.26 0 12 0m0 5.84A6.16 6.16 0 1 0 18.16 12 6.16 6.16 0 0 0 12 5.84m0 10.15A4 4 0 1 1 16 12a4 4 0 0 1-4 3.99m7.85-10.4a1.44 1.44 0 1 1-2.88 0 1.44 1.44 0 0 1 2.88 0" />
    </svg>
  );
}

/* ------------------------------- reveal ------------------------------- */
export function useWide(minWidth = 1024): boolean {
  const [wide, setWide] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia(`(min-width: ${minWidth}px)`).matches : true,
  );
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${minWidth}px)`);
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [minWidth]);
  return wide;
}
export function Reveal({
  children,
  delay = 0,
  className = "",
  as: Tag = "div",
  from = "up",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "section" | "article" | "li";
  /** Direção de surgimento: "up" (fade+subida, padrão das seções),
   *  "left"/"right" (entrada cruzada, ex.: Novidades espelhadas). */
  from?: "up" | "left" | "right";
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -6% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const Comp = Tag as "div";
  const hidden =
    from === "left"
      ? "translateX(-56px) translateY(14px) scale(.985)"
      : from === "right"
        ? "translateX(56px) translateY(14px) scale(.985)"
        : "translateY(42px) scale(.985)";
  return (
    <Comp
      ref={ref as never}
      className={`a2-rise ${className}`}
      data-rise={from}
      data-inview={inView ? "true" : "false"}
      style={{
        opacity: inView ? 1 : 0,
        transform: inView ? "translate(0, 0) scale(1)" : hidden,
        transition: `opacity .85s cubic-bezier(.22,1,.36,1) ${delay}ms, transform .85s cubic-bezier(.22,1,.36,1) ${delay}ms`,
      }}
    >
      {children}
    </Comp>
  );
}

/** Capa da novidade pode ser vídeo (admin: cover_image_url aceita
 *  mp4/webm/mov): toca sem áudio, em loop, inline — como um GIF épico.
 *  Sem campo de poster no banco, o poster é a arte oficial de fallback
 *  (some assim que o vídeo carrega; se o vídeo falhar, a arte fica).
 *  prefers-reduced-motion: não toca sozinho, ganha controles. */
export function isVideoCover(url: string): boolean {
  return /\.(mp4|webm|mov)(\?|#|$)/i.test(url || "");
}
export function NewsCover({ src, className = "", detail = false }: { src: string; className?: string; detail?: boolean }) {
  const url = resolveImage(src);
  const [reduced] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  if (isVideoCover(url)) {
    return (
      <video
        src={url}
        poster={ART.capaRaid}
        autoPlay={!reduced}
        muted
        loop
        playsInline
        controls={detail && reduced}
        preload="metadata"
        aria-label="Vídeo de capa da novidade (sem áudio)"
        className={className}
      />
    );
  }
  return <img src={url} alt="" loading={detail ? undefined : "lazy"} decoding="async" className={className} />;
}

/* --------------------------- chapter heading --------------------------- */
export function ChapterHead({
  eyebrow,
  title,
  intro,
  align = "left",
  tone = "dark",
}: {
  eyebrow: string;
  title: ReactNode;
  intro?: string;
  align?: "left" | "right" | "center";
  tone?: "dark" | "light";
}) {
  const alignCls =
    align === "center" ? "items-center text-center" : align === "right" ? "items-end text-right" : "items-start text-left";
  const light = tone === "light";
  return (
    <Reveal className={`relative flex flex-col gap-4 ${alignCls}`}>
      <span className="a2-eyebrow relative flex items-center gap-3" style={light ? { color: "#8a6420" } : undefined}>
        <i className="inline-block h-2 w-2 rotate-45 bg-[var(--a2-gold)]" aria-hidden="true" />
        {eyebrow}
      </span>
      <h2 className={`a2-giant relative text-3xl sm:text-4xl lg:text-5xl ${light ? "text-[#1c1710]" : "text-[var(--a2-parch)]"}`} style={{ color: light ? "#1c1710" : undefined }}>{title}</h2>
      {intro ? (
        <p className={`relative max-w-2xl text-base leading-relaxed md:text-lg ${light ? "text-[#5f5747]" : "text-[var(--a2-dim)]"}`}>{intro}</p>
      ) : null}
    </Reveal>
  );
}

/* Exibição de pessoas (Equipe da home e Apoiadores): texto do selecionado
   à esquerda, figuras selecionáveis à direita — mesmo visual nos dois. */
export type Person = { name: string; role: string; text: string; image: string };
export function PeopleShowcase({
  eyebrow,
  title,
  intro,
  people,
  tone = "dark",
  fit = "contain",
}: {
  eyebrow: string;
  title: ReactNode;
  intro: string;
  people: Person[];
  tone?: "dark" | "light";
  fit?: "contain" | "cover";
}) {
  const [sel, setSel] = useState(0);
  if (people.length === 0) return null;
  const member = people[Math.min(sel, people.length - 1)] ?? people[0];
  const light = tone === "light";
  return (
    <div className="a2-wrap grid items-center gap-14 lg:grid-cols-[1fr_1.1fr]">
      <div>
        <ChapterHead eyebrow={eyebrow} title={title} intro={intro} tone={tone} />
        <Reveal delay={140} className="mt-10">
          <p className="font-[family-name:var(--font-rune)] text-[11px] uppercase tracking-[.3em]" style={{ color: light ? "#8a6420" : "var(--a2-gold2)" }}>
            {member?.role}
          </p>
          <h3 className={`a2-giant mt-2 text-4xl md:text-5xl ${light ? "text-[#1c1710]" : "text-[var(--a2-parch)]"}`}>{member?.name}</h3>
          <p className={`mt-4 max-w-lg leading-relaxed ${light ? "text-[#5f5747]" : "text-[var(--a2-dim)]"}`}>{member?.text}</p>
          <div className="mt-8 flex items-center gap-3">
            <button
              type="button"
              aria-label="Pessoa anterior"
              onClick={() => setSel((sel + people.length - 1) % people.length)}
              className={`flex h-12 w-12 items-center justify-center border transition-colors hover:border-[var(--a2-gold)] ${light ? "border-[rgba(138,100,32,.5)] text-[#8a6420] hover:text-[#1c1710]" : "border-[var(--a2-line)] text-[var(--a2-gold2)] hover:text-white"}`}
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              aria-label="Próxima pessoa"
              onClick={() => setSel((sel + 1) % people.length)}
              className={`flex h-12 w-12 items-center justify-center border transition-colors hover:border-[var(--a2-gold)] ${light ? "border-[rgba(138,100,32,.5)] text-[#8a6420] hover:text-[#1c1710]" : "border-[var(--a2-line)] text-[var(--a2-gold2)] hover:text-white"}`}
            >
              <ChevronRight size={20} />
            </button>
            <span className={`ml-2 font-[family-name:var(--font-rune)] text-sm tracking-[.24em] ${light ? "text-[#5f5747]" : "text-[var(--a2-dim)]"}`}>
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
                  alt={m.name}
                  loading="lazy"
                  decoding="async"
                  className={`h-[300px] w-full object-bottom transition-[filter,transform] duration-700 md:h-[380px] ${fit === "cover" ? "object-cover" : "object-contain p-3"}`}
                  style={{ filter: isSel ? "none" : "saturate(.5) brightness(.65)", transform: isSel ? "scale(1.03)" : "scale(.97)" }}
                />
              </button>
            );
          })}
        </div>
      </Reveal>
    </div>
  );
}

export function PageHero({
  eyebrow,
  title,
  intro,
  bg,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  intro?: string;
  bg?: string;
  children?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden">
      {bg ? (
        <>
          <img src={bg} alt="" aria-hidden="true" className="a2-ken absolute inset-0 h-full w-full object-cover object-[center_30%]" />
          {/* Véu leve (sem "sombra preta flutuando"): escurece só o topo
              sob o menu e a base onde o texto mora, arte visível no meio. */}
          <div className="absolute inset-0 bg-gradient-to-b from-[rgba(13,10,8,.55)] via-transparent to-[rgba(13,10,8,.88)]" />
          <div className="absolute inset-0 bg-gradient-to-r from-[rgba(13,10,8,.45)] via-transparent to-transparent" />
        </>
      ) : (
        <div className="texture-stone absolute inset-0 bg-[var(--a2-ink2)]" />
      )}
      <div className="a2-wrap a2-hero-in relative flex min-h-[54dvh] flex-col items-start justify-end gap-4 pb-12 pt-36 md:min-h-[58dvh] md:pb-14">
        <span className="a2-eyebrow flex items-center gap-3">
          <i className="inline-block h-2 w-2 rotate-45 bg-[var(--a2-gold)]" aria-hidden="true" />
          {eyebrow}
        </span>
        <h1 className="a2-giant max-w-4xl pb-1 text-4xl leading-[1.18] text-[var(--a2-parch)] sm:text-5xl lg:text-6xl" style={{ color: "var(--a2-parch)", textShadow: "0 3px 20px rgba(0,0,0,.85)" }}>{title}</h1>
        {intro ? <p className="max-w-2xl text-base font-medium leading-relaxed text-[#f7efdb] [text-shadow:0_2px_12px_rgba(0,0,0,.9)] md:text-lg">{intro}</p> : null}
        {children}
      </div>
    </section>
  );
}

/* --------------------------- conta (login menu) ---------------------------
   Ícone épico ao lado do Discord. Reusa EXATAMENTE a sessão do sistema
   do amigo (js/gerenciar.js): cookie HttpOnly em contas.* e os mesmos
   endpoints POST /conta/{dados,entrar,sair} com credentials:"include".
   Nada de endpoint novo, nada guardado além do nick (cache de pintura,
   conferido no servidor a cada abertura/foco). */
const CONTA_API =
  typeof window !== "undefined" && window.location.hostname === "localhost"
    ? "http://localhost:7781"
    : "https://contas.adventureofliberty.com";
const NICK_KEY = "aol2-conta-nick";

type ContaInfo = { nick: string; login: string; sub: string };

async function contaPost(action: string, body: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
  const stop = new AbortController();
  const timer = window.setTimeout(() => stop.abort(), 15000);
  try {
    const res = await fetch(`${CONTA_API}/conta/${action}`, {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      referrerPolicy: "origin",
      signal: stop.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, idioma: "pt" }),
    });
    if (res.status === 401) return { ok: false, fora: true };
    if (res.status === 429) return { ok: false, erro: "Muitas tentativas. Espere alguns minutos." };
    if (!res.ok) return { ok: false, rede: true, erro: "Não foi possível falar com o servidor. Tente de novo daqui a pouco." };
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return { ok: false, rede: true, erro: "Não foi possível falar com o servidor. Tente de novo daqui a pouco." };
  } finally {
    window.clearTimeout(timer);
  }
}

/** Página pública do personagem: com nick, direto ao perfil; sem, a busca. */
export function personagemHref(nick?: string | null): string {
  const n = String(nick ?? "").trim();
  return n ? `/personagem/${encodeURIComponent(n)}` : "/personagem";
}

function infoDe(d: Record<string, unknown>): ContaInfo {
  const login = String(d.login ?? "");
  const personagem = String(d.personagem ?? "");
  const sub = personagem
    ? `Level ${d.level ?? ""}${d.classe ? ` · ${d.classe}` : ""}`.trim()
    : login;
  return { nick: personagem || login, login, sub };
}

/** Brasão épico: escudo dourado alado com elmo de herói de cabelos brancos. */
export function EpicAccountIcon({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" className="aol-user-ico shrink-0 drop-shadow-[0_2px_8px_rgba(232,179,60,.45)]">
      <defs>
        <linearGradient id="a2-user-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3c4" /><stop offset=".38" stopColor="#f0c75e" />
          <stop offset=".72" stopColor="#c99327" /><stop offset="1" stopColor="#7c5514" />
        </linearGradient>
        <linearGradient id="a2-user-dark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2e2417" /><stop offset="1" stopColor="#100b07" />
        </linearGradient>
        <radialGradient id="a2-user-gem" cx=".38" cy=".3" r=".9">
          <stop offset="0" stopColor="#e8fbff" /><stop offset=".45" stopColor="#57c8ff" />
          <stop offset="1" stopColor="#1166c9" />
        </radialGradient>
      </defs>
      <g className="aol-user-wing aol-user-wing-l">
        <path d="M15 17C10.5 12.5 6 10.5 1.8 11.2c2 1.5 3.2 3.2 3.7 5.1-1.6-.1-3 .2-4.3 1 3 2.8 7 4.2 11.4 3.9Z" fill="url(#a2-user-gold)" />
        <path d="M14.6 22.5c-3.4-2.4-7-3.4-10.6-3 1.7 1.3 2.7 2.8 3.1 4.4-1.3 0-2.5.3-3.6 1 2.7 2.2 6.2 3.2 10 2.8Z" fill="url(#a2-user-gold)" opacity=".75" />
      </g>
      <g className="aol-user-wing aol-user-wing-r">
        <path d="M33 17c4.5-4.5 9-6.5 13.2-5.8-2 1.5-3.2 3.2-3.7 5.1 1.6-.1 3 .2 4.3 1-3 2.8-7 4.2-11.4 3.9Z" fill="url(#a2-user-gold)" />
        <path d="M33.4 22.5c3.4-2.4 7-3.4 10.6-3-1.7 1.3-2.7 2.8-3.1 4.4 1.3 0 2.5.3 3.6 1-2.7 2.2-6.2 3.2-10 2.8Z" fill="url(#a2-user-gold)" opacity=".75" />
      </g>
      <path d="M24 3.5 36 7.4v11.4c0 9.6-5.2 17.4-12 21.4-6.8-4-12-11.8-12-21.4V7.4Z" fill="url(#a2-user-dark)" stroke="url(#a2-user-gold)" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M24 7.4 32.6 10.2v8.6c0 7.4-3.8 13.6-8.6 16.9-4.8-3.3-8.6-9.5-8.6-16.9v-8.6Z" fill="none" stroke="rgba(240,199,94,.5)" strokeWidth="1.1" />
      <path d="M24 9.8c4.6 0 7.8 3.2 7.8 7.8v6.2c0 3.4-1.4 6-3.6 7.8H19.8c-2.2-1.8-3.6-4.4-3.6-7.8v-6.2c0-4.6 3.2-7.8 7.8-7.8Z" fill="url(#a2-user-gold)" />
      <path d="M24 6.2c1.8 1.6 2.7 3.4 2.7 5.4H21.3c0-2 .9-3.8 2.7-5.4Z" fill="url(#a2-user-gold)" />
      <path d="M16.4 17.2c2.2-1 4.8-1.5 7.6-1.5s5.4.5 7.6 1.5l-.6 2.6c-2-.9-4.4-1.3-7-1.3s-5 .4-7 1.3Z" fill="#8a6420" />
      <path d="M18.9 20.6h10.2v2.4h-3.9v6.2h-2.4v-6.2h-3.9Z" fill="#171106" />
      <path d="M17.2 24.5c.4 2.4 1.5 4.4 3.2 5.9M30.8 24.5c-.4 2.4-1.5 4.4-3.2 5.9" stroke="#8a6420" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M16.2 27.4c2.3 2.2 5 3.3 7.8 3.3s5.5-1.1 7.8-3.3l-1.5 3.4c-1.9 1.3-4 2-6.3 2s-4.4-.7-6.3-2Z" fill="url(#a2-user-gold)" opacity=".92" />
      <path className="aol-user-gem" d="M24 12.2l2.5 3.1L24 18.4l-2.5-3.1Z" fill="url(#a2-user-gem)" stroke="#d9f4ff" strokeWidth=".8" />
      <path className="aol-user-shine" d="M17.5 10.5c-1.8 2.4-2.7 5.4-2.6 8.8" stroke="rgba(255,243,196,.85)" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function AccountMenu({ nav }: { nav: Nav }) {
  const [open, setOpen] = useState(false);
  const [info, setInfo] = useState<ContaInfo | null>(() => {
    try {
      const nick = localStorage.getItem(NICK_KEY);
      return nick ? { nick, login: nick, sub: "" } : null;
    } catch {
      return null;
    }
  });
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState("");
  const ref = useRef<HTMLDivElement | null>(null);

  const guardar = (next: ContaInfo | null) => {
    setInfo(next);
    try {
      if (next) localStorage.setItem(NICK_KEY, next.nick);
      else localStorage.removeItem(NICK_KEY);
    } catch {
      /* sem armazenamento: vale só nesta visita */
    }
  };

  const conferir = async () => {
    const r = await contaPost("dados");
    if (r.ok) guardar(infoDe(r));
    else if (r.fora) guardar(null);
    /* rede fora: mantém o nick em cache, sem expulsar ninguém */
  };

  // Sessão persistente do amigo: confere ao montar e ao voltar o foco.
  useEffect(() => {
    void conferir();
    const onFocus = () => void conferir();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onPointer = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open ]);

  const entrar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const fd = new FormData(e.currentTarget);
    const login = String(fd.get("login") ?? "").trim();
    const senha = String(fd.get("senha") ?? "");
    if (!login || !senha) {
      setErro("Digite o login e a senha.");
      return;
    }
    setBusy(true);
    setErro("");
    const r = await contaPost("entrar", { login, senha });
    if (!r.ok) {
      setBusy(false);
      setErro(String(r.erro ?? "Não foi possível entrar. Confira o login e a senha."));
      return;
    }
    const d = await contaPost("dados");
    setBusy(false);
    if (d.ok) {
      guardar(infoDe(d));
    } else if (d.fora) {
      setErro("O navegador bloqueou a sessão. Libere os cookies deste site e entre de novo.");
    } else {
      setErro(String(d.erro ?? "Não foi possível falar com o servidor."));
    }
  };

  const sair = async () => {
    if (busy) return;
    setBusy(true);
    const r = await contaPost("sair");
    setBusy(false);
    if (r.ok || r.fora) {
      guardar(null);
      setErro("");
    } else {
      setErro(String(r.erro ?? "Não foi possível sair agora."));
    }
  };

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="a2-menu-conta"
        aria-label={info ? `Conta de ${info.nick} — opções da conta` : "Fazer login ou registrar"}
        title={info ? info.nick : "Fazer login"}
        onClick={() => {
          setOpen(!open);
          if (!open) void conferir();
        }}
        data-on={info ? "true" : "false"}
        className="a2-login-btn"
      >
        <EpicAccountIcon size={27} />
        <span className="a2-login-nick">{info ? info.nick : "Entrar"}</span>
      </button>
      {open ? (
        <div id="a2-menu-conta" role="menu" aria-label="Conta" className="a2-drop a2-login-drop absolute right-0 top-[calc(100%+12px)] z-[75] w-[min(320px,calc(100vw-1.5rem))]">
          <div className="border border-[rgba(232,179,60,.4)] bg-[rgba(16,12,9,.98)] p-5 text-[var(--a2-parch)] shadow-[0_30px_60px_-15px_rgba(0,0,0,.92)]">
            {info ? (
              <>
                <div className="flex items-center gap-3">
                  <EpicAccountIcon size={42} />
                  <div className="min-w-0">
                    <p className="a2-giant truncate text-lg leading-tight text-[var(--a2-parch)]">{info.nick}</p>
                    <p className="truncate text-[13px] text-[var(--a2-dim)]">{info.sub || info.login}</p>
                  </div>
                </div>
                <div className="a2-rule my-4" />
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    nav.go("gerenciar");
                  }}
                  className="a2-btn a2-btn-gold gold-sweep w-full !py-3"
                >
                  <img src="/assets/media/icones/icone-gerenciar-conta.svg" alt="" width={22} height={22} className="h-[22px] w-[22px] object-contain" /> Gerenciar Conta
                </button>
                <a
                  href={personagemHref(info.nick)}
                  className="a2-btn a2-btn-ghost gold-sweep mt-3 w-full !py-3"
                >
                  <ScrollText size={16} /> Página do Personagem
                </a>
                <p className="mt-3 text-center text-[12.5px] leading-relaxed text-[var(--a2-dim)]">
                  Personagem, conquistas, inventário, amigos e segurança da conta. A Página do
                  Personagem é pública, para compartilhar o seu herói.
                </p>
                {erro ? (
                  <p role="alert" className="mt-3 border border-[rgba(200,16,46,.6)] bg-[rgba(200,16,46,.12)] px-3 py-2 text-[13px] text-[#ffb3c0]">
                    {erro}
                  </p>
                ) : null}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void sair()}
                  className="a2-drop-item mt-4 flex w-full items-center justify-center gap-2 px-4 py-2.5 font-[family-name:var(--font-rune)] text-[12px] font-bold uppercase tracking-[.16em] text-[var(--a2-parch)] disabled:opacity-60"
                >
                  <LogOut size={15} /> {busy ? "Saindo…" : "Sair da conta"}
                </button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3">
                  <EpicAccountIcon size={42} />
                  <div>
                    <p className="a2-giant text-lg leading-tight text-[var(--a2-parch)]">Fazer login</p>
                    <p className="text-[13px] text-[var(--a2-dim)]">A mesma conta do jogo e do site.</p>
                  </div>
                </div>
                <form onSubmit={(e) => void entrar(e)} className="mt-4 flex flex-col gap-3" noValidate>
                  <div>
                    <label htmlFor="a2-login-usuario" className="a2-label">Login</label>
                    <input id="a2-login-usuario" name="login" type="text" maxLength={16} autoComplete="username" autoCapitalize="none" spellCheck={false} className="a2-input" placeholder="Seu login do jogo" />
                  </div>
                  <div>
                    <label htmlFor="a2-login-senha" className="a2-label">Senha</label>
                    <input id="a2-login-senha" name="senha" type="password" maxLength={128} autoComplete="current-password" className="a2-input" placeholder="Sua senha" />
                  </div>
                  {erro ? (
                    <p role="alert" className="border border-[rgba(200,16,46,.6)] bg-[rgba(200,16,46,.12)] px-3 py-2 text-[13px] text-[#ffb3c0]">
                      {erro}
                    </p>
                  ) : null}
                  <button type="submit" disabled={busy} className="a2-btn a2-btn-gold gold-sweep w-full !py-3 disabled:opacity-60">
                    <KeyRound size={16} /> {busy ? "Entrando…" : "Entrar"}
                  </button>
                </form>
                <div className="a2-rule my-4" />
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    nav.go("conta");
                  }}
                  className="a2-btn a2-btn-ghost gold-sweep w-full !py-3"
                >
                  <img src="/assets/media/icones/icone-criar-conta.svg" alt="" width={22} height={22} className="h-[22px] w-[22px] object-contain" /> Registrar — criar conta
                </button>
                <a
                  href={personagemHref()}
                  className="a2-btn a2-btn-ghost gold-sweep mt-3 w-full !py-3"
                >
                  <ScrollText size={16} /> Página do Personagem
                </a>
                <p className="mt-3 text-center text-[12.5px] leading-relaxed text-[var(--a2-dim)]">
                  Pública: veja o perfil de qualquer herói, sem precisar entrar.
                </p>
                <a href="/conta#senha" className="mt-3 block text-center text-[13px] text-[var(--a2-gold2)] underline decoration-[rgba(232,179,60,.4)] underline-offset-4 hover:text-white">
                  Esqueci a senha
                </a>
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* -------------------------------- header -------------------------------- */
type MenuEntry = { label: string; route?: Route; anchor?: string; href?: string; path?: string };

const LANGS = [
  { code: "PT", label: "Português (Brasileiro)", flag: "br" },
  { code: "EN", label: "English (American)", flag: "us" },
  { code: "ES", label: "Español (España)", flag: "es" },
  { code: "FIL", label: "Filipino", flag: "ph" },
] as const;

/** Bandeira do seletor de idioma — mesmos SVGs do js/i18n.js. */
export function FlagIcon({ flag, large = false }: { flag: string; large?: boolean }) {
  const cls = large ? "a2-lang-flag !h-4 !w-6" : "a2-lang-flag";
  if (flag === "br") {
    return (
      <svg className={cls} viewBox="0 0 24 16" aria-hidden="true" focusable="false">
        <rect width="24" height="16" fill="#009b3a" />
        <polygon points="12,1.8 22.2,8 12,14.2 1.8,8" fill="#fedf00" />
        <circle cx="12" cy="8" r="3.4" fill="#002776" />
        <path d="M8.9 6.6 Q12 8.6 15.2 7.4" stroke="#fff" strokeWidth="0.9" fill="none" />
      </svg>
    );
  }
  if (flag === "us") {
    return (
      <svg className={cls} viewBox="0 0 24 16" aria-hidden="true" focusable="false">
        <rect width="24" height="16" fill="#fff" />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <rect key={i} y={i * 32 / 13} width="24" height={16 / 13} fill="#b22234" />
        ))}
        <rect width="10.6" height={16 * 7 / 13} fill="#3c3b6e" />
        {[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => (
          <circle key={`${r}-${c}`} cx={1.6 + c * 2.4} cy={1.7 + r * 2.4} r="0.62" fill="#fff" />
        )))}
      </svg>
    );
  }
  if (flag === "es") {
    return (
      <svg className={cls} viewBox="0 0 24 16" aria-hidden="true" focusable="false">
        <rect width="24" height="16" fill="#aa151b" />
        <rect y="4" width="24" height="8" fill="#f1bf00" />
        <rect x="5.4" y="5.8" width="3" height="4.4" rx="0.7" fill="#aa151b" />
        <rect x="6.1" y="6.5" width="1.6" height="2.2" fill="#f1bf00" />
      </svg>
    );
  }
  return (
    <svg className={cls} viewBox="0 0 24 16" aria-hidden="true" focusable="false">
      <rect width="24" height="8" fill="#0038a8" />
      <rect y="8" width="24" height="8" fill="#ce1126" />
      <polygon points="0,0 10.5,8 0,16" fill="#fff" />
      <circle cx="3.6" cy="8" r="1.7" fill="#fcd116" />
      <circle cx="1.7" cy="2.2" r="0.55" fill="#fcd116" />
      <circle cx="1.7" cy="13.8" r="0.55" fill="#fcd116" />
      <circle cx="8.6" cy="8" r="0.55" fill="#fcd116" />
    </svg>
  );
}

/** Bolinha de status do servidor — mesma do menu estático
 *  (js/main.js renderServerBall): círculo com borda dourada, rótulo
 *  no hover/foco/clique. Status vem de site_settings via api.ts. */
export function ServerBall({ settings }: { settings: Settings }) {
  const [show, setShow] = useState(false);
  const status = settings.gameStatus ?? "online";
  const label = settings.gameStatusLabel ||
    (status === "offline" ? "Server Off" : status === "maintenance" ? "Manutenção" : "Server On");
  return (
    <button
      type="button"
      className="a2-server-ball max-[900px]:hidden"
      data-status={status}
      data-show={show ? "true" : "false"}
      aria-label={`Status do servidor: ${label}`}
      title={label}
      onClick={() => setShow(!show)}
    >
      <span className="a2-server-dot" aria-hidden="true" />
      <span className="a2-server-label">{label}</span>
    </button>
  );
}
export type Lang = (typeof LANGS)[number]["code"];

export function Header({
  settings,
  nav,
  lang,
  setLang,
  content,
}: {
  settings: Settings;
  nav: Nav;
  lang: Lang;
  setLang: (l: Lang) => void;
  content?: Aol2Content;
}) {
  // Rótulos do menu editáveis no admin (site_content.menu.items[]):
  // casa pelo destino (href); sem item correspondente, vale o atual.
  const labelFor = (href: string, fallback: string) =>
    content?.menu.items.find((m) => m.href === href)?.label || fallback;
  const [scrolled, setScrolled] = useState(false);
  // Dropdowns: hover abre (desktop), clique fixa aberto ("pinned") e só
  // o segundo clique / Escape / clique fora fecha. Sem isso, o hover
  // abria e o primeiro clique alternava fechando — parecia não abrir.
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [pinnedMenu, setPinnedMenu] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [drawerGroup, setDrawerGroup] = useState<string | null>(null);
  const [drawerSub, setDrawerSub] = useState<string | null>(null);
  const [langOpen, setLangOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);

  const closeMenus = () => {
    setOpenMenu(null);
    setPinnedMenu(null);
    setLangOpen(false);
  };

  // Navegar de rota fecha qualquer dropdown aberto.
  useEffect(() => { closeMenus(); setDrawer(false); }, [nav.route]);
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40);
      // Rolar fecha dropdown (inclusive o fixado por clique).
      setOpenMenu(null); setPinnedMenu(null); setLangOpen(false);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setPinnedMenu(null);
        setDrawer(false);
        setLangOpen(false);
      }
    };
    // Clique/toque fora do cabeçalho fecha qualquer dropdown aberto.
    const onPointerDown = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
        setPinnedMenu(null);
        setLangOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  const conteudos: { group?: string; items: MenuEntry[] }[] = [
    {
      items: [
        { label: "Wiki", href: settings.wikiUrl },
        { label: labelFor("/novidades", "Novidades"), route: "novidades" },
        { label: labelFor("/eventos", "Eventos"), route: "eventos" },
        { label: labelFor("/dev", "DEV"), route: "dev" },
      ],
    },
    {
      group: "O jogo",
      items: [
        { label: labelFor("/equipe", "Equipe"), route: "home", anchor: "equipe" },
        { label: labelFor("/classes", "Classes"), route: "home", anchor: "classes" },
        { label: labelFor("/mapas", "Mapas"), route: "home", anchor: "mapas" },
        { label: labelFor("/dungeons", "Dungeons"), route: "home", anchor: "dungeons" },
        { label: labelFor("/faq", "FAQ"), route: "home", anchor: "faq" },
      ],
    },
    {
      group: "Comunidade",
      items: [
        { label: labelFor("/youtubers", "Youtubers"), route: "youtubers" },
        { label: labelFor("/apoiadores", "Apoiadores"), route: "apoiadores" },
      ],
    },
  ];

  /* Usuário▾ — dropdown GECO à direita do Suporte:
     só Criar conta · Gerenciar Conta (Personagem fica no
     painel do login). */
  const usuario: { group?: string; items: MenuEntry[] }[] = [
    {
      items: [
        { label: labelFor("/conta", "Criar conta"), route: "conta" },
        { label: labelFor("/gerenciar-conta", "Gerenciar Conta"), route: "gerenciar" },
      ],
    },
  ];

  const pick = (e: MenuEntry) => {
    closeMenus();
    setDrawer(false);
    if (e.path) {
      // Página real do oficial fora do SPA (ex.: /personagem): mesma aba.
      window.location.assign(e.path);
      return;
    }
    if (e.href) {
      window.open(e.href, "_blank", "noopener,noreferrer");
      return;
    }
    if (e.route) nav.go(e.route, e.anchor);
  };

  const dropItem = (e: MenuEntry) => (
    <button
      key={e.label}
      type="button"
      onClick={() => pick(e)}
      data-active={e.route && e.route !== "home" && nav.route === e.route ? "true" : undefined}
      className="a2-drop-item group flex w-full items-center justify-between gap-6 rounded-[4px_14px_4px_14px] px-[14px] py-[11px] text-left font-[family-name:var(--font-rune)] text-[.86rem] font-bold uppercase tracking-[.08em] text-[#f3ead2]"
    >
      {e.label}
      {e.href ? <ExternalLink size={13} className="opacity-60" /> : (
        <i className="h-1.5 w-1.5 rotate-45 bg-[var(--a2-gold)] opacity-0 transition-[opacity,transform] duration-300 group-hover:rotate-[135deg] group-hover:opacity-100" aria-hidden="true" />
      )}
    </button>
  );

  const dropdown = (id: string, label: string, groups: { group?: string; items: MenuEntry[] }[], active: boolean) => (
    <div
      className="relative"
      // Hover só abre/fecha o que não foi fixado por clique; com um menu
      // fixado, passar o mouse não troca nem fecha — clique manda.
      onMouseEnter={() => {
        if (!pinnedMenu) setOpenMenu(id);
      }}
      onMouseLeave={() => {
        if (pinnedMenu !== id) setOpenMenu((m) => (m === id ? null : m));
      }}
    >
      <button
        type="button"
        className="a2-navlink flex items-center gap-1.5"
        data-active={active}
        aria-expanded={openMenu === id}
        aria-haspopup="menu"
        aria-controls={`a2-menu-${id}`}
        onClick={() => {
          if (pinnedMenu === id) {
            // Segundo clique fecha (mesmo com o mouse ainda em cima: sem
            // novo mouseenter, o hover não reabre sozinho).
            setPinnedMenu(null);
            setOpenMenu(null);
          } else {
            // Primeiro clique abre e fica — inclusive se o hover já
            // tinha aberto: fixa em vez de alternar fechando.
            setPinnedMenu(id);
            setOpenMenu(id);
            setLangOpen(false);
          }
        }}
      >
        {label}
        <ChevronDown size={14} className={`transition-transform duration-300 ${openMenu === id ? "rotate-180" : ""}`} />
      </button>
      {openMenu === id ? (
        <div id={`a2-menu-${id}`} role="menu" aria-label={label} className={`a2-drop absolute top-full z-50 w-[232px] pt-[16px] ${id === "usuario" ? "right-[-34px]" : "left-1/2 -translate-x-1/2"}`}>
          <div className="geco-drop-panel border border-[rgba(201,162,39,.5)] bg-[rgba(13,10,8,.94)] p-2 shadow-[0_22px_50px_rgba(0,0,0,.55)] backdrop-blur-[20px]">
            {groups.map((g, gi) => g.group ? (
              <div key={g.group} className="a2-subgroup relative border-t border-[rgba(212,164,55,.25)] mt-1 pt-1">
                <button type="button" aria-haspopup="menu" className="a2-drop-item a2-sub-btn group flex w-full items-center justify-between gap-6 rounded-[10px] px-[14px] py-[11px] text-left font-[family-name:var(--font-rune)] text-[.86rem] font-bold uppercase tracking-[.08em] text-[#e8c96a]">
                  {g.group}
                  <span aria-hidden="true" className="text-[11px]">▸</span>
                </button>
                <div role="menu" aria-label={g.group} className="a2-sub-menu absolute left-[calc(100%+6px)] top-[-7px] z-[5] min-w-[190px] rounded-[14px] border border-[rgba(212,164,55,.5)] bg-[rgba(23,16,11,.97)] p-2 shadow-[0_18px_40px_rgba(0,0,0,.5)]">
                  {g.items.map(dropItem)}
                </div>
              </div>
            ) : (
              <div key={gi}>{g.items.map(dropItem)}</div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );

  const drawerLink = (e: MenuEntry) => (
    <button
      key={e.label}
      type="button"
      onClick={() => pick(e)}
      className="flex min-h-12 w-full items-center justify-between border-b border-[rgba(212,164,55,.2)] px-[10px] py-[14px] text-left font-[family-name:var(--font-rune)] font-bold uppercase tracking-[.08em] text-[#f4ead2] transition-colors hover:text-[#f0c75e]"
    >
      {e.label}
    </button>
  );
  const drawerSection = (id: string, label: string, groups: { group?: string; items: MenuEntry[] }[]) => (
    <div key={id} className="border-b border-[rgba(212,164,55,.2)]">
      <button
        type="button"
        aria-expanded={drawerGroup === id}
        onClick={() => setDrawerGroup(drawerGroup === id ? null : id)}
        className="flex min-h-12 w-full items-center justify-between px-[10px] py-[14px] text-left font-[family-name:var(--font-rune)] font-bold uppercase tracking-[.08em] text-[#f4ead2]"
      >
        {label}
        <span aria-hidden="true" className={`flex h-9 w-9 flex-none items-center justify-center rounded-full border border-[rgba(212,164,55,.65)] bg-[rgba(212,164,55,.16)] text-[#f0c75e] shadow-[0_0_14px_rgba(212,164,55,.35)] transition-transform duration-300 ${drawerGroup === id ? "rotate-180 bg-[rgba(212,164,55,.3)]" : ""}`}>
          <ChevronDown size={24} strokeWidth={2.75} />
        </span>
      </button>
      {drawerGroup === id ? (
        <div className="pb-2 pl-4">
          {groups.map((g, gi) => (
            <div key={g.group ?? gi}>
              {g.group ? (
                <button
                  type="button"
                  aria-expanded={drawerSub === g.group}
                  onClick={() => setDrawerSub(drawerSub === g.group ? null : (g.group ?? null))}
                  className="flex min-h-11 w-full items-center justify-between px-[10px] py-[11px] text-left font-[family-name:var(--font-rune)] text-[13px] font-bold uppercase tracking-[.1em] text-[#e8c96a]"
                >
                  {g.group}
                  <span aria-hidden="true" className={`flex h-8 w-8 flex-none items-center justify-center rounded-full border border-[rgba(212,164,55,.65)] bg-[rgba(212,164,55,.16)] text-[#f0c75e] shadow-[0_0_12px_rgba(212,164,55,.35)] transition-transform duration-300 ${drawerSub === g.group ? "rotate-90 bg-[rgba(212,164,55,.3)]" : ""}`}>
                    <ChevronRight size={20} strokeWidth={2.75} />
                  </span>
                </button>
              ) : null}
              {(!g.group || drawerSub === g.group) && g.items.map((e) => (
                <button
                  key={e.label}
                  type="button"
                  onClick={() => pick(e)}
                  className="flex min-h-11 w-full items-center gap-2 px-[10px] py-[11px] text-left font-[family-name:var(--font-rune)] text-[13px] font-bold uppercase tracking-[.08em] text-[#f4ead2] transition-colors hover:text-[#f0c75e]"
                >
                  {e.label}
                  {e.href ? <ExternalLink size={13} className="opacity-60" /> : null}
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );

  const conteudosActive = ["novidades", "eventos", "dev", "youtubers", "youtuber", "apoiadores"].includes(nav.route);
  const logoSrc = content?.menu.logo || resolveImage(settings.logoImage) || ART.logo;
  /* Sociais do topo GECO: Discord real do painel; YouTube/Instagram
     só com link real salvo em Links principais (sem link, YouTube
     leva aos Youtubers e Instagram some — nunca inventar perfil). */
  const socialRow = (
    <>
      <span className="geco-follow-label">Siga</span>
      <a href={settings.socialDiscord} target="_blank" rel="noreferrer" title="AOL Oficial — Discord" aria-label="AOL Oficial — Discord" className="geco-social">
        <DiscordIcon size={18} />
      </a>
      {settings.socialYoutube ? (
        <a href={settings.socialYoutube} target="_blank" rel="noreferrer" title="YouTube — AOL Oficial" aria-label="YouTube — AOL Oficial" className="geco-social">
          <YoutubeIcon size={19} />
        </a>
      ) : (
        <button type="button" title="YouTube — Youtubers do AOL" aria-label="YouTube — Youtubers do AOL" className="geco-social" onClick={() => { setDrawer(false); nav.go("youtubers"); }}>
          <YoutubeIcon size={19} />
        </button>
      )}
      {settings.socialInstagram ? (
        <a href={settings.socialInstagram} target="_blank" rel="noreferrer" title="Instagram — AOL Oficial" aria-label="Instagram — AOL Oficial" className="geco-social">
          <InstagramIcon size={18} />
        </a>
      ) : null}
    </>
  );

  return (
    <>
      {/* MENU GECO (prints Kaue 29/12): topo Siga/sociais + Criar
          conta · ou · Entrar (nick quando logado); logo trapezoidal
          central com acentos dourados; esquerda Início/Conteúdos/
          Download, direita Loja/Suporte/Usuário; idioma + status na
          ponta. Scroll recolhe o topo e encolhe o logo. O visual
          mora em css/menu-oficial.css, compartilhado com as
          páginas estáticas. */}
      <header
        ref={headerRef}
        data-scrolled={scrolled ? "true" : "false"}
        className={`nav geco-nav a2-menu-bar fixed left-0 right-0 top-0 z-[70] ${scrolled ? "geco-scrolled" : ""}`}
      >
        <div className="geco-shell">
          <div className="geco-top">
            <div className="geco-follow">{socialRow}</div>
            <div className="geco-account">
              <button
                type="button"
                className="geco-account-btn"
                onClick={() => {
                  closeMenus();
                  nav.go("conta");
                }}
              >
                <UserPlus size={15} />
                <span>{labelFor("/conta", "Criar conta")}</span>
              </button>
              <span className="geco-account-or" aria-hidden="true">ou</span>
              <AccountMenu nav={nav} />
            </div>
          </div>
          <div className="nav-inner geco-main">
            <nav aria-label="Menu principal" className="nav-links geco-links geco-links-left max-[900px]:hidden">
              <button
                type="button"
                className="a2-navlink"
                data-active={nav.route === "home"}
                onClick={() => {
                  closeMenus();
                  nav.go("home");
                }}
              >
                {labelFor("/", "Início")}
              </button>
              {dropdown("conteudos", "Conteúdos", conteudos, conteudosActive)}
              <button
                type="button"
                className="a2-navlink"
                onClick={() => {
                  closeMenus();
                  nav.go("home", "download");
                }}
              >
                {labelFor("/download", "Download")}
              </button>
            </nav>
            <button
              type="button"
              onClick={() => {
                closeMenus();
                nav.go("home");
              }}
              aria-label="AOL — Adventure of Liberty, voltar ao início"
              className="nav-logo geco-logo"
            >
              <img src={logoSrc} alt="AOL — Adventure of Liberty" />
            </button>
            <nav aria-label="Menu principal — loja, suporte e usuário" className="nav-links geco-links geco-links-right max-[900px]:hidden">
              <button
                type="button"
                className="a2-navlink"
                onClick={() => {
                  closeMenus();
                  window.location.assign("/loja");
                }}
              >
                {labelFor("/loja", "Loja")}
              </button>
              <button
                type="button"
                className="a2-navlink"
                data-active={nav.route === "suporte"}
                onClick={() => {
                  closeMenus();
                  nav.go("suporte");
                }}
              >
                {labelFor("/suporte", "Suporte")}
              </button>
              {dropdown("usuario", "Usuário", usuario, false)}
            </nav>
            <div className="geco-tools">
              <ServerBall settings={settings} />
              <div className="relative shrink-0" data-no-i18n>
                <button
                  type="button"
                  className="a2-lang-btn"
                  aria-expanded={langOpen}
                  aria-haspopup="menu"
                  aria-controls="a2-menu-idioma"
                  aria-label={`Alterar idioma: ${LANGS.find((l) => l.code === lang)?.label ?? lang}`}
                  title="Alterar idioma"
                  onClick={() => {
                    setOpenMenu(null);
                    setPinnedMenu(null);
                    setLangOpen(!langOpen);
                  }}
                >
                  <FlagIcon flag={LANGS.find((l) => l.code === lang)?.flag ?? "br"} />
                  <span className="aol-lang-code">{lang}</span>
                  <span aria-hidden="true" className={`text-[9px] transition-transform duration-300 ${langOpen ? "rotate-180" : ""}`}>▾</span>
                </button>
                {langOpen ? (
                  <div id="a2-menu-idioma" role="menu" aria-label="Alterar idioma" className="a2-drop a2-lang-drop absolute right-0 top-[calc(100%+12px)] z-50 w-[236px] max-w-[calc(100vw-24px)]">
                    <div className="geco-drop-panel border border-[rgba(212,164,55,.55)] bg-[rgba(23,16,11,.97)] p-2 shadow-[0_18px_40px_rgba(0,0,0,.55)]">
                      {LANGS.map((l) => (
                        <button
                          key={l.code}
                          type="button"
                          role="menuitemradio"
                          aria-checked={lang === l.code}
                          onClick={() => {
                            setLang(l.code);
                            setLangOpen(false);
                          }}
                          className={`flex w-full items-center gap-[10px] rounded-[10px] px-3 py-[10px] text-left text-sm font-semibold transition-colors hover:bg-[rgba(212,164,55,.18)] ${lang === l.code ? "text-[#f0c75e]" : "text-[#f4ead2]"}`}
                        >
                          <FlagIcon flag={l.flag} large />
                          <span>{l.label}</span>
                          {lang === l.code ? <span aria-hidden="true" className="ml-auto text-[#e8b33c]">✓</span> : null}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                className="a2-hamburger shrink-0 min-[901px]:hidden"
                aria-label={drawer ? "Fechar menu" : "Abrir menu"}
                aria-expanded={drawer}
                onClick={() => setDrawer(!drawer)}
              >
                {drawer ? "✕" : "☰"}
              </button>
            </div>
          </div>
        </div>
      </header>

      {drawer ? (
        <div className="fixed inset-0 z-[80] min-[901px]:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Fechar menu" className="absolute inset-0 bg-black/75" onClick={() => setDrawer(false)} />
          <div className="a2-drawer texture-stone absolute right-0 top-0 flex h-full w-[min(360px,88vw)] flex-col overflow-y-auto border-l border-[var(--a2-line)] bg-[var(--a2-ink2)] pb-6">
            <div className="flex items-center justify-between px-6 py-5">
              <img src={logoSrc} alt="AOL — Adventure of Liberty" className="h-10 w-auto object-contain" />
              <button type="button" aria-label="Fechar menu" onClick={() => setDrawer(false)} className="flex h-11 w-11 items-center justify-center border border-[var(--a2-line)] text-[var(--a2-parch)]">
                <X size={20} />
              </button>
            </div>
            <nav aria-label="Menu móvel" className="flex flex-col px-3 pb-8">
              {drawerLink({ label: labelFor("/", "Início"), route: "home" })}
              {drawerSection("conteudos", "Conteúdos", conteudos)}
              {drawerLink({ label: labelFor("/download", "Download"), route: "home", anchor: "download" })}
              {drawerLink({ label: labelFor("/loja", "Loja"), path: "/loja" })}
              {drawerLink({ label: labelFor("/suporte", "Suporte"), route: "suporte" })}
              {drawerSection("usuario", "Usuário", usuario)}
              <a
                href={settings.socialDiscord}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-12 items-center gap-[10px] border-b border-[rgba(212,164,55,.2)] px-[10px] py-[14px] font-[family-name:var(--font-rune)] font-bold uppercase tracking-[.08em] text-white transition-colors hover:text-[#f0c75e]"
              >
                <DiscordIcon size={22} /> Discord — AOL Oficial
              </a>
              <div className="geco-drawer-social flex items-center gap-[10px] px-[10px] py-[16px]">{socialRow}</div>
              <div className="flex items-center justify-between gap-3 px-[10px] py-[14px]" data-no-i18n>
                <span className="font-[family-name:var(--font-rune)] text-[13px] font-bold uppercase tracking-[.08em] text-[#f4ead2]">Alterar idioma</span>
                <div className="flex flex-wrap justify-end gap-2">
                  {LANGS.map((l) => (
                    <button
                      key={l.code}
                      type="button"
                      onClick={() => setLang(l.code)}
                      aria-pressed={lang === l.code}
                      aria-label={l.label}
                      className={`a2-lang-btn ${lang === l.code ? "!border-[#e8b33c] !bg-[rgba(35,24,12,.85)]" : ""}`}
                    >
                      <FlagIcon flag={l.flag} />
                      {l.code}
                    </button>
                  ))}
                </div>
              </div>
            </nav>
          </div>
        </div>
      ) : null}
    </>
  );
}

/* -------------------------------- footer -------------------------------- */
export const LEGAL_DOCS = [
  { id: "termos", label: "Termos de Serviço" },
  { id: "privacidade", label: "Política de Privacidade" },
  { id: "conduta", label: "Código de Conduta" },
  { id: "banimentos", label: "Política de Banimentos" },
  { id: "compras", label: "Compras e Reembolsos" },
  { id: "conteudo", label: "Conteúdo dos Jogadores" },
  { id: "cookies", label: "Política de Cookies" },
  { id: "lgpd", label: "LGPD — Seus Direitos" },
] as const;
export type LegalId = (typeof LEGAL_DOCS)[number]["id"];

export function Footer({
  settings,
  nav,
  onLegal,
  onCookies,
  content,
}: {
  settings: Settings;
  nav: Nav;
  onLegal: (id: LegalId) => void;
  onCookies: () => void;
  content?: Aol2Content;
}) {
  return (
    <footer className="texture-stone relative overflow-hidden border-t border-[var(--a2-line)] bg-[#0a0806]">
      <div className="a2-wrap relative py-16 md:py-20">
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-[1.25fr_.8fr_1.15fr_.9fr]">
          <div className="flex flex-col items-start gap-5">
            <button type="button" onClick={() => nav.go("home")} aria-label="Voltar ao início" className="transition-transform duration-300 hover:scale-[1.03]">
              <img src={content?.footer.logo || resolveImage(settings.logoImage) || ART.logo} alt="AOL — Adventure of Liberty" className="h-16 w-auto object-contain md:h-20" loading="lazy" />
            </button>
            <p className="max-w-md leading-relaxed text-[var(--a2-dim)]">{settings.footerAbout}</p>
            <p className="text-sm text-[var(--a2-dim)]">
              Contato oficial, privacidade e direitos autorais:{" "}
              <a className="text-[var(--a2-gold2)] underline decoration-[rgba(232,179,60,.4)] underline-offset-4 hover:text-white" href={`mailto:${settings.contactEmail}`}>
                {settings.contactEmail}
              </a>
            </p>
          </div>
          <nav aria-label="Institucional" className="flex flex-col items-start gap-1">
            <h3 className="a2-eyebrow mb-4">Institucional</h3>
            {LEGAL_DOCS.map((d) => (
              <button key={d.id} type="button" onClick={() => onLegal(d.id)} className="footer-link py-1.5 text-left text-[15px] text-[#e8dcc0] hover:text-[var(--a2-gold2)]">
                {d.label}
              </button>
            ))}
            <button type="button" onClick={onCookies} className="footer-link py-1.5 text-left text-[15px] text-[#e8dcc0] hover:text-[var(--a2-gold2)]">
              Gerenciar cookies
            </button>
          </nav>
          <nav aria-label="Acesso rápido" className="flex flex-col items-start gap-1">
            <h3 className="a2-eyebrow mb-4">Acesso Rápido</h3>
            <div className="grid w-full grid-cols-2 gap-x-6">
              {(
                [
                  { label: "Início", act: () => nav.go("home") },
                  { label: "Novidades", act: () => nav.go("novidades") },
                  { label: "Eventos", act: () => nav.go("eventos") },
                  { label: "DEV", act: () => nav.go("dev") },
                  { label: "Classes", act: () => nav.go("home", "classes") },
                  { label: "Mapas", act: () => nav.go("home", "mapas") },
                  { label: "Dungeons", act: () => nav.go("home", "dungeons") },
                  { label: "Equipe", act: () => nav.go("home", "equipe") },
                  { label: "Download", act: () => nav.go("home", "download") },
                  { label: "FAQ", act: () => nav.go("home", "faq") },
                  { label: "Youtubers", act: () => nav.go("youtubers") },
                  { label: "Apoiadores", act: () => nav.go("apoiadores") },
                  { label: "Criar conta", act: () => nav.go("conta") },
                  { label: "Gerenciar Conta", act: () => nav.go("gerenciar") },
                  { label: "Página do Personagem", act: () => window.location.assign("/personagem") },
                  { label: "Suporte", act: () => nav.go("suporte") },
                ] as { label: string; act: () => void }[]
              ).map((l) => (
                <button
                  key={l.label}
                  type="button"
                  onClick={l.act}
                  className="footer-link group flex items-center gap-2 py-1.5 text-left text-[15px] text-[#e8dcc0] transition-[color,transform] duration-300 hover:translate-x-1 hover:text-[var(--a2-gold2)]"
                >
                  <i className="h-1.5 w-1.5 shrink-0 rotate-45 bg-[var(--a2-gold)] opacity-40 transition-[opacity,transform] duration-300 group-hover:rotate-[135deg] group-hover:opacity-100" aria-hidden="true" />
                  {l.label}
                </button>
              ))}
              <a
                href={settings.wikiUrl}
                target="_blank"
                rel="noreferrer"
                className="footer-link group flex items-center gap-2 py-1.5 text-[15px] text-[#e8dcc0] transition-[color,transform] duration-300 hover:translate-x-1 hover:text-[var(--a2-gold2)]"
              >
                <i className="h-1.5 w-1.5 shrink-0 rotate-45 bg-[var(--a2-gold)] opacity-40 transition-[opacity,transform] duration-300 group-hover:rotate-[135deg] group-hover:opacity-100" aria-hidden="true" />
                Wiki <ExternalLink size={12} className="opacity-60" />
              </a>
              <a
                href={settings.socialDiscord}
                target="_blank"
                rel="noreferrer"
                className="footer-link group flex items-center gap-2 py-1.5 text-[15px] text-[#e8dcc0] transition-[color,transform] duration-300 hover:translate-x-1 hover:text-[var(--a2-gold2)]"
              >
                <i className="h-1.5 w-1.5 shrink-0 rotate-45 bg-[var(--a2-gold)] opacity-40 transition-[opacity,transform] duration-300 group-hover:rotate-[135deg] group-hover:opacity-100" aria-hidden="true" />
                Discord <ExternalLink size={12} className="opacity-60" />
              </a>
            </div>
          </nav>
          <div className="flex flex-col items-start gap-1">
            <h3 className="a2-eyebrow mb-4">O reino</h3>
            <p className="max-w-xs leading-relaxed text-[var(--a2-dim)]">
              {content?.footer.tagline ||
                "Um reino de castelos, dragões e heróis de cabelos brancos espera por você. Escolha sua classe, explore a Red Forest e encare dungeons lendárias."}
            </p>
            {content?.footer.contact ? (
              <p className="max-w-xs text-sm leading-relaxed text-[var(--a2-dim)]">{content.footer.contact}</p>
            ) : null}
            <a
              href={OFFICIAL}
              target="_blank"
              rel="noreferrer"
              className="footer-link mt-3 inline-flex items-center gap-2 py-1.5 text-[15px] text-[var(--a2-gold2)] hover:text-white"
            >
              adventureofliberty.com <ExternalLink size={14} />
            </a>
            <a
              href={settings.wikiUrl}
              target="_blank"
              rel="noreferrer"
              className="footer-link inline-flex items-center gap-2 py-1.5 text-[15px] text-[#e8dcc0] hover:text-[var(--a2-gold2)]"
            >
              Wiki oficial <ExternalLink size={14} />
            </a>
          </div>
        </div>
        <div className="a2-rule my-10" />
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="font-[family-name:var(--font-display)] text-sm font-bold uppercase tracking-[.3em] text-[var(--a2-gold2)]">
            Site desenvolvido por Ozy
          </p>
          <p className="text-sm text-[var(--a2-dim)]">
            {content?.footer.copyright ||
              "© 2026 AOL — Adventure of Liberty. Todos os direitos reservados. Responsável: Christiano Farias."}
          </p>
          <p className="max-w-xl text-xs leading-relaxed text-[#8d7f63]">{settings.footerNote}</p>
        </div>
      </div>
    </footer>
  );
}

/* ------------------------------ cookie banner ------------------------------ */
const COOKIE_KEY = "aol2-cookie-consent-v1";

export function CookieBanner({ settings, forceOpen, onClose }: { settings: Settings; forceOpen: boolean; onClose: () => void }) {
  const [choice, setChoice] = useState<string | null>(() => {
    try {
      return localStorage.getItem(COOKIE_KEY);
    } catch {
      return "essencial";
    }
  });
  const [delayed, setDelayed] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setDelayed(true), 1400);
    return () => window.clearTimeout(id);
  }, []);
  const open = forceOpen || (!choice && delayed);
  if (!open) return null;
  const save = (v: string) => {
    try {
      localStorage.setItem(COOKIE_KEY, JSON.stringify({ v, at: new Date().toISOString() }));
    } catch {
      /* armazenamento indisponível: a escolha vale para esta visita */
    }
    setChoice(v);
    onClose();
  };
  return (
    <div
      role="dialog"
      aria-label="Consentimento de cookies"
      className="cookie-banner-enter fixed inset-x-3 bottom-3 z-[85] mx-auto max-w-md border border-[var(--a2-line)] bg-[rgba(18,13,10,.97)] p-4 shadow-[0_30px_70px_-20px_rgba(0,0,0,.95)] md:inset-x-auto md:right-6 md:bottom-6"
      style={{ marginBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="gold-line mb-3" />
      <h2 className="font-[family-name:var(--font-display)] text-base font-bold text-[var(--a2-parch)]">{settings.cookieBannerTitle}</h2>
      <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-relaxed text-[var(--a2-dim)]">{settings.cookieBannerText}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => save("todos")} className="a2-btn a2-btn-gold flex-1 !px-3 !py-2.5 !text-[11px]">
          Aceitar tudo
        </button>
        <button type="button" onClick={() => save("essencial")} className="a2-btn a2-btn-ghost flex-1 !px-3 !py-2.5 !text-[11px]">
          Somente o essencial
        </button>
        <button type="button" onClick={() => save("nenhum")} className="a2-btn a2-btn-ghost flex-1 !px-3 !py-2.5 !text-[11px]">
          Negar tudo
        </button>
      </div>
      <p className="mt-2.5 hidden text-[11px] text-[#8d7f63] sm:block">
        “Negar tudo” mantém só o estritamente necessário (LGPD, Lei nº 13.709/2018).
      </p>
    </div>
  );
}
