/* AOL — Adventure of Liberty | api/personagem.js
   Perfil público de personagem: GET /api/personagem?nome=<nome>

   Fontes, nesta ordem (a primeira que responder com o personagem vence):
   1. Servidor do jogo (amigo): se CHARACTER_API_URL estiver definida nas
      variáveis da Vercel, chama esse endpoint (ver docs-personagem-api.md).
      CHARACTER_API_KEY (opcional) vai nos headers Authorization: Bearer
      e x-api-key. Timeout de 4s.
   2. Supabase (tabelas de supabase-setup-personagem.sql): leitura via REST
      com SUPABASE_SERVICE_ROLE_KEY se existir, senão com a chave
      publishable pública (RLS só deixa ler perfil public=true). URL em
      SUPABASE_URL (padrão: projeto oficial aolonline). Mesmo padrão de
      api/tickets.js.
   3. Seed da Equipe AOL: só os 8 membros da equipe, com synced:false —
      a página mostra a silhueta oficial "aguardando sincronização do
      servidor" e nenhum dado inventado (level/classe/itens vazios).
      A foto da equipe NUNCA é o personagem do perfil (só aparece na
      lista da Equipe); o visual do perfil é o render do jogo
      (render_url composto ou render_layers empilhadas), igual AQW.
   Fora isso: 404 JSON { ok:false, error:"not_found" }.

   Selos de destaque (personagem.badges + personagem.apoiador/equipe):
   toda a Equipe AOL (seed + site_content key='equipe') ganha
   "Equipe AOL"; quem tem a conquista "apoiador" habilitada
   (ou flag apoiador do servidor) ganha "Apoiador do AOL". Textos,
   liga/desliga e nomes extras são editáveis no painel
   (/admin/personagem) em site_content key='personagem' data.badges.

   Links das conquistas (clique no emblema -> Wiki): mescla a tabela
   achievement_links com site_content key='personagem'
   data.achievement_links { "<id>": "<url>" } (site_content vence, é o
   editável no painel). Sem link, wiki_url vem null e o emblema não é
   clicável.

   Privacidade escolhida no site (/gerenciar-conta > Configurações >
   Privacidade, api/privacidade-personagem.js): character_profiles.public
   é lido com service_role para QUALQUER valor. public=false força o
   perfil privado (só nome/level/classe/selos, igual ao Cris) mesmo se o
   servidor do jogo mandar público, e o nome some das sugestões de busca.
   public=true não inventa dados: se o bloqueio do jogo (privado=true do
   servidor) estiver ligado, o perfil continua privado e a resposta traz
   privado_jogo=true/privado_site=false para a página avisar que o
   bloqueio do jogo prevalece. Sem linha no banco: comportamento atual.

   Segurança: nome validado por regex (máx. 32), tudo que vai para URL é
   encodeURIComponent (sem injeção), só GET, sem CORS aberto (mesma
   origem), cache curto. Nenhum segredo neste arquivo: a chave
   publishable abaixo já é pública no site (aol2-src/src/api.ts). */
"use strict";

const SUPABASE_URL_DEFAULT = "https://sporhpuwzllpdwtrashb.supabase.co";
const SUPABASE_PUBLISHABLE_DEFAULT = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
const WIKI_BASE = "https://wiki.adventureofliberty.com/entry/";
/* wiki_url gravado (tabela/site_content/servidor) com host antigo é
   normalizado para o domínio oficial da Wiki na resposta da API. */
