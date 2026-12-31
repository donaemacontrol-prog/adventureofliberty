/* AOL — Novidades (referência de padrão AQ3D, identidade AOL própria):
   destaque em formato de artigo + "Mais notícias" em grade de cards
   (capa, título, data) + paginação numerada clicável, máximo de
   5 notícias por página. Slugs, compartilhar e dados do painel
   (tempo real) continuam os da SPA; aqui só reorganiza a exibição. */
(function () {
  "use strict";
  var PER_PAGE = 5;
  var FALLBACK_COVER = "https://ytndnv4rux3qqrjt.public.blob.vercel-storage.com/uploads/og-20261230-novidades.jpg";
  function readPage() {
    var q = new URLSearchParams(location.search);
    return Math.max(1, parseInt(q.get("page") || q.get("pagina") || "1", 10) || 1);
  }
  var page = readPage();
  var lastSig = "";

  function isList() { return location.pathname.replace(/\/$/, "") === "/novidades"; }
  function isDetail() { return /^\/novidades\/[^/]+/.test(location.pathname); }

  function findList() {
    var ols = document.querySelectorAll("ol");
    for (var i = 0; i < ols.length; i++) {
      if (ols[i].querySelector('li article a[href^="/novidades/"]')) return ols[i];
    }
    return null;
  }

  function heading(text, cls) {
    var h = document.createElement("div");
    h.className = "aq-heading " + cls;
    h.innerHTML = "<span></span>";
    h.firstChild.textContent = text;
    return h;
  }

  function pagination(totalPages) {
    var nav = document.createElement("nav");
    nav.className = "aq-pagination";
    nav.setAttribute("aria-label", "Páginas de novidades");
    function btn(label, target, opts) {
      opts = opts || {};
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      if (opts.current) { b.className = "aq-page aq-current"; b.setAttribute("aria-current", "page"); }
      else b.className = "aq-page";
      if (opts.disabled) b.disabled = true;
      b.addEventListener("click", function () { go(target); });
      return b;
    }
    nav.appendChild(btn("‹ Anterior", page - 1, { disabled: page <= 1 }));
    for (var n = 1; n <= totalPages; n++) nav.appendChild(btn(String(n), n, { current: n === page }));
    nav.appendChild(btn("Próxima ›", page + 1, { disabled: page >= totalPages }));
    return nav;
  }

  function go(target) {
    page = target;
    var url = new URL(location.href);
    url.searchParams.set("page", String(page));
    url.searchParams.delete("pagina");
    history.pushState(null, "", url);
    lastSig = "";
    applyList(true);
  }


  /* Filtros de categoria dentro da barra de busca (esquerda, dropdown)
     e numeracao de paginas no lugar onde os filtros ficavam. */
  function organizeBar(totalPages) {
    var input = document.querySelector('input[placeholder^="Buscar nas novidades"]');
    if (!input) return;
    var searchBox = input.parentElement;
    var row = searchBox && searchBox.parentElement;
    if (!row) return;
    row.classList.add("aq-news-bar");
    searchBox.classList.add("aq-search-box");
    var group = row.querySelector('[role="group"][aria-label="Filtrar por tipo"]');
    if (group) {
      group.classList.add("aq-filter-panel");
      if (group.parentElement !== searchBox) searchBox.appendChild(group);
      if (!group.dataset.aqWired) {
        group.dataset.aqWired = "1";
        group.addEventListener("click", function () {
          group.classList.remove("aq-open");
          var b = searchBox.querySelector(".aq-filter-btn");
          if (b) b.setAttribute("aria-expanded", "false");
        });
      }
      if (!searchBox.querySelector(".aq-filter-btn")) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "aq-filter-btn";
        btn.textContent = "Filtros \u25BE";
        btn.setAttribute("aria-haspopup", "true");
        btn.setAttribute("aria-expanded", "false");
        btn.addEventListener("click", function (e) {
          e.stopPropagation();
          var open = group.classList.toggle("aq-open");
          btn.setAttribute("aria-expanded", open ? "true" : "false");
        });
        searchBox.insertBefore(btn, searchBox.firstChild);
      }
    }
    var sigTop = page + "/" + totalPages;
    var old = row.querySelector(":scope > .aq-pagination-top");
    if (!old || old.dataset.sig !== sigTop) {
      if (old) old.remove();
      var nav = pagination(totalPages);
      nav.classList.add("aq-pagination-top");
      nav.dataset.sig = sigTop;
      row.appendChild(nav);
    }
  }

  /* Toda noticia (destaque e cards abaixo) com imagem de capa visivel:
     sem capa ou capa quebrada entra a arte oficial de Novidades. */
  function ensureCover(li) {
    var article = li.querySelector("article");
    if (!article || article.dataset.aqCover) return;
    var media = article.querySelector("img, video");
    if (media && media.tagName === "VIDEO") { article.dataset.aqCover = "1"; return; }
    if (media) {
      var src = media.getAttribute("src") || "";
      if (src) {
        article.dataset.aqCover = "1";
        media.addEventListener("error", function () {
          if (media.getAttribute("src") !== FALLBACK_COVER) media.src = FALLBACK_COVER;
        });
        if (media.complete && media.naturalWidth === 0) media.src = FALLBACK_COVER;
        return;
      }
      media.src = FALLBACK_COVER;
      article.dataset.aqCover = "1";
      return;
    }
    var link = article.querySelector('a[href^="/novidades/"]');
    var a = document.createElement("a");
    a.className = "aq-cover-fallback";
    a.href = link ? link.getAttribute("href") : "/novidades";
    a.setAttribute("aria-hidden", "true");
    a.tabIndex = -1;
    var img = document.createElement("img");
    img.src = FALLBACK_COVER;
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    a.appendChild(img);
    var first = article.firstElementChild;
    if (first && first.tagName === "DIV" && !first.querySelector("h2, p")) first.appendChild(a);
    else article.insertBefore(a, article.firstChild);
    article.dataset.aqCover = "1";
  }

  function applyList(scroll) {
    if (!isList()) return;
    var ol = findList();
    if (!ol) return;
    var items = Array.prototype.slice.call(ol.children).filter(function (li) {
      return li.querySelector('article a[href^="/novidades/"]');
    });
    if (!items.length) return;
    items.forEach(ensureCover);
    var totalPages = Math.max(1, Math.ceil(items.length / PER_PAGE));
    if (page > totalPages) page = totalPages;
    organizeBar(totalPages);
    var q0 = new URLSearchParams(location.search);
    if (q0.get("page") !== String(page) || q0.has("pagina")) {
      var u0 = new URL(location.href);
      u0.searchParams.set("page", String(page));
      u0.searchParams.delete("pagina");
      try { history.replaceState(null, "", u0); } catch (e) {}
    }
    var sig = items.length + ":" + page + ":" + items.map(function (li) {
      var a = li.querySelector('a[href^="/novidades/"]');
      return a ? a.getAttribute("href") : "";
    }).join("|");
    if (sig === lastSig && ol.classList.contains("aol-aq-list")) return;
    lastSig = sig;

    ol.classList.add("aol-aq-list");
    var start = (page - 1) * PER_PAGE;
    items.forEach(function (li, i) {
      var visible = i >= start && i < start + PER_PAGE;
      li.classList.toggle("aq-hidden", !visible);
      li.classList.toggle("aq-featured", visible && i === start);
      li.classList.toggle("aq-card", visible && i !== start);
    });

    /* Cabeçalhos de seção: Destaque + Mais notícias */
    var wrap = ol.parentElement;
    wrap.querySelectorAll(":scope > .aq-heading, :scope > .aq-pagination").forEach(function (el) { el.remove(); });
    ol.querySelectorAll(":scope > .aq-heading").forEach(function (el) { el.remove(); });
    var visibleCount = Math.min(PER_PAGE, items.length - start);
    wrap.insertBefore(heading(page === 1 ? "Destaque" : "Novidades — página " + page, "aq-heading-featured"), ol);
    if (visibleCount > 1) {
      var more = heading("Mais notícias", "aq-heading-more");
      more.dataset.aqMore = "";
      items[start].after(more);
    }
    if (totalPages > 1) wrap.appendChild(pagination(totalPages));
    if (scroll) {
      var y = ol.getBoundingClientRect().top + window.scrollY - 120;
      window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
    }
  }

  /* Artigo aberto: grade "Mais notícias" (capa, título, data) no fim,
     com os slugs oficiais — mesmo padrão da lista. */
  var detailDone = "";
  function applyDetail() {
    if (!isDetail() || detailDone === location.pathname) return;
    var article = document.querySelector("article");
    if (!article || !document.querySelector("h1")) return;
    detailDone = location.pathname;
    var slug = decodeURIComponent(location.pathname.split("/")[2] || "");
    fetch("https://sporhpuwzllpdwtrashb.supabase.co/rest/v1/news_posts?select=slug,title,cover_image_url,published_at&status=eq.published&order=created_at.desc&limit=6", {
      headers: {
        apikey: "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j",
        Authorization: "Bearer sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j",
      },
      cache: "no-store",
    }).then(function (r) { return r.ok ? r.json() : []; }).then(function (rows) {
      var others = (rows || []).filter(function (n) { return n.slug && n.slug !== slug; }).slice(0, 4);
      if (!others.length || document.querySelector(".aq-more-detail")) return;
      var sec = document.createElement("section");
      sec.className = "aq-more-detail";
      var h = heading("Mais notícias", "aq-heading-more");
      sec.appendChild(h);
      var grid = document.createElement("div");
      grid.className = "aq-more-grid";
      others.forEach(function (n) {
        var a = document.createElement("a");
        a.className = "aq-more-card";
        a.href = "/novidades/" + encodeURIComponent(n.slug);
        var date = n.published_at ? new Date(n.published_at).toLocaleDateString("pt-BR") : "";
        a.innerHTML = '<span class="aq-more-cover"><img alt="" loading="lazy" decoding="async"></span>' +
          '<span class="aq-more-title"></span><span class="aq-more-date"></span>';
        var img = a.querySelector("img");
        img.src = n.cover_image_url || FALLBACK_COVER;
        img.addEventListener("error", function () {
          if (img.getAttribute("src") !== FALLBACK_COVER) img.src = FALLBACK_COVER;
        });
        a.querySelector(".aq-more-title").textContent = n.title || "";
        a.querySelector(".aq-more-date").textContent = date;
        grid.appendChild(a);
      });
      sec.appendChild(grid);
      var host = article.closest("section") || article.parentElement;
      host.parentElement.insertBefore(sec, host.nextSibling);
    }).catch(function () { /* sem grade se a leitura falhar */ });
  }

  var scheduled = false;
  function fix() {
    scheduled = false;
    applyList(false);
    applyDetail();
  }
  fix();
  new MutationObserver(function () {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(fix);
  }).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("popstate", function () {
    page = readPage();
    lastSig = "";
    fix();
  });
})();
