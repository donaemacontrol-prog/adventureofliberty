/* Admin CONQUISTAS — página separada (/admin/conquistas), no padrão de
   /admin/personagem: reaproveita a sessão do painel (localStorage
   "aol-admin-session") e fala com api/conquistas.js, que confere a
   permissão (admin total ou escopo "conta") e grava com service_role
   em character_profiles + character_achievements. Nada é gravado
   pelo navegador direto no banco.
   Fluxo: digitar usuário/personagem -> busca o estado atual (botão
   ou sozinho ao parar de digitar) -> clicar nas 17 conquistas para
   selecionar -> Enviar habilita em tempo real (Revogar remove).
   Catálogo: as mesmas 17 de js/gerenciar-conquistas.js. */
(function () {
  "use strict";
  var SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
  var SUPABASE_ANON_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
  var SESSION_KEY = "aol-admin-session";
  var CATALOGO = {
    "Lendários e Testers": [
      ["alpha", "ALPHA Tester", "Jogue durante a fase Alpha do AOL."],
      ["tester", "Tester", "Ajude a equipe a testar o jogo."],
      ["tiger", "Tiger", "Um emblema lendário e raro."],
      ["apoiador", "Apoiador", "Apoie o desenvolvimento do jogo."]],
    "Monstros e Caçadas": [
      ["redfungos", "Matador de Redfungos", "Derrote 100 Red Fungos."],
      ["mogrown", "Amigo do Mogrown", "Termine a história do Mogrown."],
      ["raid_aranha", "Raid Aranha", "Vença a Raid do Ninho da Aranha."],
      ["hard_drop", "Hard Drop", "Consiga um drop raro de chefe."]],
    "PTR / Servidor de Testes": [
      ["ptr_friend", "PTR Friend", "Participe do servidor de testes (PTR)."],
      ["ptr_classes", "PTR Classes", "Teste as classes no PTR."],
      ["ptr_habilidades", "PTR Habilidades", "Teste as habilidades no PTR."],
      ["ptr_lag", "PTR Lag", "Ajude a encontrar travamentos no PTR."],
      ["ptr_mount", "PTR Mount", "Teste as montarias no PTR."]],
    "Comunidade e PvP": [
      ["curtidas_100", "100 Curtidas", "Receba 100 curtidas no seu perfil."],
      ["curtidas_1000", "1000 Curtidas", "Receba 1000 curtidas no seu perfil."],
      ["arte_1", "Concurso Arte 1º", "Fique em 1º lugar no concurso de arte."],
      ["pvp", "Aprendiz de PVP", "Vença um duelo contra outro jogador."]]
  };
  var TODAS = Object.values(CATALOGO).flat(); /* 17 */
  var $ = function (id) { return document.getElementById(id); };
  var state = {
    session: null, login: "", busy: false,
    nome: "",        /* nome já buscado (estado na tela é dele) */
    unlocked: {},    /* id -> unlocked_at (só as habilitadas) */
    selected: {},    /* id -> true */
    seq: 0,          /* descarta resposta de busca antiga */
  };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function msg(text, kind) {
    var m = $("acqMsg");
    m.textContent = text || "";
    m.className = "atk-msg acq-msg" + (kind ? " " + kind : "");
  }
  function dataBR(iso) {
    var d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleDateString("pt-BR");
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
  async function api(path, opts) {
    opts = opts || {};
    var token = await validToken();
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 20000);
    try {
      var res = await fetch(path, {
        method: opts.method || "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: opts.body ? JSON.stringify(opts.body) : null,
        signal: ctrl.signal,
      });
      var data = await res.json().catch(function () { return null; });
      if (!res.ok || !data || data.ok !== true) {
        var err = new Error((data && (data.message || data.error)) || ("HTTP " + res.status));
        err.status = res.status;
        err.code = data && data.error;
        throw err;
      }
      return data;
    } finally { clearTimeout(timer); }
  }

  /* ----- permissão (pré-checagem; a API confere de novo) ----- */
  async function checkPermission() {
    var token = await validToken();
    var res = await fetch(SUPABASE_URL + "/auth/v1/user", {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + token },
    });
    if (!res.ok) { var e = new Error("sessão vencida"); e.status = 401; throw e; }
    var user = await res.json();
    state.login = String((user && user.email) || "").split("@")[0];
    var role = "";
    try {
      var rowsRes = await fetch(
        SUPABASE_URL + "/rest/v1/admin_permissions?select=role&user_id=eq." + encodeURIComponent(user.id),
        { headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + token } });
      var rows = rowsRes.ok ? await rowsRes.json() : [];
      role = (rows && rows[0] && rows[0].role) || "";
    } catch (e) { /* sem a tabela/política: cai no user_metadata, igual ao painel */ }
    if (role === "admin" || role === "mod:*") return true;
    if (role.indexOf("mod:") === 0) {
      return role.slice(4).split(",").map(function (s) { return s.trim(); }).includes("conta");
    }
    var perms = user && user.user_metadata && user.user_metadata.permissions;
    return Array.isArray(perms) && (perms.includes("*") || perms.includes("conta"));
  }

  function showLogin(text) {
    $("acqLogin").hidden = false;
    $("acqApp").hidden = true;
    $("acqUser").hidden = true;
    $("acqLogout").hidden = true;
    if (text) $("acqLoginMsg").textContent = text;
  }
  function showApp() {
    $("acqLogin").hidden = true;
    $("acqApp").hidden = false;
    $("acqUser").hidden = !state.login;
    $("acqUser").textContent = state.login || "";
    $("acqLogout").hidden = false;
  }

  /* ----- cards clicáveis das 17 conquistas ----- */
  function card(item) {
    var id = item[0], name = item[1], how = item[2];
    var box = el("button", "acq-card locked");
    box.type = "button";
    box.dataset.acqId = id;
    box.setAttribute("aria-pressed", "false");
    box.setAttribute("aria-label", "Selecionar conquista " + name);
    var head = el("span", "acq-card-head");
    var img = el("img", "acq-emblema");
    img.src = "/assets/emblemas/" + id + ".webp";
    img.alt = "";
    img.width = 286; img.height = 258; img.loading = "lazy";
    img.addEventListener("error", function () {
      var fb = el("span", "acq-emblema-fallback", "◆");
      fb.setAttribute("aria-hidden", "true");
      img.replaceWith(fb);
    });
    var titles = el("span");
    titles.append(el("strong", "", name), el("small", "", how), el("code", "", id));
    head.append(img, titles);
    box.append(head, el("span", "acq-estado", "Ainda não conquistado"));
    box.addEventListener("click", function () {
      if (state.selected[id]) delete state.selected[id];
      else state.selected[id] = true;
      refresh();
    });
    return box;
  }
  function renderCards() {
    var wrap = $("acqGroups");
    wrap.replaceChildren();
    Object.keys(CATALOGO).forEach(function (section) {
      wrap.append(el("h2", "acq-group-title", section));
      var grid = el("div", "acq-grid");
      CATALOGO[section].forEach(function (item) { grid.append(card(item)); });
      wrap.append(grid);
    });
    refresh();
  }
  function selecionadas() { return Object.keys(state.selected); }
  function refresh() {
    var ganhos = 0;
    TODAS.forEach(function (item) {
      var id = item[0];
      var box = document.querySelector('[data-acq-id="' + id + '"]');
      if (!box) return;
      var unlocked = Object.prototype.hasOwnProperty.call(state.unlocked, id);
      if (unlocked) ganhos++;
      var selected = !!state.selected[id];
      box.classList.toggle("unlocked", unlocked);
      box.classList.toggle("locked", !unlocked);
      box.classList.toggle("selected", selected);
      box.setAttribute("aria-pressed", selected ? "true" : "false");
      var estado = box.querySelector(".acq-estado");
      estado.textContent = selected
        ? (unlocked ? "Selecionada para revogar" : "Selecionada para enviar")
        : unlocked
          ? "Já habilitada" + (state.unlocked[id] ? " em " + dataBR(state.unlocked[id]) : "")
          : "Ainda não conquistado";
    });
    var sel = selecionadas();
    var paraEnviar = sel.filter(function (id) { return !Object.prototype.hasOwnProperty.call(state.unlocked, id); });
    var paraRevogar = sel.filter(function (id) { return Object.prototype.hasOwnProperty.call(state.unlocked, id); });
    var nomeOk = !!state.nome && $("acqNome").value.trim().toLowerCase() === state.nome.toLowerCase();
    var text = state.nome
      ? state.nome + ": " + ganhos + " de " + TODAS.length + " conquistas habilitadas" +
        (sel.length ? " · " + sel.length + " selecionada(s)" : "")
      : "Nenhum personagem buscado ainda.";
    $("acqCount").textContent = text;
    $("acqCountBottom").textContent = text;
    [$("acqEnviar"), $("acqEnviarBottom")].forEach(function (b) {
      b.disabled = state.busy || !nomeOk || !paraEnviar.length;
      b.textContent = paraEnviar.length ? "Enviar (" + paraEnviar.length + ")" : "Enviar";
    });
    [$("acqRevogar"), $("acqRevogarBottom")].forEach(function (b) {
      b.disabled = state.busy || !nomeOk || !paraRevogar.length;
      b.textContent = paraRevogar.length ? "Revogar selecionadas (" + paraRevogar.length + ")" : "Revogar selecionadas";
    });
    $("acqLimpar").disabled = state.busy || !sel.length;
    $("acqBuscar").disabled = state.busy;
  }
  function aplicarEstado(data) {
    state.nome = data.nome || state.nome;
    state.unlocked = {};
    (data.conquistas || []).forEach(function (c) {
      if (c && c.unlocked) state.unlocked[c.id] = c.unlocked_at || null;
    });
    refresh();
  }

  /* ----- buscar estado atual ----- */
  async function buscar() {
    var nome = $("acqNome").value.trim().replace(/\s+/g, " ");
    if (!nome) { msg("Digite o nome do usuário/personagem para buscar.", "erro"); return; }
    var seq = ++state.seq;
    state.busy = true; refresh();
    msg("Buscando as conquistas de " + nome + "…");
    try {
      var data = await api("/api/conquistas?nome=" + encodeURIComponent(nome));
      if (seq !== state.seq) return;
      state.selected = {};
      aplicarEstado(data);
      var detalhe = (data.classe ? " · " + data.classe : "") +
        (data.level ? " · Level " + data.level : "");
      msg(data.equipe
        ? data.nome + " é da Equipe AOL (selo Equipe AOL) e já tem perfil público na Página do Personagem: " +
          data.total + " de " + TODAS.length + " conquistas habilitadas. Clique nas que quer enviar."
        : data.existe
          ? "Estado atual de " + data.nome + detalhe + ": " + data.total + " de " + TODAS.length +
            " conquistas habilitadas" +
            (data.fonte === "servidor" ? " (sincronizado em tempo real do servidor do jogo)" : "") +
            (data.privado_jogo ? " — perfil bloqueado no jogo (privado)" : "") +
            ". Clique nas que quer enviar."
          : data.nome + " ainda não tem perfil público nem conquistas: selecionar e enviar cria o perfil e habilita na hora.", "ok");
    } catch (e) {
      if (seq !== state.seq) return;
      if (e.status === 401) { showLogin("Sessão vencida ou acesso sem permissão de Conta. Entre de novo."); return; }
      msg("Não foi possível buscar agora: " + e.message, "erro");
    } finally {
      if (seq === state.seq) { state.busy = false; refresh(); }
    }
  }

  /* ----- enviar / revogar ----- */
  async function aplicar(acao) {
    if (state.busy || !state.nome) return;
    var ids = selecionadas().filter(function (id) {
      var unlocked = Object.prototype.hasOwnProperty.call(state.unlocked, id);
      return acao === "revogar" ? unlocked : !unlocked;
    });
    if (!ids.length) return;
    if (acao === "revogar" &&
        !window.confirm("Revogar " + ids.length + " conquista(s) de " + state.nome + "? Ela(s) some(m) do Gerenciar Conta e da Página do Personagem.")) return;
    state.busy = true; refresh();
    msg(acao === "revogar" ? "Revogando…" : "Enviando conquistas para " + state.nome + "…");
    try {
      var data = await api("/api/conquistas", {
        method: "POST",
        body: { nome: state.nome, conquistas: ids, acao: acao },
      });
      state.selected = {};
      aplicarEstado(data);
      /* Avisa outras abas do site abertas neste navegador (o Gerenciar
         também confere sozinho por polling/foco). */
      try { new BroadcastChannel("aol-site").postMessage({ type: "aol-conquistas", nome: data.nome, at: Date.now() }); } catch (e) {}
      try { localStorage.setItem("aol-conquistas-updated", JSON.stringify({ nome: data.nome, at: Date.now() })); } catch (e) {}
      msg(acao === "revogar"
        ? "Revogado: " + data.nome + " agora tem " + data.total + " de " + TODAS.length + " conquistas."
        : "Enviado! " + data.nome + " agora tem " + data.total + " de " + TODAS.length +
          " conquistas — já aparece no Gerenciar Conta e na Página do Personagem.", "ok");
    } catch (e) {
      if (e.status === 401) { showLogin("Sessão vencida ou acesso sem permissão de Conta. Entre de novo."); return; }
      msg("Não foi possível " + (acao === "revogar" ? "revogar" : "enviar") + " agora: " + e.message, "erro");
    } finally { state.busy = false; refresh(); }
  }

  /* ----- eventos ----- */
  var debounce = null, debounceSug = null, seqSug = 0;
  async function sugerir(termo) {
    var seq = ++seqSug;
    try {
      var data = await api("/api/conquistas?busca=" + encodeURIComponent(termo));
      if (seq !== seqSug) return;
      var lista = $("acqSugestoes");
      if (!lista) return;
      lista.replaceChildren();
      (data.usuarios || []).forEach(function (u) {
        var o = document.createElement("option");
        o.value = u.nome;
        o.label = u.nome + (u.privado ? " (privado)" : "") +
          (u.fonte === "servidor" ? " · servidor do jogo" : u.fonte === "equipe" ? " · Equipe AOL" : "");
        lista.append(o);
      });
    } catch (e) { /* sugestão é ajuda; a busca pelo nome continua valendo */ }
  }
  $("acqNome").addEventListener("input", function () {
    refresh(); /* Enviar desliga na hora se o nome mudou do buscado */
    clearTimeout(debounce);
    clearTimeout(debounceSug);
    var nome = $("acqNome").value.trim();
    if (nome.length >= 2) debounceSug = setTimeout(function () { sugerir(nome); }, 250);
    if (nome.length >= 2 && nome.toLowerCase() !== state.nome.toLowerCase()) {
      debounce = setTimeout(buscar, 700);
    }
  });
  $("acqSearchForm").addEventListener("submit", function (e) {
    e.preventDefault();
    clearTimeout(debounce);
    buscar();
  });
  $("acqEnviar").addEventListener("click", function () { aplicar("habilitar"); });
  $("acqEnviarBottom").addEventListener("click", function () { aplicar("habilitar"); });
  $("acqRevogar").addEventListener("click", function () { aplicar("revogar"); });
  $("acqRevogarBottom").addEventListener("click", function () { aplicar("revogar"); });
  $("acqLimpar").addEventListener("click", function () { state.selected = {}; refresh(); });

  $("acqLoginForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var form = e.target, loginMsg = $("acqLoginMsg");
    var login = form.elements.login.value.trim().toLowerCase();
    var senha = form.elements.senha.value;
    if (!login || !senha) { loginMsg.textContent = "Digite login e senha."; return; }
    loginMsg.textContent = "Entrando…";
    var res = await fetch(SUPABASE_URL + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email: login + "@admin.aol", password: senha }),
    });
    form.elements.senha.value = "";
    if (!res.ok) { loginMsg.textContent = "Login ou senha inválidos."; return; }
    saveSession(await res.json());
    loginMsg.textContent = "";
    try { await enter(); }
    catch (err) { showLogin("Não foi possível carregar agora: " + err.message); }
  });
  $("acqLogout").addEventListener("click", function () {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
    state.session = null;
    showLogin("");
  });

  async function enter() {
    if (!(await checkPermission())) {
      showLogin("Este acesso não tem permissão de Conta para habilitar conquistas.");
      return false;
    }
    showApp();
    renderCards();
    $("acqNome").focus();
    return true;
  }

  state.session = loadSession();
  if (state.session) {
    enter().catch(function (err) {
      showLogin(err.status === 401
        ? "Sessão vencida. Entre de novo."
        : "Não foi possível carregar agora: " + err.message);
    });
  } else showLogin("");
})();
