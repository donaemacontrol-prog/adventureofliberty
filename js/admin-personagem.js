/* Admin PÁGINA DO PERSONAGEM — página separada (/admin/personagem),
   no padrão de /admin/tickets: NÃO altera js/admin.js, reaproveita só
   a sessão do painel (localStorage "aol-admin-session", login +
   "@admin.aol") e fala direto com o Supabase do site (mesma URL/chave
   pública e mesmo upsert em site_content do saveSection do admin.js).
   Permissão: escopo "conta" ou admin total, conferido na própria linha
   de admin_permissions (igual ao discoverScope do painel; a RLS do
   banco continua sendo a trava de verdade na escrita).
   Grava site_content key='personagem', data={ achievement_links:
   { <id da conquista>: <url da Wiki> }, badges: { textos/liga-desliga/
   nomes extras dos selos Desenvolvedor/Apoiador do AOL } } — mesclando
   com o que já
   estiver na chave, para nunca apagar outra configuração da página.
   Catálogo: as mesmas 17 conquistas de js/gerenciar-conquistas.js. */
(function () {
  "use strict";
  var SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
  var SUPABASE_ANON_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
  var SESSION_KEY = "aol-admin-session";
  var WIKI_HOST = "wiki.adventureofliberty.com";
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
  var state = { session: null, login: "", existing: {}, busy: false };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function msg(text, kind) {
    var m = $("aprMsg");
    m.textContent = text || "";
    m.className = "atk-msg apr-msg" + (kind ? " " + kind : "");
  }

  /* ----- sessão do painel (mesmo formato do admin.js/admin-tickets.js) ----- */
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
  /* Mesmo cliente do painel: REST do Supabase com o token do admin. */
  async function sb(path, opts) {
    opts = opts || {};
    var token = await validToken();
    var headers = { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    if (opts.prefer) headers.Prefer = opts.prefer;
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 20000);
    try {
      var res = await fetch(SUPABASE_URL + path, {
        method: opts.method || "GET",
        headers: headers,
        body: opts.body ? JSON.stringify(opts.body) : null,
        signal: ctrl.signal,
      });
      var text = await res.text();
      var data = null;
      try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
      if (!res.ok) {
        var err = new Error((data && (data.message || data.msg)) || ("HTTP " + res.status));
        err.status = res.status;
        throw err;
      }
      return data;
    } finally { clearTimeout(timer); }
  }

  /* ----- permissão: escopo "conta" ou admin total ----- */
  async function checkPermission() {
    var user = state.session && state.session.user;
    if (!user || !user.id) {
      user = await sb("/auth/v1/user");
      if (user && state.session) { state.session.user = user; }
    }
    state.login = String((user && user.email) || "").split("@")[0];
    var role = "";
    try {
      var rows = await sb("/rest/v1/admin_permissions?select=role&user_id=eq." + encodeURIComponent(user.id));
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
    $("aprLogin").hidden = false;
    $("aprApp").hidden = true;
    $("aprUser").hidden = true;
    $("aprLogout").hidden = true;
    if (text) $("aprLoginMsg").textContent = text;
  }
  function showApp() {
    $("aprLogin").hidden = true;
    $("aprApp").hidden = false;
    $("aprUser").hidden = !state.login;
    $("aprUser").textContent = state.login || "";
    $("aprLogout").hidden = false;
  }

  /* ----- validação: vazio ou https da Wiki oficial ----- */
  function validWikiUrl(raw) {
    var v = String(raw || "").trim();
    if (!v) return true;
    var u;
    try { u = new URL(v); } catch (e) { return false; }
    return u.protocol === "https:" &&
      (u.hostname === WIKI_HOST || u.hostname.endsWith("." + WIKI_HOST));
  }

  /* ----- cards das 17 conquistas ----- */
  function inputOf(id) { return document.querySelector('[data-apr-link="' + id + '"]'); }
  function refreshCard(id) {
    var input = inputOf(id);
    if (!input) return;
    var v = input.value.trim();
    var ok = validWikiUrl(v);
    input.setAttribute("aria-invalid", ok ? "false" : "true");
    var prev = document.querySelector('[data-apr-preview="' + id + '"]');
    if (!v) {
      prev.textContent = "Sem link — o emblema não abre artigo nenhum.";
      prev.className = "apr-preview vazio";
      prev.removeAttribute("href");
    } else if (!ok) {
      prev.textContent = "Endereço inválido: use https://" + WIKI_HOST + "/… ou deixe vazio.";
      prev.className = "apr-preview invalido";
      prev.removeAttribute("href");
    } else {
      prev.textContent = "Abrir na Wiki ↗";
      prev.className = "apr-preview";
      prev.href = v;
    }
    refreshCount();
  }
  function refreshCount() {
    var filled = TODAS.filter(function (item) {
      var input = inputOf(item[0]);
      return input && input.value.trim();
    }).length;
    var text = filled + " de " + TODAS.length + " conquistas com link da Wiki";
    $("aprCount").textContent = text;
    $("aprCountBottom").textContent = text;
  }
  function card(item, links) {
    var id = item[0], name = item[1], how = item[2];
    var box = el("article", "apr-card");
    var head = el("div", "apr-card-head");
    var img = el("img", "apr-emblema");
    img.src = "/assets/emblemas/" + id + ".webp";
    img.alt = "Emblema " + name;
    img.width = 286; img.height = 258; img.loading = "lazy";
    img.addEventListener("error", function () {
      var fb = el("span", "apr-emblema-fallback", "◆");
      fb.setAttribute("aria-hidden", "true");
      img.replaceWith(fb);
    });
    var titles = el("div");
    titles.append(el("strong", "", name), el("small", "", how), el("code", "", id));
    head.append(img, titles);

    var label = el("label", "", "Link do artigo na Wiki");
    var input = el("input");
    input.type = "url";
    input.inputMode = "url";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.placeholder = "https://" + WIKI_HOST + "/…";
    input.value = links[id] || "";
    input.dataset.aprLink = id;
    input.setAttribute("aria-label", "Link da Wiki da conquista " + name);
    input.addEventListener("input", function () { refreshCard(id); });
    label.append(input);

    var foot = el("div", "apr-card-foot");
    var prev = el("a", "apr-preview vazio");
    prev.target = "_blank";
    prev.rel = "noopener";
    prev.dataset.aprPreview = id;
    var clear = el("button", "apr-clear", "Limpar");
    clear.type = "button";
    clear.addEventListener("click", function () { input.value = ""; refreshCard(id); input.focus(); });
    foot.append(prev, clear);

    box.append(head, label, foot);
    return box;
  }
  /* ----- selos de destaque (data.badges) ----- */
  function nomesTexto(v) {
    return (Array.isArray(v) ? v : []).map(function (n) { return String(n || "").trim(); })
      .filter(Boolean).join("\n");
  }
  function nomesLista(texto) {
    var vistos = {}, out = [];
    String(texto || "").split(/\r?\n/).forEach(function (n) {
      n = n.trim().replace(/\s+/g, " ").slice(0, 32);
      var k = n.toLowerCase();
      if (n && !vistos[k]) { vistos[k] = 1; out.push(n); }
    });
    return out.slice(0, 200);
  }
  function renderSelos(badges) {
    var b = badges && typeof badges === "object" && !Array.isArray(badges) ? badges : {};
    $("aprSeloDevLabel").value = String(b.desenvolvedor_label || "").trim().toLowerCase() === "desenvolvedor do aol" ? "" : String(b.desenvolvedor_label || "");
    $("aprSeloApoLabel").value = String(b.apoiador_label || "");
    $("aprSeloDevMostrar").checked = b.mostrar_desenvolvedor !== false;
    $("aprSeloApoMostrar").checked = b.mostrar_apoiador !== false;
    $("aprSeloDevNomes").value = nomesTexto(b.equipe_nomes);
    $("aprSeloApoNomes").value = nomesTexto(b.apoiador_nomes);
  }
  function lerSelos() {
    var badges = {};
    var dev = $("aprSeloDevLabel").value.trim().slice(0, 48);
    var apo = $("aprSeloApoLabel").value.trim().slice(0, 48);
    if (dev) badges.desenvolvedor_label = dev;
    if (apo) badges.apoiador_label = apo;
    if (!$("aprSeloDevMostrar").checked) badges.mostrar_desenvolvedor = false;
    if (!$("aprSeloApoMostrar").checked) badges.mostrar_apoiador = false;
    var equipe = nomesLista($("aprSeloDevNomes").value);
    var apoiadores = nomesLista($("aprSeloApoNomes").value);
    if (equipe.length) badges.equipe_nomes = equipe;
    if (apoiadores.length) badges.apoiador_nomes = apoiadores;
    return badges;
  }
  function render(links, badges) {
    renderSelos(badges);
    var wrap = $("aprGroups");
    wrap.replaceChildren();
    Object.keys(CATALOGO).forEach(function (section) {
      wrap.append(el("h2", "apr-group-title", section));
      var grid = el("div", "apr-grid");
      CATALOGO[section].forEach(function (item) { grid.append(card(item, links)); });
      wrap.append(grid);
    });
    TODAS.forEach(function (item) { refreshCard(item[0]); });
  }

  /* ----- carregar / salvar site_content key='personagem' ----- */
  async function loadLinks() {
    var rows = await sb("/rest/v1/site_content?select=key,data&key=eq.personagem");
    var data = (rows && rows[0] && rows[0].data) || {};
    state.existing = data && typeof data === "object" && !Array.isArray(data) ? data : {};
    var links = state.existing.achievement_links;
    return {
      links: links && typeof links === "object" && !Array.isArray(links) ? links : {},
      badges: state.existing.badges || {},
    };
  }
  async function enter() {
    if (!(await checkPermission())) {
      showLogin("Este acesso não tem permissão de Conta para editar a Página do Personagem.");
      return false;
    }
    var dados = await loadLinks();
    showApp();
    render(dados.links, dados.badges);
    msg("");
    return true;
  }
  async function reload() {
    if (state.busy) return;
    state.busy = true;
    msg("Recarregando os links e selos salvos…");
    try {
      var dados = await loadLinks();
      render(dados.links, dados.badges);
      msg("Links e selos recarregados do banco. Alterações não salvas foram descartadas.", "ok");
    } catch (e) {
      if (e.status === 401) { showLogin("Sessão vencida. Entre de novo."); return; }
      msg("Não foi possível recarregar agora: " + e.message, "erro");
    } finally { state.busy = false; }
  }
  async function save() {
    if (state.busy) return;
    var links = {}, invalid = [];
    TODAS.forEach(function (item) {
      var v = inputOf(item[0]).value.trim();
      if (!validWikiUrl(v)) invalid.push(item);
      else if (v) links[item[0]] = v; /* vazio = sem link, fora do objeto */
    });
    TODAS.forEach(function (item) { refreshCard(item[0]); });
    if (invalid.length) {
      msg("Nada foi salvo. Confira o endereço de: " +
        invalid.map(function (item) { return item[1]; }).join(", ") +
        ". Só vale https://" + WIKI_HOST + "/… ou campo vazio.", "erro");
      inputOf(invalid[0][0]).focus();
      return;
    }
    state.busy = true;
    var buttons = [$("aprSave"), $("aprSaveBottom")];
    buttons.forEach(function (b) { b.disabled = true; b.textContent = "Salvando…"; });
    msg("Salvando…");
    try {
      var data = Object.assign({}, state.existing, {
        achievement_links: links, badges: lerSelos(),
      });
      await sb("/rest/v1/site_content?on_conflict=key", {
        method: "POST",
        body: { key: "personagem", data: data },
        prefer: "resolution=merge-duplicates,return=representation",
      });
      /* Avisa as abas do site abertas, igual ao painel (admin.js). */
      try { new BroadcastChannel("aol-site").postMessage({ type: "aol-updated", at: Date.now() }); } catch (e) {}
      /* Recarrega do banco para mostrar exatamente o que ficou gravado. */
      var dados = await loadLinks();
      render(dados.links, dados.badges);
      var n = Object.keys(links).length;
      msg("Salvo e publicado: " + n + " de " + TODAS.length +
        " conquistas com link da Wiki e os selos de destaque atualizados. " +
        "A página pública já usa estas configurações.", "ok");
    } catch (e) {
      if (e.status === 401) { showLogin("Sessão vencida. Entre de novo para salvar."); return; }
      msg("Não foi possível salvar agora: " + e.message + ". Nada foi publicado; tente de novo.", "erro");
    } finally {
      state.busy = false;
      buttons.forEach(function (b) { b.disabled = false; b.textContent = "Salvar"; });
    }
  }

  $("aprLoginForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var form = e.target, loginMsg = $("aprLoginMsg");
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
  $("aprLogout").addEventListener("click", function () {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
    state.session = null;
    showLogin("");
  });
  $("aprSave").addEventListener("click", save);
  $("aprSaveBottom").addEventListener("click", save);
  $("aprReload").addEventListener("click", reload);
  $("aprReloadBottom").addEventListener("click", reload);

  state.session = loadSession();
  if (state.session) {
    enter().catch(function (err) {
      showLogin(err.status === 401
        ? "Sessão vencida. Entre de novo."
        : "Não foi possível carregar agora: " + err.message);
    });
  } else showLogin("");
})();