function normalizaWikiUrl(u) {
  const s = str(u).trim();
  return s ? s.replace(/^https?:\/\/[^/]+(\/entry\/)/i, "https://wiki.adventureofliberty.com$1") : null;
}
const NOME_RE = /^[\p{L}\p{N}][\p{L}\p{N} _'\-]{0,31}$/u;

const str = v => (v === undefined || v === null ? "" : String(v));
const env = name => str(process.env[name]).trim();
const obj = v => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
const arr = v => (Array.isArray(v) ? v : []);

function slugify(nome) {
  return str(nome)
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
/* Chave de comparação de nomes: "LAPLACE - BARDO" == "LAPLACE-BARDO". */
const nomeKey = nome => slugify(nome).replace(/-/g, "");

/* ---------- catálogo de conquistas (mesmo de js/gerenciar-conquistas.js) ---------- */
const CATALOGO = {
  "Lendários e Testers": [
    ["alpha", "ALPHA Tester", "Jogue durante a fase Alpha do AOL."],
    ["tester", "Tester", "Ajude a equipe a testar o jogo."],
    ["tiger", "Tiger", "Um emblema lendário e raro."],
    ["apoiador", "Apoiador", "Apoie o desenvolvimento do jogo."]],
  "Monstros e Caçadas": [
    ["redfungos", "Matador de Redfungos", "Derrote 100 Red Fungos."],
    ["mogrown", "Amigo do Mogrown", "Termine a história do Mogrown."],
    ["raid_aranha", "Raid Aranha", "Vença a Raid do Ninho da Aranha."],
    ["hard_drop", "Hard Drop", "Consiga um drop raro de chefe."]],
  "PTR / Servidor de Testes": [
    ["ptr_friend", "PTR Friend", "Participe do servidor de testes (PTR)."],
    ["ptr_classes", "PTR Classes", "Teste as classes no PTR."],
    ["ptr_habilidades", "PTR Habilidades", "Teste as habilidades no PTR."],
    ["ptr_lag", "PTR Lag", "Ajude a encontrar travamentos no PTR."],
    ["ptr_mount", "PTR Mount", "Teste as montarias no PTR."]],
  "Mini Jogos": [
    ["mestre_dos_puzzles", "Mestre dos Puzzles", "Conclua os 30 níveis do Canaliza AOL logado na sua conta."]],
  "Comunidade e PvP": [
    ["curtidas_100", "100 Curtidas", "Receba 100 curtidas no seu perfil."],
    ["curtidas_1000", "1000 Curtidas", "Receba 1000 curtidas no seu perfil."],
    ["arte_1", "Concurso Arte 1º", "Fique em 1º lugar no concurso de arte."],
    ["pvp", "Aprendiz de PVP", "Vença um duelo contra outro jogador."]],
};

/* ---------- seed da Equipe AOL (mesma ordem/imagens da seção Equipe;
   conferir aol2-src/src/aol2/assets.ts — OZY é vídeo .mp4) ---------- */
const EQUIPE_SEED = [
  { nome: "CRIS", cargo: "CEO • MODELADOR • DESIGNER", image_url: "/assets/media/1797005482595-file-000000008408820e84edbe9386374bb3.webp" },
  { nome: "OZY", cargo: "WEB-DESIGNER • WIKI-DESIGNER", image_url: "https://ytndnv4rux3qqrjt.public.blob.vercel-storage.com/uploads/1797898309492-from-klickpin-com-green-sunrise-moments-.mp4" },
  { nome: "LAPLACE-BARDO", cargo: "SOUND MAKER • COMPOSITOR", image_url: "/assets/media/1797005616710-file-00000000aa80820e9dfb5a44872e1879.webp" },
  { nome: "HINA", cargo: "WIKI", image_url: "/assets/media/1797084442781-gemini-generated-image-2.webp" },
  { nome: "DEMON KURT", cargo: "YOUTUBER • ROTEIRISTA", image_url: "/assets/media/1797003929050-retrato-infernal-com-chifres-rubros.webp" },
  { nome: "EVERTON", cargo: "MODERADOR • EDITOR SITE", image_url: "/assets/media/1797110295173-34d3d24b-ae2e-4c11-9f87-9739e2f8018d.webp" },
  { nome: "RYNZUK", cargo: "YOUTUBER • MODERADOR", image_url: "https://ytndnv4rux3qqrjt.public.blob.vercel-storage.com/uploads/1797898072063-espadachim-animeyty-sobsfdf-ceu-azul-som.webp" },
  { nome: "BOUDICCEA", cargo: "MODERADORA", image_url: "/assets/media/1797112774607-a10d263e-6b09-4270-9bdd-633adf653955.webp" },
];

/* ---------- imagens oficiais (exportadas do jogo) ----------
   assets/itens/<wiki_slug>.webp e assets/classes/<classe>.webp. Item ou
   classe novos: exporte a imagem com o mesmo nome e inclua aqui. */
const ICONES_ITENS = new Set(["esporo-vermelho", "caixa-de-aniversario", "selo-de-invocacao-kurt", "ce-sabee", "kurt-sword", "cinto-arcano", "bota-arcana", "peitoral-arcano", "bracadeiras-arcana", "ombeira-arcana", "coroar-arcana", "escama-de-serpente", "gosma-alienigena", "kurt-sword-flamejante", "runa-de-liberty", "pocao-de-hp", "pocao-de-mana", "dragao", "tigre-dente-de-sabre", "caracol-kurt"]);
const ICONES_CLASSES = new Set(["arcano", "assassino", "bardo", "chronomante", "curandeiro", "guerreiro", "mago", "troll"]);

/* ---------- páginas que existem na Wiki ----------
   Lidas do sitemap (guardadas por 10 min): item ou classe sem página fica
   sem link, em vez de abrir "não encontrado". Sitemap fora do ar = todos
   com link, como antes. */
const WIKI_SITEMAP = "https://wiki.adventureofliberty.com/sitemap.xml";
let wikiPaginas = { lida: 0, slugs: null };
async function paginasDaWiki() {
  if (wikiPaginas.slugs && Date.now() - wikiPaginas.lida < 600000) return wikiPaginas.slugs;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 2500);
  try {
    const res = await fetch(WIKI_SITEMAP, { signal: ctrl.signal });
    const xml = res.ok ? await res.text() : "";
    const slugs = new Set([...xml.matchAll(/\/entry\/([a-z0-9-]+)/gi)].map(m => m[1].toLowerCase()));
    if (slugs.size) wikiPaginas = { lida: Date.now(), slugs };
  } catch (e) { /* mantém a última lista lida */ } finally { clearTimeout(timer); }
  return wikiPaginas.slugs;
}
/* wiki_url null = não tem página: o card aparece sem link. */
function conferePaginas(perfil, slugs) {
  const p = perfil.personagem;
  const existe = slug => !!slug && (!slugs || slugs.has(slug));
  const classe = slugify(p.classe);
  p.classe_url = existe(classe) ? WIKI_BASE + classe : null;
  for (const item of [...perfil.inventario, ...Object.values(p.equipped)]) {
    if (item && !existe(item.wiki_slug)) item.wiki_url = null;
  }
  return perfil;
}

/* ---------- normalização (aceita PT e EN do servidor do amigo) ---------- */
const SLOTS = ["arma", "armadura", "capacete", "ombreira", "luvas", "cinto", "botas", "capa", "pet", "montaria", "misc"];
const SLOT_ALIASES = {
  arma: ["arma", "weapon"], armadura: ["armadura", "armor", "armour"],
  capacete: ["capacete", "helmet", "helm"], capa: ["capa", "cape", "cloak"],
  pet: ["pet"], montaria: ["montaria", "mount"], misc: ["misc", "miscellaneous", "acessorio", "accessory"],
  ombreira: ["ombreira", "ombreiras", "shoulder", "shoulders", "pauldron", "pauldrons"],
  luvas: ["luvas", "luva", "gloves", "glove", "gauntlets"],
  cinto: ["cinto", "belt", "waist"],
  botas: ["botas", "bota", "boots", "boot", "feet"],
};
/* Categorias que nunca aparecem no perfil público. */
const CATEGORIAS_OCULTAS = new Set(["house", "wall", "floor", "casa", "parede", "chao", "piso", "houseitem", "wallitem", "flooritem", "itemdecasa", "itemdeparede", "itemdechao"]);
const CATEGORIA_LABEL = {
  class: "Classe", classe: "Classe", armor: "Armadura", armadura: "Armadura",
  helmet: "Capacete", helm: "Capacete", capacete: "Capacete",
  cape: "Capa", cloak: "Capa", capa: "Capa",
  weapon: "Arma", arma: "Arma", sword: "Espada", espada: "Espada",
  dagger: "Adaga", adaga: "Adaga", mace: "Maça", maca: "Maça",
  staff: "Cajado", cajado: "Cajado", wand: "Cajado",
  pet: "Pet", misc: "Misc", miscellaneous: "Misc",
  necklace: "Colar", colar: "Colar", amulet: "Colar",
  ring: "Anel", anel: "Anel", belt: "Cinto", cinto: "Cinto",
  boots: "Botas", botas: "Botas", gloves: "Luvas", luvas: "Luvas", shoulder: "Ombreiras", shoulders: "Ombreiras", ombreira: "Ombreiras", ombreiras: "Ombreiras", pauldron: "Ombreiras", pauldrons: "Ombreiras",
  shield: "Escudo", escudo: "Escudo", mount: "Montaria", montaria: "Montaria",
  consumable: "Consumível", consumivel: "Consumível", material: "Material",
  resource: "Recurso", recurso: "Recurso", item: "Item", itens: "Item",
  axe: "Machado", machado: "Machado", bow: "Arco", arco: "Arco",
  spear: "Lança", lanca: "Lança", polearm: "Lança", gun: "Arma de Fogo",
  accessory: "Misc", acessorio: "Misc", trinket: "Misc", questitem: "Item de Missão",
};
function categoriaLabel(raw) {
  const key = slugify(raw).replace(/-/g, "");
  if (CATEGORIAS_OCULTAS.has(key)) return null;
  return CATEGORIA_LABEL[key] || (str(raw).trim() || "Misc");
}

function normalizaItem(raw, categoriaPadrao) {
  if (!raw) return null;
  const it = typeof raw === "string" ? { nome: raw } : obj(raw);
  const nome = str(it.nome || it.name || it.item_name || it.title).trim();
  if (!nome) return null;
  const categoria = categoriaLabel(it.categoria || it.category || categoriaPadrao || "Misc");
  if (!categoria) return null;
  const wikiSlug = slugify(it.wiki_slug || it.wikiSlug || nome);
  const qtd = Number(it.quantidade ?? it.quantity ?? it.qty ?? 1);
  return {
    nome,
    categoria,
    quantidade: Number.isFinite(qtd) && qtd > 0 ? Math.floor(qtd) : 1,
    wiki_slug: wikiSlug,
    wiki_url: wikiSlug ? WIKI_BASE + wikiSlug : null,
    raridade: str(it.raridade || it.rarity).trim() || null,
    image_url: str(it.image_url || it.image || it.img || it.icon).trim() ||
      (ICONES_ITENS.has(wikiSlug) ? "/assets/itens/" + wikiSlug + ".webp" : null),
    /* Asset do item equipado: ícone do slot e/ou camada sobre o
       personagem (asset_url/layer_url do servidor do jogo). */
    asset_url: str(it.asset_url || it.layer_url || it.asset || it.layer).trim() || null,
    equipado: !!(it.equipado ?? it.equipped),
  };
}

function normalizaEquipados(rawEquipped, inventario) {
  const src = obj(rawEquipped);
  const out = {};
  for (const slot of SLOTS) {
    let found = null;
    for (const alias of SLOT_ALIASES[slot]) {
      if (src[alias] !== undefined) { found = src[alias]; break; }
    }
    out[slot] = normalizaItem(found, slot === "arma" ? "Arma" : slot);
    if (out[slot]) out[slot].equipado = true;
  }
  /* Sem equipped no perfil, deriva dos itens equipados do inventário. */
  const slotPorCategoria = {
    Arma: "arma", Espada: "arma", Adaga: "arma", "Maça": "arma", Cajado: "arma",
    Armadura: "armadura", Capacete: "capacete", Capa: "capa", Pet: "pet", Misc: "misc", Ombreiras: "ombreira", Ombreira: "ombreira", Luvas: "luvas", Cinto: "cinto", Botas: "botas", Montaria: "montaria",
  };
  for (const item of inventario) {
    const slot = slotPorCategoria[item.categoria];
    if (item.equipado && slot && !out[slot]) out[slot] = item;
  }
  return out;
}

function normalizaConquistas(rawList, links) {
  const ganhas = new Map();
  for (const raw of arr(rawList)) {
    const c = typeof raw === "string" ? { id: raw } : obj(raw);
    const id = str(c.id || c.achievement_id || c.emblema).trim();
    if (!id) continue;
    ganhas.set(id, {
      unlocked_at: str(c.unlocked_at || c.data || c.date).trim() || null,
      wiki_url: normalizaWikiUrl(c.wiki_url || c.wikiUrl || c.url),
      nome: str(c.nome || c.name || c.title).trim() || null,
      categoria: str(c.categoria || c.category).trim() || null,
      descricao: str(c.descricao || c.description || c.how).trim() || null,
    });
  }
  const out = [];
  const vistos = new Set();
  for (const [categoria, itens] of Object.entries(CATALOGO)) {
    for (const [id, nome, descricao] of itens) {
      const g = ganhas.get(id);
      vistos.add(id);
      out.push({
        id, nome, categoria, descricao,
        image_url: "/assets/emblemas/" + id + ".webp",
        unlocked: !!g,
        unlocked_at: g ? g.unlocked_at : null,
        wiki_url: (g && g.wiki_url) || links[id] || null,
      });
    }
  }
  /* Conquistas fora do catálogo (novas no servidor) entram no fim. */
  for (const [id, g] of ganhas) {
    if (vistos.has(id)) continue;
    out.push({
      id, nome: g.nome || id, categoria: g.categoria || "Outras Conquistas",
      descricao: g.descricao || "",
      image_url: "/assets/emblemas/" + slugify(id) + ".webp",
      unlocked: true, unlocked_at: g.unlocked_at,
      wiki_url: g.wiki_url || links[id] || null,
    });
  }
  return out;
}

/* ---------- selos de destaque (badges) ---------- */
const SELO_DESENVOLVEDOR = { id: "desenvolvedor-aol", label: "Equipe AOL", tipo: "equipe" };
const SELO_APOIADOR = { id: "apoiador-aol", label: "Apoiador do AOL", tipo: "apoiador" };
const SELO_ALIASES = {
  desenvolvedor: SELO_DESENVOLVEDOR.id, "desenvolvedor-aol": SELO_DESENVOLVEDOR.id,
  developer: SELO_DESENVOLVEDOR.id, equipe: SELO_DESENVOLVEDOR.id, team: SELO_DESENVOLVEDOR.id,
  apoiador: SELO_APOIADOR.id, "apoiador-aol": SELO_APOIADOR.id, supporter: SELO_APOIADOR.id,
};
const verdade = v => v === true || v === 1 || /^(true|sim|yes|1)$/i.test(str(v).trim());
/* Config do painel (site_content personagem.data.badges); ausente =
   padrão do Kaue: os dois selos ligados, textos oficiais. */
function normalizaConfigSelos(raw) {
  const c = obj(raw);
  const nomes = v => arr(v).map(n => nomeKey(n)).filter(Boolean);
  return {
    desenvolvedorLabel: (slugify(c.desenvolvedor_label) === "desenvolvedor-do-aol" ? "" : str(c.desenvolvedor_label).trim()) || SELO_DESENVOLVEDOR.label,
    apoiadorLabel: str(c.apoiador_label).trim() || SELO_APOIADOR.label,
    mostrarDesenvolvedor: c.mostrar_desenvolvedor !== false,
    mostrarApoiador: c.mostrar_apoiador !== false,
    equipeNomes: nomes(c.equipe_nomes),
    apoiadorNomes: nomes(c.apoiador_nomes),
  };
}
/* ctx: { config, equipeNomes } — equipeNomes = seed + site_content
   'equipe' (a lista viva do painel). Payload do servidor pode mandar
   equipe/desenvolvedor, apoiador/supporter e badges:[...] (ids
   conhecidos ou selos próprios {id,label}, no máx. 6). */
function montaSelos(nome, p, root, conquistas, ctx) {
  const config = (ctx && ctx.config) || normalizaConfigSelos(null);
  const key = nomeKey(nome);
  const equipeNomes = new Set([
    ...EQUIPE_SEED.map(m => nomeKey(m.nome)),
    ...arr(ctx && ctx.equipeNomes).map(n => nomeKey(n)),
    ...config.equipeNomes,
  ]);
  let equipe = equipeNomes.has(key) ||
    verdade(p.equipe ?? p.desenvolvedor ?? p.developer ?? p.is_team ?? root.equipe);
  let apoiador = config.apoiadorNomes.includes(key) ||
    verdade(p.apoiador ?? p.supporter ?? p.is_supporter ?? root.apoiador) ||
    conquistas.some(c => c.id === "apoiador" && c.unlocked);
  const badges = [];
  const vistos = new Set();
  const add = (id, label, tipo) => {
    if (!id || !label || vistos.has(id) || badges.length >= 6) return;
    vistos.add(id);
    badges.push({ id, label, tipo: tipo || "personalizado" });
  };
  for (const raw of arr(root.badges || p.badges || p.selos)) {
    const b = typeof raw === "string" ? { id: raw } : obj(raw);
    const bruto = slugify(b.id || b.tipo || b.label || b.nome || "");
    const id = SELO_ALIASES[bruto] || bruto;
    if (id === SELO_DESENVOLVEDOR.id) equipe = true;
    else if (id === SELO_APOIADOR.id) apoiador = true;
    else add(id, str(b.label || b.nome || b.title).trim(), str(b.tipo).trim() || null);
  }
  const oficiais = [];
  if (equipe && config.mostrarDesenvolvedor) {
    oficiais.push({ ...SELO_DESENVOLVEDOR, label: config.desenvolvedorLabel });
  }
  if (apoiador && config.mostrarApoiador) {
    oficiais.push({ ...SELO_APOIADOR, label: config.apoiadorLabel });
  }
  return { equipe, apoiador, badges: [...oficiais, ...badges] };
}

/* Visual do personagem (igual AQW): render_url = imagem/vídeo do
   personagem JÁ composto com o equipamento atual; render_layers =
   alternativa em camadas transparentes empilhadas (base/corpo +
   cada equipado), ordenadas por z. Sem nenhum dos dois, a página
   mostra a silhueta oficial aguardando o servidor — nunca foto do
   usuário/equipe como se fosse o personagem. */
const LAYER_Z = { base: 0, corpo: 0, capa: 10, pet: 20, armadura: 30, misc: 40, capacete: 50, arma: 60 };
function normalizaLayers(raw, equipped) {
  const out = [];
  const add = (slot, url, z) => {
    const u = str(url).trim();
    if (!u) return;
    const sl = slugify(slot || "") || null;
    const zz = Number(z);
    out.push({ slot: sl, url: u, z: Number.isFinite(zz) ? zz : (LAYER_Z[sl] ?? 35) });
  };
  if (Array.isArray(raw)) {
    for (const l of raw) {
      if (typeof l === "string") add(null, l);
      else if (l && typeof l === "object") {
        add(l.slot || l.tipo || l.type, l.url || l.image_url || l.asset_url || l.src, l.z ?? l.order ?? l.ordem);
      }
    }
  } else if (raw && typeof raw === "object") {
    for (const [slot, v] of Object.entries(raw)) {
      if (typeof v === "string") add(slot, v);
      else if (v && typeof v === "object") add(slot, v.url || v.image_url || v.asset_url || v.src, v.z ?? v.order ?? v.ordem);
    }
  }
  /* Sem camadas explícitas: monta das assets dos equipados. */
  if (!out.length && equipped) {
    for (const slot of SLOTS) {
      const it = equipped[slot];
      if (it && (it.asset_url || it.image_url)) add(slot, it.asset_url || it.image_url);
    }
    /* Só faz sentido empilhar se houver base ou 2+ camadas; uma
       camada solta de item não vira "personagem". */
    if (out.length < 2) return [];
  }
  return out.sort((a, b) => a.z - b.z).slice(0, 16);
}

/* Stats do personagem: objeto {hp:..., ataque:...} ou lista
   [{label/nome, value/valor}]. Só o que o servidor mandar. */
const STAT_LABEL = {
  hp: "HP", vida: "Vida", mp: "MP", mana: "Mana", stamina: "Stamina",
  atk: "Ataque", ataque: "Ataque", attack: "Ataque",
  def: "Defesa", defesa: "Defesa", defense: "Defesa",
  mag: "Magia", magia: "Magia", magic: "Magia",
  crit: "Crítico", critico: "Crítico", velocidade: "Velocidade", speed: "Velocidade",
  sorte: "Sorte", luck: "Sorte", forca: "Força", strength: "Força",
  destreza: "Destreza", dexterity: "Destreza", inteligencia: "Inteligência",
  intelligence: "Inteligência", vitalidade: "Vitalidade", vitality: "Vitalidade",
  poder: "Poder", power: "Poder", dano: "Dano", damage: "Dano",
};
function normalizaStats(raw) {
  const out = [];
  const add = (label, value) => {
    const v = typeof value === "number" && Number.isFinite(value) ? value : str(value).trim();
    const l = str(label).trim();
    if (!l || v === "" || v === null || v === undefined) return;
    out.push({ label: STAT_LABEL[slugify(l).replace(/-/g, "")] || l, value: v });
  };
  if (Array.isArray(raw)) {
    for (const st of raw) {
      if (st && typeof st === "object") add(st.label || st.nome || st.name, st.value ?? st.valor);
    }
  } else if (raw && typeof raw === "object") {
    for (const [k, v] of Object.entries(raw)) {
      if (v && typeof v === "object") add(k, v.value ?? v.valor ?? v.atual);
      else add(k, v);
    }
  }
  return out.slice(0, 12);
}

/* Payload do amigo/Supabase -> formato único da página. Aceita
   { personagem:{...}, conquistas, inventario } e o formato plano em
   inglês { name, level, class, guild, equipped, achievements, inventory }. */
function normalizaPerfil(payload, links, source, ctx) {
  const root = obj(payload);
  const p = obj(root.personagem || root.character || root.profile || root);
  const nome = str(p.nome || p.name).trim();
  if (!nome) return null;
  /* O jogador marcou "Bloquear visualização do perfil" no jogo: só nome,
     level, classe e selos; a página avisa que o perfil é privado. */
  const privado = verdade(p.privado ?? p.private ?? root.privado);
  /* Inventário lista plana OU agrupado por categoria igual AQW
     { Class:[...], Armor:[...], Helm:[...], Cape:[...], Sword:[...],
       Dagger:[...], Mace:[...], Pet:[...], Resource:[...], Item:[...],
       Misc:[...], Necklace:[...] } — House/Wall/Floor filtrados. */
  const invRaw = root.inventario || root.inventory || p.inventario || p.inventory;
  const inventario = (Array.isArray(invRaw)
    ? invRaw.map(it => normalizaItem(it))
    : Object.entries(obj(invRaw)).flatMap(([categoria, itens]) =>
        arr(itens).map(it => normalizaItem(it, categoria))))
    .filter(Boolean);
  const level = Number(p.level ?? p.nivel);
  const conquistas = privado ? [] : normalizaConquistas(
    root.conquistas || root.achievements || p.conquistas || p.achievements, links);
  const selos = montaSelos(nome, p, root, conquistas, ctx);
  const equipped = normalizaEquipados(p.equipped || p.equipados || root.equipped, inventario);
  /* render_url (composto) vence; image_url legado do servidor/Supabase
     é asset do jogo e vale como render. Foto de usuário/equipe nunca
     entra aqui (o seed abaixo não manda image_url). */
  const renderUrl = str(
    p.render_url || p.render || p.render_image_url || p.character_render_url ||
    root.render_url || p.image_url || p.image || p.img).trim() || null;
  return {
    ok: true,
    source,
    synced: true,
    personagem: {
      nome,
      level: Number.isFinite(level) && level > 0 ? Math.floor(level) : null,
      classe: str(p.classe || p.class || p.class_name).trim() || null,
      classe_image: ICONES_CLASSES.has(slugify(p.classe || p.class || p.class_name))
        ? "/assets/classes/" + slugify(p.classe || p.class || p.class_name) + ".webp" : null,
      privado,
      guilda: str(p.guilda || p.guild || p.guild_name).trim() || null,
      cargo: str(p.cargo || p.role).trim() || null,
      render_url: renderUrl,
      render_layers: normalizaLayers(
        p.render_layers || p.layers || p.asset_layers || p.equipped_layers ||
        root.render_layers || root.layers, equipped),
      stats: normalizaStats(p.stats || p.atributos || p.attributes || root.stats),
      /* Compat: image_url espelha o render (nunca foto da equipe). */
      image_url: renderUrl,
      equipped,
      updated_at: str(p.updated_at || p.atualizado_em).trim() || null,
      equipe: selos.equipe,
      apoiador: selos.apoiador,
      badges: selos.badges,
    },
    conquistas,
    inventario,
  };
}

function perfilSeed(membro, links, ctx) {
  const conquistas = normalizaConquistas([], links);
  const selos = montaSelos(membro.nome, { equipe: membro.equipe !== false }, {}, conquistas, ctx);
  return {
    ok: true,
    source: "equipe-seed",
    synced: false,
    personagem: {
      nome: membro.nome, level: null, classe: null, guilda: null,
      cargo: membro.cargo,
      /* Sem render: silhueta oficial aguardando o servidor. A foto
         da equipe (membro.image_url) é só da lista da Equipe. */
      render_url: null, render_layers: [], stats: [], image_url: null,
      equipped: normalizaEquipados({}, []), updated_at: null,
      equipe: selos.equipe,
      apoiador: selos.apoiador,
      badges: selos.badges,
    },
    conquistas,
    inventario: [],
  };
}

/* ---------- HTTP com timeout ---------- */
async function fetchJson(url, headers, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal });
    const text = await res.text().catch(() => "");
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
    return { status: res.status, ok: res.ok, data };
  } finally {
    clearTimeout(timer);
  }
}

