/* Página de um evento: /eventos/<slug> — com votação */
(function () {
  const SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
  const $ = (s, c = document) => c.querySelector(s);
  const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const aolImg = u => { const s = String(u || ""); return s.startsWith("assets/") ? "/" + s : s; };

  /* Mídia por tipo (imagem/gif/vídeo/áudio): usa js/main.js quando carregou,
     senão o fallback local (por extensão e link do Giphy). */
  function mediaHTMLLocal(url, cls, alt, decorative) {
    if (window.aolMediaHTML) return window.aolMediaHTML(url, cls, alt, decorative);
    const raw = String(url || "").trim();
    if (!raw) return "";
    const u = raw.toLowerCase().split(/[?#]/)[0];
    const c = cls ? ` class="${cls}"` : "";
    const a = alt ? ` alt="${escapeHtml(alt)}"` : ` alt=""`;
    if (/\.(mp4|webm|mov|mkv)$/.test(u)) {
      const src = escapeHtml(aolImg(raw));
      return decorative ? `<video${c} src="${src}" autoplay muted loop playsinline preload="metadata"${a}></video>` : `<video${c} src="${src}" controls preload="metadata"${a}></video>`;
    }
    if (/\.(mp3|wav|ogg|m4a)$/.test(u)) return `<audio${c} src="${escapeHtml(aolImg(raw))}" controls preload="metadata"></audio>`;
    const gm = raw.match(/giphy\.com\/gifs\/(?:[^\/?#]*-)?([a-zA-Z0-9]+)/);
    const imgSrc = gm ? `https://media.giphy.com/media/${gm[1]}/giphy.gif` : raw;
    return `<img${c} src="${escapeHtml(aolImg(imgSrc))}"${a} loading="lazy" decoding="async">`;
  }
  const linkifyHtml = s => escapeHtml(s)
    .replace(/\n/g, "<br>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a class="inline-link" href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
  /* Estilo editável da seção (painel admin): usa o helper genérico de
     js/main.js quando carregou, senão o fallback local. */
  function applySectionStyle(el, data) {
    if (window.aolApplySectionStyle) return window.aolApplySectionStyle(el, data);
    if (!el || !data || !data.section_style) return;
    const st = data.section_style;
    if (st.background_color) el.style.backgroundColor = st.background_color;
    if (st.background_image) el.style.backgroundImage = `url(${aolImg(st.background_image)})`;
    if (st.text_color) el.style.color = st.text_color;
  }
  const slug = decodeURIComponent(location.pathname.replace(/^\/eventos\//, "").replace(/\/$/, ""));

  function youtubeId(url) {
    const m = String(url || "").match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/);
    return m ? m[1] : null;
  }
  /* Normalização de mídia (embed, link compartilhado, upload): o código
     principal está em js/main.js; aqui só o fallback caso ele não carregue. */
  function videoHTML(url) {
    if (window.aolVideoHTML) return window.aolVideoHTML(url);
    const yt = youtubeId(url);
    if (yt) return `<div class="news-block-video"><iframe src="https://www.youtube.com/embed/${yt}" title="Vídeo" frameborder="0" allowfullscreen loading="lazy"></iframe></div>`;
    return mediaHTMLLocal(url, "news-block-video", "", false);
  }
  function gifSrc(url) {
    return window.aolGifURL ? window.aolGifURL(url) : url;
  }
  function blockHTML(b) {
    const content = String(b.content || "");
    if (b.type === "title") return `<h4 class="news-block-title">${linkifyHtml(content)}</h4>`;
    if (b.type === "image" || b.type === "gif") return mediaHTMLLocal(b.type === "gif" ? gifSrc(content) : content, "news-block-img", "", false);
    if (b.type === "video") {
      return videoHTML(content);
    }
    return `<p>${linkifyHtml(content)}</p>`;
  }
  function blocks(full) {
    const text = typeof full === "string" ? full : JSON.stringify(full || {});
    try {
      const parsed = JSON.parse(text);
      if (parsed && Array.isArray(parsed.blocks) && parsed.blocks.length) return parsed.blocks;
    } catch (e) { /* texto simples */ }
    return text.split("\n").filter(p => p.trim()).map(p => ({ type: "text", content: p }));
  }
  function effStatus(ev) {
    const now = Date.now();
    if (ev.ends_at && new Date(ev.ends_at).getTime() < now) return "ended";
    if (ev.starts_at && new Date(ev.starts_at).getTime() > now) return "upcoming";
    if (ev.status === "ended") return "ended";
    if (ev.starts_at) return "active";
    return ev.status || "active";
  }
  function fmtDate(iso) {
    if (!iso) return "";
    return new Date(iso).toLocaleDateString(window.aolLocale ? window.aolLocale() : "pt-BR", { day: "2-digit", month: "short", year: "numeric" });
  }
  function fmtRange(ev) {
    const a = fmtDate(ev.starts_at), b = fmtDate(ev.ends_at);
    if (a && b) return `${a} — ${b}`;
    return a || b || "";
  }
  /* ---------- votação (login necessário, 1 voto por conta) ---------- */
  /* Token do navegador do periodo sem login: serve so para mostrar
     o voto guest ja contado neste aparelho e migrar esse voto para
     a conta ao votar logado, sem duplicar. */
  function guestToken() {
    try {
      let t = localStorage.getItem("aol-vote-token-v1") || "";
      if (!/^[A-Za-z0-9_-]{32,128}$/.test(t)) {
        const bytes = new Uint8Array(32);
        crypto.getRandomValues(bytes);
        t = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
        localStorage.setItem("aol-vote-token-v1", t);
      }
      return t;
    } catch (e) { return ""; }
  }
  function guardarGuestToken(t) {
    if (t && /^[A-Za-z0-9_-]{32,128}$/.test(t)) {
      try { localStorage.setItem("aol-vote-token-v1", t); } catch (e) {}
    }
  }
  const CONTA_API = location.hostname === "localhost"
    ? "http://localhost:7781"
    : "https://contas.adventureofliberty.com";
  const pollState = { ev: null, opcoes: [], total: 0, meuVoto: null, conta: null, contaChecked: false, busy: false, tabelasOk: true };

  /* Sessão da conta do jogo (servidor do amigo, cookie HttpOnly):
     a página prova o login direto lá — mesmo /conta/dados do menu. */
  async function conferirConta() {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 12000);
      const res = await fetch(CONTA_API + "/conta/dados", {
        method: "POST", credentials: "include", cache: "no-store",
        referrerPolicy: "origin", signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idioma: "pt" }),
      }).finally(() => clearTimeout(timer));
      const data = res.ok ? await res.json().catch(() => null) : null;
      pollState.conta = data && data.ok && data.login
        ? { login: String(data.login), personagem: String(data.personagem || "") }
        : null;
    } catch (e) { pollState.conta = null; }
    pollState.contaChecked = true;
    return pollState.conta;
  }
  function pollEnabled(ev) {
    if (typeof ev.poll_enabled === "boolean") return ev.poll_enabled;
    return !!(String(ev.poll_question || "").trim() &&
      Array.isArray(ev.poll_options) && ev.poll_options.length);
  }
  function opcoesLegadas(ev) {
    return (Array.isArray(ev.poll_options) ? ev.poll_options : []).map((o, i) => {
      const obj = o && typeof o === "object" ? o : { label: String(o || "") };
      const media = String(obj.media_url || obj.image_url || obj.video_url || obj.media || obj.image || obj.video || "").trim();
      return { id: null, label: String(obj.label || "").trim(), media_url: media || null, description: String(obj.description || "").trim(), author: String(obj.author || obj.autor || "").trim(), votos: 0, pct: 0, sort: i };
    }).filter(o => o.label);
  }
  function pollMsg(text, kind) {
    const el = $("#pollMsg");
    if (!el) return;
    el.textContent = text || "";
    el.className = "poll-msg" + (kind ? " " + kind : "");
  }
  /* Vencedor(es) ao encerrar: maior contagem; empate = todos os
     empatados no topo recebem destaque. Sem votos, sem vencedor. */
  function vencedores() {
    if (effStatus(pollState.ev) !== "ended") return [];
    const max = pollState.opcoes.reduce((m, o) => Math.max(m, o.votos || 0), 0);
    if (!max) return [];
    return pollState.opcoes.filter(o => (o.votos || 0) === max);
  }
  function seloVencedor(empate) {
    if (empate) return "Empatado em 1° lugar";
    return pollState.ev && pollState.ev.slug === "concurso-aol"
      ? "Ganhador do 1° Concurso do AOL" : "Vencedor";
  }
  function cardHTML(o) {
    const ended = effStatus(pollState.ev) === "ended";
    const upcoming = effStatus(pollState.ev) === "upcoming";
    const meu = pollState.meuVoto && o.id && pollState.meuVoto === o.id;
    const venc = vencedores();
    const ganhou = venc.some(v => v.id && v.id === o.id);
    const selo = ganhou ? `<span class="poll-winner-seal">◆ ${escapeHtml(seloVencedor(venc.length > 1))}</span>` : "";
    const media = o.media_url
      ? `<div class="poll-card-media">${mediaHTMLLocal(o.media_url, "", o.label, true)}${selo}</div>`
      : `<div class="poll-card-media poll-card-sem-midia" aria-hidden="true">◆${selo}</div>`;
    const btnLabel = meu ? "Seu voto ✓" : pollState.meuVoto ? "Mover voto para esta" : "Votar";
    return `<article class="poll-card${meu ? " meu-voto" : ""}${ganhou ? " vencedor" : ""}" data-poll-card="${escapeHtml(o.id || "")}">
      ${o.author ? `<p class="poll-author"><span>Autor</span>: ${escapeHtml(o.author)}</p>` : ""}
      ${media}
      <div class="poll-card-body">
        <h4 class="poll-label">${escapeHtml(o.label)}</h4>
        ${o.description ? `<p class="poll-desc">${escapeHtml(o.description)}</p>` : ""}
        <button class="btn btn-gold poll-vote-btn" type="button" data-poll-vote="${escapeHtml(o.id || "")}" ${ended || upcoming || meu ? "disabled" : ""}>${ended ? "Votação encerrada" : upcoming ? "Votação em breve" : btnLabel}</button>
        <p class="poll-count" data-poll-count><strong>${o.votos || 0}</strong> voto${(o.votos || 0) === 1 ? "" : "s"} · ${o.pct || 0}%</p>
        <div class="poll-bar"><i data-poll-bar style="width:${o.pct || 0}%"></i></div>
        ${meu ? `<p class="poll-meu">Você votou nesta opção. Votar em outra move o seu voto.</p>` : ""}
      </div>
    </article>`;
  }
  function renderPoll() {
    const wrap = $("#pollWrap");
    const ev = pollState.ev;
    if (!wrap || !ev || !pollEnabled(ev)) { if (wrap) wrap.innerHTML = ""; return; }
    const ended = effStatus(ev) === "ended";
    const upcoming = effStatus(ev) === "upcoming";
    let html = `<div class="poll"><h3>${escapeHtml(ev.poll_question || "Vote na sua opção favorita")}</h3>`;
    if (!pollState.opcoes.length) {
      html += `<p class="poll-voted-note">A votação deste evento está ligada e em preparação: as opções participantes serão adicionadas pela equipe em breve.</p>`;
    } else {
      html += `<p class="poll-voted-note" data-poll-total>${pollState.total} voto${pollState.total === 1 ? "" : "s"}${ended ? " — votação encerrada" : upcoming ? " — a votação abre quando o evento começar" : " — contagem em tempo real"}</p>`;
      if (!ended && !upcoming) {
        html += `<p class="poll-voted-note">Para votar é preciso estar logado: 1 voto por conta${pollState.conta ? ` (logado como <strong>${escapeHtml(pollState.conta.personagem || pollState.conta.login)}</strong>)` : ""}. Votos já registrados continuam contando; votar em outra opção move o seu voto.</p>`;
      }
      if (ended) {
        const venc = vencedores();
        if (venc.length === 1) {
          html += `<p class="poll-winner-note">◆ ${escapeHtml(seloVencedor(false))}: <strong>${escapeHtml(venc[0].label)}</strong>${venc[0].author ? ` — Autor: ${escapeHtml(venc[0].author)}` : ""} (${venc[0].votos} voto${venc[0].votos === 1 ? "" : "s"})</p>`;
        } else if (venc.length > 1) {
          html += `<p class="poll-winner-note">◆ Empate em 1° lugar: <strong>${venc.map(v => escapeHtml(v.label)).join(" e ")}</strong> (${venc[0].votos} votos cada)</p>`;
        }
      }
      html += `<div class="poll-cards">${pollState.opcoes.map(cardHTML).join("")}</div>`;
    }
    html += `<p class="poll-msg" id="pollMsg" role="status" aria-live="polite"></p></div>`;
    wrap.innerHTML = html;
    wrap.querySelectorAll("[data-poll-vote]").forEach(btn =>
      btn.addEventListener("click", () => votar(btn.dataset.pollVote, btn)));
  }
  /* Atualiza só números/barras/botões — sem remontar os cards
     (vídeo da opção não reinicia a cada contagem). */
  function atualizarContagem() {
    const wrap = $("#pollWrap");
    if (!wrap) return;
    const totalEl = wrap.querySelector("[data-poll-total]");
    if (totalEl) {
      const ended = effStatus(pollState.ev) === "ended";
      const upcoming = effStatus(pollState.ev) === "upcoming";
      totalEl.textContent = `${pollState.total} voto${pollState.total === 1 ? "" : "s"}${ended ? " — votação encerrada" : upcoming ? " — a votação abre quando o evento começar" : " — contagem em tempo real"}`;
    }
    pollState.opcoes.forEach(o => {
      const card = o.id && wrap.querySelector(`[data-poll-card="${CSS.escape(o.id)}"]`);
      if (!card) return;
      const meu = pollState.meuVoto === o.id;
      card.classList.toggle("meu-voto", meu);
      const count = card.querySelector("[data-poll-count]");
      if (count) count.innerHTML = `<strong>${o.votos || 0}</strong> voto${(o.votos || 0) === 1 ? "" : "s"} · ${o.pct || 0}%`;
      const bar = card.querySelector("[data-poll-bar]");
      if (bar) bar.style.width = (o.pct || 0) + "%";
      const btn = card.querySelector("[data-poll-vote]");
      if (btn) {
        const st = effStatus(pollState.ev);
        if (st === "ended") { btn.disabled = true; btn.textContent = "Votação encerrada"; }
        else if (st === "upcoming") { btn.disabled = true; btn.textContent = "Votação em breve"; }
        else {
          btn.disabled = !!meu || pollState.busy;
          btn.textContent = meu ? "Seu voto ✓" : pollState.meuVoto ? "Mover voto para esta" : "Votar";
        }
      }
      let nota = card.querySelector(".poll-meu");
      if (meu && !nota) {
        nota = document.createElement("p");
        nota.className = "poll-meu";
        nota.textContent = "Você votou nesta opção. Votar em outra move o seu voto.";
        card.querySelector(".poll-card-body").appendChild(nota);
      } else if (!meu && nota) nota.remove();
    });
  }
  function aplicarEstado(data) {
    if (!data || data.ok !== true) return false;
    const idsAntes = pollState.opcoes.map(o => o.id).join(",");
    pollState.opcoes = (Array.isArray(data.opcoes) ? data.opcoes : []).map(o => ({
      ...o,
      votos: Math.max(0, Math.trunc(Number(o && o.votos) || 0)),
    }));
    pollState.total = Math.max(
      Math.trunc(Number(data.total_votos) || 0),
      pollState.opcoes.reduce((soma, o) => soma + o.votos, 0)
    );
    /* Percentual sempre recalculado dos votos exibidos: numero e % nunca divergem. */
    pollState.opcoes.forEach(o => {
      o.pct = pollState.total > 0 ? Math.round((o.votos / pollState.total) * 100) : 0;
    });
    /* So marca votado se o servidor confirmar um voto numa opcao
       exibida; id fantasma (opcao removida/duplicada) nao trava o botao. */
    pollState.meuVoto = data.meu_voto && pollState.opcoes.some(o => o.id === data.meu_voto)
      ? data.meu_voto : null;
    pollState.tabelasOk = data.tabelas_ok !== false;
    guardarGuestToken(data.guest_token);
    if (pollState.ev && data.evento) {
      pollState.ev.poll_enabled = data.evento.poll_enabled;
      pollState.ev.poll_question = data.evento.poll_question;
      if (data.evento.status) pollState.ev.status = data.evento.status;
      if (data.evento.ends_at) pollState.ev.ends_at = data.evento.ends_at;
      if (data.evento.starts_at) pollState.ev.starts_at = data.evento.starts_at;
    }
    /* Encerrou (ou o vencedor mudou): remonta os cards uma vez para
       botoes "Votação encerrada" + borda/selo do vencedor. */
    const assinatura = effStatus(pollState.ev) + "|" + vencedores().map(v => v.id).join(",");
    const virou = assinatura !== pollState.assinaturaFim;
    pollState.assinaturaFim = assinatura;
    if (virou || idsAntes !== pollState.opcoes.map(o => o.id).join(",") || !$("#pollWrap .poll-cards")) renderPoll();
    else atualizarContagem();
    return true;
  }
  let votacaoSeq = 0;
  async function buscarVotacao() {
    const ev = pollState.ev;
    if (!ev) return;
    const seq = ++votacaoSeq;
    const params = new URLSearchParams({ slug: ev.slug, t: String(Date.now()) });
    if (pollState.conta) params.set("login", pollState.conta.login);
    const gt = guestToken(); if (gt) params.set("guest_token", gt);
    try {
      const res = await fetch("/api/votacao?" + params.toString(), {
        headers: { Accept: "application/json" }, cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (res.ok && seq === votacaoSeq) aplicarEstado(data);
      /* Erro da API: mantém os cards já mostrados, sem inventar contagem. */
    } catch (e) { /* rede: próximo ciclo tenta de novo */ }
  }
  function abrirModalLogin() {
    let modal = $("#pollLoginModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "pollLoginModal";
      modal.className = "poll-modal";
      modal.innerHTML = `<div class="poll-modal-card" role="dialog" aria-modal="true" aria-labelledby="pollLoginTitle">
        <h3 id="pollLoginTitle">Entre na sua conta para votar</h3>
        <p>A votação é só para contas do AOL: 1 voto por conta, e você pode mudar o voto enquanto o evento estiver ativo.</p>
        <div class="poll-modal-actions">
          <a class="btn btn-gold" href="/gerenciar-conta">Entrar na conta</a>
          <a class="btn btn-ghost" href="/conta">Criar conta</a>
          <button class="btn btn-ghost" type="button" data-poll-close>Agora não</button>
        </div>
      </div>`;
      document.body.appendChild(modal);
      modal.addEventListener("click", e => {
        if (e.target === modal || e.target.closest("[data-poll-close]")) modal.hidden = true;
      });
      document.addEventListener("keydown", e => { if (e.key === "Escape") modal.hidden = true; });
    }
    modal.hidden = false;
    const first = modal.querySelector("a,button");
    if (first) first.focus();
  }
  async function votar(optionId, btn) {
    if (pollState.busy) return;
    if (effStatus(pollState.ev) === "ended") { pollMsg("A votação deste evento já encerrou.", "erro"); renderPoll(); return; }
    if (!pollState.contaChecked) await conferirConta();
    if (!pollState.conta) {
      pollMsg("Entre na sua conta para votar.", "erro");
      abrirModalLogin();
      return;
    }
    if (!optionId) {
      pollMsg("A votação ainda está sendo preparada pela equipe. Tente de novo em instantes.", "erro");
      buscarVotacao();
      return;
    }
    pollState.busy = true;
    votacaoSeq++; /* polling antigo nao sobrescreve o resultado do voto */
    const original = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Enviando voto…";
    let confirmado = false;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      const res = await fetch("/api/votacao", {
        method: "POST", cache: "no-store", signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: pollState.ev.slug, option_id: optionId, guest_token: guestToken(),
          login: pollState.conta ? pollState.conta.login : undefined,
          personagem: pollState.conta ? pollState.conta.personagem : undefined,
        }),
      }).finally(() => clearTimeout(timer));
      const data = await res.json().catch(() => null);

      if (!res.ok || !data || data.ok !== true) {
        throw new Error((data && data.message) || "Não foi possível registrar o voto. Tente de novo.");
      }
      aplicarEstado(data);
      /* Votado so com confirmacao do servidor na resposta. */
      confirmado = pollState.meuVoto === optionId;
      if (!confirmado) {
        pollMsg("O servidor não confirmou seu voto e ele não foi contabilizado. Toque em Votar para tentar de novo.", "erro");
        return;
      }
      pollMsg(data.voto_movido
        ? "Voto movido! Seu voto agora está nesta opção."
        : "Voto registrado. Obrigado por participar!", "ok");
    } catch (e) {
      /* Queda de conexao: o voto pode ou nao ter chegado. Confere no
         servidor; se nao contou, libera votar de novo sem travar. */
      pollState.busy = false;
      await buscarVotacao();
      if (pollState.meuVoto === optionId) {
        confirmado = true;
        pollMsg("Voto registrado. Obrigado por participar!", "ok");
      } else {
        pollMsg("A conexão caiu e seu voto não foi contabilizado. Toque em Votar para tentar de novo.", "erro");
      }
    } finally {
      pollState.busy = false;
      btn.disabled = false;
      if (btn.textContent === "Enviando voto…") btn.textContent = original;
      atualizarContagem();
    }
  }
  async function iniciarVotacao(ev) {
    pollState.ev = ev;
    if (!pollEnabled(ev)) return;
    pollState.opcoes = opcoesLegadas(ev);
    renderPoll(); /* cards já aparecem; contagem real vem da API */
    await conferirConta();
    renderPoll();
    await buscarVotacao();
    /* contagem em tempo real: polling leve com a aba visível + foco */
    setInterval(() => { if (document.visibilityState === "visible") buscarVotacao(); }, 10000);
    /* Fim do tempo com a pagina aberta: vira "Evento encerrado",
       botoes fecham e o vencedor ganha destaque, sem recarregar. */
    let stAnterior = effStatus(ev);
    setInterval(() => {
      const st = effStatus(pollState.ev);
      if (st !== stAnterior) {
        stAnterior = st;
        const badge = document.querySelector("[data-event-badge]");
        if (badge) badge.textContent = st === "ended" ? "Evento encerrado" : st === "upcoming" ? "Em breve" : "Evento ativo";
        const cdLabel = document.querySelector(".countdown-label");
        if (cdLabel && st === "ended") cdLabel.textContent = "Evento encerrado";
        renderPoll();
        buscarVotacao();
      }
    }, 1000);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") buscarVotacao();
    });
    window.addEventListener("focus", buscarVotacao);
  }
  function tickCountdown() {
    const el = document.querySelector("[data-countdown]");
    if (!el) return;
    const target = new Date(el.dataset.countdown).getTime();
    let diff = Math.max(0, target - Date.now());
    const d = Math.floor(diff / 86400000); diff -= d * 86400000;
    const h = Math.floor(diff / 3600000); diff -= h * 3600000;
    const m = Math.floor(diff / 60000); diff -= m * 60000;
    const s = Math.floor(diff / 1000);
    const set = (k, v) => { const n = el.querySelector(`[data-cd="${k}"]`); if (n) n.textContent = String(v).padStart(2, "0"); };
    set("d", d); set("h", h); set("m", m); set("s", s);
  }

  (async function boot() {
    const el = $("#eventDetail");
    if (!slug) { if (el) el.innerHTML = `<h2>Evento não encontrado</h2>`; return; }
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/events?select=*&slug=eq.${encodeURIComponent(slug)}`, {
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const rows = await res.json();
      if (!rows.length) throw new Error("sem evento");
      const ev = rows[0];
      const st = effStatus(ev);
      const badge = st === "active" ? "Evento ativo" : st === "upcoming" ? "Em breve" : "Evento encerrado";
      const cdTarget = st === "upcoming" ? ev.starts_at : ev.ends_at;
      const cdLabel = st === "upcoming" ? "Começa em" : st === "active" ? "Termina em" : "";
      el.innerHTML = `
        <time>${escapeHtml(fmtRange(ev))}</time>
        <h2>${escapeHtml(ev.title)}</h2>
        ${ev.subtitle ? `<p class="news-excerpt">${linkifyHtml(ev.subtitle)}</p>` : ""}
        ${ev.banner_image_url ? `<div class="news-cover">${mediaHTMLLocal(ev.banner_image_url, "", ev.title, false)}</div>` : ""}
        <p class="event-badge-row"><span class="event-badge" data-event-badge style="position:static">${escapeHtml(badge)}</span></p>
        ${cdTarget && cdLabel ? `<p class="countdown-label">${escapeHtml(cdLabel)}</p>
          <div class="countdown" data-countdown="${escapeHtml(cdTarget)}">
            <div class="cd-box"><b data-cd="d">–</b><span>dias</span></div>
            <div class="cd-box"><b data-cd="h">–</b><span>horas</span></div>
            <div class="cd-box"><b data-cd="m">–</b><span>min</span></div>
            <div class="cd-box"><b data-cd="s">–</b><span>seg</span></div>
          </div>` : ""}
        <div class="news-detail-body">${blocks(ev.content).map(blockHTML).join("")}</div>
        <div id="pollWrap"></div>`;
      applySectionStyle($("#evento"), ev);
      tickCountdown();
      setInterval(tickCountdown, 1000);
      iniciarVotacao(ev);
    } catch (e) {
      if (el) el.innerHTML = `<h2>Evento não encontrado</h2><p>Esse evento não existe ou foi removido.</p>`;
    }
  })();
})();

/* Tempo real: editou no painel -> esta página recarrega sozinha em
   até 5s (só quando o conteúdo dela muda de verdade). */
(function () {
  var slug = decodeURIComponent(location.pathname.split("/").filter(Boolean).pop() || "");
  if (!slug) return;
  var url = "https://sporhpuwzllpdwtrashb.supabase.co/rest/v1/events?select=*&slug=eq." + encodeURIComponent(slug);
  var key = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
  var last = null;
  function conferir() {
    fetch(url, { headers: { apikey: key, Authorization: "Bearer " + key }, cache: "no-store" })
      .then(function (r) { return r.ok ? r.text() : null; })
      .then(function (txt) {
        if (txt == null) return;
        if (last !== null && txt !== last) { location.reload(); return; }
        last = txt;
      }).catch(function () {});
  }
  conferir();
  setInterval(function () { if (!document.hidden) conferir(); }, 5000);
  try { new BroadcastChannel("aol-site").onmessage = conferir; } catch (e) {}
})();
