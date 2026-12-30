/* AOL — menu global (todas as páginas):
   1) Usuário > Página do Personagem.
   2) Carrinho SVG épico AOL + contador -> /carrinho.
   3) Mobile (<=900px): topo só logo+hambúrguer; conta (Ozy/login),
      carrinho e idioma (bandeira -> opções, igual desktop) vivem
      dentro do drawer, sem repetição. Drawer aberto sobrepõe o
      topo; fechado, topo normal. Ao fechar o drawer React, os
      nós voltam ao topo antes do unmount (nada se perde).
   4) Hambúrguer/caret SVG animados; cristalzinho removido. */
(function () {
  "use strict";
  var CART_KEY = "aol-loja-carrinho";
  var SVG =
    '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false">' +
    '<defs><linearGradient id="aol-cart-gold" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#ffe9a8"/><stop offset=".5" stop-color="#e8b33c"/>' +
    '<stop offset="1" stop-color="#8a6420"/></linearGradient></defs>' +
    '<path d="M4 7h5l3.2 22.2A4 4 0 0 0 16.2 32.6h18.6a4 4 0 0 0 3.9-3L41.5 15H12" ' +
    'stroke="url(#aol-cart-gold)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M15 20h24M16.5 26h21" stroke="url(#aol-cart-gold)" stroke-width="2" opacity=".65" stroke-linecap="round"/>' +
    '<path class="aol-cart-gem" d="M27 16.5l3.4 4.2-3.4 4.2-3.4-4.2Z" fill="#7dd7ff" stroke="#d9f4ff" stroke-width="1"/>' +
    '<g class="aol-cart-wheel"><circle cx="17" cy="39" r="3.6" fill="#171106" stroke="url(#aol-cart-gold)" stroke-width="2.4"/>' +
    '<path d="M17 36v6M14 39h6" stroke="#f0c75e" stroke-width="1.4"/></g>' +
    '<g class="aol-cart-wheel"><circle cx="34" cy="39" r="3.6" fill="#171106" stroke="url(#aol-cart-gold)" stroke-width="2.4"/>' +
    '<path d="M34 36v6M31 39h6" stroke="#f0c75e" stroke-width="1.4"/></g></svg>';
  var BURGER =
    '<svg class="aol-burger-svg" viewBox="0 0 32 32" aria-hidden="true" focusable="false">' +
    '<line class="l1" x1="6" y1="10" x2="26" y2="10"/>' +
    '<line class="l2" x1="6" y1="16" x2="21" y2="16"/>' +
    '<line class="l3" x1="6" y1="22" x2="26" y2="22"/>' +
    '<path class="aol-burger-gem" d="M25 13.4l2.6 2.6-2.6 2.6-2.6-2.6Z"/></svg>';
  var CARET =
    '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">' +
    '<path d="M5 9l7 7 7-7" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M12 3.5l1.6 2L12 7.5l-1.6-2Z" fill="#7dd7ff"/></svg>';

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
    var existing = document.querySelector(".geco-cart");
    if (existing) { paintCount(); return existing; }
    var host = document.querySelector(".geco-tools") ||
      document.querySelector(".a2-header-inner") ||
      document.querySelector(".nav .nav-inner");
    if (!host) return null;
    var a = document.createElement("a");
    a.className = "geco-cart";
    a.href = "/carrinho";
    a.setAttribute("aria-label", "Carrinho");
    a.title = "Carrinho";
    a.innerHTML = SVG + '<span class="aol-cart-label" style="display:none">Carrinho</span>' +
      '<span class="geco-cart-count" data-cart-count hidden>0</span>';
    var anchor = host.querySelector(".aol-lang, .a2-lang-btn, .hamburger, .a2-hamburger");
    if (anchor && anchor.parentElement === host) host.insertBefore(a, anchor);
    else if (anchor && anchor.parentElement && anchor.parentElement.parentElement === host)
      host.insertBefore(a, anchor.parentElement);
    else host.appendChild(a);
    paintCount();
    return a;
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
  function upgradeIcons() {
    document.querySelectorAll(".hamburger,.a2-hamburger").forEach(function (b) {
      if (!b.querySelector(".aol-burger-svg")) b.innerHTML = BURGER;
    });
    document.querySelectorAll(".mobile-panel .caret,.geco-nav .nav-drop-btn .caret,.aol-lang-caret").forEach(function (c) {
      if (!c.querySelector("svg")) c.innerHTML = CARET;
    });
    /* cristalzinho amarelo dos links do drawer React */
    document.querySelectorAll(".a2-drawer nav button > i[aria-hidden]").forEach(function (i) { i.remove(); });
  }

  /* --- mover conta/carrinho/idioma p/ drawer no mobile --- */
  var mq = window.matchMedia("(max-width: 900px)");
  var moved = []; /* {el, parent, next} */
  function drawerHost() {
    return document.querySelector(".mobile-panel") ||
      document.querySelector(".a2-drawer nav") ||
      document.querySelector(".a2-drawer");
  }
  function toolsBox(host) {
    var box = host.querySelector(":scope > .aol-drawer-tools");
    if (box) return box;
    box = document.createElement("div");
    box.className = "aol-drawer-tools";
    box.setAttribute("data-no-i18n", "");
    box.innerHTML =
      '<div class="aol-tools-head"><span class="aol-tools-title">Conta</span>' +
      '<button type="button" class="aol-drawer-close" aria-label="Fechar menu">✕</button></div>' +
      '<div class="aol-tools-account"></div>' +
      '<div class="aol-tools-row"></div>';
    host.insertBefore(box, host.firstChild);
    box.querySelector(".aol-drawer-close").addEventListener("click", function () {
      restoreTools();
      var burger = document.querySelector(".hamburger,.a2-hamburger");
      if (burger) burger.click();
    });
    return box;
  }
  function moveEl(el, target) {
    if (!el || !target || el.parentElement === target) return;
    if (!moved.some(function (m) { return m.el === el; }))
      moved.push({ el: el, parent: el.parentElement, next: el.nextSibling });
    target.appendChild(el);
  }
  function restoreTools() {
    moved.slice().forEach(function (m) {
      if (m.parent && document.contains(m.parent)) {
        if (m.next && m.next.parentElement === m.parent) m.parent.insertBefore(m.el, m.next);
        else m.parent.appendChild(m.el);
      }
    });
    moved = [];
  }
  function langEl() {
    var el = document.querySelector(".geco-tools .aol-lang") ||
      document.querySelector(".aol-drawer-tools .aol-lang");
    if (el) return el;
    var btn = document.querySelector(".geco-tools .a2-lang-btn") ||
      document.querySelector(".aol-drawer-tools .a2-lang-btn");
    return btn ? btn.parentElement : null;
  }
  function dedupeLang() {
    /* linha de bandeiras soltas do drawer React / painel estático: some */
    document.querySelectorAll(".mobile-panel .aol-lang-row").forEach(function (r) { r.remove(); });
    document.querySelectorAll(".a2-drawer [data-no-i18n]").forEach(function (row) {
      if (row.classList.contains("aol-drawer-tools")) return;
      if (/Alterar idioma/.test(row.textContent || "") && row.querySelectorAll("button").length > 1)
        row.classList.add("aol-lang-dup");
    });
  }
  function organize() {
    upgradeIcons();
    dedupeLang();
    if (!mq.matches) { restoreTools(); return; }
    var host = drawerHost();
    if (!host) return;
    var box = toolsBox(host);
    moveEl(document.querySelector(".geco-account"), box.querySelector(".aol-tools-account"));
    var row = box.querySelector(".aol-tools-row");
    moveEl(ensureCart(), row);
    var lang = langEl();
    if (lang && !lang.classList.contains("aol-lang")) lang.classList.add("aol-lang-wrap");
    moveEl(lang, row);
    paintCount();
  }
  /* Fechar drawer React: devolver nós ANTES do unmount */
  document.addEventListener("click", function (e) {
    var drawer = document.querySelector(".a2-drawer");
    if (!drawer) return;
    var t = e.target.closest("button,a");
    if (!t || t.closest(".aol-drawer-tools")) return;
    /* clique no drawer ou no backdrop: devolver antes do unmount */
    if (drawer.contains(e.target) || t.getAttribute("aria-label") === "Fechar menu")
      restoreTools();
  }, true);
  if (mq.addEventListener) mq.addEventListener("change", organize);

  var scheduled = false;
  function fix() {
    scheduled = false;
    ensurePersonagem();
    ensureCart();
    organize();
  }
  fix();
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
