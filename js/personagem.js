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
   - Selos de destaque (personagem.badges da API): toda a Equipe
     ganha "Desenvolvedor do AOL" (perfil + lista da direita) e quem
     tem a conquista Apoiador habilitada ganha "Apoiador do AOL".
   - Itens equipados/inventário clicam para a Wiki oficial
     (https://aolwiki.vercel.app/entry/<wiki_slug>); conquista só é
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
  var WIKI_BASE = "https://aolwiki.vercel.app/entry/";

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
    ["capa", "Capa"], ["pet", "Pet"], ["misc", "Misc"]
  ];
  /* Ordem de exibição das categorias do inventário. */
  var ORDEM_CATEGORIAS = [
    "Classe", "Armadura", "Capacete", "Capa", "Arma", "Espada", "Adaga",
    "Maça", "Cajado", "Escudo", "Colar", "Anel", "Cinto", "Botas", "Luvas",
    "Pet", "Montaria", "Misc", "Consumível", "Material"
  ];
  var CATEGORIAS_OCULTAS = { house: 1, wall: 1, floor: 1, casa: 1, parede: 1, chao: 1, piso: 1 };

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
    desenvolvedorLabel: "Desenvolvedor do AOL",
    apoiadorLabel: "Apoiador do AOL",
    mostrarDesenvolvedor: true,
    mostrarApoiador: true
  };
  function seloEl(id, label, extraCls) {
    var cls = "per-selo per-selo-" + (id === "desenvolvedor-aol" || id === "apoiador-aol" ? id : "personalizado");
    if (extraCls) cls += " " + extraCls;
    var el = make("span", cls, label);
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
      var label = str(b.label || b.nome || b.title).trim() ||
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
        textos.appendChild(seloEl("desenvolvedor-aol", SELOS.desenvolvedorLabel, "per-equipe-selo"));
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
          .filter(function (m) { return m && str(m.name).trim(); })
          .map(function (m) {
            return { nome: str(m.name).trim(), cargo: str(m.role).trim(), img: str(m.img).trim() };
          });
        if (lista.length) membros = lista;
      }
      var cfg = r[1] && r[1].badges;
      if (cfg && typeof cfg === "object") {
        if (str(cfg.desenvolvedor_label).trim()) SELOS.desenvolvedorLabel = str(cfg.desenvolvedor_label).trim();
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
  function linkWiki(item, cls) {
    var slug = slugify(item.wiki_slug || item.nome);
    if (!slug) return make("span", cls, item.nome);
    var a = make("a", cls, item.nome);
    a.href = item.wiki_url || (WIKI_BASE + slug);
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

  function renderConquistas(conquistas, sincronizado) {
    var secao = make("section", "per-secao");
    var ganhas = conquistas.filter(function (c) { return c.unlocked; }).length;
    secao.appendChild(make("h2", "", "Conquistas (" + ganhas + "/" + conquistas.length + ")"));
    secao.appendChild(make("div", "per-gold-line"));
    secao.appendChild(make("p", "per-secao-sub", sincronizado
      ? "Emblemas claros já foram conquistados; os escuros ainda aguardam o feito. Toque em um emblema com link para abrir a Wiki."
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
      porCategoria[cat].forEach(function (c) {
        var card = c.wiki_url ? make("a", "per-emblema") : make("li", "per-emblema");
        if (!c.unlocked) card.classList.add("locked");
        if (c.wiki_url) {
          card.href = c.wiki_url;
          card.target = "_blank";
          card.rel = "noopener";
          card.title = "Ver na Wiki oficial do AOL";
        }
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
        if (card.tagName === "A") {
          var li = make("li");
          li.appendChild(card);
          ul.appendChild(li);
        } else {
          ul.appendChild(card);
        }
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
      "Toque em um item para abrir a página dele na Wiki oficial do AOL."));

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
      var cat = it.categoria || "Misc";
      (porCategoria[cat] = porCategoria[cat] || []).push(it);
    });
    var categorias = Object.keys(porCategoria).sort(function (a, b) {
      var ia = ORDEM_CATEGORIAS.indexOf(a), ib = ORDEM_CATEGORIAS.indexOf(b);
      if (ia === -1) ia = ORDEM_CATEGORIAS.length;
      if (ib === -1) ib = ORDEM_CATEGORIAS.length;
      return ia - ib || a.localeCompare(b, "pt-BR");
    });
    categorias.forEach(function (cat) {
      secao.appendChild(make("h3", "", cat));
      var ul = make("ul", "per-inv-lista");
      porCategoria[cat].slice()
        .sort(function (a, b) { return str(a.nome).localeCompare(str(b.nome), "pt-BR"); })
        .forEach(function (it) {
          var li = make("li", "per-inv-item");
          var nomeWrap = make("span", "per-inv-nome");
          nomeWrap.appendChild(linkWiki(it, "per-inv-nome"));
          var r = raridadeEl(it);
          if (r) nomeWrap.appendChild(r);
          li.appendChild(nomeWrap);
          if (it.equipado) li.appendChild(make("span", "per-inv-equipado", "Equipado"));
          if (Number(it.quantidade) > 1) {
            li.appendChild(make("span", "per-inv-qtd", "x" + Math.floor(it.quantidade)));
          }
          ul.appendChild(li);
        });
      secao.appendChild(ul);
    });
    return secao;
  }

  function renderPerfil(dados) {
    var p = dados.personagem || {};
    var sincronizado = !!dados.synced;
    document.title = str(p.nome) + " | Personagem — AOL Adventure of Liberty";
    perfilBox.textContent = "";

    var card = make("article", "per-card");
    var topo = make("div", "per-card-topo");

    var foto = make("div", "per-foto");
    if (p.image_url) foto.appendChild(midia(p.image_url, "Personagem " + str(p.nome)));
    else foto.appendChild(make("p", "per-foto-sem", "Imagem do personagem aguardando sincronização"));
    topo.appendChild(foto);

    var dadosBox = make("div", "per-dados");
    dadosBox.appendChild(make("h2", "per-nome", str(p.nome)));
    if (p.cargo) dadosBox.appendChild(make("p", "per-cargo", p.cargo));
    var selos = selosDoPerfil(dados);
    if (selos.length) {
      var selosBox = make("div", "per-selos");
      selosBox.setAttribute("aria-label", "Selos de destaque");
      selos.forEach(function (b) { selosBox.appendChild(seloEl(b.id, b.label)); });
      dadosBox.appendChild(selosBox);
    }
    if (!sincronizado) {
      dadosBox.appendChild(make("p", "per-aviso",
        "Aguardando sincronização do servidor: este perfil ainda não recebeu os dados do jogo " +
        "(level, classe, equipamentos, conquistas e inventário). Nada aqui é inventado — " +
        "assim que o servidor sincronizar, os dados reais aparecem nesta página."));
    }

    var ficha = make("dl", "per-ficha");
    ficha.appendChild(fichaItem("Level", valorTexto(p.level ? String(p.level) : "")));
    ficha.appendChild(fichaItem("Classe", p.classe
      ? valorItem({ nome: p.classe, wiki_slug: slugify(p.classe) }) : null));
    SLOTS.forEach(function (slot) {
      ficha.appendChild(fichaItem(slot[1], valorItem((p.equipped || {})[slot[0]])));
    });
    ficha.appendChild(fichaItem("Guilda", valorTexto(p.guilda)));
    dadosBox.appendChild(ficha);
    topo.appendChild(dadosBox);
    card.appendChild(topo);
    perfilBox.appendChild(card);

    perfilBox.appendChild(renderConquistas(dados.conquistas || [], sincronizado));
    perfilBox.appendChild(renderInventario(dados.inventario || [], sincronizado));
  }

  function carregaPerfil(nome) {
    estadoCarregando(nome);
    fetch("/api/personagem?nome=" + encodeURIComponent(nome), {
      headers: { Accept: "application/json" }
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
    input.value = nomeAtual;
    carregaPerfil(nomeAtual);
  }
})();
