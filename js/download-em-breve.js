/* Downloads PC/Android desativados (31/12/2026): arquivos removidos.
   Botões viram "Atualizando", sem clique, mesmo se o painel tiver link antigo. */
(function () {
  "use strict";
  function isDownloadLink(a) {
    var href = a.getAttribute("href") || "";
    var text = (a.textContent || "").trim().toLowerCase();
    return href.indexOf("download.adventureofliberty.com") !== -1 ||
      href.indexOf("uploads/downloads/") !== -1 ||
      /\.apk($|\?)/i.test(href) || /\.rar($|\?)/i.test(href) ||
      text.indexOf("baixar para pc") !== -1 ||
      text.indexOf("baixar para android") !== -1 ||
      text.indexOf("baixar para celular") !== -1;
  }
  function fix() {
    document.querySelectorAll("#download a, a[href]").forEach(function (a) {
      if (!a.closest("#download") && !isDownloadLink(a)) return;
      if (!isDownloadLink(a) && a.closest("#download") && !/baixar|download/i.test(a.textContent || "")) return;
      var s = document.createElement("span");
      s.className = a.className;
      s.setAttribute("aria-disabled", "true");
      s.style.opacity = ".65";
      s.style.pointerEvents = "none";
      s.style.cursor = "default";
      s.textContent = "Atualizando";
      a.replaceWith(s);
    });
  }
  new MutationObserver(fix).observe(document.documentElement, { childList: true, subtree: true });
  fix();
  setInterval(fix, 1000);
})();