function supabaseBase() {
  return (env("SUPABASE_URL") || SUPABASE_URL_DEFAULT).replace(/\/+$/, "");
}
function supabaseKey() {
  return env("SUPABASE_SERVICE_ROLE_KEY") || env("SUPABASE_ANON_KEY") || SUPABASE_PUBLISHABLE_DEFAULT;
}
async function sbGet(path, timeoutMs) {
  const key = supabaseKey();
  return fetchJson(supabaseBase() + "/rest/v1" + path,
    { apikey: key, Authorization: "Bearer " + key }, timeoutMs || 2500);
}

/* Configuração da página numa leitura só: links das conquistas
   (tabela achievement_links + site_content 'personagem', este vence),
   selos editáveis (site_content 'personagem'.data.badges) e nomes da
   Equipe viva (site_content 'equipe'.data.members). Falha = padrão. */
async function configPersonagem() {
  const links = {};
  let config = normalizaConfigSelos(null);
  let equipeNomes = [];
  const [tabela, conteudo, equipe] = await Promise.allSettled([
    sbGet("/achievement_links?select=id,wiki_url"),
    sbGet("/site_content?select=data&key=eq.personagem&limit=1"),
    sbGet("/site_content?select=data&key=eq.equipe&limit=1"),
  ]);
  if (tabela.status === "fulfilled" && tabela.value.ok) {
    for (const row of arr(tabela.value.data)) {
      if (row && row.id && row.wiki_url) links[str(row.id)] = normalizaWikiUrl(row.wiki_url);
    }
  }
  if (conteudo.status === "fulfilled" && conteudo.value.ok) {
    const data = obj(arr(conteudo.value.data)[0] && arr(conteudo.value.data)[0].data);
    for (const [id, url] of Object.entries(obj(data.achievement_links))) {
      if (str(url).trim()) links[id] = normalizaWikiUrl(url);
    }
    config = normalizaConfigSelos(data.badges);
  }
  if (equipe.status === "fulfilled" && equipe.value.ok) {
    const data = obj(arr(equipe.value.data)[0] && arr(equipe.value.data)[0].data);
    equipeNomes = arr(data.members)
      .filter(m => obj(m).visivel !== false)
      .map(m => str(obj(m).name).trim()).filter(Boolean);
  }
  return { links, ctx: { config, equipeNomes } };
}

