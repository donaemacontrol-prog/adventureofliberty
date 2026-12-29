/* Camada visual: aba Conquistas/Títulos sempre visível no menu.
   O gerenciar.js do amigo esconde a aba quando a lista de emblemas
   vem vazia do servidor; aqui ela fica, com estado honesto. */
(function () {
  "use strict";
  function show() {
    document.querySelectorAll("[data-emblemas]").forEach(function (el) { if (el.hidden) el.hidden = false; });
    var box = document.getElementById("gerEmblems");
    if (box && !box.children.length && !document.getElementById("gerEmblemsEmpty")) {
      var p = document.createElement("p");
      p.id = "gerEmblemsEmpty"; p.className = "ger-note";
      p.textContent = "Nenhum emblema carregado ainda. Complete as atividades do jogo para ganhar emblemas e títulos — eles aparecem aqui.";
      box.appendChild(p);
    } else if (box && box.querySelector(".ger-emblems")) {
      var empty = document.getElementById("gerEmblemsEmpty");
      if (empty) empty.remove();
    }
  }
  show();
  new MutationObserver(show).observe(document.querySelector(".ger"), { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
})();
