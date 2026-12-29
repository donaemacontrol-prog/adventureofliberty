/* AOL — seletor de idioma do site público.
   Traduz localmente, no navegador do visitante, todos os textos da
   página. Português (Brasileiro) é o padrão e não baixa dicionário
   nenhum; os outros idiomas carregam js/i18n-<código>.js sob demanda.
   Textos novos (criados depois no painel) caem numa tradução
   automática gratuita com cache local. Nunca roda no painel admin. */
(function () {
  "use strict";
  if (/^\/admin(\/|$)/.test(location.pathname)) return;

  var LANGS = [
    { code: "pt-BR", short: "PT", name: "Português (Brasileiro)", flag: "br", locale: "pt-BR", htmlLang: "pt-BR" },
    { code: "en", short: "EN", name: "English (American)", flag: "us", locale: "en-US", htmlLang: "en" },
    { code: "es", short: "ES", name: "Español (España)", flag: "es", locale: "es-ES", htmlLang: "es" },
    { code: "fil", short: "FIL", name: "Filipino", flag: "ph", locale: "fil-PH", htmlLang: "fil" }
  ];
  var LABELS = {
    "pt-BR": "Alterar idioma",
    en: "Change language",
    es: "Cambiar idioma",
    fil: "Palitan ang wika"
  };
  var stored = null;
  try { stored = localStorage.getItem("aol-lang"); } catch (e) {}
  var current = LANGS.filter(function (l) { return l.code === stored; })[0] || LANGS[0];

  window.aolLang = function () { return current.code; };
  window.aolLocale = function () { return current.locale; };
  document.documentElement.lang = current.htmlLang;


  /* Anti-flash: estilo critico embutido, aplicado antes de qualquer
     botao existir. Sem isto, numa pagina sem o CSS do seletor (AOL 2)
     as bandeiras SVG nasciam gigantes por 1 frame ao trocar idioma. */
  var crit = document.createElement("style");
  crit.textContent =
    ".aol-lang-flag{width:20px;height:14px;flex:none;display:inline-block;vertical-align:middle;border-radius:2px}" +
    ".aol-lang{position:relative;display:inline-flex}" +
    ".aol-lang-menu{display:none;position:absolute;right:0;top:calc(100% + 6px);z-index:999}" +
    ".aol-lang.open .aol-lang-menu{display:block}" +
    ".aol-lang-fixed{position:fixed;top:14px;right:14px;z-index:999}";
  (document.head || document.documentElement).appendChild(crit);

  /* Pagina AOL 2 (bundle proprio) tem seletor proprio: nunca injetar
     o reserva, nem antes do React montar o menu. */
  function isAol2Page() {
    return !!document.querySelector('script[src*="aol2-assets/"],link[href*="aol2-assets/"],.a2-lang-btn');
  }

  /* ---------- bandeiras em SVG inline (sem emoji, sem imagem externa) ---------- */
  function flagSVG(flag) {
    var inner = "";
    if (flag === "br") {
      inner = '<rect width="24" height="16" fill="#009b3a"/>' +
        '<polygon points="12,1.8 22.2,8 12,14.2 1.8,8" fill="#fedf00"/>' +
        '<circle cx="12" cy="8" r="3.4" fill="#002776"/>' +
        '<path d="M8.9 6.6 Q12 8.6 15.2 7.4" stroke="#fff" stroke-width="0.9" fill="none"/>';
    } else if (flag === "us") {
      var stripes = "";
      for (var i = 0; i < 7; i++) stripes += '<rect y="' + (i * 32 / 13) + '" width="24" height="' + (16 / 13) + '" fill="#b22234"/>';
      var stars = "";
      for (var r = 0; r < 3; r++) for (var c = 0; c < 4; c++)
        stars += '<circle cx="' + (1.6 + c * 2.4) + '" cy="' + (1.7 + r * 2.4) + '" r="0.62" fill="#fff"/>';
      inner = '<rect width="24" height="16" fill="#fff"/>' + stripes +
        '<rect width="10.6" height="' + (16 * 7 / 13) + '" fill="#3c3b6e"/>' + stars;
    } else if (flag === "es") {
      inner = '<rect width="24" height="16" fill="#aa151b"/>' +
        '<rect y="4" width="24" height="8" fill="#f1bf00"/>' +
        '<rect x="5.4" y="5.8" width="3" height="4.4" rx="0.7" fill="#aa151b"/>' +
        '<rect x="6.1" y="6.5" width="1.6" height="2.2" fill="#f1bf00"/>';
    } else if (flag === "ph") {
      inner = '<rect width="24" height="8" fill="#0038a8"/>' +
        '<rect y="8" width="24" height="8" fill="#ce1126"/>' +
        '<polygon points="0,0 10.5,8 0,16" fill="#fff"/>' +
        '<circle cx="3.6" cy="8" r="1.7" fill="#fcd116"/>' +
        '<circle cx="1.7" cy="2.2" r="0.55" fill="#fcd116"/>' +
        '<circle cx="1.7" cy="13.8" r="0.55" fill="#fcd116"/>' +
        '<circle cx="8.6" cy="8" r="0.55" fill="#fcd116"/>';
    }
    return '<svg class="aol-lang-flag" viewBox="0 0 24 16" aria-hidden="true" focusable="false">' + inner + "</svg>";
  }

  /* ---------- botão + dropdown ---------- */
  function closeAll(except) {
    document.querySelectorAll(".aol-lang.open").forEach(function (w) {
      if (w !== except) {
        w.classList.remove("open");
        var b = w.querySelector(".aol-lang-btn");
        if (b) b.setAttribute("aria-expanded", "false");
      }
    });
  }
  function makeSwitcher(extraClass) {
    var wrap = document.createElement("div");
    wrap.className = "aol-lang" + (extraClass ? " " + extraClass : "");
    wrap.setAttribute("data-no-i18n", "");
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "aol-lang-btn";
    btn.setAttribute("aria-haspopup", "true");
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-label", LABELS[current.code] + ": " + current.name);
    btn.title = LABELS[current.code];
    btn.innerHTML = flagSVG(current.flag) +
      '<span class="aol-lang-code">' + current.short + "</span>" +
      '<span class="aol-lang-caret" aria-hidden="true">▾</span>';
    var menu = document.createElement("div");
    menu.className = "aol-lang-menu";
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", LABELS[current.code]);
    LANGS.forEach(function (l) {
      var opt = document.createElement("button");
      opt.type = "button";
      opt.className = "aol-lang-opt" + (l.code === current.code ? " active" : "");
      opt.setAttribute("role", "menuitemradio");
      opt.setAttribute("aria-checked", l.code === current.code ? "true" : "false");
      opt.setAttribute("lang", l.htmlLang);
      opt.innerHTML = flagSVG(l.flag) + '<span>' + l.name + "</span>" +
        (l.code === current.code ? '<span class="aol-lang-check" aria-hidden="true">✓</span>' : "");
      opt.addEventListener("click", function () {
        if (l.code !== current.code) {
          try { localStorage.setItem("aol-lang", l.code); } catch (e) {}
          location.reload();
        } else {
          closeAll(null);
        }
      });
      menu.appendChild(opt);
    });
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = wrap.classList.contains("open");
      closeAll(wrap);
      wrap.classList.toggle("open", !open);
      btn.setAttribute("aria-expanded", String(!open));
    });
    wrap.appendChild(btn);
    wrap.appendChild(menu);
    return wrap;
  }

  function ensureButtons() {
    if (!document.body) return;
    /* AOL 2 tem seletor próprio ligado ao aol-lang: não injetar outro. */
    if (isAol2Page()) {
      document.querySelectorAll(".aol-lang-fixed").forEach(function (w) { w.remove(); });
      return;
    }
    var tools = document.querySelector(".geco-tools");
    var discord = document.querySelector(".geco-nav .discord-ico, .nav-inner .discord-ico");
    if (tools) {
      /* GECO: idioma na ponta direita, antes do hamburger. */
      if (!tools.querySelector(".aol-lang")) {
        var burger = tools.querySelector(".hamburger");
        if (burger) burger.before(makeSwitcher(""));
        else tools.appendChild(makeSwitcher(""));
      }
    } else if (discord) {
      if (!document.querySelector(".nav-inner .aol-lang")) {
        var anchor = document.querySelector(".nav-inner .server-ball") ||
          document.querySelector(".nav-inner .aol2-login") || discord;
        anchor.after(makeSwitcher(""));
      }
    } else if (!document.querySelector(".aol-lang-fixed")) {
      document.body.appendChild(makeSwitcher("aol-lang-fixed"));
    }
    var panel = document.querySelector(".mobile-panel");
    if (panel && !panel.querySelector(".aol-lang")) {
      var row = document.createElement("div");
      row.className = "aol-lang-row";
      row.setAttribute("data-no-i18n", "");
      var label = document.createElement("span");
      label.className = "aol-lang-row-label";
      label.textContent = LABELS[current.code];
      row.appendChild(label);
      row.appendChild(makeSwitcher("aol-lang-inpanel"));
      var links = panel.querySelectorAll(":scope > a");
      var discordLink = null;
      links.forEach(function (a) { if (/discord\.gg/.test(a.href || "")) discordLink = a; });
      if (discordLink) discordLink.after(row);
      else panel.appendChild(row);
    }
  }
  document.addEventListener("click", function (e) {
    if (!e.target.closest(".aol-lang")) closeAll(null);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeAll(null);
  });

  if (document.body) ensureButtons();
  else document.addEventListener("DOMContentLoaded", ensureButtons);

  if (current.code === "pt-BR") return; /* padrão: só o botão, sem dicionário */

  /* ---------- tradução ---------- */
  var dict = {};
  var cache = {};
  /* v2: invalida caches antigos (podiam guardar tradução de outro idioma
     ou lote parcial). Cache é sempre por idioma + texto-fonte PT. */
  var cacheKey = "aol-i18n-cache-v2-" + current.code;
  try { cache = JSON.parse(localStorage.getItem(cacheKey) || "{}") || {}; } catch (e) { cache = {}; }
  /* Só estes nomes ficam sem traduzir. Palavra comum de uma palavra só
     (classe, cargo, estado) TEM que traduzir: Necromante, Paladino etc. */
  var BRAND_ONLY = /^(AOL|Adventure of Liberty|Red Forest|Red Fungo|Discord|Wiki|FAQ|DEV|DotzKurt|Rynzuk|Black Doom|CRIS|Cris|DEMON KURT|Demon Kurt|EVERTON|Everton|HINA|Hina|KAUE - OZY|OZY|Ozy|RYNZUK|BOUDICCEA|Boudicea)$/;
  var applying = false;
  /* Nós de texto que NÓS escrevemos (valor final), para o observer não
     retraduzir a própria tradução nem mandá-la para a tradução automática. */
  var ownWrites = new WeakMap();
  /* Valores de atributos que NÓS escrevemos, por elemento/atributo. Sem
     isto, observar atributos criaria loop com a nossa própria escrita. */
  var ownAttrWrites = new WeakMap();
  /* Índice minúsculo do dicionário: títulos vindos do painel podem vir
     em CAIXA ALTA (ex.: NECROMANTE) enquanto a chave é "Necromante".
     Sem isto eles caíam na tradução automática e, em filipino, voltavam
     em inglês (Necromancer/Vampire) em vez da forma do dicionário. */
  var dictLower = {};
  /* Valores já traduzidos NESTE idioma (dicionário + cache deste idioma):
     se um re-render copiar um texto já no idioma de destino, ele fica
     como está. Nunca misturar valores de outro idioma aqui. */
  var translatedValues = new Set(Object.values(cache));

  /* Textos compostos dinâmicos (aria-label/alt com nome, status, título):
     traduz o molde e, quando dá, a parte variável pelo dicionário. */
  var PATTERNS = [
    [/^Status do servidor: (.+)$/, { en: "Server status: $1", es: "Estado del servidor: $1", fil: "Status ng server: $1" }],
    [/^Ver destaque (.+)$/, { en: "View highlight $1", es: "Ver destacado $1", fil: "Tingnan ang tampok na $1" }],
    [/^Abrir notícia: (.+)$/, { en: "Open news: $1", es: "Abrir noticia: $1", fil: "Buksan ang balita: $1" }],
    [/^← Voltar para (.+)$/, { en: "← Back to $1", es: "← Volver a $1", fil: "← Bumalik sa $1" }],
    [/^Banner do canal (.+)$/, { en: "$1 channel banner", es: "Banner del canal $1", fil: "Banner ng channel ni $1" }],
    [/^(.+) — masculino e feminino lado a lado$/, { en: "$1 — male and female side by side", es: "$1 — masculino y femenino uno al lado del otro", fil: "$1 — lalaki at babae na magkatabi" }],
    [/^(.+) \| AOL — Adventure of Liberty$/, { en: "$1 | AOL — Adventure of Liberty", es: "$1 | AOL — Adventure of Liberty", fil: "$1 | AOL — Adventure of Liberty" }],
    [/^(.+) adicionado ao carrinho\.$/, { en: "$1 added to the cart.", es: "$1 añadido al carrito.", fil: "Naidagdag sa cart ang $1." }],
    [/^🔥 Restam só (\d+)!$/, { en: "🔥 Only $1 left!", es: "🔥 ¡Solo quedan $1!", fil: "🔥 $1 na lang ang natitira!" }],
    [/^Restam (\d+) em estoque$/, { en: "$1 in stock", es: "Quedan $1 en stock", fil: "$1 ang natitira" }],
    [/^Conquistado em (.+)$/, { en: "Earned on $1", es: "Conseguido el $1", fil: "Nakuha noong $1" }],
    [/^Atualizado em (.+)$/, { en: "Updated on $1", es: "Actualizado el $1", fil: "Na-update noong $1" }],
    [/^Conta de (.+) — opções da conta$/, { en: "$1's account — account options", es: "Cuenta de $1 — opciones de la cuenta", fil: "Account ni $1 — mga opsyon" }],
    [/^"(.+)" ainda não está à venda\.$/, { en: "\"$1\" is not for sale yet.", es: "\"$1\" todavía no está a la venta.", fil: "Hindi pa ibinebenta ang \"$1\"." }],
    [/^Estoque insuficiente para "(.+)"\.$/, { en: "Not enough stock for \"$1\".", es: "Stock insuficiente para \"$1\".", fil: "Kulang ang stock ng \"$1\"." }],
    [/^(.+) — seu voto$/, { en: "$1 — your vote", es: "$1 — tu voto", fil: "$1 — boto mo" }]
  ];
  function lookupDict(text) {
    if (Object.prototype.hasOwnProperty.call(dict, text)) return dict[text];
    var dst = dictLower[text.toLocaleLowerCase("pt-BR")];
    if (dst == null) return null;
    /* Fonte toda em caixa alta mantém a tradução em caixa alta. */
    if (/[A-Za-zÀ-ÿ]/.test(text) && text === text.toLocaleUpperCase("pt-BR"))
      return dst.toLocaleUpperCase(current.locale);
    return dst;
  }
  function lookupPattern(text) {
    for (var i = 0; i < PATTERNS.length; i++) {
      var m = text.match(PATTERNS[i][0]);
      if (!m) continue;
      var rest = m[1].trim();
      var restDst = lookup(rest);
      if (restDst == null) {
        /* Parte variável desconhecida com cara de texto PT (frase ou
           acento): deixa o texto inteiro para a tradução automática.
           Nome próprio solto entra como está no molde traduzido. */
        if (/\s/.test(rest) && /[À-ÿ]/.test(rest)) return null;
        restDst = rest;
      }
      return PATTERNS[i][1][current.code].replace("$1", restDst);
    }
    /* "Nome — Cargo" e "Nome - Cargo": traduz o cargo quando ele está
       no dicionário, sem mexer no nome da pessoa. */
    var dash = text.match(/^(.+?)(\s+[—–-]\s+)(.+)$/);
    if (dash) {
      var right = lookup(dash[3].trim());
      if (right != null) {
        var left = lookup(dash[1].trim());
        return (left != null ? left : dash[1].trim()) + dash[2] + right;
      }
    }
    return null;
  }
  function lookup(text) {
    var fromDict = lookupDict(text);
    if (fromDict != null) return fromDict;
    if (Object.prototype.hasOwnProperty.call(cache, text)) return cache[text];
    var pat = lookupPattern(text);
    if (pat != null) return pat;
    if (translatedValues.has(text)) return text;
    var m = text.match(/^(\d[\d.,]*)\s+(.+)$/);
    if (m) {
      var rest = lookup(m[2]);
      if (rest != null) return m[1] + " " + rest;
    }
    return null;
  }
  function translatable(text) {
    if (!text || text.length < 2) return false;
    if (!/[A-Za-zÀ-ÿ]/.test(text)) return false;
    if (/^(https?:\/\/|www\.|\/|#|assets\/|data:)/.test(text)) return false;
    if (/^[\w.+-]+@[\w-]+\.[\w.]+$/.test(text)) return false;
    if (BRAND_ONLY.test(text)) return false;
    return true;
  }

  /* fila da tradução automática (só para textos fora do dicionário) */
  var pending = new Map(); /* texto -> [{node, attr}] */
  var autoTimer = null;
  var autoRunning = false;
  function queueAuto(text, node, attr) {
    var known = lookup(text);
    if (known != null) { if (known !== text) applyTo(node, attr, text, known); return; }
    if (!translatable(text)) return;
    if (!pending.has(text)) pending.set(text, []);
    pending.get(text).push({ node: node, attr: attr });
    clearTimeout(autoTimer);
    autoTimer = setTimeout(flushAuto, 450);
  }
  function saveCache() {
    try {
      var keys = Object.keys(cache);
      if (keys.length > 800) keys.slice(0, keys.length - 800).forEach(function (k) { delete cache[k]; });
      localStorage.setItem(cacheKey, JSON.stringify(cache));
    } catch (e) {}
  }
  /* Traduz um lote; se a resposta vier inconsistente (separador perdido,
     parte faltando) ou a rede falhar, divide o lote ao meio e tenta de
     novo, até string única com retry. Nenhuma string é descartada em
     silêncio só porque o lote era grande. */
  function translateBatch(batch, jobs, tl, attempt) {
    var sep = "\n@@@AOL@@@\n";
    var url = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=pt&tl=" +
      encodeURIComponent(tl) + "&dt=t&q=" + encodeURIComponent(batch.join(sep));
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return r.json();
    }).then(function (data) {
      if (!data || !data[0]) throw new Error("empty");
      var joined = data[0].map(function (seg) { return seg[0] || ""; }).join("");
      var parts = joined.split(/\s*@@@\s*AOL\s*@@@\s*/);
      if (parts.length !== batch.length) throw new Error("parts " + parts.length + "/" + batch.length);
      var applied = 0;
      applying = true;
      batch.forEach(function (src, i) {
        var dst = (parts[i] || "").trim();
        if (!dst) return;
        cache[src] = dst;
        translatedValues.add(dst);
        applied++;
        (jobs.get(src) || []).forEach(function (ref) { applyTo(ref.node, ref.attr, src, dst); });
      });
      applying = false;
      saveCache();
      return applied;
    }).catch(function () {
      if (batch.length > 1) {
        var mid = Math.ceil(batch.length / 2);
        return translateBatch(batch.slice(0, mid), jobs, tl, 0).then(function (a) {
          return translateBatch(batch.slice(mid), jobs, tl, 0).then(function (b) { return a + b; });
        });
      }
      if (attempt < 2) {
        return new Promise(function (resolve) { setTimeout(resolve, 700 * (attempt + 1)); })
          .then(function () { return translateBatch(batch, jobs, tl, attempt + 1); });
      }
      return 0; /* falha persistente: fica em PT, sem travar o resto */
    });
  }
  function flushAuto() {
    if (autoRunning) { /* já traduzindo: reagenda para pegar o que chegou */
      clearTimeout(autoTimer);
      autoTimer = setTimeout(flushAuto, 600);
      return;
    }
    var jobs = pending;
    pending = new Map();
    /* O que já entrou no cache/dicionário nesse meio-tempo aplica direto,
       sem nova chamada (string repetida traduz uma vez, vale para todas). */
    var texts = [];
    jobs.forEach(function (refs, text) {
      var known = lookup(text);
      if (known != null) {
        if (known !== text) refs.forEach(function (ref) { applyTo(ref.node, ref.attr, text, known); });
      } else if (translatable(text)) texts.push(text);
    });
    if (!texts.length) return;
    autoRunning = true;
    var tl = current.code === "fil" ? "tl" : current.code;
    var batches = [];
    var batch = [], size = 0;
    texts.forEach(function (t) {
      if (size + t.length > 2400 && batch.length) { batches.push(batch); batch = []; size = 0; }
      batch.push(t); size += t.length + 12;
    });
    if (batch.length) batches.push(batch);
    /* Lotes em sequência (não em paralelo) para não tomar rate-limit e
       perder parte das strings quando há muito texto novo na página. */
    var chain = Promise.resolve(0);
    batches.forEach(function (b) {
      chain = chain.then(function (total) {
        return translateBatch(b, jobs, tl, 0).then(function (n) { return total + n; });
      });
    });
    chain.then(function (applied) {
      autoRunning = false;
      /* Re-render pode ter trocado os nós enquanto a tradução vinha:
         varre a página uma vez para aplicar o cache nos nós atuais. */
      if (applied > 0 && document.body) translateTree(document.body);
      if (pending.size) { clearTimeout(autoTimer); autoTimer = setTimeout(flushAuto, 300); }
    }).catch(function () { autoRunning = false; });
  }
  function rememberAttr(el, attr, value) {
    var byAttr = ownAttrWrites.get(el);
    if (!byAttr) { byAttr = {}; ownAttrWrites.set(el, byAttr); }
    byAttr[attr] = value;
  }
  function applyTo(node, attr, src, dst) {
    if (attr) {
      if (node.getAttribute && (node.getAttribute(attr) || "").trim() === src) {
        rememberAttr(node, attr, dst);
        node.setAttribute(attr, dst);
      }
    } else if (node.nodeValue != null && node.nodeValue.trim() === src) {
      node.nodeValue = node.nodeValue.replace(src, dst);
      ownWrites.set(node, node.nodeValue);
    }
  }

  function translateTextNode(node) {
    var raw = node.nodeValue;
    if (!raw || !raw.trim()) return;
    var text = raw.trim().replace(/\s+/g, " ");
    var dst = lookup(text);
    if (dst != null) {
      if (dst !== text) {
        var lead = raw.match(/^\s*/)[0], tail = raw.match(/\s*$/)[0];
        node.nodeValue = lead + dst + tail;
        ownWrites.set(node, node.nodeValue);
      }
    } else {
      queueAuto(text, node, null);
    }
  }
  function translateAttrs(el) {
    ["placeholder", "title", "aria-label", "alt"].forEach(function (attr) {
      var v = el.getAttribute && el.getAttribute(attr);
      if (!v || !v.trim()) return;
      var text = v.trim().replace(/\s+/g, " ");
      var dst = lookup(text);
      if (dst != null) {
        if (dst !== text) { rememberAttr(el, attr, dst); el.setAttribute(attr, dst); }
      }
      else queueAuto(text, el, attr);
    });
  }
  function skipped(el) {
    return !el || (el.closest && el.closest("script,style,code,[data-no-i18n]"));
  }
  function translateTree(root) {
    if (!root) return;
    applying = true;
    if (root.nodeType === 3) {
      if (!skipped(root.parentElement)) translateTextNode(root);
    } else if (root.nodeType === 1 && !skipped(root)) {
      if (root.matches && root.matches("[placeholder],[title],[aria-label],[alt]")) translateAttrs(root);
      root.querySelectorAll("[placeholder],[title],[aria-label],[alt]").forEach(function (el) {
        if (!skipped(el)) translateAttrs(el);
      });
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: function (n) {
          return skipped(n.parentElement) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
        }
      });
      var nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach(translateTextNode);
    }
    applying = false;
  }
  function translateMeta() {
    if (document.title) {
      var t = document.title.trim().replace(/\s+/g, " ");
      var dst = lookup(t);
      if (dst != null && dst !== t) document.title = dst;
    }
    var meta = document.querySelector('meta[name="description"]');
    if (meta && meta.content) {
      var text = meta.content.trim().replace(/\s+/g, " ");
      var d = lookup(text);
      if (d != null && d !== text) meta.content = d;
    }
  }

  /* alert() também traduz pelo dicionário/cache */
  var nativeAlert = window.alert;
  window.alert = function (msg) {
    var text = String(msg == null ? "" : msg).trim();
    var dst = lookup(text);
    return nativeAlert.call(window, dst != null ? dst : msg);
  };

  function start() {
    ensureButtons();
    translateMeta();
    translateTree(document.body);
    /* Sem flash: o menu nasce oculto (script inline no <head>) quando
       o idioma salvo não é PT e só aparece já traduzido. */
    var pending = document.getElementById("aol-lang-pending-style");
    if (pending) pending.remove();
    delete document.documentElement.dataset.aolLangPending;
    /* Fila de mutações pendentes: o main.js reconstrói menu/seções quando
       o conteúdo do Supabase chega (loadRemote) e logo em seguida a lista
       de notícias (loadNews), em lotes separados do MutationObserver.
       Acumular TODOS os lotes até o flush — processar só o último lote
       (debounce que cancela o anterior) perdia o menu/título em PT. */
    var queued = [];
    var flushTimer = null;
    function flushMutations() {
      flushTimer = null;
      var mutations = queued;
      queued = [];
      ensureButtons(); /* menu mobile é reconstruído pelo main.js */
      translateMeta();
      var roots = [];
      var charTargets = [];
      var attrTargets = [];
      mutations.forEach(function (m) {
        if (m.type === "characterData") charTargets.push(m.target);
        else if (m.type === "attributes") attrTargets.push(m);
        else m.addedNodes.forEach(function (n) { roots.push(n); });
      });
      /* Descarta raízes contidas em outra raiz do mesmo flush. */
      roots = roots.filter(function (n, i) {
        return !roots.some(function (o, j) {
          return j !== i && o.nodeType === 1 && o !== n && o.contains(n);
        });
      });
      roots.forEach(function (n) {
        if (n.isConnected !== false) translateTree(n);
      });
      /* Atributos reescritos pelo site (ex.: aria-label/title da bolinha
         de status a cada refresh) voltam em PT: retraduzir. A nossa
         própria escrita é reconhecida pelo ownAttrWrites e ignorada. */
      var seenAttr = new Set();
      attrTargets.forEach(function (m) {
        var el = m.target;
        if (!el || el.isConnected === false || skipped(el)) return;
        var own = ownAttrWrites.get(el);
        if (own && own[m.attributeName] === el.getAttribute(m.attributeName)) return;
        if (seenAttr.has(el)) return;
        seenAttr.add(el);
        applying = true;
        translateAttrs(el);
        applying = false;
      });
      charTargets.forEach(function (node) {
        if (node.isConnected === false) return;
        if (ownWrites.get(node) === node.nodeValue) return; /* escrita nossa */
        if (roots.some(function (o) { return o.nodeType === 1 && o.contains(node); })) return;
        if (!skipped(node.parentElement)) {
          applying = true;
          translateTextNode(node);
          applying = false;
        }
      });
    }
    var observer = new MutationObserver(function (mutations) {
      /* Nunca descartar lote: nem durante as nossas escritas (applying),
         pois um re-render do site pode cair no mesmo instante. As
         escritas nossas são reconhecidas pelo ownWrites no flush. */
      mutations.forEach(function (m) { queued.push(m); });
      if (!flushTimer) flushTimer = setTimeout(flushMutations, 50);
    });
    observer.observe(document.body, {
      childList: true, subtree: true, characterData: true,
      attributes: true,
      attributeFilter: ["placeholder", "title", "aria-label", "alt"]
    });
  }

  var script = document.createElement("script");
  script.src = "/js/i18n-" + current.code + ".js";
  script.onload = function () {
    dict = window.AOL_DICT || {};
    Object.keys(dict).forEach(function (k) {
      var lower = k.toLocaleLowerCase("pt-BR");
      if (!Object.prototype.hasOwnProperty.call(dictLower, lower)) dictLower[lower] = dict[k];
      translatedValues.add(dict[k]);
    });
    if (document.body) start();
    else document.addEventListener("DOMContentLoaded", start);
  };
  script.onerror = function () {
    /* sem dicionário: só o fallback automático */
    dict = {};
    if (document.body) start();
    else document.addEventListener("DOMContentLoaded", start);
  };
  document.head.appendChild(script);
})();