/* 1) Servidor do jogo. URL: "...{nome}..." substitui; terminando em "/"
   anexa o nome; senão "?nome=". Retorna { perfil } | { notFound } |
   { erro } | null (não configurado). */
async function doServidorDoJogo(nome, links, ctx) {
  const base = env("CHARACTER_API_URL");
  if (!base) return null;
  let url;
  if (base.includes("{nome}")) url = base.replace("{nome}", encodeURIComponent(nome));
  else if (base.endsWith("/")) url = base + encodeURIComponent(nome);
  else url = base + (base.includes("?") ? "&" : "?") + "nome=" + encodeURIComponent(nome);
  const headers = { Accept: "application/json" };
  const key = env("CHARACTER_API_KEY");
  if (key) { headers.Authorization = "Bearer " + key; headers["x-api-key"] = key; }
  let res;
  try {
    res = await fetchJson(url, headers, 4000);
  } catch (e) {
    return { erro: true };
  }
  if (res.status === 404) return { notFound: true };
  if (!res.ok || !res.data) return { erro: true };
  if (res.data.ok === false) {
    return res.data.error === "not_found" ? { notFound: true } : { erro: true };
  }
  const perfil = normalizaPerfil(res.data, links, "servidor", ctx);
  return perfil ? { perfil } : { erro: true };
}

