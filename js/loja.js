/* AOL — Loja pública (/loja)
   Lê categorias/produtos de site_content, chave "loja" (editável em
   /admin/loja). Sem registro publicado, mostra itens de exemplo
   marcados RASCUNHO ILUSTRATIVO, preço a definir e sem botão de compra.
   Carrinho em localStorage; o pagamento é criado por /api/loja-checkout,
   que reconfirma os preços no servidor. */
(function () {
  "use strict";
  var SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
  var SUPABASE_ANON_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
  var CART_KEY = "aol-loja-carrinho";
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.from((c || document).querySelectorAll(s)); };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  };
  var assetUrl = function (p) {
    var s = String(p || ""); return s.indexOf("assets/") === 0 ? "/" + s : s;
  };
  var brl = function (cents) {
    return (Number(cents) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  };
  var RARITY = {
    comum: "Comum", incomum: "Incomum", raro: "Raro",
    epico: "Épico", lendario: "Lendário", mitico: "Mítico"
  };

  /* Vitrine de exemplo: só aparece enquanto não há produto publicado.
     Preço null de propósito — nada aqui é vendável. */
  var FALLBACK = {
    eyebrow: "Tesouros de Liberty",
    heading: "Loja Oficial",
    intro: "Pacotes, itens e relíquias do reino de Liberty. Escolha seu tesouro, monte o carrinho e finalize com Pix, cartão ou PayPal.",
    banner_image_url: "assets/banner-apoiadores.webp",
    categories: [
      { slug: "pacotes", name: "Pacotes", order: 1 },
      { slug: "itens", name: "Itens", order: 2 },
      { slug: "cosmeticos", name: "Cosméticos", order: 3 }
    ],
    products: [
      { slug: "pacote-fundador-exemplo", name: "Pacote do Fundador", category: "pacotes", rarity: "lendario", status: "rascunho", price_cents: null, old_price_cents: null, stock: null, destaque: true, order: 1, media_url: "assets/hero-mundo.webp", description: "Exemplo ilustrativo de pacote de lançamento. O conteúdo final e o preço serão definidos pela equipe do AOL." },
      { slug: "pacote-aventureiro-exemplo", name: "Pacote do Aventureiro", category: "pacotes", rarity: "epico", status: "rascunho", price_cents: null, old_price_cents: null, stock: null, destaque: false, order: 2, media_url: "assets/hero-classes.webp", description: "Exemplo ilustrativo de pacote para quem está começando a jornada em Liberty." },
      { slug: "item-raro-exemplo", name: "Relíquia da Red Forest", category: "itens", rarity: "raro", status: "rascunho", price_cents: null, old_price_cents: null, stock: null, destaque: false, order: 3, media_url: "assets/red-forest.webp", description: "Exemplo ilustrativo de item raro. Descrição final a definir pela equipe." },
      { slug: "item-dungeon-exemplo", name: "Tesouro do Ninho da Aranha", category: "itens", rarity: "epico", status: "rascunho", price_cents: null, old_price_cents: null, stock: null, destaque: false, order: 4, media_url: "assets/ninho-aranha.png", description: "Exemplo ilustrativo de recompensa ligada à dungeon Ninho da Aranha." },
      { slug: "cosmetico-exemplo", name: "Visual de Apoiador", category: "cosmeticos", rarity: "incomum", status: "rascunho", price_cents: null, old_price_cents: null, stock: null, destaque: false, order: 5, media_url: "assets/banner-apoiadores.webp", description: "Exemplo ilustrativo de cosmético exclusivo para apoiadores do reino." },
      { slug: "pacote-evento-exemplo", name: "Pacote de Evento", category: "pacotes", rarity: "mitico", status: "rascunho", price_cents: null, old_price_cents: null, stock: null, destaque: true, order: 6, media_url: "assets/banner-eventos.webp", description: "Exemplo ilustrativo de pacote limitado de evento. Preço e conteúdo a definir." }
    ]
  };

  var state = { config: null, products: [], categories: [], cat: "todos", query: "", ilustrativo: false };
  var cart = loadCart();
  var modalSlug = null;

  function loadCart() {
    try {
      var raw = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      return Array.isArray(raw) ? raw.filter(function (i) { return i && i.slug && i.qty > 0; }) : [];
    } catch (e) { return []; }
  }
  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {}
    renderCartCount();
    if (typeof newCheckoutKey === "function") newCheckoutKey();
  }
  function productBySlug(slug) {
    return state.products.filter(function (p) { return p.slug === slug; })[0] || null;
  }
  function buyable(p) {
    return p && p.status === "publicado" && p.price_cents != null && Number(p.price_cents) > 0 &&
      (p.stock == null || Number(p.stock) > 0);
  }
  function catName(slug) {
    var c = state.categories.filter(function (x) { return x.slug === slug; })[0];
    return c ? c.name : (slug || "");
  }
  function mediaHTML(p, cls) {
    var url = assetUrl(p.media_url || "");
    if (!url) return '<div class="' + cls + '"></div>';
    if (/\.(mp4|webm|mov)(\?|#|$)/i.test(url)) {
      return '<video class="' + cls + '" src="' + esc(url) + '" muted loop playsinline autoplay preload="metadata"></video>';
    }
    return '<img class="' + cls + '" src="' + esc(url) + '" alt="' + esc(p.name) + '" loading="lazy">';
  }
  function priceHTML(p) {
    if (p.price_cents == null) return '<span class="loja-price-tbd">Preço a definir</span>';
    var old = (p.old_price_cents != null && Number(p.old_price_cents) > Number(p.price_cents))
      ? '<span class="loja-price-old">' + brl(p.old_price_cents) + "</span>" : "";
    var txt = brl(p.price_cents).replace(/^R\$\s?/, "");
    var parts = txt.split(",");
    var inteiro = parts[0], centavos = parts.length > 1 ? "," + parts[1] : "";
    return old + '<span class="loja-price-now"><span class="preco-rs">R$</span>' +
      inteiro + (centavos ? '<span class="preco-centavos">' + centavos + "</span>" : "") + "</span>";
  }
  function offBadge(p) {
    if (p.price_cents == null || p.old_price_cents == null || Number(p.old_price_cents) <= Number(p.price_cents)) return "";
    var pct = Math.round((1 - Number(p.price_cents) / Number(p.old_price_cents)) * 100);
    return pct > 0 ? '<span class="loja-off">-' + pct + "%</span>" : "";
  }

  /* ---------- catálogo ---------- */
  function renderCats() {
    var box = $("#lojaCats");
    var cats = [{ slug: "todos", name: "Todos" }].concat(state.categories);
    box.innerHTML = cats.map(function (c) {
      return '<button type="button" role="tab" class="loja-cat' + (state.cat === c.slug ? " active" : "") +
        '" data-cat="' + esc(c.slug) + '">' + esc(c.name) + "</button>";
    }).join("");
    $$(".loja-cat", box).forEach(function (b) {
      b.addEventListener("click", function () { state.cat = b.getAttribute("data-cat"); renderCats(); renderGrid(); });
    });
  }
  function visibleProducts() {
    var q = state.query.trim().toLowerCase();
    return state.products.filter(function (p) {
      if (state.cat !== "todos" && p.category !== state.cat) return false;
      if (q && (p.name + " " + (p.description || "") + " " + catName(p.category)).toLowerCase().indexOf(q) === -1) return false;
      return true;
    }).sort(function (a, b) {
      return (b.destaque ? 1 : 0) - (a.destaque ? 1 : 0) || (a.order || 0) - (b.order || 0);
    });
  }
  /* Card mostra só o resumo breve; a descrição completa abre no detalhe.
     Produto antigo sem resumo: usa o começo da descrição (nada se perde). */
  function summaryOf(p) {
    if (p.summary) return p.summary;
    var d = String(p.description || "");
    return d.length > 110 ? d.slice(0, 107).trim() + "…" : d;
  }
  /* Estoque: placa do reino (canto cortado, losango), sem emoji/glow/pulso. */
  function stockHTML(p, big) {
    if (p.status === "esgotado" || (p.stock != null && Number(p.stock) <= 0 && p.status === "publicado"))
      return '<span class="loja-stock loja-stock-out' + (big ? " loja-stock-big" : "") + '">Esgotado</span>';
    if (p.stock == null || p.status !== "publicado") return "";
    var n = Number(p.stock);
    var low = n <= 10;
    return '<span class="loja-stock' + (low ? " loja-stock-low" : "") + (big ? " loja-stock-big" : "") + '">' +
      (low ? "Restam só " + n : "Em estoque · " + n) + "</span>";
  }
  function renderGrid() {
    var grid = $("#lojaGrid");
    var items = visibleProducts();
    $("#lojaEmpty").hidden = items.length > 0;
    grid.innerHTML = items.map(function (p) {
      var badge = p.status === "rascunho"
        ? '<span class="loja-badge loja-badge-draft">Rascunho ilustrativo</span>'
        : p.status === "em_breve"
          ? '<span class="loja-badge loja-badge-draft">Em breve</span>'
        : p.status === "esgotado"
          ? '<span class="loja-badge loja-badge-off">Esgotado</span>'
          : (p.destaque ? '<span class="loja-badge">Destaque</span>' : "");
      var action = p.button_link
        ? '<a class="loja-btn loja-btn-gold" href="' + esc(p.button_link) + '">' + esc(p.button_label || "Saiba mais") + "</a>"
        : buyable(p)
        ? '<button class="loja-btn loja-btn-gold" type="button" data-add="' + esc(p.slug) + '">Comprar</button>'
        : '<button class="loja-btn loja-btn-ghost" type="button" disabled>' +
          (p.status === "esgotado" ? "Esgotado" : "Em breve") + "</button>";
      var stock = stockHTML(p);
      return '<article class="loja-card">' +
        '<div class="loja-card-media" data-open="' + esc(p.slug) + '" role="button" tabindex="0" aria-label="' + esc(p.name) + '">' +
          mediaHTML(p, "") + badge + offBadge(p) + "</div>" +
        '<div class="loja-card-body">' +
          '<p class="loja-card-cat">' + esc(catName(p.category)) + "</p>" +
          '<h3 data-open="' + esc(p.slug) + '">' + esc(p.name) + "</h3>" +
          (p.rarity ? '<p class="loja-rarity rar-' + esc(p.rarity) + '">' + esc(RARITY[p.rarity] || p.rarity) + "</p>" : "") +
          '<p class="loja-card-desc">' + esc(summaryOf(p)) + "</p>" + stock +
          '<div class="loja-card-foot"><div class="loja-price">' + priceHTML(p) + "</div>" + action + "</div>" +
        "</div></article>";
    }).join("");
    $$("[data-open]", grid).forEach(function (el) {
      el.addEventListener("click", function () { openModal(el.getAttribute("data-open"), true); });
      el.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openModal(el.getAttribute("data-open"), true); }
      });
    });
    $$("[data-add]", grid).forEach(function (b) {
      b.addEventListener("click", function () { addToCart(b.getAttribute("data-add"), 1); });
    });
  }

  /* ---------- detalhe (?item=slug) ---------- */
  function openModal(slug, push) {
    var p = productBySlug(slug);
    if (!p) return;
    modalSlug = slug;
    $("#lojaModalMedia").innerHTML = mediaHTML(p, "");
    $("#lojaModalCat").textContent = catName(p.category) + (p.status === "rascunho" ? " • Rascunho ilustrativo" : "");
    $("#lojaModalName").textContent = p.name;
    var rar = $("#lojaModalRarity");
    rar.className = "loja-modal-rarity loja-rarity" + (p.rarity ? " rar-" + p.rarity : "");
    rar.textContent = p.rarity ? (RARITY[p.rarity] || p.rarity) : "";
    $("#lojaModalDesc").textContent = p.description || p.summary || "";
    $("#lojaModalStock").innerHTML = stockHTML(p, true);
    $("#lojaModalPrice").innerHTML = priceHTML(p);
    $("#lojaModalQty").value = 1;
    var can = buyable(p);
    $("#lojaModalQtyWrap").style.display = can ? "" : "none";
    var add = $("#lojaModalAdd");
    if (p.button_link) {
      add.disabled = false;
      add.textContent = p.button_label || "Saiba mais";
      add.onclick = function () { location.href = p.button_link; };
    } else {
      add.onclick = null;
      add.disabled = !can;
      add.textContent = can ? "Adicionar ao carrinho" : (p.status === "esgotado" ? "Esgotado" : "Em breve");
    }
    $("#lojaModal").hidden = false;
    document.body.style.overflow = "hidden";
    if (push) {
      try { history.replaceState(null, "", "/loja?item=" + encodeURIComponent(slug)); } catch (e) {}
    }
  }
  function closeModal() {
    $("#lojaModal").hidden = true;
    modalSlug = null;
    document.body.style.overflow = "";
    try { history.replaceState(null, "", "/loja"); } catch (e) {}
  }

  /* ---------- carrinho ---------- */
  function addToCart(slug, qty) {
    var p = productBySlug(slug);
    if (!buyable(p)) { toast("Este item ainda não está à venda."); return; }
    var line = cart.filter(function (i) { return i.slug === slug; })[0];
    var max = p.stock != null ? Number(p.stock) : 99;
    if (line) line.qty = Math.min(max, line.qty + qty);
    else cart.push({ slug: slug, qty: Math.min(max, qty) });
    saveCart();
    toast(p.name + " adicionado ao carrinho.");
    renderDrawer();
  }
  function cartLines() {
    return cart.map(function (i) {
      var p = productBySlug(i.slug);
      return p && buyable(p) ? { product: p, qty: i.qty } : null;
    }).filter(Boolean);
  }
  function cartTotal() {
    return cartLines().reduce(function (sum, l) { return sum + Number(l.product.price_cents) * l.qty; }, 0);
  }
  function renderCartCount() {
    var n = cart.reduce(function (s, i) { return s + i.qty; }, 0);
    $$("[data-cart-count]").forEach(function (el) { el.textContent = n; el.hidden = n === 0; });
  }
  function renderDrawer() {
    var lines = cartLines();
    var box = $("#lojaDrawerItems");
    if (!lines.length) {
      box.innerHTML = '<p class="loja-cart-empty">Seu carrinho está vazio.<br>Explore a loja e escolha um tesouro de Liberty.</p>';
    } else {
      box.innerHTML = lines.map(function (l) {
        var p = l.product;
        return '<div class="loja-cart-item">' + mediaHTML(p, "") +
          "<div><h4>" + esc(p.name) + '</h4><div class="loja-price">' + priceHTML(p) + "</div>" +
          '<button class="loja-cart-remove" type="button" data-remove="' + esc(p.slug) + '">Remover</button></div>' +
          '<div class="loja-qty"><button type="button" data-dec="' + esc(p.slug) + '" aria-label="Diminuir">−</button>' +
          '<input type="number" value="' + l.qty + '" min="1" max="99" data-qty-input="' + esc(p.slug) + '" aria-label="Quantidade">' +
          '<button type="button" data-inc="' + esc(p.slug) + '" aria-label="Aumentar">+</button></div></div>';
      }).join("");
    }
    $("#lojaDrawerTotal").textContent = brl(cartTotal());
    $("#lojaGoCheckout").disabled = !lines.length;
    if (typeof renderCartPage === "function") renderCartPage();
    $$("[data-remove]", box).forEach(function (b) {
      b.addEventListener("click", function () {
        cart = cart.filter(function (i) { return i.slug !== b.getAttribute("data-remove"); });
        saveCart(); renderDrawer(); renderResumo();
      });
    });
    $$("[data-inc],[data-dec]", box).forEach(function (b) {
      b.addEventListener("click", function () {
        var slug = b.getAttribute("data-inc") || b.getAttribute("data-dec");
        var delta = b.hasAttribute("data-inc") ? 1 : -1;
        setQty(slug, (cart.filter(function (i) { return i.slug === slug; })[0] || {}).qty + delta);
      });
    });
    $$("[data-qty-input]", box).forEach(function (input) {
      input.addEventListener("change", function () {
        setQty(input.getAttribute("data-qty-input"), parseInt(input.value, 10) || 1);
      });
    });
  }
  function setQty(slug, qty) {
    var p = productBySlug(slug);
    var max = p && p.stock != null ? Number(p.stock) : 99;
    qty = Math.max(1, Math.min(max, qty || 1));
    cart.forEach(function (i) { if (i.slug === slug) i.qty = qty; });
    saveCart(); renderDrawer(); renderResumo();
  }
  function openDrawer() {
    renderDrawer();
    $("#lojaDrawerWrap").hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeDrawer() {
    $("#lojaDrawerWrap").hidden = true;
    document.body.style.overflow = "";
  }

  /* ---------- carrinho (página) + checkout em etapas ---------- */
  function clearCart() {
    if (!cart.length) { toast("Seu carrinho já está vazio."); return; }
    if (!window.confirm("Limpar o carrinho? Todos os itens serão removidos.")) return;
    cart = []; saveCart(); renderDrawer(); renderResumo();
    toast("Carrinho limpo.");
  }
  function renderCartPage() {
    var box = $("#lojaCartItems"); if (!box) return;
    var lines = cartLines();
    var n = lines.reduce(function (sum, l) { return sum + l.qty; }, 0);
    $("#lojaCartCountLabel").textContent = n === 1 ? "1 item" : n + " itens";
    $("#lojaCartEmpty").hidden = lines.length > 0;
    $("#lojaClearCart").hidden = !lines.length;
    $("#lojaCartCheckout").disabled = !lines.length;
    box.innerHTML = lines.map(function (l) {
      var pr = l.product;
      return '<article class="loja-cart-line">' + mediaHTML(pr, "loja-cart-line-media") +
        '<div class="loja-cart-line-info"><p class="loja-card-cat">' + esc(catName(pr.category)) + "</p>" +
        "<h4>" + esc(pr.name) + '</h4><div class="loja-price">' + priceHTML(pr) + "</div>" +
        '<button class="loja-cart-remove" type="button" data-remove="' + esc(pr.slug) + '">Remover</button></div>' +
        '<div class="loja-cart-line-side"><div class="loja-qty">' +
        '<button type="button" data-dec="' + esc(pr.slug) + '" aria-label="Diminuir quantidade">−</button>' +
        '<input type="number" value="' + l.qty + '" min="1" max="99" data-qty-input="' + esc(pr.slug) + '" aria-label="Quantidade">' +
        '<button type="button" data-inc="' + esc(pr.slug) + '" aria-label="Aumentar quantidade">+</button></div>' +
        '<div class="loja-line-subtotal"><span>Subtotal</span><strong>' +
        brl(Number(pr.price_cents) * l.qty) + "</strong></div></div></article>";
    }).join("");
    $("#lojaCartSubtotal").textContent = brl(cartTotal());
    $("#lojaCartTotal").textContent = brl(cartTotal());
    $$("[data-remove]", box).forEach(function (b) {
      b.addEventListener("click", function () {
        cart = cart.filter(function (i) { return i.slug !== b.getAttribute("data-remove"); });
        saveCart(); renderDrawer(); renderResumo();
      });
    });
    $$("[data-inc],[data-dec]", box).forEach(function (b) {
      b.addEventListener("click", function () {
        var slug = b.getAttribute("data-inc") || b.getAttribute("data-dec");
        var delta = b.hasAttribute("data-inc") ? 1 : -1;
        setQty(slug, (cart.filter(function (i) { return i.slug === slug; })[0] || {}).qty + delta);
      });
    });
    $$("[data-qty-input]", box).forEach(function (input) {
      input.addEventListener("change", function () {
        setQty(input.getAttribute("data-qty-input"), parseInt(input.value, 10) || 1);
      });
    });
  }
  function showView(name) {
    $("#lojaCatalogo").hidden = name !== "loja";
    var hero = $(".loja-hero"); if (hero) hero.hidden = name !== "loja";
    $("#lojaCarrinho").hidden = name !== "carrinho";
    $("#lojaCheckout").hidden = name !== "checkout";
    try {
      history.replaceState(null, "", name === "carrinho" ? "/carrinho"
        : name === "checkout" ? "/loja#checkout" : "/loja");
    } catch (e) {}
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function showCartPage() { closeDrawer(); renderCartPage(); showView("carrinho"); }
  function renderResumo() {
    var lines = cartLines();
    var box = $("#lojaResumo"); if (!box) return;
    box.innerHTML = lines.length
      ? lines.map(function (l) {
          return '<div class="loja-resumo-item">' + mediaHTML(l.product, "loja-resumo-media") +
            "<span>" + esc(l.product.name) + " × " + l.qty +
            "</span><strong>" + brl(Number(l.product.price_cents) * l.qty) + "</strong></div>";
        }).join("")
      : '<p class="loja-hint">Carrinho vazio.</p>';
    $("#lojaTotal").textContent = brl(cartTotal());
    var sub = $("#lojaSubtotal"); if (sub) sub.textContent = brl(cartTotal());
    var t3 = $("#lojaTotalStep3"); if (t3) t3.textContent = brl(cartTotal());
  }
  var wizStep = 1;
  function gotoStep(n) {
    wizStep = n;
    $$(".loja-wiz-card").forEach(function (card) {
      var active = Number(card.getAttribute("data-step")) === n;
      card.hidden = !active;
      if (active) { card.classList.remove("loja-wiz-in"); void card.offsetWidth; card.classList.add("loja-wiz-in"); }
    });
    $$("#lojaProgress li").forEach(function (li) {
      var k = Number(li.getAttribute("data-progress"));
      li.classList.toggle("active", k === n);
      li.classList.toggle("done", k < n);
    });
    checkoutError("");
    var card = $('.loja-wiz-card[data-step="' + n + '"]');
    if (card) card.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function validateStep(n) {
    var form = $("#lojaCheckoutForm");
    if (n === 1) {
      if (!form.nome.value.trim()) { checkoutError("Informe seu nome completo."); form.nome.focus(); return false; }
      if (form.telefone.value.replace(/\D/g, "").length < 8) { checkoutError("Informe um telefone válido (com DDD)."); form.telefone.focus(); return false; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.value.trim())) { checkoutError("Informe um e-mail válido."); form.email.focus(); return false; }
      if (!form.personagem.value.trim()) { checkoutError("Informe o nome no jogo para a entrega."); form.personagem.focus(); return false; }
    }
    if (n === 2) {
      if (!cartLines().length) { checkoutError("Seu carrinho está vazio."); return false; }
      if (!$("#lojaAceite").checked) { checkoutError("Para continuar, aceite os Termos, a Privacidade e as regras de Compras e Reembolsos."); $("#lojaAceite").focus(); return false; }
    }
    return true;
  }

  /* Só compra logado (Kaue 29/12): finalizar sem login abre o painel
     de login (com Registrar — criar conta), preserva o carrinho
     (localStorage) e volta ao checkout após logar. A sessão é provada
     no servidor do amigo (POST /conta/dados, cookie HttpOnly). */
  var CONTA_API = location.hostname === "localhost"
    ? "http://localhost:7781" : "https://contas.adventureofliberty.com";
  var sessaoLoja = null;
  function conferirSessao() {
    return fetch(CONTA_API + "/conta/dados", {
      method: "POST", credentials: "include", cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idioma: "pt" })
    }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        sessaoLoja = d && d.ok ? { login: d.login || "", personagem: d.personagem || "" } : null;
        return sessaoLoja;
      }).catch(function () { sessaoLoja = null; return null; });
  }
  function exigirLogin() {
    try { sessionStorage.setItem("aol-loja-voltar-checkout", "1"); } catch (e) {}
    saveCart();
    toast("Para finalizar a compra, entre na sua conta — ou crie uma. Seu carrinho fica salvo.");
    var btn = document.querySelector(".aol2-login-btn");
    if (btn) { btn.click(); btn.scrollIntoView({ behavior: "smooth", block: "center" }); }
    else location.href = "/conta";
  }
  async function showCheckout() {
    if (!cartLines().length) { toast("Seu carrinho está vazio."); showCartPage(); return; }
    if (!(await conferirSessao())) { exigirLogin(); return; }
    closeDrawer();
    renderResumo();
    syncPayOptions();
    showView("checkout");
    gotoStep(1);
  }
  function hideCheckout() { showView("loja"); }
  function showConfirmation(msg) {
    $("#lojaConfirmText").textContent = msg;
    showView("checkout");
    gotoStep(5);
  }
  function checkoutError(msg) {
    var el = $("#lojaCheckoutError");
    el.textContent = msg;
    el.hidden = !msg;
    if (msg) el.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function syncPayOptions() {
    var form = $("#lojaCheckoutForm");
    var br = !form.pais || form.pais.value === "BR";
    var pix = form.querySelector('input[name="pagamento"][value="pix"]');
    if (pix) {
      pix.disabled = !br;
      $("#lojaPayPixWrap").classList.toggle("loja-pay-disabled", !br);
      $("#lojaPixHint").textContent = br
        ? "Aprovação rápida, só para Brasil em real (BRL), no formulário seguro do Stripe aqui na loja."
        : "Pix é só para Brasil (BRL). Para o seu país, use cartão internacional ou PayPal.";
      if (!br && pix.checked) form.querySelector('input[name="pagamento"][value="cartao"]').checked = true;
    }
  }
  /* Checkout EMBUTIDO: Stripe Embedded Checkout / botões PayPal
     montados nesta página. Chave de idempotência por tentativa:
     duplo clique/retry reaproveita o mesmo pedido no servidor. */
  var checkoutKey = null, embeddedCheckout = null;
  function newCheckoutKey() {
    checkoutKey = "aol_" + (window.crypto && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, "")
      : String(Date.now()) + Math.random().toString(16).slice(2));
    return checkoutKey;
  }
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var el = document.createElement("script");
      el.src = src; el.onload = resolve;
      el.onerror = function () { reject(new Error("script")); };
      document.head.appendChild(el);
    });
  }
  function embeddedHint(msg) { $("#lojaEmbeddedHint").textContent = msg || ""; }
  async function mountStripe(data) {
    if (!window.Stripe) await loadScript("https://js.stripe.com/v3");
    var stripe = window.Stripe(data.publishable_key);
    var init = stripe.initEmbeddedCheckout || stripe.createEmbeddedCheckoutPage;
    embeddedCheckout = await init.call(stripe, { clientSecret: data.client_secret });
    embeddedCheckout.mount("#lojaStripeEmbedded");
    embeddedHint(data.payment_methods.indexOf("pix") !== -1
      ? "Escolha Pix ou cartão no formulário seguro acima, sem sair da loja."
      : "Cartão internacional no formulário seguro acima, sem sair da loja (cobrado em BRL).");
  }
  async function mountPaypal(data) {
    if (!window.paypal) {
      await loadScript("https://www.paypal.com/sdk/js?client-id=" +
        encodeURIComponent(data.client_id) + "&currency=BRL&intent=capture");
    }
    embeddedHint("Confirme no botão do PayPal acima, sem sair da loja.");
    await window.paypal.Buttons({
      createOrder: function () { return data.order_id; },
      onApprove: async function (actions) {
        embeddedHint("Confirmando o pagamento no servidor…");
        try {
          var res = await fetch("/api/loja-paypal-capture", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ order_id: actions.orderID || data.order_id })
          });
          var out = await res.json().catch(function () { return {}; });
          if (res.ok && out.ok) {
            cart = []; saveCart(); newCheckoutKey(); renderDrawer();
            showConfirmation(out.delivery_status === "entregue"
              ? "Pagamento confirmado e entrega concluída no personagem informado. Obrigado por apoiar o AOL!"
              : "Pagamento confirmado! A entrega no personagem informado está sendo processada pela equipe. Guarde o comprovante do PayPal.");
          } else {
            checkoutError(out.message || "Não foi possível confirmar o pagamento no PayPal.");
            embeddedHint("");
          }
        } catch (e) {
          checkoutError("Falha de conexão ao confirmar o pagamento. Se o PayPal cobrou, fale com a equipe pelo Suporte.");
          embeddedHint("");
        }
      },
      onCancel: function () { embeddedHint("Pagamento cancelado — nenhum valor foi cobrado."); },
      onError: function () { checkoutError("O PayPal recusou o pagamento. Tente novamente ou use Pix/cartão."); }
    }).render("#lojaPaypalButtons");
  }
  async function submitCheckout(ev) {
    ev.preventDefault();
    checkoutError("");
    var form = ev.target;
    if (!validateStep(1)) { gotoStep(1); return; }
    if (!validateStep(2)) { gotoStep(2); return; }
    var nome = form.nome.value.trim();
    var email = form.email.value.trim();
    var personagem = form.personagem.value.trim();
    var lines = cartLines();
    if (!lines.length) { checkoutError("Seu carrinho está vazio."); return; }
    if (!(await conferirSessao())) { exigirLogin(); return; }
    var method = (form.querySelector('input[name="pagamento"]:checked') || {}).value || "pix";
    var provider = method === "paypal" ? "paypal" : "stripe";
    var pais = (form.pais && form.pais.value) || "BR";
    var btn = $("#lojaPayBtn");
    btn.disabled = true;
    btn.textContent = "Preparando pagamento…";
    $("#lojaPayStepSub").textContent = method === "pix"
      ? "Pague com Pix no formulário seguro abaixo — o QR Code e o código copia-e-cola aparecem aqui, sem sair da loja."
      : method === "cartao"
        ? "Informe o cartão no formulário seguro do Stripe abaixo, sem sair da loja."
        : "Confirme no PayPal abaixo, sem sair da loja.";
    gotoStep(4);
    embeddedHint("Preparando o pagamento seguro…");
    try {
      if (embeddedCheckout && embeddedCheckout.destroy) embeddedCheckout.destroy();
      $("#lojaStripeEmbedded").innerHTML = "";
      $("#lojaPaypalButtons").innerHTML = "";
      var res = await fetch("/api/loja-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: provider,
          country: pais, currency: "BRL",
          idempotency_key: checkoutKey || newCheckoutKey(),
          items: lines.map(function (l) { return { slug: l.product.slug, qty: l.qty }; }),
          sessao: sessaoLoja,
          customer: {
            nome: nome, email: email, personagem: personagem,
            telefone: form.telefone.value.trim(),
            observacoes: form.observacoes.value.trim()
          }
        })
      });
      var data = await res.json().catch(function () { return {}; });
      if (res.ok && data.ja_pago) {
        cart = []; saveCart(); newCheckoutKey(); renderDrawer();
        showConfirmation("Este pedido já estava pago — nenhum valor novo foi cobrado. A entrega é feita no personagem informado.");
        return;
      }
      if (res.ok && data.provider === "stripe" && data.client_secret) {
        try { sessionStorage.setItem("aol-loja-pedido-pendente", data.order_key || ""); } catch (e) {}
        await mountStripe(data); return;
      }
      if (res.ok && data.provider === "paypal" && data.order_id) { await mountPaypal(data); return; }
      if (res.status === 401) { gotoStep(1); exigirLogin(); return; }
      /* Erro definitivo do servidor: nova tentativa = novo pedido. */
      if (res.status !== 502) newCheckoutKey();
      gotoStep(3);
      checkoutError(data.message || data.error ||
        "Não foi possível iniciar o pagamento agora. Tente novamente em instantes.");
    } catch (e) {
      gotoStep(3);
      checkoutError("Falha de conexão ao iniciar o pagamento. Verifique sua internet e tente de novo.");
    } finally {
      btn.disabled = false;
      btn.textContent = "Ir para o pagamento →";
    }
  }
  /* Retorno do Stripe (Pix/cartão): quem confirma é o servidor
     (/api/loja-pedido + webhook), nunca o parâmetro da URL. */
  async function checkReturnOrder(orderKey) {
    var ok = $("#lojaSuccess"), notice = $("#lojaNotice");
    notice.textContent = "Confirmando seu pagamento com o provedor…";
    notice.hidden = false;
    for (var i = 0; i < 40; i++) {
      try {
        var res = await fetch("/api/loja-pedido?pedido=" + encodeURIComponent(orderKey));
        var data = await res.json().catch(function () { return {}; });
        if (res.ok && (data.status === "pago" || data.status === "entregue")) {
          cart = []; saveCart(); notice.hidden = true; renderDrawer();
          try { sessionStorage.removeItem("aol-loja-pedido-pendente"); } catch (e) {}
          history.replaceState(null, "", "/loja");
          showConfirmation(data.delivery_status === "entregue"
            ? "Pagamento confirmado e entrega concluída no personagem informado. Obrigado por apoiar o AOL!"
            : "Pagamento confirmado! A entrega no personagem informado está sendo processada. Guarde o comprovante do provedor.");
          return;
        }
        if (res.ok && ["falhou", "cancelado", "reembolsado", "chargeback"].indexOf(data.status) !== -1) {
          notice.textContent = "Este pagamento não foi concluído — nenhum item foi entregue. Seu carrinho continua salvo.";
          return;
        }
      } catch (e) {}
      await new Promise(function (r) { setTimeout(r, 3000); });
    }
    notice.textContent = "Pagamento ainda em confirmação (Pix pode levar alguns instantes). " +
      "Você receberá o e-mail de confirmação e a compra aparecerá no Histórico do Gerenciar Conta. " +
      "Se já pagou e nada chegar em alguns minutos, fale com a equipe pelo Suporte com o comprovante.";
  }

  var toastTimer = null;
  function toast(msg) {
    var t = $("#lojaToast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 3200);
  }

  /* ---------- carga ---------- */
  function applyConfig(cfg, ilustrativo) {
    state.config = cfg;
    state.ilustrativo = !!ilustrativo;
    state.categories = (cfg.categories || []).slice()
      .sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    state.products = (cfg.products || []).filter(function (p) { return p && p.slug && p.name; });
    if (cfg.eyebrow) $("#lojaEyebrow").textContent = cfg.eyebrow;
    if (cfg.heading) $("#lojaHeading").textContent = cfg.heading;
    if (cfg.intro) $("#lojaIntro").textContent = cfg.intro;
    if (cfg.banner_image_url) $("#lojaBanner").src = assetUrl(cfg.banner_image_url);
    var notice = $("#lojaNotice");
    if (ilustrativo) {
      notice.textContent = "A loja está sendo preparada: os itens abaixo são exemplos ilustrativos (rascunho), com preço a definir — ainda não estão à venda.";
      notice.hidden = false;
    } else notice.hidden = true;
    /* limpa do carrinho o que não é mais comprável */
    cart = cart.filter(function (i) { return buyable(productBySlug(i.slug)); });
    saveCart();
    renderCats();
    renderGrid();
    renderDrawer();
    var item = new URLSearchParams(location.search).get("item");
    if (item) openModal(item, false);
    if (location.pathname.replace(/\/$/, "") === "/carrinho" || location.hash === "#carrinho") showCartPage();
    else if (location.hash === "#checkout" && cartLines().length) showCheckout();
  }
  var lastLojaHash = "";
  async function load(silent) {
    var params = new URLSearchParams(location.search);
    var pendente = "";
    if (silent) params = new URLSearchParams();
    if (!silent) { try { pendente = sessionStorage.getItem("aol-loja-pedido-pendente") || ""; } catch (e) {} }
    if (params.get("pedido") || pendente) {
      checkReturnOrder(params.get("pedido") || pendente);
    } else if (params.get("sucesso") === "1" || params.get("retorno") === "1") {
      var n0 = $("#lojaNotice");
      n0.textContent = "Se você acabou de pagar, a confirmação chega pelo provedor e a entrega é feita no personagem informado. Guarde o comprovante.";
      n0.hidden = false;
    } else if (params.get("cancelado") === "1") {
      var n = $("#lojaNotice");
      n.textContent = "Pagamento cancelado — nenhum valor foi cobrado. Seu carrinho continua salvo.";
      n.hidden = false;
    }
    try {
      var res = await fetch(SUPABASE_URL + "/rest/v1/site_content?select=data&key=eq.loja", {
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY },
        cache: "no-store"
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      var rows = await res.json();
      var cfg = rows && rows[0] && rows[0].data;
      var hash = JSON.stringify(cfg || null);
      if (silent && hash === lastLojaHash) return;
      /* Não troca a vitrine no meio do checkout/modal: aplica na
         próxima checagem, quando voltar pra loja. */
      if (silent && (modalSlug || document.querySelector("#lojaCheckout:not([hidden])"))) return;
      lastLojaHash = hash;
      var published = cfg && Array.isArray(cfg.products) &&
        cfg.products.some(function (p) { return p.status === "publicado" || p.status === "esgotado" || p.status === "em_breve"; });
      if (published) {
        cfg.products = cfg.products.filter(function (p) { return p.status !== "rascunho"; });
        applyConfig(cfg, false);
      } else if (cfg && Array.isArray(cfg.products) && cfg.products.length) {
        /* só rascunhos cadastrados: vitrine ilustrativa, sem venda */
        applyConfig(cfg, true);
      } else {
        applyConfig(FALLBACK, true);
      }
    } catch (e) {
      if (!silent) applyConfig(FALLBACK, true);
    }
  }
  /* Tempo real: painel salvou ou estoque/preço mudou -> vitrine
     atualiza sozinha em até 5s, sem refresh. */
  setInterval(function () { if (!document.hidden) load(true); }, 5000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) load(true); });
  window.addEventListener("focus", function () { load(true); });
  try {
    new BroadcastChannel("aol-site").onmessage = function () { load(true); };
  } catch (e) { /* vale a checagem de 5s */ }

  /* ---------- eventos ---------- */
  $("#lojaSearch").addEventListener("input", function (e) { state.query = e.target.value; renderGrid(); });
  $("#lojaCartOpen").addEventListener("click", openDrawer);
  $$("[data-close-drawer]").forEach(function (el) { el.addEventListener("click", closeDrawer); });
  $$("[data-close-modal]").forEach(function (el) { el.addEventListener("click", closeModal); });
  $$("#lojaModal [data-qty]").forEach(function (b) {
    b.addEventListener("click", function () {
      var input = $("#lojaModalQty");
      input.value = Math.max(1, Math.min(99, (parseInt(input.value, 10) || 1) + Number(b.getAttribute("data-qty"))));
    });
  });
  $("#lojaModalAdd").addEventListener("click", function () {
    if (modalSlug) addToCart(modalSlug, parseInt($("#lojaModalQty").value, 10) || 1);
    closeModal(); openDrawer();
  });
  $("#lojaGoCheckout").addEventListener("click", showCheckout);
  $("#lojaCheckoutBack").addEventListener("click", showCartPage);
  $("#lojaCartOpenHero").addEventListener("click", showCartPage);
  $("#lojaGoCartPage").addEventListener("click", showCartPage);
  $("#lojaCartBack").addEventListener("click", function () { showView("loja"); });
  $("#lojaCartContinue").addEventListener("click", function () { showView("loja"); });
  $("#lojaEmptyGoShop").addEventListener("click", function () { showView("loja"); });
  $("#lojaCartCheckout").addEventListener("click", showCheckout);
  $("#lojaClearCart").addEventListener("click", clearCart);
  $("#lojaClearCartDrawer").addEventListener("click", clearCart);
  $("#lojaDoneGoShop").addEventListener("click", function () { showView("loja"); });
  $$("[data-next]").forEach(function (b) {
    b.addEventListener("click", function () {
      var target = Number(b.getAttribute("data-next"));
      if (validateStep(target - 1)) { renderResumo(); gotoStep(target); }
    });
  });
  $$("[data-back]").forEach(function (b) {
    b.addEventListener("click", function () { gotoStep(Number(b.getAttribute("data-back"))); });
  });
  $("#lojaCheckoutForm").addEventListener("submit", submitCheckout);
  var paisSel = $("#lojaPais");
  if (paisSel) paisSel.addEventListener("change", function () {
    var br = paisSel.value === "BR";
    syncPayOptions();
    newCheckoutKey();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { closeModal(); closeDrawer(); }
  });

  renderCartCount();
  load();
})();
