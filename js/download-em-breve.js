/* Download PC/Android: arquivos antigos removidos (29/12/2026).
   Enquanto o admin nao tiver link novo, botao vira "Em breve" desabilitado,
   sem link quebrado. Ao colar link novo no painel, o botao volta sozinho. */
(function () {
  "use strict";
  function fix() {
    document.querySelectorAll("#download a").forEach(function (a) {
      var href = a.getAttribute("href") || "";
      if (href.indexOf("alpha-download-2026-12-19") === -1 && href !== "" && href !== "#" && href !== "#download") return;
      var s = document.createElement("span");
      s.className = a.className;
      s.setAttribute("aria-disabled", "true");
      s.style.opacity = ".65";
      s.style.pointerEvents = "none";
      s.textContent = "Em breve";
      a.replaceWith(s);
    });
  }
  new MutationObserver(fix).observe(document.documentElement, { childList: true, subtree: true });
  fix();
  setInterval(fix, 1000);
})();
