/* AOL — banner de cookies (LGPD) + pop-up legal.
   Delegação de eventos no document e estado fora do DOM: re-renders do
   refresh em tempo real (rodapé, menu, textos) não matam os botões nem
   fecham o banner/modal sozinhos. Carregado em todas as páginas
   públicas, inclusive 404 e manutenção (que não carregam o main.js). */
(function () {
  "use strict";
  if (/^\/admin(\/|$)/.test(location.pathname)) return;

  var choice = null;
  try { choice = localStorage.getItem("aol-cookies"); } catch (e) {}
  /* Visitante sem escolha salva vê o banner na primeira visita; ele só
     fecha quando a pessoa escolhe. "Gerenciar cookies" reabre. */
  var bannerOpen = false;
  var legalOpenKey = null;

  function bannerEl() { return document.querySelector("#cookieBanner"); }
  function modalEl() { return document.querySelector("#legalModal"); }
  function legalDocs() {
    return (typeof LEGAL !== "undefined" && LEGAL) || {};
  }

  function sync() {
    var banner = bannerEl();
    if (banner) banner.classList.toggle("show", bannerOpen);
    var modal = modalEl();
    if (modal) {
      if (legalOpenKey) {
        var doc = legalDocs()[legalOpenKey];
        if (doc) {
          var title = document.querySelector("#legalTitle");
          var body = document.querySelector("#legalBody");
          if (title && title.textContent !== doc.title) title.textContent = doc.title;
          if (body && body.innerHTML !== doc.body) body.innerHTML = doc.body;
          document.querySelectorAll(".modal-tabs button").forEach(function (b) {
            b.classList.toggle("active", b.dataset.legal === legalOpenKey);
          });
        }
        modal.classList.add("open");
        document.body.style.overflow = "hidden";
      } else {
        modal.classList.remove("open");
        if (document.body.style.overflow === "hidden") document.body.style.overflow = "";
      }
    }
  }
  /* main.js chama isto ao fim de cada renderAll/refresh. */
  window.aolSyncCookiesLegal = sync;

  function showBanner() { bannerOpen = true; sync(); }
  function hideBanner() { bannerOpen = false; sync(); }
  function openLegal(key) {
    if (!legalDocs()[key] || !modalEl()) return;
    legalOpenKey = key;
    sync();
  }
  function closeLegal() { legalOpenKey = null; sync(); }

  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var choiceBtn = t.closest("[data-cookie-choice]");
    if (choiceBtn) {
      try { localStorage.setItem("aol-cookies", choiceBtn.dataset.cookieChoice); } catch (err) {}
      choice = choiceBtn.dataset.cookieChoice;
      hideBanner();
      return;
    }
    if (t.closest("#manageFromLegal")) {
      e.preventDefault();
      closeLegal();
      showBanner();
      return;
    }
    if (t.closest("#manageCookies")) {
      e.preventDefault();
      showBanner();
      return;
    }
    var legalLink = t.closest("[data-legal]");
    if (legalLink) {
      e.preventDefault();
      openLegal(legalLink.dataset.legal);
      return;
    }
    if (t.closest("#legalClose") || t.closest("#legalOk")) { closeLegal(); return; }
    if (t.id === "legalModal") closeLegal();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && legalOpenKey) closeLegal();
  });

  if (!choice) setTimeout(showBanner, 600);
  sync();
})();
