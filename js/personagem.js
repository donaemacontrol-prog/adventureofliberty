/* AOL — Adventure of Liberty | js/personagem.js
   Página pública /personagem e /personagem/<nome> (rewrite no vercel.json).
   - Busca: form com Enter/botão -> navega para /personagem/<nome>.
   - Direita: Equipe AOL na mesma ordem da seção Equipe, lida ao vivo de
     site_content "equipe" (Supabase oficial, chave publishable pública —
     a mesma de aol2-src/src/api.ts); se falhar, seed dos 8 membros.
   - Perfil: GET /api/personagem?nome=X (ver docs-personagem-api.md).
     Nada é inventado: sem sincronização do servidor, os campos mostram
     "—", as conquistas aparecem como não sincronizadas e o inventário
     vazio é declarado como vazio.
   - Visual igual AQW: bloco do personagem NO TOPO (moldura central
     com o render do jogo + slots de equipamento dos lados) e as
     informações/stats ABAIXO. O perfil NUNCA usa foto do
     usuário/equipe como personagem: sem render_url/render_layers do
     servidor, mostra a silhueta oficial aguardando sincronização.
     A lista da Equipe (direita) pode ter foto — é lista, não perfil.
   - Selos de destaque (personagem.badges da API): toda a Equipe
     ganha "Equipe AOL" (perfil + lista da direita) e quem
     tem a conquista Apoiador habilitada ganha "Apoiador do AOL".
   - Itens equipados/inventário clicam para a Wiki oficial
     (https://wiki.adventureofliberty.com/entry/<wiki_slug>); conquista só é
     clicável quando tem wiki_url. Sem Faction, sem House/Wall/Floor. */
/* Menu oficial (Kaue): Usuário/login à DIREITA do Suporte e
   "Página do Personagem" abaixo de "Gerenciar Conta" no dropdown
   Usuário e no painel do ícone de login épico (injetado por
   js/aol2.js). O HTML já nasce nessa ordem; este guarda só corrige
   se o js/main.js reconstruir o menu a partir do menu salvo no
   painel (ordem antiga, sem Personagem) ou quando o painel de
   login é redesenhado. Idempotente: sem mudança, não toca no DOM. */
(function () {
  "use strict";
  var scheduled = false;
  function usuarioDrop(container, cls) {
    if (!container) return null;
    return Array.prototype.find.call(container.children, function (el) {
      return el.classList && el.classList.contains(cls) &&
        el.querySelector('a[href="/gerenciar-conta"]');
    }) || null;
  }
  function ensurePersonagem(drop, menuCls) {
    if (!drop) return;
    var menu = drop.querySelector("." + menuCls);
    var ger = menu && menu.querySelector('a[href="/gerenciar-conta"]');
    if (!menu || !ger) return;
    var per = menu.querySelector('a[href="/personagem"]');
    if (!per) {
      per = document.createElement("a");
      per.href = "/personagem";
      per.textContent = "Página do Personagem";
      per.addEventListener("click", function () {
        var panel = document.getElementById("mobilePanel");
        if (panel) panel.classList.remove("open");
        var burger = document.getElementById("hamburger");
        if (burger) burger.setAttribute("aria-expanded", "false");
      });
    }
    if (per.previousElementSibling !== ger) ger.after(per);
  }
  function order(container, dropCls, menuCls) {
    if (!container) return;
    var suporte = Array.prototype.find.call(container.children, function (el) {
      return el.tagName === "A" && el.getAttribute("href") === "/suporte";
    });
    var usuario = usuarioDrop(container, dropCls);
    if (suporte && usuario &&
        (usuario.compareDocumentPosition(suporte) & Node.DOCUMENT_POSITION_FOLLOWING)) {
      suporte.after(usuario);
    }
    ensurePersonagem(usuario, menuCls);
  }
  function loginPersonagem() {
    var panel = document.querySelector(".aol2-login-panel");
    var ger = panel && panel.querySelector('a[href="/gerenciar-conta"]');
    if (!panel || !ger) return;
    var per = panel.querySelector('a[href="/personagem"]');
    if (!per) {
      per = document.createElement("a");
      per.className = "aol2-login-cta ghost aol2-login-personagem";
      per.href = "/personagem";
      per.textContent = "Página do Personagem";
    }
    var anchor = ger.nextElementSibling &&
      ger.nextElementSibling.classList.contains("aol2-login-sub")
      ? ger.nextElementSibling : ger;
    if (per.previousElementSibling !== anchor) anchor.after(per);
  }
  function rightSide() {
    var inner = document.querySelector(".nav .nav-inner");
    if (!inner) return;
    var login = inner.querySelector(":scope > .aol2-login");
    var lang = inner.querySelector(":scope > .aol-lang");
    if (login && lang &&
        (login.compareDocumentPosition(lang) & Node.DOCUMENT_POSITION_PRECEDING)) {
      lang.before(login);
    }
  }
  function fix() {
    scheduled = false;
    order(document.getElementById("navLinks"), "nav-drop", "nav-drop-menu");
    order(document.getElementById("mobilePanel"), "mobile-drop", "mobile-drop-menu");
    loginPersonagem();
    rightSide();
  }
  fix();
  new MutationObserver(function () {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(fix);
  }).observe(document.documentElement, { childList: true, subtree: true });
})();