/* 2) Supabase. Tabela ausente/erro de leitura = null (cai para o seed),
   nunca inventa personagem. */
async function doSupabase(nome, links, ctx) {
  try {
    const lower = encodeURIComponent(nome.toLowerCase());
    const filtro = "&nome_lower=eq." + lower + "&public=eq.true&limit=1";
    /* Colunas novas (selo/render/stats) podem faltar em banco de
       setup antigo (42703): tenta do completo ao básico. */
    const tentativas = [
      "nome,level,classe,guilda,image_url,render_url,render_layers,stats,equipped,updated_at,apoiador,equipe",
      "nome,level,classe,guilda,image_url,equipped,updated_at,apoiador,equipe",
      "nome,level,classe,guilda,image_url,equipped,updated_at",
    ];
    let prof = null;
    for (const cols of tentativas) {
      prof = await sbGet("/character_profiles?select=" + cols + filtro);
      if (prof.ok) break;
    }
    if (!prof.ok || !arr(prof.data).length) return null;
    const p = prof.data[0];
    const [conq, inv] = await Promise.allSettled([
      sbGet("/character_achievements?select=achievement_id,unlocked_at,wiki_url" +
        "&character_lower=eq." + lower),
      sbGet("/character_inventory?select=item_name,category,quantity,wiki_slug,rarity,equipped,image_url" +
        "&character_lower=eq." + lower + "&order=category.asc,item_name.asc"),
    ]);
    return normalizaPerfil({
      personagem: p,
      conquistas: conq.status === "fulfilled" && conq.value.ok ? conq.value.data : [],
      inventario: inv.status === "fulfilled" && inv.value.ok ? inv.value.data : [],
    }, links, "supabase", ctx);
  } catch (e) {
    return null;
  }
}

