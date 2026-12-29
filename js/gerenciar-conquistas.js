/* Camada visual: catálogo COMPLETO de Conquistas sempre visível +
   sincronização em tempo real com o painel.
   O gerenciar.js do amigo só renderiza os emblemas que o servidor
   manda na lista da conta; aqui completamos os que faltam como
   "locked" (escuros, grayscale, "Ainda não conquistado").
   Quem decide o que foi conquistado é o servidor: card claro/colorido
   com data só vem do render do amigo OU de GET /api/personagem?nome=
   (a mesma leitura pública da Página do Personagem, que lê
   character_achievements — onde o painel /admin/conquistas grava).
   Nada é inventado: se a API falhar/404, a tela fica como está.
   Revogação no painel só re-tranca card que esta sincronização
   destrancou; card do servidor do amigo nunca é mexido. */
(function () {
  "use strict";
  var EQUIPE = true;
  var CATALOGO = {
    "Lendários e Testers": [
      ["alpha", "ALPHA Tester", "Jogue durante a fase Alpha do AOL."],
      ["tester", "Tester", "Ajude a equipe a testar o jogo.", EQUIPE],
      ["tiger", "Tiger", "Um emblema lendário e raro.", EQUIPE],
      ["apoiador", "Apoiador", "Apoie o desenvolvimento do jogo."]],
    "Monstros e Caçadas": [
      ["redfungos", "Matador de Redfungos", "Derrote 100 Red Fungos."],
      ["mogrown", "Amigo do Mogrown", "Termine a história do Mogrown."],
      ["raid_aranha", "Raid Aranha", "Vença a Raid do Ninho da Aranha."],
      ["hard_drop", "Hard Drop", "Consiga um drop raro de chefe."]],
    "PTR / Servidor de Testes": [
      ["ptr_friend", "PTR Friend", "Participe do servidor de testes (PTR).", EQUIPE],
      ["ptr_classes", "PTR Classes", "Teste as classes no PTR.", EQUIPE],
      ["ptr_habilidades", "PTR Habilidades", "Teste as habilidades no PTR.", EQUIPE],
      ["ptr_lag", "PTR Lag", "Ajude a encontrar travamentos no PTR.", EQUIPE],
      ["ptr_mount", "PTR Mount", "Teste as montarias no PTR.", EQUIPE]],
    "Comunidade e PvP": [
      ["curtidas_100", "100 Curtidas", "Receba 100 curtidas no seu perfil."],
      ["curtidas_1000", "1000 Curtidas", "Receba 1000 curtidas no seu perfil."],
      ["arte_1", "Concurso Arte 1º", "Fique em 1º lugar no concurso de arte.", EQUIPE],
      ["pvp", "Aprendiz de PVP", "Vença um duelo contra outro jogador."]]
  };
  var TODAS = Object.values(CATALOGO).flat();
  var TOTAL = TODAS.length; /* 17 */
  var POR_NOME = {};
  TODAS.forEach(function (item) { POR_NOME[item[1]] = item; });

  function make(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }

  function cardLocked(item) {
    var id = item[0], name = item[1], how = item[2], staff = item[3];
    var card = make("li", "ger-emblem locked");
    card.dataset.emblema = id;
    var img = make("img", "");
    img.src = "/assets/emblemas/" + id + ".webp";
    img.alt = ""; img.width = 286; img.height = 258; img.loading = "lazy";
    card.append(img, make("strong", "", name), make("small", "", how));
    if (staff) card.append(make("small", "", "Entregue pela equipe do AOL."));
    card.append(make("small", "ger-emblem-date", "Ainda não conquistado"));
    return card;
  }

  var busy = false;
  function complete() {
    if (busy) return;
    var box = document.getElementById("gerEmblems");
    if (!box) return;
    busy = true;
    try {
      document.querySelectorAll("[data-emblemas]").forEach(function (el) { if (el.hidden) el.hidden = false; });
      var empty = document.getElementById("gerEmblemsEmpty");
      if (empty) empty.remove();

      /* nomes já renderizados pelo amigo (conquistados ou não) */
      var existing = {};
      box.querySelectorAll(".ger-emblem").forEach(function (card) {
        var strong = card.querySelector("strong");
        var item = strong && POR_NOME[strong.textContent.trim()];
        if (item && !card.dataset.emblema) card.dataset.emblema = item[0];
        /* pelo id: com o site em outro idioma o nome vem traduzido e os
           emblemas apareciam repetidos */
        if (card.dataset.emblema) existing[card.dataset.emblema] = true;
      });

      /* seções existentes: h3 -> grade seguinte */
      var sections = {};
      box.querySelectorAll("h3").forEach(function (h) {
        var grid = h.nextElementSibling;
        if (grid && grid.classList.contains("ger-emblems")) sections[h.textContent.trim()] = grid;
      });

      Object.keys(CATALOGO).forEach(function (section) {
        if (CATALOGO[section].every(function (item) { return existing[item[0]]; })) return;
        var grid = sections[section];
        if (!grid) {
          grid = make("ul", "ger-emblems");
          box.append(make("h3", "", section), grid);
          sections[section] = grid;
        }
        CATALOGO[section].forEach(function (item) {
          if (!existing[item[0]]) grid.append(cardLocked(item));
        });
      });

      /* contagem x/17 a partir dos cards claros (não locked) */
      var cards = box.querySelectorAll(".ger-emblem");
      var ganhos = box.querySelectorAll(".ger-emblem:not(.locked)").length;
      if (cards.length >= TOTAL) {
        document.querySelectorAll('[data-v="conquistas"]').forEach(function (el) {
          var txt = "(" + ganhos + "/" + TOTAL + ")";
          if (el.textContent !== txt) el.textContent = txt;
        });
      }
    } finally { busy = false; }
  }

  /* ---------- tempo real: /api/personagem?nome=<nick> ---------- */
  var NOME_RE = /^[\p{L}\p{N}][\p{L}\p{N} _'\-]{0,31}$/u;
  function nickValido(v) {
    v = String(v || "").trim().replace(/\s+/g, " ");
    return v && v !== "—" && NOME_RE.test(v) ? v : "";
  }
  function detectarNick() {
    /* 1) nome do personagem já renderizado pelo amigo (data-v) */
    var els = document.querySelectorAll('[data-v="personagem"]');
    for (var i = 0; i < els.length; i++) {
      var nick = nickValido(els[i].textContent);
      if (nick) return nick;
    }
    /* 2) nick guardado pelo menu de login (js/aol2.js) */
    try {
      var cached = nickValido(localStorage.getItem("aol2-conta-nick"));
      if (cached) return cached;
    } catch (e) { /* sem localStorage */ }
    /* 3) login da conta (quando ainda não há personagem) */
    var login = document.querySelector('[data-v="login"]');
    return login ? nickValido(login.textContent) : "";
  }
  function dataBR(iso) {
    var d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleDateString("pt-BR");
  }
  function aplicarConquistas(lista) {
    var box = document.getElementById("gerEmblems");
    if (!box || !Array.isArray(lista)) return;
    complete(); /* garante os 17 cards antes de destrancar */
    var ganhas = {};
    lista.forEach(function (c) {
      if (c && c.id && c.unlocked) ganhas[c.id] = c.unlocked_at || null;
    });
    TODAS.forEach(function (item) {
      var id = item[0];
      var card = box.querySelector('[data-emblema="' + id + '"]');
      if (!card) return;
      var dateEl = card.querySelector(".ger-emblem-date");
      if (Object.prototype.hasOwnProperty.call(ganhas, id)) {
        if (card.classList.contains("locked")) {
          card.classList.remove("locked");
          card.dataset.acqSync = "1"; /* destrancado por esta sincronização */
        }
        if (dateEl && card.dataset.acqSync) {
          var txt = ganhas[id] ? "Conquistado em " + dataBR(ganhas[id]) : "Conquistado";
          if (dateEl.textContent !== txt) dateEl.textContent = txt;
        }
      } else if (card.dataset.acqSync && !card.classList.contains("locked")) {
        /* revogada no painel: volta a trancar (só o que nós abrimos) */
        card.classList.add("locked");
        delete card.dataset.acqSync;
        if (dateEl) dateEl.textContent = "Ainda não conquistado";
      }
    });
    complete(); /* atualiza a contagem x/17 */
  }

  var syncBusy = false, lastSync = 0, lastNick = "";
  function sincronizar(force) {
    var root = document.querySelector(".ger");
    if (root && root.dataset.state && root.dataset.state !== "dentro") return;
    if (document.visibilityState === "hidden" && !force) return;
    var nick = detectarNick();
    if (!nick || syncBusy) return;
    var now = Date.now();
    if (!force && nick === lastNick && now - lastSync < 8000) return;
    syncBusy = true;
    lastSync = now;
    lastNick = nick;
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 10000);
    /* t= fura o cache curto da API: conquista recém-enviada aparece já */
    fetch("/api/personagem?nome=" + encodeURIComponent(nick) + "&t=" + now, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: ctrl.signal,
    }).then(function (res) {
      return res.ok ? res.json() : null; /* 404/erro: não inventa nada */
    }).then(function (data) {
      if (!data || data.ok !== true || !Array.isArray(data.conquistas)) return;
      var nomeApi = data.personagem && String(data.personagem.nome || "").trim();
      if (nomeApi && nomeApi.toLowerCase() !== nick.toLowerCase()) return;
      aplicarConquistas(data.conquistas);
    }).catch(function () { /* rede falhou: mantém a tela, tenta no próximo ciclo */ })
      .finally(function () { clearTimeout(timer); syncBusy = false; });
  }
  var syncTimer = null;
  function agendarSync() {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function () { sincronizar(false); }, 400);
  }

  complete();
  agendarSync();
  var root = document.querySelector(".ger");
  if (root) {
    new MutationObserver(function () { complete(); agendarSync(); })
      .observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["hidden", "data-state"] });
  }
  /* polling leve (20s, só com a aba visível) + foco/volta à aba */
  setInterval(function () { sincronizar(false); }, 20000);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") sincronizar(true);
  });
  window.addEventListener("focus", function () { sincronizar(true); });
  /* painel aberto neste mesmo navegador avisou que enviou/revogou */
  try {
    new BroadcastChannel("aol-site").addEventListener("message", function (e) {
      if (e.data && e.data.type === "aol-conquistas") sincronizar(true);
    });
  } catch (e) { /* sem BroadcastChannel: o polling cobre */ }
  window.addEventListener("storage", function (e) {
    if (e.key === "aol-conquistas-updated") sincronizar(true);
  });
})();
