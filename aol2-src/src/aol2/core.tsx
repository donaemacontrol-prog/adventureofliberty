// AOL2 transplantado — núcleo: tipos, navegação, cabeçalho, rodapé, cookies, primitivas.
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Globe,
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
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "section" | "article" | "li";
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
  return (
    <Comp
      ref={ref as never}
      className={className}
      style={{
        opacity: inView ? 1 : 0,
        transform: inView ? "translateY(0) scale(1)" : "translateY(42px) scale(.985)",
        transition: `opacity .85s cubic-bezier(.22,1,.36,1) ${delay}ms, transform .85s cubic-bezier(.22,1,.36,1) ${delay}ms`,
      }}
    >
      {children}
    </Comp>
  );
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
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="shrink-0 drop-shadow-[0_2px_8px_rgba(232,179,60,.45)]">
      <defs>
        <linearGradient id="a2-epic-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe9a8" />
          <stop offset=".45" stopColor="#e8b33c" />
          <stop offset="1" stopColor="#8a6420" />
        </linearGradient>
        <linearGradient id="a2-epic-dark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2013" />
          <stop offset="1" stopColor="#120d0a" />
        </linearGradient>
      </defs>
      {/* asas */}
      <path d="M14 14C9 10 4.5 9 1.5 10c2.4 1.2 3.6 2.8 4.2 4.6C4 14.4 2.4 14.6 1 15.4c3.2 2.6 7.4 4 12 3.6Z" fill="url(#a2-epic-gold)" opacity=".92" />
      <path d="M34 14c5-4 9.5-5 12.5-4-2.4 1.2-3.6 2.8-4.2 4.6 1.7-.2 3.3 0 4.7.8-3.2 2.6-7.4 4-12 3.6Z" fill="url(#a2-epic-gold)" opacity=".92" />
      {/* escudo */}
      <path d="M24 4l11 3.6v11.2c0 8.6-4.7 15.7-11 19.2C17.7 34.5 13 27.4 13 18.8V7.6Z" fill="url(#a2-epic-dark)" stroke="url(#a2-epic-gold)" strokeWidth="2.4" />
      <path d="M24 8.2 31.4 10.6v8.2c0 6.4-3.2 11.8-7.4 14.7-4.2-2.9-7.4-8.3-7.4-14.7v-8.2Z" fill="none" stroke="rgba(232,179,60,.45)" strokeWidth="1" />
      {/* elmo / herói */}
      <path d="M24 12.4c2.9 0 4.9 2.1 4.9 4.9 0 1.2-.4 2.3-1 3.1l1.5 4.1c-1.6 1-3.4 1.5-5.4 1.5s-3.8-.5-5.4-1.5l1.5-4.1c-.6-.8-1-1.9-1-3.1 0-2.8 2-4.9 4.9-4.9Z" fill="url(#a2-epic-gold)" />
      <path d="M15.8 30.6c2.4-2.2 5.2-3.3 8.2-3.3s5.8 1.1 8.2 3.3c-.9 2.5-4.2 4.6-8.2 4.6s-7.3-2.1-8.2-4.6Z" fill="url(#a2-epic-gold)" opacity=".88" />
      {/* losango da coroa */}
      <path d="M24 1.6l2 2.6-2 2.6-2-2.6Z" fill="#ffe9a8" />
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
    <div ref={ref} className="relative">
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
        className={`flex h-11 items-center gap-2 border px-2.5 font-[family-name:var(--font-rune)] text-xs font-bold uppercase tracking-[.14em] transition-[border-color,background-color,transform,box-shadow] duration-300 hover:-translate-y-px hover:border-[var(--a2-gold)] hover:shadow-[0_0_18px_rgba(232,179,60,.35)] sm:px-3 ${
          info
            ? "border-[rgba(232,179,60,.75)] bg-[rgba(232,179,60,.12)] text-[var(--a2-gold2)]"
            : "border-[var(--a2-line)] bg-[rgba(13,10,8,.55)] text-[var(--a2-parch)]"
        }`}
      >
        <EpicAccountIcon size={27} />
        <span className="hidden max-w-[120px] truncate xl:block">{info ? info.nick : "Entrar"}</span>
        <ChevronDown size={13} className={`hidden transition-transform duration-300 sm:block ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <div id="a2-menu-conta" role="menu" aria-label="Conta" className="a2-drop absolute right-0 top-full z-[75] w-[min(320px,calc(100vw-1.5rem))] pt-3">
          <div className="a2-frame border border-[var(--a2-line)] bg-[rgba(16,12,9,.98)] p-5 shadow-[0_30px_60px_-15px_rgba(0,0,0,.92)]">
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
                  <Settings2 size={16} /> Gerenciar Conta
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
                  <UserPlus size={16} /> Registrar — criar conta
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
  { code: "PT", label: "Português" },
  { code: "EN", label: "English" },
  { code: "ES", label: "Español" },
  { code: "FIL", label: "Filipino" },
] as const;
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
        { label: labelFor("/classes", "Classes"), route: "home", anchor: "classes" },
        { label: labelFor("/mapas", "Mapas"), route: "home", anchor: "mapas" },
        { label: labelFor("/dungeons", "Dungeons"), route: "home", anchor: "dungeons" },
        { label: labelFor("/equipe", "Equipe"), route: "home", anchor: "equipe" },
        { label: labelFor("/faq", "FAQ"), route: "home", anchor: "faq" },
      ],
    },
    {
      group: "Comunidade",
      items: [
        { label: labelFor("/youtubers", "Youtubers"), route: "youtubers" },
        { label: labelFor("/apoiadores", "Apoiadores"), route: "apoiadores" },
        { label: "Página do Personagem", path: "/personagem" },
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
      className="a2-drop-item group flex w-full items-center justify-between gap-6 px-5 py-2.5 text-left font-[family-name:var(--font-rune)] text-[13px] font-semibold uppercase tracking-[.14em] text-[var(--a2-parch)]"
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
        <div id={`a2-menu-${id}`} role="menu" aria-label={label} className="a2-drop absolute left-1/2 top-full z-50 w-64 -translate-x-1/2 pt-3">
          <div className="a2-frame border border-[var(--a2-line)] bg-[rgba(18,13,10,.98)] py-3 shadow-[0_30px_60px_-15px_rgba(0,0,0,.9)]">
            {groups.map((g, gi) => (
              <div key={g.group ?? gi}>
                {g.group ? (
                  <p className="px-5 pb-1 pt-3 font-[family-name:var(--font-rune)] text-[10px] uppercase tracking-[.34em] text-[var(--a2-gold-deep)]">
                    {g.group}
                  </p>
                ) : null}
                {g.items.map(dropItem)}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );

  const conteudosActive = ["novidades", "eventos", "dev", "youtubers", "youtuber", "apoiadores"].includes(nav.route);

  return (
    <>
      <header
        ref={headerRef}
        className={`fixed inset-x-3 top-3 z-[70] mx-auto max-w-[1440px] border border-[var(--a2-line)] shadow-[0_24px_50px_-18px_rgba(0,0,0,.92)] backdrop-blur-[10px] transition-[background-color,box-shadow] duration-500 sm:inset-x-5 sm:top-4 ${
          scrolled ? "bg-[rgba(13,10,8,.92)]" : "bg-[rgba(13,10,8,.8)]"
        }`}
      >
        <div className={`flex w-full items-center gap-4 px-4 transition-[padding] duration-500 sm:px-6 ${scrolled ? "py-2.5" : "py-3.5"}`}>
          <button
            type="button"
            onClick={() => {
              closeMenus();
              nav.go("home");
            }}
            aria-label="AOL — Adventure of Liberty, voltar ao início"
            className="shrink-0 transition-transform duration-300 hover:scale-[1.03]"
          >
            <img
              src={content?.menu.logo || resolveImage(settings.logoImage) || ART.logo}
              alt="AOL — Adventure of Liberty"
              className={`w-auto object-contain drop-shadow-[0_4px_14px_rgba(0,0,0,.8)] transition-[height] duration-500 ${scrolled ? "h-10" : "h-11 md:h-12"}`}
            />
          </button>

          <nav aria-label="Menu principal" className="ml-auto hidden items-center gap-6 xl:flex">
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
          </nav>

          <div className="ml-auto flex items-center gap-2 xl:ml-6">
            {/* Kaue 29/12: ordem do menu = logo | Início Conteúdos
                Download Suporte | usuário/login épico (direita do
                Suporte) | Discord AOL Oficial | PT. */}
            <AccountMenu nav={nav} />
            <a
              href={settings.socialDiscord}
              target="_blank"
              rel="noreferrer"
              className="discord-highlight gold-sweep hidden cursor-pointer h-11 items-center gap-2 px-4 font-[family-name:var(--font-rune)] text-xs font-bold uppercase tracking-[.14em] md:inline-flex"
            >
              <DiscordIcon size={17} />
              <span>AOL Oficial</span>
            </a>
            <div className="relative hidden md:block">
              <button
                type="button"
                className="flex h-11 items-center gap-1.5 border border-[var(--a2-line)] bg-[rgba(13,10,8,.55)] px-3 font-[family-name:var(--font-rune)] text-xs font-bold tracking-[.18em] text-[var(--a2-parch)] cursor-pointer transition-colors hover:border-[var(--a2-gold)] hover:text-[var(--a2-gold2)]"
                aria-expanded={langOpen}
                aria-haspopup="menu"
                aria-controls="a2-menu-idioma"
                aria-label={`Idioma atual: ${lang}. Trocar idioma`}
                onClick={() => {
                  // Sem hover aqui: primeiro clique abre e fica, segundo
                  // clique / Escape / clique fora fecha (idem dropdowns).
                  setOpenMenu(null);
                  setPinnedMenu(null);
                  setLangOpen(!langOpen);
                }}
              >
                <Globe size={15} className="text-[var(--a2-gold2)]" />
                {lang}
                <ChevronDown size={13} className={`transition-transform ${langOpen ? "rotate-180" : ""}`} />
              </button>
              {langOpen ? (
                <div id="a2-menu-idioma" role="menu" aria-label="Idioma" className="a2-drop absolute right-0 top-full z-50 w-44 pt-2">
                  <div className="border border-[var(--a2-line)] bg-[rgba(18,13,10,.98)] py-2 shadow-[0_30px_60px_-15px_rgba(0,0,0,.9)]">
                    {LANGS.map((l) => (
                      <button
                        key={l.code}
                        type="button"
                        onClick={() => {
                          setLang(l.code);
                          setLangOpen(false);
                        }}
                        className={`a2-drop-item flex w-full items-center justify-between px-4 py-2 text-left text-sm ${lang === l.code ? "text-[var(--a2-gold2)]" : "text-[var(--a2-parch)]"}`}
                      >
                        {l.label}
                        <span className="font-[family-name:var(--font-rune)] text-[11px] tracking-[.2em]">{l.code}</span>
                      </button>
                    ))}
                    <p className="px-4 pb-1 pt-2 text-[11px] leading-snug text-[var(--a2-dim)]">
                      O conteúdo é publicado em português; as traduções completas chegam até o Alpha 1.0.0.
                    </p>
                  </div>
                </div>
              ) : null}
            </div>
            <button
              type="button"
              className="flex h-11 w-11 items-center justify-center border border-[var(--a2-line)] bg-[rgba(13,10,8,.55)] text-[var(--a2-parch)] xl:hidden"
              aria-label={drawer ? "Fechar menu" : "Abrir menu"}
              aria-expanded={drawer}
              onClick={() => setDrawer(!drawer)}
            >
              {drawer ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>
      </header>

      {drawer ? (
        <div className="fixed inset-0 z-[80] xl:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Fechar menu" className="absolute inset-0 bg-black/75" onClick={() => setDrawer(false)} />
          <div className="a2-drawer texture-stone absolute right-0 top-0 flex h-full w-[min(360px,88vw)] flex-col overflow-y-auto border-l border-[var(--a2-line)] bg-[var(--a2-ink2)] pb-6">
            <div className="flex items-center justify-between px-6 py-5">
              <img src={content?.menu.logo || resolveImage(settings.logoImage) || ART.logo} alt="AOL — Adventure of Liberty" className="h-10 w-auto object-contain" />
              <button type="button" aria-label="Fechar menu" onClick={() => setDrawer(false)} className="flex h-11 w-11 items-center justify-center border border-[var(--a2-line)] text-[var(--a2-parch)]">
                <X size={20} />
              </button>
            </div>
            <nav aria-label="Menu móvel" className="flex flex-col px-3 pb-8">
              {(
                [
                  { label: labelFor("/", "Início"), route: "home" as Route },
                  { label: labelFor("/download", "Download"), route: "home" as Route, anchor: "download" },
                  { label: labelFor("/suporte", "Suporte"), route: "suporte" as Route },
                ] as MenuEntry[]
              ).map((e) => (
                <button
                  key={e.label}
                  type="button"
                  onClick={() => pick(e)}
                  className="flex min-h-12 items-center justify-between px-3 font-[family-name:var(--font-rune)] text-base font-bold uppercase tracking-[.16em] text-[var(--a2-parch)] transition-colors hover:text-[var(--a2-gold2)]"
                >
                  {e.label}
                  <i className="h-1.5 w-1.5 rotate-45 bg-[var(--a2-gold)]" aria-hidden="true" />
                </button>
              ))}
              {[
                { id: "conteudos", label: "Conteúdos", groups: conteudos },
              ].map((sec) => (
                <div key={sec.id} className="border-t border-[rgba(232,179,60,.14)]">
                  <button
                    type="button"
                    aria-expanded={drawerGroup === sec.id}
                    onClick={() => setDrawerGroup(drawerGroup === sec.id ? null : sec.id)}
                    className="flex min-h-12 w-full items-center justify-between px-3 font-[family-name:var(--font-rune)] text-base font-bold uppercase tracking-[.16em] text-[var(--a2-parch)]"
                  >
                    {sec.label}
                    <ChevronDown size={18} className={`text-[var(--a2-gold2)] transition-transform duration-300 ${drawerGroup === sec.id ? "rotate-180" : ""}`} />
                  </button>
                  {drawerGroup === sec.id ? (
                    <div className="pb-3 pl-3">
                      {sec.groups.map((g, gi) => (
                        <div key={g.group ?? gi}>
                          {g.group ? (
                            <p className="px-3 pb-1 pt-3 font-[family-name:var(--font-rune)] text-[10px] uppercase tracking-[.34em] text-[var(--a2-gold-deep)]">{g.group}</p>
                          ) : null}
                          {g.items.map((e) => (
                            <button
                              key={e.label}
                              type="button"
                              onClick={() => pick(e)}
                              className="flex min-h-11 w-full items-center gap-2 px-3 text-left text-[15px] text-[#e8dcc0] transition-colors hover:text-[var(--a2-gold2)]"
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
              ))}
              <div className="mt-6 flex flex-wrap gap-2 px-3">
                {LANGS.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setLang(l.code)}
                    aria-pressed={lang === l.code}
                    className={`border px-3 py-2 font-[family-name:var(--font-rune)] text-xs font-bold tracking-[.18em] ${lang === l.code ? "border-[var(--a2-gold)] text-[var(--a2-gold2)]" : "border-[var(--a2-line)] text-[var(--a2-dim)]"}`}
                  >
                    {l.code}
                  </button>
                ))}
              </div>
              <a
                href={settings.socialDiscord}
                target="_blank"
                rel="noreferrer"
                className="discord-highlight mx-3 mt-6 inline-flex min-h-12 items-center justify-center gap-2 font-[family-name:var(--font-rune)] text-sm font-bold uppercase tracking-[.14em]"
              >
                <DiscordIcon size={18} /> Discord — AOL Oficial
              </a>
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