/* Conquistas habilitadas no painel (/admin/conquistas -> tabela
   character_achievements) valem SEMPRE, mesmo quando o perfil vem do
   servidor do jogo ou do seed da Equipe: união por id, data mais
   antiga vence. Sem isso, ligar CHARACTER_API_URL esconderia o que a
   equipe habilitou pelo painel. Falha de leitura = perfil como veio. */
async function mesclaConquistasDoPainel(perfil, nome, ctx) {
  if (perfil.personagem.privado) return perfil; /* perfil bloqueado: nem as do painel aparecem */
  try {
    const lower = encodeURIComponent(nome.toLowerCase());
    const res = await sbGet(
      "/character_achievements?select=achievement_id,unlocked_at&character_lower=eq." + lower);
    if (!res.ok || !arr(res.data).length) return perfil;
    const doPainel = new Map(arr(res.data).map(r => [str(r.achievement_id), r.unlocked_at || null]));
    for (const c of perfil.conquistas) {
      if (!doPainel.has(c.id)) continue;
      const dataPainel = doPainel.get(c.id);
      if (!c.unlocked) { c.unlocked = true; c.unlocked_at = dataPainel; }
      else if (dataPainel && (!c.unlocked_at || dataPainel < c.unlocked_at)) c.unlocked_at = dataPainel;
    }
    const apoiador = perfil.conquistas.some(c => c.id === "apoiador" && c.unlocked);
    if (apoiador && !perfil.personagem.apoiador) {
      perfil.personagem.apoiador = true;
      const config = (ctx && ctx.config) || normalizaConfigSelos(null);
      const badges = perfil.personagem.badges || (perfil.personagem.badges = []);
      if (config.mostrarApoiador && !badges.some(b => b.id === SELO_APOIADOR.id)) {
        const selo = { ...SELO_APOIADOR, label: config.apoiadorLabel };
        const devIdx = badges.findIndex(b => b.id === SELO_DESENVOLVEDOR.id);
        badges.splice(devIdx >= 0 ? devIdx + 1 : 0, 0, selo);
      }
    }
    return perfil;
  } catch (e) { return perfil; }
}

