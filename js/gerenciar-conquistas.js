/* Camada visual: catálogo COMPLETO de Conquistas sempre visível.
   O gerenciar.js do amigo só renderiza os emblemas que o servidor
   manda na lista da conta; aqui completamos os que faltam como
   "locked" (escuros, grayscale, "Ainda não conquistado").
   Quem decide o que foi conquistado é o servidor: card claro/colorido
   com data só vem do render do amigo. Nada é inventado. */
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
  var TOTAL = Object.values(CATALOGO).flat().length; /* 17 */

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
      box.querySelectorAll(".ger-emblem strong").forEach(function (s) { existing[s.textContent.trim()] = true; });

      /* seções existentes: h3 -> grade seguinte */
      var sections = {};
      box.querySelectorAll("h3").forEach(function (h) {
        var grid = h.nextElementSibling;
        if (grid && grid.classList.contains("ger-emblems")) sections[h.textContent.trim()] = grid;
      });

      Object.keys(CATALOGO).forEach(function (section) {
        var grid = sections[section];
        if (!grid) {
          grid = make("ul", "ger-emblems");
          box.append(make("h3", "", section), grid);
          sections[section] = grid;
        }
        CATALOGO[section].forEach(function (item) {
          if (!existing[item[1]]) grid.append(cardLocked(item));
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

  complete();
  var root = document.querySelector(".ger");
  if (root) new MutationObserver(complete).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
})();
