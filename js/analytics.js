/* AOL — contagem própria e anônima de visitas/cliques (Dashboard Admin).
   Sem Google Analytics, sem rastreador de terceiros, sem cookie novo e
   sem guardar IP: só manda "página X foi vista" / "botão Y foi clicado"
   para /api/analytics, que agrega por dia: "visita" conta 1x por
   dispositivo/navegador no dia (trocar de página não soma visita;
   cada página só alimenta o ranking de páginas vistas). Respeita
   Do Not Track e
   nunca quebra a página (fire-and-forget). Ver Política de Privacidade. */
(function () {
  "use strict";
  try {
    if (navigator.doNotTrack === "1" || window.doNotTrack === "1") return;
    if (/^\/admin(\/|$)/.test(location.pathname)) return;
    if (/bot|crawler|spider|headless|lighthouse/i.test(navigator.userAgent || "")) return;

    function send(payload) {
      try {
        var body = JSON.stringify(payload);
        if (navigator.sendBeacon) {
          navigator.sendBeacon("/api/analytics", new Blob([body], { type: "application/json" }));
        } else {
          fetch("/api/analytics", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: body, keepalive: true,
          }).catch(function () {});
        }
      } catch (e) { /* contagem nunca quebra a página */ }
    }

    send({ type: "pageview", path: location.pathname });

    function classify(el) {
      if (!el) return "";
      if (el.id === "supSupportCopy") return "pix";
      var href = (el.getAttribute && el.getAttribute("href")) || "";
      var text = (el.textContent || "").trim().toLowerCase();
      var inDownload = el.closest && el.closest("#download");
      if (inDownload && (el.tagName === "A" || el.tagName === "BUTTON")) return "download";
      if (el.hasAttribute && el.hasAttribute("download")) return "download";
      if (/discord\.(gg|com)/i.test(href)) return "discord";
      if (/^jogar agora$/.test(text) || /^play now$/.test(text) ||
          /^jugar ahora$/.test(text) || /^maglaro na$/.test(text)) return "jogar";
      if (/^baixar\b/.test(text) || /^download\b/.test(text) || /^descargar\b/.test(text)) return "download";
      return "";
    }

    document.addEventListener("click", function (e) {
      var el = e.target && e.target.closest ? e.target.closest("a, button") : null;
      var event = classify(el);
      if (event) send({ type: "click", event: event });
    }, true);
  } catch (e) { /* idem */ }
})();