/* Preferência de privacidade do site (character_profiles.public),
   lida com service_role quando existir — com a chave publishable a
   RLS só deixa ver linhas public=true, então uma linha privada
   ficaria invisível e o bloqueio do site não valeria. Retorna a
   linha { nome, public, level, classe } ou null (sem linha/sem
   leitura = comportamento atual, sem inventar preferência). */
async function preferenciaPrivacidade(nome) {
  try {
    const lower = encodeURIComponent(nome.toLowerCase());
    const res = await sbGet(
      "/character_profiles?select=nome,public,level,classe&nome_lower=eq." + lower + "&limit=1");
    if (!res.ok || !arr(res.data).length) return null;
    const row = res.data[0];
    return {
      nome: str(row.nome).trim() || nome,
      public: row.public !== false,
      level: Number.isFinite(Number(row.level)) && Number(row.level) > 0 ? Math.floor(Number(row.level)) : null,
      classe: str(row.classe).trim() || null,
    };
  } catch (e) { return null; }
}

/* Aplica a privacidade ao perfil já normalizado (de qualquer fonte):
   privado no site (public=false) OU bloqueio do jogo (privado=true do
   servidor) = só nome, level, classe e selos aparecem — stats,
   equipados, render/camadas, guilda, cargo, updated_at, conquistas e
   inventário são removidos aqui, na API, não só escondidos na tela.
   Público no site com bloqueio do jogo continua privado (nada é
   inventado); privado_site/privado_jogo dizem qual bloqueio vale. */
function aplicaPrivacidade(perfil, pref) {
  if (!perfil || !perfil.personagem) return perfil;
  const p = perfil.personagem;
  const privadoJogo = !!p.privado;
  const privadoSite = !!pref && pref.public === false;
  p.privado_jogo = privadoJogo;
  p.privado_site = privadoSite;
  p.publico_site = pref ? pref.public : null;
  if (!privadoJogo && !privadoSite) {
    p.privado = false;
    return perfil;
  }
  p.privado = true;
  p.guilda = null;
  p.cargo = null;
  p.render_url = null;
  p.render_layers = [];
  p.stats = [];
  p.image_url = null;
  p.equipped = normalizaEquipados({}, []);
  p.updated_at = null;
  perfil.conquistas = [];
  perfil.inventario = [];
  return perfil;
}

/* Busca em tempo real de usuários existentes (sugestões ao digitar):
   servidor do jogo (CHARACTER_SEARCH_URL opcional, contrato nos docs),
   character_profiles públicos do Supabase e Equipe viva/seed. Sem
   cache e sem inventar nome: só quem existe numa das fontes. */
async function buscaUsuarios(termo, ctx) {
  const key = nomeKey(termo);
  const achados = new Map();
  const add = (nome, fonte) => {
    const n = str(nome).trim();
    if (n && nomeKey(n).includes(key) && !achados.has(nomeKey(n))) {
      achados.set(nomeKey(n), { nome: n, fonte });
    }
  };
  const tarefas = [];
  const buscaUrl = env("CHARACTER_SEARCH_URL");
  if (buscaUrl) {
    const url = buscaUrl.includes("{nome}")
      ? buscaUrl.replace("{nome}", encodeURIComponent(termo))
      : buscaUrl + (buscaUrl.includes("?") ? "&" : "?") + "nome=" + encodeURIComponent(termo);
    const headers = { Accept: "application/json" };
    const k = env("CHARACTER_API_KEY");
    if (k) { headers.Authorization = "Bearer " + k; headers["x-api-key"] = k; }
    tarefas.push(fetchJson(url, headers, 3000).then(res => {
      const lista = arr(res.data && (res.data.usuarios || res.data.users || res.data.resultados || res.data));
      lista.forEach(u => add(typeof u === "string" ? u : (u && (u.nome || u.name)), "servidor"));
    }).catch(() => {}));
  }
  const like = encodeURIComponent("*" + termo.replace(/[%_*]/g, "") + "*");
  tarefas.push(sbGet("/character_profiles?select=nome&public=eq.true&nome=ilike." + like + "&order=nome.asc&limit=12")
    .then(res => { if (res.ok) arr(res.data).forEach(r => add(r && r.nome, "supabase")); })
    .catch(() => {}));
  /* Quem marcou Privado no site não aparece nem como sugestão, venha
     o nome do servidor do jogo, do banco ou da Equipe. A leitura das
     linhas privadas exige service_role (RLS esconde public=false da
     chave pública); sem ela, vale o comportamento anterior. */
  const privadosSite = new Set();
  tarefas.push(sbGet("/character_profiles?select=nome&public=eq.false&nome=ilike." + like + "&limit=50")
    .then(res => {
      if (res.ok) arr(res.data).forEach(r => { if (r && r.nome) privadosSite.add(nomeKey(r.nome)); });
    })
    .catch(() => {}));
  await Promise.allSettled(tarefas);
  EQUIPE_SEED.forEach(m => add(m.nome, "equipe"));
  arr(ctx && ctx.equipeNomes).forEach(n => add(n, "equipe"));
  return [...achados.values()]
    .filter(u => !privadosSite.has(nomeKey(u.nome)))
    .sort((a, b) => nomeKey(a.nome).indexOf(key) - nomeKey(b.nome).indexOf(key) ||
      a.nome.localeCompare(b.nome, "pt-BR"))
    .slice(0, 12);
}

