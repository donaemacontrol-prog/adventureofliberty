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

  var USER =
    '<svg class="aol-user-ico" viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false">' +
    '<defs><linearGradient id="aol-user-gold" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#fff3c4"/><stop offset=".38" stop-color="#f0c75e"/>' +
    '<stop offset=".72" stop-color="#c99327"/><stop offset="1" stop-color="#7c5514"/></linearGradient>' +
    '<linearGradient id="aol-user-dark" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#2e2417"/><stop offset="1" stop-color="#100b07"/></linearGradient>' +
    '<radialGradient id="aol-user-gem" cx=".38" cy=".3" r=".9">' +
    '<stop offset="0" stop-color="#e8fbff"/><stop offset=".45" stop-color="#57c8ff"/>' +
    '<stop offset="1" stop-color="#1166c9"/></radialGradient></defs>' +
    /* asas em camadas */
    '<g class="aol-user-wing aol-user-wing-l">' +
    '<path d="M15 17C10.5 12.5 6 10.5 1.8 11.2c2 1.5 3.2 3.2 3.7 5.1-1.6-.1-3 .2-4.3 1 3 2.8 7 4.2 11.4 3.9Z" fill="url(#aol-user-gold)"/>' +
    '<path d="M14.6 22.5c-3.4-2.4-7-3.4-10.6-3 1.7 1.3 2.7 2.8 3.1 4.4-1.3 0-2.5.3-3.6 1 2.7 2.2 6.2 3.2 10 2.8Z" fill="url(#aol-user-gold)" opacity=".75"/></g>' +
    '<g class="aol-user-wing aol-user-wing-r">' +
    '<path d="M33 17c4.5-4.5 9-6.5 13.2-5.8-2 1.5-3.2 3.2-3.7 5.1 1.6-.1 3 .2 4.3 1-3 2.8-7 4.2-11.4 3.9Z" fill="url(#aol-user-gold)"/>' +
    '<path d="M33.4 22.5c3.4-2.4 7-3.4 10.6-3-1.7 1.3-2.7 2.8-3.1 4.4 1.3 0 2.5.3 3.6 1-2.7 2.2-6.2 3.2-10 2.8Z" fill="url(#aol-user-gold)" opacity=".75"/></g>' +
    /* escudo */
    '<path d="M24 3.5 36 7.4v11.4c0 9.6-5.2 17.4-12 21.4-6.8-4-12-11.8-12-21.4V7.4Z" fill="url(#aol-user-dark)" stroke="url(#aol-user-gold)" stroke-width="2.6" stroke-linejoin="round"/>' +
    '<path d="M24 7.4 32.6 10.2v8.6c0 7.4-3.8 13.6-8.6 16.9-4.8-3.3-8.6-9.5-8.6-16.9v-8.6Z" fill="none" stroke="rgba(240,199,94,.5)" stroke-width="1.1"/>' +
    /* elmo: cúpula + crista + viseira em T */
    '<path d="M24 9.8c4.6 0 7.8 3.2 7.8 7.8v6.2c0 3.4-1.4 6-3.6 7.8H19.8c-2.2-1.8-3.6-4.4-3.6-7.8v-6.2c0-4.6 3.2-7.8 7.8-7.8Z" fill="url(#aol-user-gold)"/>' +
    '<path d="M24 6.2c1.8 1.6 2.7 3.4 2.7 5.4H21.3c0-2 .9-3.8 2.7-5.4Z" fill="url(#aol-user-gold)"/>' +
    '<path d="M16.4 17.2c2.2-1 4.8-1.5 7.6-1.5s5.4.5 7.6 1.5l-.6 2.6c-2-.9-4.4-1.3-7-1.3s-5 .4-7 1.3Z" fill="#8a6420"/>' +
    '<path d="M18.9 20.6h10.2v2.4h-3.9v6.2h-2.4v-6.2h-3.9Z" fill="#171106"/>' +
    '<path d="M17.2 24.5c.4 2.4 1.5 4.4 3.2 5.9M30.8 24.5c-.4 2.4-1.5 4.4-3.2 5.9" stroke="#8a6420" stroke-width="1.3" stroke-linecap="round"/>' +
    '<path d="M16.2 27.4c2.3 2.2 5 3.3 7.8 3.3s5.5-1.1 7.8-3.3l-1.5 3.4c-1.9 1.3-4 2-6.3 2s-4.4-.7-6.3-2Z" fill="url(#aol-user-gold)" opacity=".92"/>' +
    /* gema azul do AOL na testa */
    '<path class="aol-user-gem" d="M24 12.2l2.5 3.1L24 18.4l-2.5-3.1Z" fill="url(#aol-user-gem)" stroke="#d9f4ff" stroke-width=".8"/>' +
    '<path class="aol-user-shine" d="M17.5 10.5c-1.8 2.4-2.7 5.4-2.6 8.8" stroke="rgba(255,243,196,.85)" stroke-width="1.6" stroke-linecap="round"/></svg>';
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
    var carts = document.querySelectorAll(".geco-cart");
    if (carts.length) {
      /* um carrinho só: duplicado (reconstruções do menu) some */
      var keep = document.querySelector(".aol-drawer-tools .geco-cart") || carts[0];
      carts.forEach(function (c) { if (c !== keep) c.remove(); });
      paintCount(); return keep;
    }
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
    /* Páginas estáticas: link depois de Gerenciar Conta. */
    document.querySelectorAll(".nav-drop-menu, .mobile-drop-menu").forEach(function (menu) {
      var ger = menu.querySelector('a[href="/gerenciar-conta"]');
      if (!ger || menu.querySelector('a[href="/personagem"]')) return;
      var per = document.createElement("a");
      per.href = "/personagem";
      per.textContent = "Página do Personagem";
      ger.after(per);
    });
    /* SPA (home/novidades/eventos/dev/suporte): o dropdown Usuário do
       desktop e a seção Usuário do drawer mobile são botões React sem
       href — clona o botão Gerenciar Conta (mesmo visual) e aponta
       para /personagem. Visível logado ou deslogado, sem duplicar. */
    document.querySelectorAll(".a2-drop, .a2-drawer").forEach(function (menu) {
      if (menu.querySelector('[data-aol-personagem]')) return;
      var ger = Array.prototype.find.call(
        menu.querySelectorAll("button, a"),
        function (el) { return /^gerenciar conta$/i.test((el.textContent || "").trim()); }
      );
      if (!ger) return;
      var per = ger.cloneNode(false);
      per.removeAttribute("id");
      per.setAttribute("data-aol-personagem", "");
      per.textContent = "Página do Personagem";
      if (per.tagName === "A") per.href = "/personagem";
      else per.addEventListener("click", function () { window.location.assign("/personagem"); });
      ger.after(per);
    });
  }
  function ensureMiniJogos() {
    /* Mini Jogos dentro de Conteúdos (Kaue 02/01), depois de Eventos,
       desktop e mobile, sem duplicar. Páginas estáticas: link. */
    document.querySelectorAll(".nav-drop-menu, .mobile-drop-menu").forEach(function (menu) {
      var ev = menu.querySelector('a[href="/eventos"]');
      if (!ev || menu.querySelector('a[href="/mini-jogos"]')) return;
      var mj = document.createElement("a");
      mj.href = "/mini-jogos";
      mj.textContent = "Mini Jogos";
      ev.after(mj);
    });
    /* SPA (home e páginas React): clona o item Eventos do dropdown/
       drawer Conteúdos (mesmo visual) e aponta para /mini-jogos. */
    document.querySelectorAll(".a2-drop, .a2-drawer").forEach(function (menu) {
      if (menu.querySelector('[data-aol-mini-jogos]')) return;
      var ev = Array.prototype.find.call(
        menu.querySelectorAll("button, a"),
        function (el) { return /^eventos$/i.test((el.textContent || "").trim()); }
      );
      if (!ev) return;
      var mj = ev.cloneNode(false);
      mj.removeAttribute("id");
      mj.setAttribute("data-aol-mini-jogos", "");
      mj.textContent = "Mini Jogos";
      if (mj.tagName === "A") mj.href = "/mini-jogos";
      else mj.addEventListener("click", function () { window.location.assign("/mini-jogos"); });
      ev.after(mj);
    });
  }
  function upgradeIcons() {
    document.querySelectorAll(".hamburger,.a2-hamburger").forEach(function (b) {
      if (!b.querySelector(".aol-burger-svg")) b.innerHTML = BURGER;
    });
    document.querySelectorAll(".mobile-panel .caret,.geco-nav .nav-drop-btn .caret,.geco-nav .nav-sub-btn .caret,.aol-lang-caret").forEach(function (c) {
      if (!c.querySelector("svg")) c.innerHTML = CARET;
    });
    /* usuário: escudo/elmo AOL dourado, gema azul animada (todas as superfícies) */
    document.querySelectorAll(".aol2-login-btn > svg,.a2-login-btn > svg,.aol2-login-head > svg").forEach(function (svg) {
      if (svg.classList.contains("aol-user-ico")) return;
      var t = document.createElement("span"); t.innerHTML = USER;
      svg.replaceWith(t.firstChild);
    });
    /* setas do React (desktop + drawer): mesmo SVG com gema da /personagem */
    document.querySelectorAll(".geco-nav .a2-navlink > svg.lucide-chevron-down").forEach(function (svg) {
      var s = document.createElement("span");
      s.className = "caret aol-caret-spa"; s.setAttribute("aria-hidden", "true");
      s.innerHTML = CARET; svg.replaceWith(s);
    });
    document.querySelectorAll(".geco-nav .a2-sub-btn > span[aria-hidden],.a2-drawer nav > div > button > span[aria-hidden],.a2-drawer nav > div > div > div > button > span[aria-hidden]").forEach(function (s) {
      if (!s.querySelector('path[fill="#7dd7ff"]')) s.innerHTML = CARET;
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
    var el = document.querySelector(".aol-drawer-tools .aol-lang") ||
      document.querySelector(".geco-tools .aol-lang") ||
      document.querySelector(".mobile-panel .aol-lang") ||
      document.querySelector(".aol-lang:not(.aol-lang-fixed)");
    if (el) return el;
    var btn = document.querySelector(".geco-tools .a2-lang-btn") ||
      document.querySelector(".aol-drawer-tools .a2-lang-btn");
    return btn ? btn.parentElement : null;
  }
  function dedupeLang() {
    /* linha de bandeiras soltas do drawer React / painel estático: some */
    /* linha de bandeiras soltas: só remove se o idioma já vive no drawer
       (senão o idioma sumia da página — Kaue 30/12) */
    document.querySelectorAll(".mobile-panel .aol-lang-row").forEach(function (r) {
      if (document.querySelector(".aol-drawer-tools .aol-lang")) r.remove();
    });
    var langs = document.querySelectorAll(".aol-lang");
    if (langs.length > 1) {
      var keepL = document.querySelector(".aol-drawer-tools .aol-lang") ||
        document.querySelector(".geco-tools .aol-lang") || langs[0];
      langs.forEach(function (l) { if (l !== keepL) l.remove(); });
    }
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
    document.querySelectorAll(".aol-drawer-tools").forEach(function (b) {
      if (b !== box) b.remove();
    });
    /* nós apagados numa reconstrução do painel voltam p/ caixa */
    moved.slice().forEach(function (m) {
      if (!document.contains(m.el)) {
        if (m.el.classList.contains("geco-account"))
          box.querySelector(".aol-tools-account").appendChild(m.el);
        else if (m.el.classList.contains("geco-cart") || m.el.classList.contains("aol-lang") ||
                 m.el.classList.contains("aol-lang-wrap"))
          box.querySelector(".aol-tools-row").appendChild(m.el);
      }
    });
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

  /* Menu oficial: sem Início (o logo leva ao início), Novidades no
     lugar dele e fora do dropdown Conteúdos — desktop e mobile,
     inclusive home React e menu reconstruído do painel. Idempotente. */
  function normalizeMenuDom() {
    var dropSel = ".nav-drop-menu,.mobile-drop-menu,.nav-sub-menu,.a2-drop,.geco-drop-panel";
    document.querySelectorAll(".geco-links-left,#mobilePanel,.a2-drawer").forEach(function (box) {
      var links = Array.prototype.slice.call(box.querySelectorAll("a[href]"));
      var inDrop = function (a) { return !!a.closest(dropSel); };
      var inicio = links.filter(function (a) {
        var h = a.getAttribute("href");
        return (h === "/" || h === "/inicio") && !inDrop(a) &&
          !a.classList.contains("geco-logo") && !a.classList.contains("nav-logo");
      })[0];
      var novTop = links.filter(function (a) {
        return a.getAttribute("href") === "/novidades" && !inDrop(a);
      })[0];
      var novDrop = links.filter(function (a) {
        return a.getAttribute("href") === "/novidades" && inDrop(a);
      });
      if (inicio && !novTop && novDrop.length) {
        var moved = novDrop.shift();
        if (inicio.className) moved.className = inicio.className;
        inicio.parentNode.insertBefore(moved, inicio);
        novTop = moved;
      } else if (inicio && !novTop) {
        inicio.setAttribute("href", "/novidades");
        inicio.textContent = "Novidades";
        novTop = inicio; inicio = null;
      }
      if (inicio) inicio.remove();
      if (!novTop && novDrop.length) {
        var first = novDrop.shift();
        var tools = box.querySelector(":scope > .aol-drawer-tools");
        if (tools && tools.nextSibling) box.insertBefore(first, tools.nextSibling);
        else box.insertBefore(first, box.firstChild);
        novTop = first;
      }
      novDrop.forEach(function (a) { a.remove(); });
    });
  }

  /* SPA React: itens do menu sao <button>, nao <a href> — o Início
     vira Novidades (logo leva ao inicio) e Novidades sai do
     dropdown/drawer Conteudos. */
  function normalizeSpaMenuButtons() {
    var label = function (el) { return (el.textContent || "").trim().toLowerCase(); };
    document.querySelectorAll(".geco-links-left > button, .a2-drawer nav > button").forEach(function (btn) {
      var tx = label(btn);
      if (tx !== "início" && tx !== "inicio" && !btn.dataset.aolTopNovidades) return;
      if (!btn.dataset.aolTopNovidades) {
        btn.dataset.aolTopNovidades = "1";
        btn.addEventListener("click", function (e) {
          e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
          window.location.assign("/novidades/?page=1");
        }, true);
      }
      if (btn.textContent.trim() !== "Novidades") btn.textContent = "Novidades";
      btn.setAttribute("data-active",
        location.pathname.replace(/\/$/, "") === "/novidades" ? "true" : "false");
    });
    document.querySelectorAll(".a2-drop button, .a2-drop a, .a2-drawer nav button").forEach(function (el) {
      if (el.dataset.aolTopNovidades) return;
      if (label(el) === "novidades") {
        el.style.display = "none";
        el.setAttribute("aria-hidden", "true");
        el.tabIndex = -1;
      }
    });
  }
  function fix() {
    scheduled = false;
    normalizeMenuDom();
    normalizeSpaMenuButtons();
    ensurePersonagem();
    ensureMiniJogos();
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
