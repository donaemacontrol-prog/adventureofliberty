/* AOL — menu global (todas as páginas, desktop e mobile):
   1) Dropdown "Usuário": "Página do Personagem" (/personagem, busca
      por nome) logo abaixo de "Gerenciar Conta" — inclusive quando o
      main.js reconstrói o menu a partir do menu salvo no painel.
   2) Carrinho: só ícone SVG no menu + contador de itens, leva para
      /carrinho. Contador lê o mesmo carrinho da loja
      (localStorage "aol-loja-carrinho", soma das quantidades). */
(function () {
  "use strict";
  var CART_KEY = "aol-loja-carrinho";
  var SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
    '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>' +
    '<path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>';

  function cartCount() {
    try {
      var cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      if (!Array.isArray(cart)) return 0;
      return cart.reduce(function (s, i) { return s + (Number(i && i.qty) || 0); }, 0);
    } catch (e) { return 0; }
  }
  function paintCount() {
    var n = cartCount();
    document.querySelectorAll(".geco-cart-count").forEach(function (el) {
      el.textContent = n > 99 ? "99+" : String(n);
      el.hidden = n === 0;
    });
  }
  function ensureCart() {
    if (document.querySelector(".geco-cart")) { paintCount(); return; }
    var host = document.querySelector(".geco-tools") ||
      document.querySelector(".a2-header-inner") ||
      document.querySelector(".nav .nav-inner");
    if (!host) return;
    var a = document.createElement("a");
    a.className = "geco-cart";
    a.href = "/carrinho";
    a.setAttribute("aria-label", "Carrinho");
    a.title = "Carrinho";
    a.innerHTML = SVG + '<span class="geco-cart-count" data-cart-count hidden>0</span>';
    /* Antes do idioma/hamburger: mesmo lugar no desktop e no mobile. */
    var anchor = host.querySelector(".aol-lang, .a2-lang-btn, .hamburger, .a2-hamburger");
    if (anchor && anchor.parentElement === host) host.insertBefore(a, anchor);
    else if (anchor && anchor.parentElement && anchor.parentElement.parentElement === host)
      host.insertBefore(a, anchor.parentElement);
    else host.appendChild(a);
    paintCount();
  }
  function ensurePersonagem() {
    document.querySelectorAll(".nav-drop-menu, .mobile-drop-menu").forEach(function (menu) {
      var ger = menu.querySelector('a[href="/gerenciar-conta"]');
      if (!ger || menu.querySelector('a[href="/personagem"]')) return;
      var per = document.createElement("a");
      per.href = "/personagem";
      per.textContent = "Página do Personagem";
      ger.after(per);
    });
  }
  var scheduled = false;
  function fix() {
    scheduled = false;
    ensurePersonagem();
    ensureCart();
  }
  fix();
  /* Menu é (re)montado pelo main.js/React quando o banco responde. */
  new MutationObserver(function () {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(fix);
  }).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("storage", function (e) {
    if (!e.key || e.key === CART_KEY) paintCount();
  });
  window.addEventListener("focus", paintCount);
  document.addEventListener("click", function () { setTimeout(paintCount, 60); });
})();