function json(res, status, body, cache) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", cache || "no-store");
  res.setHeader("Vary", "Origin");
  /* Sem Access-Control-Allow-Origin: API de mesma origem. */
  res.end(JSON.stringify(body));
}

async function handler(req, res) {
  if (str(req.method || "GET").toUpperCase() !== "GET") {
    return json(res, 405, { ok: false, error: "method_not_allowed" });
  }
  let nome = "", busca = "";
  if (req.query && (req.query.nome !== undefined || req.query.busca !== undefined)) {
    nome = str(req.query.nome); busca = str(req.query.busca);
  } else {
    try {
      const params = new URL(str(req.url), "http://localhost").searchParams;
      nome = params.get("nome") || ""; busca = params.get("busca") || "";
    } catch (e) { nome = ""; busca = ""; }
  }
  busca = busca.trim().replace(/\s+/g, " ");
  if (busca) {
    if (busca.length > 32 || !NOME_RE.test(busca)) {
      return json(res, 400, { ok: false, error: "invalid_name" });
    }
    const { ctx } = await configPersonagem()
      .catch(() => ({ ctx: { config: normalizaConfigSelos(null), equipeNomes: [] } }));
    return json(res, 200, { ok: true, usuarios: await buscaUsuarios(busca, ctx) });
  }
  nome = nome.trim().replace(/\s+/g, " ");
  if (!nome || nome.length > 32 || !NOME_RE.test(nome)) {
    return json(res, 400, { ok: false, error: "invalid_name" });
  }

  const seed = EQUIPE_SEED.find(m => nomeKey(m.nome) === nomeKey(nome)) || null;
  const [{ links, ctx }, wiki, pref] = await Promise.all([
    configPersonagem()
      .catch(() => ({ links: {}, ctx: { config: normalizaConfigSelos(null), equipeNomes: [] } })),
    paginasDaWiki(),
    preferenciaPrivacidade(nome),
  ]);

  /* Tempo real: sem cache HTTP — usuário novo/conquista nova aparece
     na hora. Fontes em cascata mesmo se o servidor do jogo falhar. */
  const doJogo = await doServidorDoJogo(nome, links, ctx);
  if (doJogo && doJogo.perfil) {
    const perfil = await mesclaConquistasDoPainel(doJogo.perfil, nome, ctx);
    return json(res, 200, conferePaginas(aplicaPrivacidade(perfil, pref), wiki));
  }
  const doBanco = await doSupabase(nome, links, ctx);
  if (doBanco) return json(res, 200, conferePaginas(aplicaPrivacidade(doBanco, pref), wiki));
  const equipeViva = arr(ctx.equipeNomes).find(n => nomeKey(n) === nomeKey(nome));
  const membro = seed || (equipeViva ? { nome: equipeViva, cargo: null } : null);
  if (membro) {
    const perfil = await mesclaConquistasDoPainel(perfilSeed(membro, links, ctx), nome, ctx);
    return json(res, 200, aplicaPrivacidade(perfil, pref));
  }
  if (ctx.config.apoiadorNomes.includes(nomeKey(nome))) {
    const perfil = await mesclaConquistasDoPainel(
      perfilSeed({ nome, cargo: null, equipe: false }, links, ctx), nome, ctx);
    return json(res, 200, aplicaPrivacidade(perfil, pref));
  }
  /* Privado no site e servidor do jogo fora/sem resposta: mostra só o
     mínimo gravado (nome/level/classe), nunca stats/inventário. */
  if (pref && pref.public === false) {
    const perfil = normalizaPerfil({
      personagem: { nome: pref.nome, level: pref.level, classe: pref.classe },
    }, links, "supabase", ctx);
    if (perfil) return json(res, 200, aplicaPrivacidade(perfil, pref));
  }
  if (doJogo && doJogo.erro) return json(res, 502, { ok: false, error: "server" });
  return json(res, 404, { ok: false, error: "not_found" });
}

module.exports = handler;
module.exports.slugify = slugify;
module.exports.normalizaPerfil = normalizaPerfil;
module.exports.EQUIPE_SEED = EQUIPE_SEED;
module.exports.CATALOGO = CATALOGO;
module.exports.montaSelos = montaSelos;
module.exports.normalizaConfigSelos = normalizaConfigSelos;
module.exports.mesclaConquistasDoPainel = mesclaConquistasDoPainel;
module.exports.normalizaLayers = normalizaLayers;
module.exports.normalizaStats = normalizaStats;
module.exports.perfilSeed = perfilSeed;
module.exports.buscaUsuarios = buscaUsuarios;
module.exports.conferePaginas = conferePaginas;
module.exports.aplicaPrivacidade = aplicaPrivacidade;
module.exports.preferenciaPrivacidade = preferenciaPrivacidade;