(function () {
  "use strict";

  var SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
  var SUPABASE_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
  var WIKI_BASE = "https://wiki.adventureofliberty.com/entry/";
  /* Link de conquista/item vindo da API com host antigo vira o domínio oficial. */
  function wikiUrl(u) {
    return u ? String(u).replace(/^https?:\/\/[^/]+(\/entry\/)/i, "https://wiki.adventureofliberty.com$1") : u;
  }

  /* Seed da Equipe AOL — mesma ordem e imagens da seção Equipe
     (aol2-src/src/api.ts + aol2-src/src/aol2/assets.ts; OZY é vídeo). */
  var EQUIPE_SEED = [
    { nome: "CRIS", cargo: "CEO • MODELADOR • DESIGNER", img: "/assets/media/1797005482595-file-000000008408820e84edbe9386374bb3.webp" },
    { nome: "OZY", cargo: "WEB-DESIGNER • WIKI-DESIGNER", img: "https://ytndnv4rux3qqrjt.public.blob.vercel-storage.com/uploads/1797898309492-from-klickpin-com-green-sunrise-moments-.mp4" },
    { nome: "LAPLACE-BARDO", cargo: "SOUND MAKER • COMPOSITOR", img: "/assets/media/1797005616710-file-00000000aa80820e9dfb5a44872e1879.webp" },
    { nome: "HINA", cargo: "WIKI", img: "/assets/media/1797084442781-gemini-generated-image-2.webp" },
    { nome: "DEMON KURT", cargo: "YOUTUBER • ROTEIRISTA", img: "/assets/media/1797003929050-retrato-infernal-com-chifres-rubros.webp" },
    { nome: "EVERTON", cargo: "MODERADOR • EDITOR SITE", img: "/assets/media/1797110295173-34d3d24b-ae2e-4c11-9f87-9739e2f8018d.webp" },
    { nome: "RYNZUK", cargo: "YOUTUBER • MODERADOR", img: "https://ytndnv4rux3qqrjt.public.blob.vercel-storage.com/uploads/1797898072063-espadachim-animeyty-sobsfdf-ceu-azul-som.webp" },
    { nome: "BOUDICCEA", cargo: "MODERADORA", img: "/assets/media/1797112774607-a10d263e-6b09-4270-9bdd-633adf653955.webp" }
  ];

  var SLOTS = [
    ["arma", "Arma"], ["armadura", "Armadura"], ["capacete", "Capacete"],
    ["ombreira", "Ombreiras"], ["luvas", "Luvas"], ["cinto", "Cinto"],
    ["botas", "Botas"], ["capa", "Capa"], ["pet", "Pet"], ["misc", "Colar"]
  ];
  /* Ordem de exibição das categorias do inventário. */
  /* Divisões igual AQW, na ordem da referência. */
  var ORDEM_CATEGORIAS = [
    "Classe", "Armadura", "Capacete", "Capa", "Arma", "Espada", "Adaga",
    "Maça", "Machado", "Arco", "Lança", "Cajado", "Escudo", "Pet", "Recurso",
    "Item", "Colar", "Anel", "Cinto", "Botas", "Luvas", "Montaria",
    "Consumível", "Material", "Item de Missão"
  ];
  var CATEGORIA_CANONICA = {
    class: "Classe", classe: "Classe", armor: "Armadura", armadura: "Armadura",
    helmet: "Capacete", helm: "Capacete", capacete: "Capacete",
    cape: "Capa", cloak: "Capa", capa: "Capa", weapon: "Arma", arma: "Arma",
    sword: "Espada", espada: "Espada", dagger: "Adaga", adaga: "Adaga",
    mace: "Maça", maca: "Maça", axe: "Machado", machado: "Machado",
    bow: "Arco", arco: "Arco", spear: "Lança", lanca: "Lança", polearm: "Lança",
    staff: "Cajado", wand: "Cajado", cajado: "Cajado", shield: "Escudo", escudo: "Escudo",
    pet: "Pet", resource: "Recurso", recurso: "Recurso", item: "Item",
    misc: "Colar", miscellaneous: "Colar", necklace: "Colar", colar: "Colar", amulet: "Colar",
    ring: "Anel", anel: "Anel", belt: "Cinto", cinto: "Cinto",
    boots: "Botas", botas: "Botas", gloves: "Luvas", luvas: "Luvas",
    mount: "Montaria", montaria: "Montaria", consumable: "Consumível",
    consumivel: "Consumível", material: "Material"
  };
  var CATEGORIAS_OCULTAS = { house: 1, wall: 1, floor: 1, casa: 1, parede: 1, chao: 1, piso: 1, houseitem: 1, wallitem: 1, flooritem: 1 };

  var form = document.getElementById("perBusca");
  var input = document.getElementById("perNome");
  var perfilBox = document.getElementById("perPerfil");
  var equipeLista = document.getElementById("perEquipeLista");
  if (!form || !input || !perfilBox || !equipeLista) return;

  function str(v) { return v === undefined || v === null ? "" : String(v); }
  function slugify(nome) {
    return str(nome).normalize("NFD").replace(/[̀-ͯ]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }
  function nomeKey(nome) { return slugify(nome).replace(/-/g, ""); }
  function make(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }
  function isVideo(url) { return /\.(mp4|webm|mov)(\?|$)/i.test(str(url)); }
  function midia(url, alt) {
    if (isVideo(url)) {
      var v = document.createElement("video");
      v.src = url; v.muted = true; v.loop = true; v.autoplay = true;
      v.playsInline = true; v.setAttribute("aria-label", alt || "");
      return v;
    }
    var img = document.createElement("img");
    img.src = url; img.alt = alt || ""; img.loading = "lazy";
    return img;
  }
  function dataBR(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return str(iso);
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
  }

  /* Nome da URL: /personagem/<nome> ou ?nome=<nome> (teste local). */
  function nomeDaUrl() {
    var partes = location.pathname.split("/").filter(Boolean);
    if (partes.length >= 2 && partes[0] === "personagem") {
      try { return decodeURIComponent(partes.slice(1).join("/")).trim(); }
      catch (e) { return partes.slice(1).join("/").trim(); }
    }
    return (new URLSearchParams(location.search).get("nome") || "").trim();
  }
  var nomeAtual = nomeDaUrl();

  /* ---------- busca ---------- */
  /* Sugestões em tempo real: servidor do jogo + Supabase + Equipe. */
  var sugestoes = document.getElementById("perSugestoes");
  var buscaTimer = null, buscaSeq = 0;
  input.addEventListener("input", function () {
    var termo = input.value.trim();
    clearTimeout(buscaTimer);
    if (!sugestoes || termo.length < 2) return;
    buscaTimer = setTimeout(function () {
      var seq = ++buscaSeq;
      fetch("/api/personagem?busca=" + encodeURIComponent(termo), { headers: { Accept: "application/json" } })
        .then(function (res) { return res.ok ? res.json() : null; })
        .then(function (dados) {
          if (seq !== buscaSeq || !dados || !Array.isArray(dados.usuarios)) return;
          sugestoes.textContent = "";
          dados.usuarios.forEach(function (u) {
            if (!u || !u.nome) return;
            var opt = document.createElement("option");
            opt.value = u.nome;
            sugestoes.appendChild(opt);
          });
        }).catch(function () {});
    }, 180);
  });

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var nome = input.value.trim().replace(/\s+/g, " ");
    if (!nome) { input.focus(); return; }
    location.href = "/personagem/" + encodeURIComponent(nome);
  });

  /* ---------- selos de destaque ----------
     Padrão do Kaue; o painel (/admin/personagem) pode trocar os
     textos e desligar cada selo em site_content key='personagem'
     data.badges — a API já aplica isso no perfil e aqui vale para
     a lista da Equipe. */
  var SELOS = {
    desenvolvedorLabel: "Equipe AOL",
    apoiadorLabel: "Apoiador do AOL",
    mostrarDesenvolvedor: true,
    mostrarApoiador: true
  };
  function seloEl(id, label, extraCls, semLink) {
    var cls = "per-selo per-selo-" + (id === "desenvolvedor-aol" || id === "apoiador-aol" ? id : "personalizado");
    if (extraCls) cls += " " + extraCls;
    /* Destaque clicável: Equipe AOL -> /equipe, Apoiador do AOL -> /apoiadores.
       Na lista da Equipe o selo fica dentro do link do membro (semLink). */
    var href = semLink ? "" : id === "desenvolvedor-aol" ? "/equipe" :
      id === "apoiador-aol" ? "/apoiadores" : "";
    var el = make(href ? "a" : "span", cls);
    if (href) { el.href = href; el.title = label; }
    if (id === "desenvolvedor-aol" || id === "apoiador-aol") {
      var cristal = document.createElement("img");
      cristal.className = "per-selo-cristal";
      cristal.src = "/assets/media/icones/cristal-equipe.svg";
      cristal.alt = ""; cristal.width = 20; cristal.height = 20; cristal.loading = "lazy";
      el.appendChild(cristal);
    }
    el.appendChild(make("span", "", label));
    el.setAttribute("data-selo", id);
    return el;
  }
  /* Badges do perfil: API manda personagem.badges; sem ela (API
     antiga), deriva local: nome na Equipe seed = Desenvolvedor,
     conquista apoiador desbloqueada / personagem.apoiador = Apoiador. */
  function selosDoPerfil(dados) {
    var p = (dados && dados.personagem) || {};
    var out = [], vistos = {};
    function add(id, label) {
      if (!id || !label || vistos[id]) return;
      vistos[id] = 1; out.push({ id: id, label: label });
    }
    (Array.isArray(p.badges) ? p.badges : []).forEach(function (b) {
      if (typeof b === "string") b = { id: b };
      if (!b) return;
      var id = slugify(b.id || b.tipo || b.label || "");
      if (id === "desenvolvedor" || id === "equipe" || id === "developer" || id === "team") id = "desenvolvedor-aol";
      if (id === "apoiador" || id === "supporter") id = "apoiador-aol";
      var labelBruto = str(b.label || b.nome || b.title).trim();
      var label = (slugify(labelBruto) === "desenvolvedor-do-aol" ? "" : labelBruto) ||
        (id === "desenvolvedor-aol" ? SELOS.desenvolvedorLabel :
         id === "apoiador-aol" ? SELOS.apoiadorLabel : "");
      add(id, label);
    });
    if (!out.length) {
      var ehEquipe = p.equipe === true || EQUIPE_SEED.some(function (m) {
        return nomeKey(m.nome) === nomeKey(p.nome);
      });
      var ehApoiador = p.apoiador === true || (dados.conquistas || []).some(function (c) {
        return c && c.id === "apoiador" && c.unlocked;
      });
      if (ehEquipe && SELOS.mostrarDesenvolvedor) add("desenvolvedor-aol", SELOS.desenvolvedorLabel);
      if (ehApoiador && SELOS.mostrarApoiador) add("apoiador-aol", SELOS.apoiadorLabel);
    }
    return out;
  }

  /* ---------- Equipe AOL (direita) ---------- */
  function renderEquipe(membros) {
    equipeLista.textContent = "";
    membros.forEach(function (m) {
      var li = make("li");
      var a = make("a");
      a.href = "/personagem/" + encodeURIComponent(m.nome);
      if (nomeAtual && nomeKey(m.nome) === nomeKey(nomeAtual)) {
        a.className = "per-atual";
        a.setAttribute("aria-current", "page");
      }
      var foto = make("span", "per-equipe-foto");
      if (m.img) foto.appendChild(midia(m.img, m.nome));
      var textos = make("span");
      textos.appendChild(make("span", "per-equipe-nome", m.nome));
      if (m.cargo) textos.appendChild(make("span", "per-equipe-cargo", m.cargo));
      /* Toda a Equipe tem o selo de destaque. */
      if (SELOS.mostrarDesenvolvedor) {
        textos.appendChild(seloEl("desenvolvedor-aol", SELOS.desenvolvedorLabel, "per-equipe-selo", true));
      }
      a.append(foto, textos);
      li.appendChild(a);
      equipeLista.appendChild(li);
    });
  }
  function carregaEquipe() {
    var membros = EQUIPE_SEED;
    renderEquipe(membros);
    var headers = { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY };
    function busca(chave) {
      return fetch(SUPABASE_URL + "/rest/v1/site_content?select=data&key=eq." + chave + "&limit=1",
        { headers: headers })
        .then(function (res) { if (!res.ok) throw new Error(chave + " " + res.status); return res.json(); })
        .then(function (rows) { return (rows && rows[0] && rows[0].data) || null; })
        .catch(function () { return null; });
    }
    Promise.all([busca("equipe"), busca("personagem")]).then(function (r) {
      var members = r[0] && r[0].members;
      if (Array.isArray(members)) {
        var lista = members
          .filter(function (m) { return m && str(m.name).trim() && m.visivel !== false; })
          .map(function (m) {
            return { nome: str(m.name).trim(), cargo: str(m.role).trim(), img: str(m.img).trim() };
          });
        if (members.length) membros = lista; /* todos ocultos = lista vazia de verdade */
      }
      var cfg = r[1] && r[1].badges;
      if (cfg && typeof cfg === "object") {
        if (str(cfg.desenvolvedor_label).trim() && slugify(cfg.desenvolvedor_label) !== "desenvolvedor-do-aol") SELOS.desenvolvedorLabel = str(cfg.desenvolvedor_label).trim();
        if (str(cfg.apoiador_label).trim()) SELOS.apoiadorLabel = str(cfg.apoiador_label).trim();
        if (cfg.mostrar_desenvolvedor === false) SELOS.mostrarDesenvolvedor = false;
        if (cfg.mostrar_apoiador === false) SELOS.mostrarApoiador = false;
      }
      renderEquipe(membros);
    });
  }

  /* ---------- estados do perfil ---------- */
  function estado(titulo, montar) {
    perfilBox.textContent = "";
    var box = make("div", "per-estado");
    box.appendChild(make("h2", "", titulo));
    montar(box);
    perfilBox.appendChild(box);
  }
  function estadoCarregando(nome) {
    perfilBox.textContent = "";
    var box = make("div", "per-estado");
    box.appendChild(make("div", "per-spinner"));
    box.appendChild(make("h2", "", "Procurando personagem…"));
    var p = make("p", "", "Consultando os registros de Liberty por ");
    p.appendChild(make("span", "per-estado-nome", nome));
    p.appendChild(document.createTextNode("."));
    box.appendChild(p);
    perfilBox.appendChild(box);
  }
  function estadoNaoEncontrado(nome) {
    estado("Personagem não encontrado", function (box) {
      var p = make("p", "", "Nenhum personagem chamado ");
      p.appendChild(make("span", "per-estado-nome", nome));
      p.appendChild(document.createTextNode(
        " foi encontrado nos registros públicos. Confira a escrita do nome e tente de novo — " +
        "personagens novos aparecem aqui quando o servidor sincroniza."));
      box.appendChild(p);
    });
  }
  function estadoErro() {
    estado("Não foi possível consultar agora", function (box) {
      box.appendChild(make("p", "",
        "A consulta ao servidor de personagens falhou. Tente novamente em instantes; " +
        "se continuar, avise a equipe no Discord oficial."));
    });
  }

  /* ---------- perfil ---------- */
  /* Card que abre a Wiki; wiki_url null (a API conferiu: não tem página) = card sem link. */
  function cardWiki(item, cls) {
    if (item.wiki_url === null) return make("div", cls);
    var a = make("a", cls);
    a.href = wikiUrl(item.wiki_url) || (WIKI_BASE + slugify(item.wiki_slug || item.nome));
    a.target = "_blank"; a.rel = "noopener";
    a.title = "Ver na Wiki oficial do AOL";
    return a;
  }
  function linkWiki(item, cls) {
    var slug = slugify(item.wiki_slug || item.nome);
    if (!slug || item.wiki_url === null) return make("span", cls, item.nome);
    var a = make("a", cls, item.nome);
    a.href = wikiUrl(item.wiki_url) || (WIKI_BASE + slug);
    a.target = "_blank";
    a.rel = "noopener";
    a.title = "Ver na Wiki oficial do AOL";
    return a;
  }
  function raridadeEl(item) {
    if (!item.raridade) return null;
    var s = make("span", "per-raridade", item.raridade);
    s.setAttribute("data-raridade", slugify(item.raridade));
    return s;
  }
  function fichaItem(rotulo, valorEl) {
    var div = make("div");
    div.appendChild(make("dt", "", rotulo));
    var dd = make("dd");
    if (valorEl) dd.appendChild(valorEl);
    else dd.appendChild(make("span", "per-vazio", "—"));
    div.appendChild(dd);
    return div;
  }
  function valorTexto(texto) {
    return texto ? make("span", "", texto) : null;
  }
  function valorItem(item) {
    if (!item || !item.nome) return null;
    var wrap = make("span");
    wrap.appendChild(linkWiki(item, "per-item-link"));
    var r = raridadeEl(item);
    if (r) wrap.appendChild(r);
    return wrap;
  }

  var WIKI_CONQUISTA = {
    alpha: "alpha-tester", tester: "tester", tiger: "tiger", apoiador: "apoiador",
    redfungos: "matador-de-redfungos", mogrown: "amigo-do-mogrown",
    raid_aranha: "raid-aranha", hard_drop: "hard-drop", ptr_friend: "ptr-friend",
    ptr_classes: "ptr-classes", ptr_habilidades: "ptr-habilidades",
    ptr_lag: "ptr-lag", ptr_mount: "ptr-mount", curtidas_100: "100-curtidas",
    curtidas_1000: "1000-curtidas", arte_1: "concurso-arte-1", pvp: "aprendiz-de-pvp"
  };
  function renderConquistas(conquistas, sincronizado) {
    var secao = make("section", "per-secao");
    var ganhas = conquistas.filter(function (c) { return c.unlocked; }).length;
    secao.appendChild(make("h2", "", "Conquistas (" + ganhas + "/" + conquistas.length + ")"));
    secao.appendChild(make("div", "per-gold-line"));
    if (sincronizado && conquistas.length) {
      var barra = make("div", "per-progresso");
      barra.setAttribute("role", "progressbar");
      barra.setAttribute("aria-valuemin", "0");
      barra.setAttribute("aria-valuemax", String(conquistas.length));
      barra.setAttribute("aria-valuenow", String(ganhas));
      barra.setAttribute("aria-label", "Conquistas");
      var cheio = make("span");
      cheio.style.width = Math.round(100 * ganhas / conquistas.length) + "%";
      barra.appendChild(cheio);
      secao.appendChild(barra);
    }
    secao.appendChild(make("p", "per-secao-sub", sincronizado
      ? "Emblemas claros já foram conquistados; os escuros ainda aguardam o feito. Toque em um emblema para abrir a Wiki."
      : "Aguardando sincronização do servidor: os emblemas abaixo são o catálogo oficial, ainda sem o registro deste personagem."));

    var categorias = [];
    var porCategoria = {};
    conquistas.forEach(function (c) {
      var cat = c.categoria || "Outras Conquistas";
      if (!porCategoria[cat]) { porCategoria[cat] = []; categorias.push(cat); }
      porCategoria[cat].push(c);
    });
    categorias.forEach(function (cat) {
      secao.appendChild(make("h3", "", cat));
      var ul = make("ul", "per-emblemas");
      /* as conquistadas primeiro */
      porCategoria[cat].slice().sort(function (a, b) { return (b.unlocked ? 1 : 0) - (a.unlocked ? 1 : 0); }).forEach(function (c) {
        /* Card todo clicável -> Wiki da conquista (slug do nome,
           pré-pronto mesmo sem wiki_url da API). */
        var card = make("a", "per-emblema");
        if (!c.unlocked) card.classList.add("locked");
        card.href = wikiUrl(c.wiki_url) || (WIKI_BASE + (WIKI_CONQUISTA[c.id] || slugify(c.nome || c.id)));
        card.target = "_blank";
        card.rel = "noopener";
        card.title = "Ver na Wiki oficial do AOL";
        var img = document.createElement("img");
        img.src = c.image_url || ("/assets/emblemas/" + c.id + ".webp");
        img.alt = ""; img.width = 286; img.height = 258; img.loading = "lazy";
        card.appendChild(img);
        card.appendChild(make("strong", "", c.nome || c.id));
        if (c.descricao) card.appendChild(make("small", "", c.descricao));
        card.appendChild(make("small", "per-emblema-data",
          c.unlocked
            ? (c.unlocked_at ? "Conquistado em " + dataBR(c.unlocked_at) : "Conquistado")
            : (sincronizado ? "Ainda não conquistado" : "Não sincronizado")));
        var li = make("li");
        li.appendChild(card);
        ul.appendChild(li);
      });
      secao.appendChild(ul);
    });
    return secao;
  }

  function renderInventario(inventario, sincronizado) {
    var secao = make("section", "per-secao");
    secao.appendChild(make("h2", "", "Inventário"));
    secao.appendChild(make("div", "per-gold-line"));
    secao.appendChild(make("p", "per-secao-sub",
      "Toque em um item destacado para abrir a página dele na Wiki oficial do AOL."));

    var itens = (inventario || []).filter(function (it) {
      return it && it.nome && !CATEGORIAS_OCULTAS[slugify(it.categoria).replace(/-/g, "")];
    });
    if (!itens.length) {
      secao.appendChild(make("div", "per-vazio-box", sincronizado
        ? "Nenhum item no inventário público deste personagem."
        : "Inventário aguardando sincronização do servidor — nenhum item para mostrar ainda."));
      return secao;
    }
    var porCategoria = {};
    itens.forEach(function (it) {
      var chave = slugify(it.categoria).replace(/-/g, "");
      var cat = CATEGORIA_CANONICA[chave] || it.categoria || "Colar";
      (porCategoria[cat] = porCategoria[cat] || []).push(it);
    });
    var categorias = Object.keys(porCategoria).sort(function (a, b) {
      var ia = ORDEM_CATEGORIAS.indexOf(a), ib = ORDEM_CATEGORIAS.indexOf(b);
      if (ia === -1) ia = ORDEM_CATEGORIAS.length;
      if (ib === -1) ib = ORDEM_CATEGORIAS.length;
      return ia - ib || a.localeCompare(b, "pt-BR");
    });
    var grade = make("div", "per-inv-grade");
    categorias.forEach(function (cat) {
      var bloco = make("div", "per-inv-categoria");
      var cab = make("h3", "per-inv-cab");
      cab.appendChild(make("span", "", cat));
      cab.appendChild(make("span", "per-inv-total", String(porCategoria[cat].length)));
      bloco.appendChild(cab);
      var ul = make("ul", "per-inv-lista");
      porCategoria[cat].slice()
        .sort(function (a, b) { return str(a.nome).localeCompare(str(b.nome), "pt-BR"); })
        .forEach(function (it) {
          var li = make("li");
          var card = cardWiki(it, "per-inv-item");
          if (it.image_url) {
            var icone = document.createElement("img");
            icone.className = "per-inv-icone";
            icone.src = it.image_url; icone.alt = ""; icone.width = 44; icone.height = 44; icone.loading = "lazy";
            icone.addEventListener("error", function () { icone.remove(); });
            card.appendChild(icone);
          }
          var nomeWrap = make("span", "per-inv-nome");
          nomeWrap.appendChild(make("span", "per-inv-nome", it.nome));
          var r = raridadeEl(it);
          if (r) nomeWrap.appendChild(r);
          card.appendChild(nomeWrap);
          if (it.equipado) card.appendChild(make("span", "per-inv-equipado", "Equipado"));
          if (Number(it.quantidade) > 1) {
            card.appendChild(make("span", "per-inv-qtd", "x" + Math.floor(it.quantidade)));
          }
          li.appendChild(card);
          ul.appendChild(li);
        });
      bloco.appendChild(ul);
      grade.appendChild(bloco);
    });
    secao.appendChild(grade);
    return secao;
  }

  /* Um slot de equipamento (lado da moldura): ícone do asset atual,
     nome clicável p/ Wiki e raridade. Vazio = declarado vazio. */
  function slotEl(slot, rotulo, item) {
    /* Card todo clicável -> Wiki do item (slug do nome/wiki_slug). */
    var box = item && item.nome ? cardWiki(item, "per-slot per-slot-cheio") : make("div", "per-slot per-slot-vazio");
    if (item && item.raridade) box.setAttribute("data-raridade", slugify(item.raridade));
    var icone = make("span", "per-slot-icone");
    var asset = item && (item.asset_url || item.image_url);
    if (asset) {
      var img = document.createElement("img");
      img.src = asset; img.alt = ""; img.loading = "lazy";
      img.addEventListener("error", function () {
        icone.textContent = "";
        icone.appendChild(make("span", "per-slot-losango"));
      });
      icone.appendChild(img);
    } else {
      icone.appendChild(make("span", "per-slot-losango"));
    }
    box.appendChild(icone);
    box.appendChild(make("span", "per-slot-rotulo", rotulo));
    if (item && item.nome) {
      box.appendChild(make("span", "per-slot-nome", item.nome));
      var r = raridadeEl(item);
      if (r) box.appendChild(r);
    } else {
      box.appendChild(make("span", "per-slot-nome per-vazio", "Vazio"));
    }
    box.setAttribute("aria-label", rotulo + ": " + (item && item.nome ? item.nome : "vazio"));
    return box;
  }

  function renderPerfil(dados) {
    var p = dados.personagem || {};
    var sincronizado = !!dados.synced;
    document.title = str(p.nome) + " | Personagem — AOL Adventure of Liberty";
    perfilBox.textContent = "";

    var card = make("article", "per-card");

    /* ===== TOPO (igual AQW): personagem na moldura + slots ===== */
    var palco = make("div", "per-palco");
    var cabeca = make("div", "per-palco-cabeca");
    if (p.classe_image) {
      var emblema = document.createElement("img");
      emblema.className = "per-classe";
      emblema.src = p.classe_image; emblema.alt = p.classe || ""; emblema.width = 104; emblema.height = 104;
      emblema.addEventListener("error", function () { emblema.remove(); });
      cabeca.appendChild(emblema);
    }
    cabeca.appendChild(make("h2", "per-nome", str(p.nome)));
    if (p.classe || p.level) {
      var resumo = make("p", "per-resumo");
      if (p.classe) resumo.appendChild(linkWiki({ nome: p.classe, wiki_url: p.classe_url }, "per-item-link"));
      if (p.level) resumo.appendChild(make("span", "per-resumo-level", "Level " + p.level));
      cabeca.appendChild(resumo);
    }
    if (p.cargo) cabeca.appendChild(make("p", "per-cargo", p.cargo));
    var selos = selosDoPerfil(dados);
    if (selos.length) {
      var selosBox = make("div", "per-selos");
      selosBox.setAttribute("aria-label", "Selos de destaque");
      selos.forEach(function (b) { selosBox.appendChild(seloEl(b.id, b.label)); });
      cabeca.appendChild(selosBox);
    }
    palco.appendChild(cabeca);

    /* Perfil bloqueado pelo próprio jogador (Configurações do jogo). */
    if (p.privado) {
      var trava = make("div", "per-privado");
      trava.appendChild(make("h3", "", "Este perfil é privado"));
      trava.appendChild(make("p", "", "O jogador escolheu não mostrar equipamentos, conquistas e inventário."));
      trava.appendChild(make("p", "per-privado-dica",
        "É o seu personagem? Desmarque \"Bloquear visualização do perfil\" nas Configurações do jogo e volte aqui."));
      palco.appendChild(trava);
      card.appendChild(palco);
      perfilBox.appendChild(card);
      return;
    }

    var equipped = p.equipped || {};
    /* Sem modelo/viewer no centro: só os cards equipados (10 slots),
       grade bonita no desktop e no mobile, cada card -> Wiki. */
    palco.appendChild(make("h3", "per-equipados-titulo", "Equipamentos equipados"));
    var grade = make("div", "per-equipados");
    [["arma", "Arma"], ["capacete", "Capacete"], ["ombreira", "Ombreiras"],
     ["armadura", "Armadura"], ["luvas", "Luvas"], ["capa", "Capa"],
     ["pet", "Pet"], ["cinto", "Cinto"], ["botas", "Botas"],
     ["montaria", "Montaria"]].forEach(function (slot) {
      grade.appendChild(slotEl(slot[0], slot[1], equipped[slot[0]]));
    });
    palco.appendChild(grade);

    if (!sincronizado) {
      palco.appendChild(make("p", "per-aviso",
        "Aguardando sincronização do servidor: este perfil ainda não recebeu o personagem do jogo " +
        "(visual, level, classe, equipamentos, conquistas e inventário). Nada aqui é inventado — " +
        "assim que o servidor sincronizar, o personagem real aparece nesta página."));
    }
    card.appendChild(palco);

    /* ===== ABAIXO: informações + stats ===== */
    var dadosBox = make("div", "per-dados");
    dadosBox.appendChild(make("h3", "per-dados-titulo", "Informações"));
    var ficha = make("dl", "per-ficha");
    ficha.appendChild(fichaItem("Level", valorTexto(p.level ? String(p.level) : "")));
    ficha.appendChild(fichaItem("Classe", p.classe
      ? valorItem({ nome: p.classe, wiki_slug: slugify(p.classe), wiki_url: p.classe_url }) : null));
    if (p.guilda) ficha.appendChild(fichaItem("Guilda", valorTexto(p.guilda)));
    if (p.updated_at) {
      ficha.appendChild(fichaItem("Último acesso", valorTexto(dataBR(p.updated_at))));
    }
    dadosBox.appendChild(ficha);

    var stats = Array.isArray(p.stats) ? p.stats : [];
    dadosBox.appendChild(make("h3", "per-dados-titulo", "Stats"));
    if (stats.length) {
      var grade = make("dl", "per-stats");
      stats.forEach(function (st) {
        if (!st || !st.label) return;
        var div = make("div", "per-stat");
        div.appendChild(make("dt", "", str(st.label)));
        div.appendChild(make("dd", "", str(st.value)));
        grade.appendChild(div);
      });
      dadosBox.appendChild(grade);
    } else {
      dadosBox.appendChild(make("p", "per-stats-vazio", sincronizado
        ? "Os stats aparecem quando este jogador entrar no jogo de novo."
        : "Stats aguardando sincronização do servidor."));
    }
    card.appendChild(dadosBox);
    perfilBox.appendChild(card);

    perfilBox.appendChild(renderConquistas(dados.conquistas || [], sincronizado));
    perfilBox.appendChild(renderInventario(dados.inventario || [], sincronizado));
  }

  function carregaPerfil(nome) {
    estadoCarregando(nome);
    fetch("/api/personagem?nome=" + encodeURIComponent(nome), {
      headers: { Accept: "application/json" }, cache: "no-store"
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (dados) {
        return { status: res.status, dados: dados };
      });
    }).then(function (r) {
      if (r.status === 200 && r.dados && r.dados.ok) renderPerfil(r.dados);
      else if (r.status === 404) estadoNaoEncontrado(nome);
      else if (r.status === 400) {
        estado("Nome inválido", function (box) {
          box.appendChild(make("p", "",
            "Use apenas letras, números, espaços, hífen ou sublinhado, com até 32 caracteres."));
        });
      } else estadoErro();
    }).catch(estadoErro);
  }

  carregaEquipe();
  if (nomeAtual) {
    document.querySelector(".per-main").classList.add("per-com-nome"); /* topo curto: o perfil aparece logo */
    input.value = nomeAtual;
    carregaPerfil(nomeAtual);
  }
})();

/* Tempo real: admin salvou perfil/conquista -> página atualiza. */
try {
  new BroadcastChannel("aol-site").onmessage = function () { location.reload(); };
} catch (e) {}
