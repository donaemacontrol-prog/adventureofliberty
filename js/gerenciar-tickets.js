/* Aba TICKETS do Gerenciar Conta — camada isolada.
   NÃO altera js/gerenciar.js nem js/conta.js (conexão do amigo intocada):
   a troca de abas continua sendo a do gerenciar.js (ele liga todos os
   .ger-tab/.ger-panel da página); aqui só cuidamos do conteúdo da aba.
   Fala só com /api/tickets. Identidade: código de 6 números no e-mail
   (a sessão do jogo é cookie HttpOnly de outro domínio e não chega na
   função serverless — ver api/tickets.js). Token fica em sessionStorage.
   Conversa: jogador à esquerda; equipe à direita, foto de quem respondeu
   à esquerda da bolha, tag ADMIN; classificação abaixo da conversa. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var panel = document.querySelector('[data-panel="tickets"]');
  if (!panel) return;
  var TOKEN_KEY = "aol-tickets-token";
  var state = { token: "", email: "", tickets: [], filter: "todos", openId: null, files: [], busy: false };
  try {
    var saved = JSON.parse(sessionStorage.getItem(TOKEN_KEY) || "null");
    if (saved && saved.token) { state.token = saved.token; state.email = saved.email || ""; }
  } catch (e) { /* sem sessionStorage: pede o código de novo */ }

  var STATUS = { aberto: "Aberto", aguardando_resposta: "Aguardando Resposta", resolvido: "Resolvido" };
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function when(iso) {
    var d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
  }
  function initials(name) {
    var parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
    return ((parts[0] || "?")[0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
  }
  async function api(payload) {
    var res = await fetch("/api/tickets", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    var data = await res.json().catch(function () { return {}; });
    return { status: res.status, data: data };
  }
  function saveToken() {
    try { sessionStorage.setItem(TOKEN_KEY, JSON.stringify({ token: state.token, email: state.email })); } catch (e) {}
  }
  function dropToken() {
    state.token = ""; state.tickets = []; state.openId = null;
    try { sessionStorage.removeItem(TOKEN_KEY); } catch (e) {}
    render();
  }
  function badge() {
    var n = state.tickets.filter(function (t) { return t.unread; }).length;
    var b = $("gerTicketsBadge");
    if (b) { b.hidden = !n; b.textContent = n ? String(n) : ""; }
  }

  /* e-mail da conta já mostrado na página (preenche, sem confiar nele:
     quem prova a posse é o código enviado para esse e-mail) */
  function prefillEmail() {
    var input = $("gerTicketsCodeForm").elements.email;
    if (input.value) return;
    if (state.email) { input.value = state.email; return; }
    var shown = document.querySelector('[data-v="email"]');
    var v = shown ? shown.textContent.trim() : "";
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) input.value = v;
  }

  function render() {
    var verified = !!state.token;
    $("gerTicketsVerify").hidden = verified;
    $("gerTicketsMain").hidden = !verified;
    if (!verified) { prefillEmail(); badge(); return; }
    var list = state.tickets.filter(function (t) {
      if (state.filter === "abertos") return t.status !== "resolvido";
      if (state.filter === "resolvidos") return t.status === "resolvido";
      return true;
    });
    panel.querySelectorAll("[data-ticket-filter]").forEach(function (b) {
      b.classList.toggle("active", b.dataset.ticketFilter === state.filter);
    });
    var ul = $("gerTicketsList");
    ul.replaceChildren.apply(ul, list.map(function (t) {
      var li = el("li", "ger-ticket-item" + (t.unread ? " unread" : "") + (t.id === state.openId ? " open" : ""));
      var btn = el("button", "ger-ticket-open");
      btn.type = "button";
      btn.append(el("strong", "", t.title || t.topic || "Ticket"));
      if (t.unread) btn.append(el("span", "ger-ticket-new", "Resposta nova"));
      btn.append(el("small", "", "#" + t.protocol + " · " + (t.type || "") + (t.topic ? " → " + t.topic : "") + " · " + when(t.lastMessageAt)));
      btn.append(el("span", "ger-ticket-pill st-" + t.status, STATUS[t.status] || t.status));
      btn.addEventListener("click", function () { openTicket(t.id); });
      li.append(btn);
      return li;
    }));
    $("gerTicketsEmpty").hidden = !!list.length;
    badge();
  }

  async function loadList(silent) {
    if (!state.token) { render(); return; }
    var r = await api({ action: "list", token: state.token });
    if (r.status === 401) { dropToken(); return; }
    if (!r.data.ok) {
      if (!silent) $("gerTicketsMsg").textContent = r.status === 503
        ? "Os tickets ainda não foram ativados no servidor. Tente de novo mais tarde."
        : "Não foi possível carregar seus tickets agora.";
      render(); return;
    }
    state.tickets = r.data.tickets || [];
    state.email = r.data.email || state.email;
    $("gerTicketsMsg").textContent = "";
    render();
  }

  function mediaNode(m) {
    var wrap = el("div", "ger-ticket-media");
    var isVideo = /mp4$/i.test(m.name || "") || m.type === "video/mp4";
    if (m.url && isVideo) {
      var v = document.createElement("video");
      v.controls = true; v.preload = "metadata"; v.src = m.url;
      wrap.append(v);
    } else if (m.url) {
      var img = document.createElement("img");
      img.src = m.url; img.alt = m.name || "Mídia do ticket"; img.loading = "lazy";
      var a = document.createElement("a");
      a.href = m.url; a.target = "_blank"; a.rel = "noopener"; a.append(img);
      wrap.append(a);
    }
    var link = el("a", "ger-ticket-media-name", m.name || "arquivo");
    if (m.url) { link.href = m.url; link.target = "_blank"; link.rel = "noopener"; }
    wrap.append(link);
    return wrap;
  }
  function messageNode(m) {
    if (m.kind === "system") return el("p", "ger-ticket-system", m.body);
    var admin = m.kind === "admin";
    var row = el("div", "ger-ticket-msg " + (admin ? "from-admin" : "from-user"));
    var avatar = el("span", "ger-ticket-avatar");
    if (m.photo) {
      var img = document.createElement("img");
      img.src = m.photo; img.alt = ""; img.loading = "lazy";
      img.addEventListener("error", function () { avatar.textContent = initials(m.name); });
      avatar.append(img);
    } else avatar.textContent = initials(m.name);
    var bubble = el("div", "ger-ticket-bubble");
    var head = el("p", "ger-ticket-head");
    head.append(el("strong", "", m.name || (admin ? "Equipe AOL" : "Você")));
    if (admin) head.append(el("span", "ger-ticket-tag", "ADMIN"));
    head.append(el("small", "", when(m.createdAt)));
    bubble.append(head);
    if (m.body) bubble.append(el("p", "ger-ticket-body", m.body));
    (m.media || []).forEach(function (md) { bubble.append(mediaNode(md)); });
    row.append(avatar, bubble); /* foto à esquerda; admin à direita */
    return row;
  }

  async function openTicket(id) {
    var r = await api({ action: "get", token: state.token, id: id });
    if (r.status === 401) { dropToken(); return; }
    if (!r.data.ok) { $("gerTicketsMsg").textContent = "Não foi possível abrir este ticket agora."; return; }
    state.openId = id;
    var t = r.data.ticket;
    var known = state.tickets.find(function (x) { return x.id === id; });
    if (known) known.unread = false;
    $("gerTicketConversa").hidden = false;
    $("gerTicketTitulo").textContent = t.title || t.topic || "Ticket";
    $("gerTicketMeta").textContent = "#" + t.protocol + " · " + (t.type || "") + (t.topic ? " → " + t.topic : "") + " · aberto em " + when(t.createdAt);
    var thread = $("gerTicketThread");
    thread.replaceChildren.apply(thread, (r.data.messages || []).map(messageNode));
    /* classificação abaixo da conversa */
    var st = $("gerTicketStatus");
    st.replaceChildren(el("span", "", "Classificação: "), el("span", "ger-ticket-pill st-" + t.status, STATUS[t.status] || t.status));
    var closed = t.status === "resolvido";
    $("gerTicketReplyForm").hidden = closed;
    $("gerTicketFechado").hidden = !closed;
    state.files = []; renderFiles();
    render();
    $("gerTicketConversa").scrollIntoView({ block: "start", behavior: "smooth" });
  }

  function renderFiles() {
    var ul = $("gerTicketMediaList");
    ul.replaceChildren.apply(ul, state.files.map(function (f, i) {
      var li = el("li", "", f.name + " (" + (f.size / 1024 / 1024).toFixed(2) + " MB) ");
      var rm = el("button", "ger-mini", "Remover");
      rm.type = "button";
      rm.addEventListener("click", function () { state.files.splice(i, 1); renderFiles(); });
      li.append(rm);
      return li;
    }));
  }
  var MEDIA_EXTS = ["jpg", "jpeg", "png", "gif", "webp", "bmp", "mp4"];
  function validFiles(files) {
    return files.length <= 5 && files.every(function (f) {
      var ext = (f.name.split(".").pop() || "").toLowerCase();
      return MEDIA_EXTS.includes(ext) && f.size > 0 && f.size <= 50 * 1024 * 1024;
    });
  }
  async function uploadFiles() {
    if (!state.files.length) return [];
    var sign = await api({
      action: "sign-upload", token: state.token,
      files: state.files.map(function (f) { return { name: f.name, type: f.type, size: f.size }; }),
    });
    if (!sign.data.ok) throw new Error("upload");
    var media = [];
    for (var i = 0; i < sign.data.uploads.length; i++) {
      var up = sign.data.uploads[i], file = state.files[i];
      var put = await fetch(up.uploadUrl, {
        method: "PUT", headers: { "Content-Type": file.type || "application/octet-stream", "x-upsert": "true" }, body: file,
      });
      if (!put.ok) throw new Error("upload");
      media.push({ name: file.name, type: file.type, size: file.size, path: up.path });
    }
    return media;
  }

  /* ----- eventos ----- */
  $("gerTicketsSendCode").addEventListener("click", async function () {
    var form = $("gerTicketsCodeForm"), msg = $("gerTicketsVerifyMsg");
    var email = form.elements.email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = "Digite o e-mail da conta."; return; }
    msg.textContent = "Enviando código…";
    var r = await api({ action: "request-code", email: email });
    msg.textContent = r.data.ok
      ? "Código enviado para " + email + ". Ele vale por 15 minutos — olhe também o spam."
      : r.status === 429 ? "Muitos pedidos de código. Espere um pouco e tente de novo."
      : r.status === 503 ? "Os tickets ainda não foram ativados no servidor."
      : "Não foi possível enviar o código agora.";
  });
  $("gerTicketsCodeForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var form = e.target, msg = $("gerTicketsVerifyMsg");
    var email = form.elements.email.value.trim();
    var code = form.elements.codigo.value.replace(/\D/g, "");
    if (code.length !== 6) { msg.textContent = "Digite o código de 6 números enviado ao seu e-mail."; return; }
    msg.textContent = "Conferindo…";
    var r = await api({ action: "verify-code", email: email, code: code });
    if (!r.data.ok) { msg.textContent = "Código inválido ou vencido. Peça um novo código."; return; }
    state.token = r.data.token; state.email = r.data.email || email;
    saveToken(); msg.textContent = "";
    await loadList();
  });
  panel.querySelectorAll("[data-ticket-filter]").forEach(function (b) {
    b.addEventListener("click", function () { state.filter = b.dataset.ticketFilter; render(); });
  });
  $("gerTicketsRefresh").addEventListener("click", function () { loadList(); if (state.openId) openTicket(state.openId); });
  $("gerTicketVoltar").addEventListener("click", function () {
    state.openId = null; $("gerTicketConversa").hidden = true; render();
  });
  $("gerTicketMedia").addEventListener("change", function (e) {
    var merged = state.files.concat(Array.prototype.slice.call(e.target.files));
    e.target.value = "";
    if (!validFiles(merged)) {
      $("gerTicketReplyMsg").textContent = "Confira as mídias: até 5 arquivos, imagens comuns ou vídeo MP4, até 50 MB cada.";
      return;
    }
    state.files = merged; renderFiles();
  });
  $("gerTicketReplyForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    if (state.busy || !state.openId) return;
    var form = e.target, msg = $("gerTicketReplyMsg");
    var body = form.elements.resposta.value.trim();
    if (!body && !state.files.length) { msg.textContent = "Escreva sua resposta ou adicione uma mídia."; return; }
    state.busy = true;
    var btn = form.querySelector("[type=submit]");
    btn.disabled = true; msg.textContent = "Enviando…";
    try {
      var media = await uploadFiles();
      var r = await api({ action: "reply", token: state.token, id: state.openId, body: body, media: media });
      if (r.status === 409) { msg.textContent = "Este ticket foi resolvido e fechado para novas mensagens."; await openTicket(state.openId); return; }
      if (r.status === 401) { dropToken(); return; }
      if (!r.data.ok) { msg.textContent = "Não foi possível enviar agora. Tente de novo."; return; }
      form.reset(); state.files = []; renderFiles(); msg.textContent = "";
      await loadList(true);
      await openTicket(state.openId);
    } catch (err) {
      msg.textContent = "Não foi possível enviar as mídias agora. Tente de novo.";
    } finally { state.busy = false; btn.disabled = false; }
  });

  /* aba aberta / link direto #tickets / resposta nova em segundo plano */
  var tabBtn = document.querySelector('[data-tab="tickets"]');
  if (tabBtn) tabBtn.addEventListener("click", function () { prefillEmail(); loadList(true); });
  if (location.hash === "#tickets" && tabBtn) {
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      var inside = document.querySelector('[data-show="dentro"]');
      if ((inside && !inside.hidden) || tries > 40) { clearInterval(timer); if (inside && !inside.hidden) tabBtn.click(); }
    }, 250);
  }
  setInterval(function () { if (state.token && !document.hidden) loadList(true); }, 60000);
  new MutationObserver(prefillEmail).observe(document.querySelector(".ger") || panel, { childList: true, subtree: true, characterData: true });
  render();
  if (state.token) loadList(true);
})();
