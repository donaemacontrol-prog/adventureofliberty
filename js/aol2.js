/* AOL 2 — Classes em lâminas sobre os dados oficiais (28/12/2026).
   Regras do Kaue: lâminas finas expandem no hover (desktop) / toque (mobile);
   dentro é o VÍDEO oficial da classe, autoplay; troca sozinho a cada 10s;
   clicou, fica aberto em loop sem auto-troca. Fechado: ícone oficial + nome.
   Nenhum asset novo: vídeo/ícone vêm de CLASSES (conteúdo oficial do painel).
   O markup antigo (.class-stage/#classGrid) fica oculto, não removido. */
(function () {
  "use strict";
  var section = document.getElementById("classes");
  if (!section) return;
  var stage = section.querySelector(".class-stage");
  var grid = document.getElementById("classGrid");
  if (!stage || !grid) return;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function mediaUrl(u) {
    var s = String(u || "").trim();
    return s.indexOf("assets/") === 0 ? "/" + s : s;
  }
  function iconHTML(c) {
    if (typeof classIconHTML === "function") return classIconHTML(c);
    if (c.icon_image) return '<img src="' + esc(mediaUrl(c.icon_image)) + '" alt="">';
    return "";
  }

  var built = false, idx = 0, locked = false, timer = null, blades = [];

  function openBlade(i, fromClick) {
    idx = (i + blades.length) % blades.length;
    blades.forEach(function (b, j) {
      var open = j === idx;
      b.el.classList.toggle("open", open);
      b.el.setAttribute("aria-expanded", open ? "true" : "false");
      if (b.video) {
        if (open) {
          b.video.loop = true;
          var p = b.video.play();
          if (p && p.catch) p.catch(function () {});
        } else {
          b.video.pause();
        }
      }
    });
    if (fromClick) {
      locked = true;
      if (timer) { clearInterval(timer); timer = null; }
    }
  }

  function build() {
    if (built || typeof CLASSES === "undefined" || !CLASSES.length) return false;
    /* Espera o conteúdo vivo do painel (vídeos oficiais) chegar. */
    var ready = CLASSES.every(function (c) { return c && c.img; });
    if (!ready) return false;
    built = true;

    var wrap = document.createElement("div");
    wrap.className = "class-blades";
    wrap.setAttribute("role", "list");
    CLASSES.forEach(function (c, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "class-blade";
      b.setAttribute("role", "listitem");
      b.setAttribute("aria-expanded", "false");
      b.setAttribute("aria-label", c.name);
      var isVideo = /\.(mp4|webm|mov)(\?|$)/i.test(String(c.img));
      b.innerHTML =
        (isVideo
          ? '<video muted loop playsinline preload="metadata" src="' + esc(mediaUrl(c.img)) + '"></video>'
          : '<video muted loop playsinline preload="none"></video>') +
        '<span class="blade-shade" aria-hidden="true"></span>' +
        '<span class="blade-closed"><span aria-hidden="true">' + iconHTML(c) + '</span>' +
        '<span class="blade-name">' + esc(c.name) + "</span></span>" +
        '<span class="blade-info"><span class="blade-tag">' + esc(c.tag || "") + "</span>" +
        "<h3>" + esc(c.name) + "</h3><p>" + esc(c.desc || "") + "</p></span>";
      b.addEventListener("mouseenter", function () {
        if (window.matchMedia("(hover: hover) and (min-width: 761px)").matches && !locked) openBlade(i, false);
      });
      b.addEventListener("click", function () { openBlade(i, true); });
      b.addEventListener("focus", function () { if (!locked) openBlade(i, false); });
      wrap.appendChild(b);
      blades.push({ el: b, video: b.querySelector("video") });
    });

    stage.style.display = "none";
    grid.style.display = "none";
    grid.parentNode.insertBefore(wrap, grid);

    openBlade(0, false);
    timer = setInterval(function () {
      if (!locked) openBlade(idx + 1, false);
    }, 10000);
    return true;
  }

  if (!build()) {
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      if (build() || tries > 40) clearInterval(iv);
    }, 500);
  }
})();
