/* Admin TICKETS — página separada e exclusiva (/admin/tickets).
   NÃO altera js/admin.js: reaproveita só a sessão do painel
   (localStorage "aol-admin-session", login + "@admin.aol") e fala com
   /api/tickets, que confere no servidor o token e o escopo "suporte"
   (ou admin total) em admin_permissions.
   Conversa igual à do jogador: jogador à esquerda; equipe à direita,
   foto de quem respondeu à esquerda da bolha, tag ADMIN; classificação
   abaixo da conversa. Responder também envia e-mail ao jogador. */
(function () {
  "use strict";
  var SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
  var SUPABASE_ANON_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
  var SESSION_KEY = "aol-admin-session";
  var STATUS = { aberto: "Aberto", aguardando_resposta: "Aguardando Resposta", resolvido: "Resolvido" };
  var $ = function (id) { return document.getElementById(id); };
  var state = { session: null, tickets: [], filter: "", openId: null, current: null, files: [], busy: false };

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

  /* ----- sessão do painel (mesmo formato do admin.js) ----- */
  function loadSession() {
    try {
      var s = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
      return s && s.access_token ? s : null;
    } catch (e) { return null; }
  }
  function saveSession(data) {
    state.session = {
      access_token: data.access_token,
      refresh_token: data.refresh_token || "",
      expires_at: Date.now() + (data.expires_in ? data.expires_in * 1000 : 3600 * 1000),
      user: data.user || null,
    };
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(state.session)); } catch (e) {}
  }
  async function validToken() {
    if (!state.session) return "";
    if (state.session.expires_at && Date.now() > state.session.expires_at - 60000 && state.session.refresh_token) {
      var res = await fetch(SUPABASE_URL + "/auth/v1/token?grant_type=refresh_token", {
        method: "POST",
        headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: state.session.refresh_token }),
      });
      if (res.ok) saveSession(await res.json());
    }
    return state.session ? state.session.access_token : "";
  }
  async function api(payload) {
    var token = await validToken();
    var res = await fetch("/api/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify(payload),
    });
    var data = await res.json().catch(function () { return {}; });
    return { status: res.status, data: data };
  }
  function showLogin(msg) {
    $("atkLogin").hidden = false;
    $("atkApp").hidden = true;
    $("atkUser").hidden = true;
    $("atkLogout").hidden = true;
    if (msg) $("atkLoginMsg").textContent = msg;
  }
  function showApp(login) {
    $("atkLogin").hidden = true;
    $("atkApp").hidden = false;
    $("atkUser").hidden = !login;
    $("atkUser").textContent = login || "";
    $("atkLogout").hidden = false;
  }

  /* ----- lista ----- */
  function renderList() {
    document.querySelectorAll("[data-atk-filter]").forEach(function (b) {
      b.classList.toggle("active", b.dataset.atkFilter === state.filter);
    });
    var ul = $("atkList");
    ul.replaceChildren.apply(ul, state.tickets.map(function (t) {
      var li = el("li", "atk-item" + (t.unread ? " unread" : "") + (t.id === state.openId ? " open" : ""));
      var btn = el("button", "atk-open");
      btn.type = "button";
      btn.append(el("strong", "", t.title || t.topic || "Ticket"));
      if (t.unread) btn.append(el("span", "atk-new", "Resposta nova"));
      btn.append(el("small", "", "#" + t.protocol + " · " + (t.gameName || t.name || "") + " · " + t.email + " · " + when(t.lastMessageAt)));
      btn.append(el("span", "atk-pill st-" + t.status, STATUS[t.status] || t.status));
      btn.addEventListener("click", function () { openTicket(t.id); });
      li.append(btn);
      return li;
    }));
    $("atkEmpty").hidden = !!state.tickets.length;
  }
  async function loadList(silent) {
    var r = await api({ action: "admin-list", status: state.filter, q: $("atkSearch").value.trim() });
    if (r.status === 401) { showLogin("Sessão vencida ou acesso sem permissão de Suporte. Entre de novo."); return false; }
    if (!r.data.ok) {
      if (!silent) $("atkMsg").textContent = r.status === 503
        ? "Os tickets ainda não foram ativados no servidor (tabela/variáveis). Veja supabase-setup-tickets.sql."
        : "Não foi possível carregar os tickets agora.";
      return false;
    }
    state.tickets = r.data.tickets || [];
    showApp(r.data.admin && r.data.admin.login);
    $("atkMsg").textContent = state.tickets.length + " ticket(s)" + (r.data.unread ? " · " + r.data.unread + " com resposta nova" : "");
    renderList();
    return true;
  }

  /* ----- conversa ----- */
  function mediaNode(m) {
    var wrap = el("div", "atk-media");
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
    var link = el("a", "atk-media-name", m.name || "arquivo");
    if (m.url) { link.href = m.url; link.target = "_blank"; link.rel = "noopener"; }
    wrap.append(link);
    return wrap;
  }
  function messageNode(m) {
    if (m.kind === "system") return el("p", "atk-system", m.body);
    var admin = m.kind === "admin";
    var row = el("div", "atk-msg-row " + (admin ? "from-admin" : "from-user"));
    var avatar = el("span", "atk-avatar");
    if (m.photo) {
      var img = document.createElement("img");
      img.src = m.photo; img.alt = ""; img.loading = "lazy";
      img.addEventListener("error", function () { avatar.textContent = initials(m.name); });
      avatar.append(img);
    } else avatar.textContent = initials(m.name);
    var bubble = el("div", "atk-bubble");
    var head = el("p", "atk-head");
    head.append(el("strong", "", m.name || (admin ? "Equipe AOL" : "Jogador")));
    if (admin) head.append(el("span", "atk-tag", "ADMIN"));
    head.append(el("small", "", when(m.createdAt)));
    bubble.append(head);
    if (m.body) bubble.append(el("p", "atk-body", m.body));
    (m.media || []).forEach(function (md) { bubble.append(mediaNode(md)); });
    row.append(avatar, bubble); /* foto à esquerda; admin à direita */
    return row;
  }
  var FIELD_LABELS = { nome: "Nome", email: "E-mail", nome_jogo: "Nome no jogo", titulo: "Título", discord: "Discord", telefone: "Telefone" };
  async function openTicket(id) {
    var r = await api({ action: "admin-get", id: id });
    if (r.status === 401) { showLogin("Sessão vencida ou acesso sem permissão de Suporte."); return; }
    if (!r.data.ok) { $("atkMsg").textContent = "Não foi possível abrir este ticket agora."; return; }
    state.openId = id;
    state.current = r.data.ticket;
    var t = state.current;
    var known = state.tickets.find(function (x) { return x.id === id; });
    if (known) known.unread = false;
    $("atkConversa").hidden = false;
    $("atkTitulo").textContent = t.title || t.topic || "Ticket";
    $("atkMeta").textContent = "#" + t.protocol + " · " + (t.type || "") + (t.topic ? " → " + t.topic : "") +
      " · " + (t.gameName || t.name || "") + " <" + t.email + "> · aberto em " + when(t.createdAt);
    var dl = $("atkFields");
    var fields = t.fields || {};
    dl.replaceChildren.apply(dl, Object.keys(FIELD_LABELS)
      .filter(function (k) { return fields[k]; })
      .flatMap(function (k) { return [el("dt", "", FIELD_LABELS[k]), el("dd", "", String(fields[k]))]; }));
    var thread = $("atkThread");
    thread.replaceChildren.apply(thread, (r.data.messages || []).map(messageNode));
    /* classificação abaixo da conversa */
    var st = $("atkStatus");
    st.replaceChildren(el("span", "", "Classificação: "), el("span", "atk-pill st-" + t.status, STATUS[t.status] || t.status));
    $("atkStatusSelect").value = t.status;
    var closed = t.status === "resolvido";
    $("atkReplyForm").hidden = closed;
    $("atkFechado").hidden = !closed;
    $("atkClose").hidden = closed;
    $("atkReopen").hidden = !closed;
    state.files = []; renderFiles();
    renderList();
  }

  /* ----- responder / classificar / fechar ----- */
  function renderFiles() {
    var ul = $("atkMediaList");
    ul.replaceChildren.apply(ul, state.files.map(function (f, i) {
      var li = el("li", "", f.name + " (" + (f.size / 1024 / 1024).toFixed(2) + " MB) ");
      var rm = el("button", "atk-mini", "Remover");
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
      action: "admin-sign-upload",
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
  async function setStatus(status) {
    if (!state.openId) return;
    var r = await api({ action: "admin-status", id: state.openId, status: status });
    if (!r.data.ok) { $("atkMsg").textContent = "Não foi possível classificar agora."; return; }
    $("atkMsg").textContent = "Ticket classificado como " + (STATUS[status] || status) +
      (r.data.emailSent ? " — jogador avisado por e-mail." : ".");
    await loadList(true);
    await openTicket(state.openId);
  }

  $("atkLoginForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var form = e.target, msg = $("atkLoginMsg");
    var login = form.elements.login.value.trim().toLowerCase();
    var senha = form.elements.senha.value;
    if (!login || !senha) { msg.textContent = "Digite login e senha."; return; }
    msg.textContent = "Entrando…";
    var res = await fetch(SUPABASE_URL + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email: login + "@admin.aol", password: senha }),
    });
    form.elements.senha.value = "";
    if (!res.ok) { msg.textContent = "Login ou senha inválidos."; return; }
    saveSession(await res.json());
    msg.textContent = "";
    if (!(await loadList())) showLogin("Este acesso não tem permissão de Suporte para ver tickets.");
  });
  $("atkLogout").addEventListener("click", function () {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
    state.session = null;
    showLogin("");
  });
  document.querySelectorAll("[data-atk-filter]").forEach(function (b) {
    b.addEventListener("click", function () { state.filter = b.dataset.atkFilter; loadList(); });
  });
  var searchTimer = null;
  $("atkSearch").addEventListener("input", function () {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () { loadList(true); }, 350);
  });
  $("atkRefresh").addEventListener("click", function () { loadList(); if (state.openId) openTicket(state.openId); });
  $("atkClassify").addEventListener("click", function () { setStatus($("atkStatusSelect").value); });
  $("atkClose").addEventListener("click", function () { setStatus("resolvido"); });
  $("atkReopen").addEventListener("click", function () { setStatus("aberto"); });
  $("atkMedia").addEventListener("change", function (e) {
    var merged = state.files.concat(Array.prototype.slice.call(e.target.files));
    e.target.value = "";
    if (!validFiles(merged)) {
      $("atkReplyMsg").textContent = "Confira as mídias: até 5 arquivos, imagens comuns ou vídeo MP4, até 50 MB cada.";
      return;
    }
    state.files = merged; renderFiles();
  });
  $("atkReplyForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    if (state.busy || !state.openId) return;
    var form = e.target, msg = $("atkReplyMsg");
    var body = form.elements.resposta.value.trim();
    if (!body && !state.files.length) { msg.textContent = "Escreva a resposta ou adicione uma mídia."; return; }
    state.busy = true;
    var btn = form.querySelector("[type=submit]");
    btn.disabled = true; msg.textContent = "Enviando…";
    try {
      var media = await uploadFiles();
      var r = await api({
        action: "admin-reply", id: state.openId, body: body, media: media,
        status: $("atkResolveAfter").checked ? "resolvido" : "aguardando_resposta",
      });
      if (r.status === 409) { msg.textContent = "Ticket resolvido e fechado: reabra antes de responder."; await openTicket(state.openId); return; }
      if (!r.data.ok) { msg.textContent = "Não foi possível responder agora."; return; }
      form.reset(); state.files = []; renderFiles();
      msg.textContent = r.data.emailSent
        ? "Resposta enviada — jogador avisado por e-mail."
        : "Resposta salva na conversa (e-mail ao jogador não saiu agora).";
      await loadList(true);
      await openTicket(state.openId);
    } catch (err) {
      msg.textContent = "Não foi possível enviar as mídias agora. Tente de novo.";
    } finally { state.busy = false; btn.disabled = false; }
  });

  setInterval(function () { if (state.session && !document.hidden && !$("atkApp").hidden) loadList(true); }, 60000);
  state.session = loadSession();
  if (state.session) loadList();
  else showLogin("");
})();
