/* AOL — Painel Administrativo | js/admin.js
   O painel edita o Supabase (site_content, news_posts, site_settings,
   site_media) e o site público passa a mostrar o novo conteúdo.
   Login via Supabase Auth: o usuário digita o login e a senha; o e-mail
   interno é login + "@admin.aol". NENHUMA credencial fica neste arquivo.
   A sessão é PERMANENTE: access_token + refresh_token ficam no
   localStorage do navegador e o token é renovado sozinho quando vence,
   até a pessoa clicar em "Sair".
   Cada página do painel é um arquivo admin/<pagina>.html e o menu
   (renderizado aqui) aparece em todas elas após o login. */
const SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
const ADMIN_EMAIL_SUFFIX = "@admin.aol";
const SESSION_KEY = "aol-admin-session";
/* Página atual: definida por cada arquivo admin/*.html (window.ADMIN_PAGE).
   A raiz /admin (admin.html, PAGE_ID "dashboard") abre direto no
   Dashboard para quem tem a permissão dele — nunca no hero do site;
   deslogado, o boot mostra o login do painel direto. */
const PAGE_ID = window.ADMIN_PAGE || "";

const ASSETS = [
  "assets/logo-aol-2026.webp", "assets/favicon-2026.png", "assets/hero-mundo.webp",
  "assets/hero-red-forest.webp", "assets/hero-classes.webp",
  "assets/hero-cta.webp", "assets/red-forest.webp",
  "assets/download-fundo.webp",
  "assets/seta-esquerda.webp",
  /* Artes oficiais do AOL 2 (aol2-src/src/aol2/assets.ts), para o
     seletor de imagens de todas as abas oferecer as mesmas artes. */
  "assets/banner-eventos.webp", "assets/banner-youtubers.webp",
  "assets/banner-apoiadores.webp",
  "assets/media/capa-raid-aranha.webp", "assets/media/conjunto-arcano-1.webp",
  "assets/media/conta-hero-pagina.webp",
  "assets/media/download-fundo-desktop.webp",
  "assets/media/download-fundo-mobile.webp",
  "assets/media/confira-ultimas-novidades.webp",
  "assets/media/1797136829568-mago.webp",
  "assets/media/1797136842587-curandeiro.webp",
  "assets/media/1797136857208-assassino.webp",
  "assets/media/1797136871370-guerreiro.webp",
  "assets/media/1797136880956-arcano.webp",
];

const state = {
  token: "",
  refreshToken: "",
  tokenExpiresAt: 0,
  userEmail: "",
  userId: "",
  scope: [],          // ex.: ["*"] = tudo; ["novidades"] = só Novidades
  isAdmin: false,     // role 'admin' em admin_permissions (único que vê Acessos)
  myYoutuberId: null, // canal vinculado a este acesso (Posts individuais), se houver
  content: {},       // key -> data (site_content)
  contentReady: false,
  news: [],
  events: [], youtubers: [], youtuberPosts: [], supporters: [],
  settings: null,
  media: [],
  accesses: [],
  revokedAccesses: [], // logins removidos nesta sessão (a linha já saiu do banco)
  tab: "dashboard",
  editingNews: null, // objeto da notícia em edição (com blocks)
  editingEvent: null, editingYoutuber: null, editingSupporter: null,
  votesEvent: null, votesData: null, votesLoading: false, votesError: "", votesUpdatedAt: null, votesTimer: null,
  editingYtPost: null, ytPostsFor: null, // youtuber cujos posts estão sendo editados
};

/* Escopos que um acesso pode ter (chaves de site_content + especiais). */
const SCOPE_OPTIONS = [
  { key: "dashboard", label: "Dashboard" },
  { key: "hero", label: "Hero" }, { key: "classes", label: "Classes" },
  { key: "mapas", label: "Mapas" }, { key: "dungeons", label: "Dungeons" },
  { key: "equipe", label: "Equipe" },
  { key: "download", label: "Download" }, { key: "progresso", label: "Progresso" },
  { key: "conta", label: "Conta" }, { key: "suporte", label: "Suporte" },
  { key: "faq", label: "FAQ" },
  { key: "menu", label: "Menu e Links" }, { key: "footer", label: "Rodapé e Legal" },
  { key: "novidades", label: "Novidades" }, { key: "eventos", label: "Eventos" },
  { key: "youtubers", label: "Youtubers" }, { key: "apoiadores", label: "Apoiadores" },
  { key: "servidor", label: "Servidor" }, { key: "secoes-site", label: "Ordem Site" },
  { key: "midia", label: "Mídia" }, { key: "loja", label: "Loja" },
];
const SCOPE_LABELS = Object.fromEntries(SCOPE_OPTIONS.map(o => [o.key, o.label]));
function scopeToRole(scope) {
  if (!scope || !scope.length) return "mod:";
  if (scope.includes("*")) return "mod:*";
  return "mod:" + scope.join(",");
}
function roleToScope(role) {
  if (role === "admin") return ["*"];
  if (!role || !role.startsWith("mod:")) return [];
  const rest = role.slice(4);
  if (rest === "*") return ["*"];
  return rest.split(",").map(s => s.trim()).filter(Boolean);
}
function canEdit(key) {
  return state.isAdmin || state.scope.includes("*") || state.scope.includes(key);
}
function scopeLabel(scope) {
  if (!scope || !scope.length) return "sem acesso";
  if (scope.includes("*")) return "tudo";
  return scope.map(k => SCOPE_LABELS[k] || k).join(", ");
}
/* Vínculo acesso -> canal do youtuber (Posts individuais): fica em
   site_content, chave "yt_access_links", objeto { user_id: youtuber_id }.
   A role continua exatamente "mod:youtubers" — codificar o canal na role
   quebraria a RLS e o youtuber não conseguiria postar. */
function ytAccessLinks() {
  const links = state.content?.yt_access_links;
  return links && typeof links === "object" && !Array.isArray(links) ? links : {};
}
function isLinkedYoutuberMod() { return !!state.myYoutuberId && !state.isAdmin; }
/* Chamado no fim do loadData (os dois caminhos de entrada passam por ele
   antes do enterApp/renderTab): vínculo para canal excluído ou falha ao
   carregar o site_content = sem vínculo, comportamento atual. */
function resolveMyYoutuber() {
  const id = ytAccessLinks()[state.userId];
  state.myYoutuberId = id && state.youtubers.some(y => String(y.id) === String(id)) ? id : null;
}
async function saveYtAccessLinks(links) {
  await sb("/rest/v1/site_content?on_conflict=key", {
    method: "POST", body: { key: "yt_access_links", data: links },
    prefer: "resolution=merge-duplicates,return=representation",
  });
  state.content.yt_access_links = links;
}
function ytChannelField(name, selected) {
  return field("Canal do youtuber (Posts individuais)", name, selected || "", {
    type: "select",
    options: [{ value: "", label: "Nenhum — acesso geral (vê a aba Youtubers inteira)" }]
      .concat(state.youtubers.map(y => ({ value: y.id, label: y.name }))),
    hint: "Com um canal escolhido, este acesso entra direto nos Posts só desse canal, sem ver os outros canais. Sem canal, ele vê a aba Youtubers inteira.",
  });
}

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const escAttr = esc;
/* Imagens do site são guardadas como "assets/..." — nas páginas admin/*
   o caminho precisa ser absoluto ("/assets/...") para não resolver
   para /admin/assets/... O valor guardado no banco não muda. */
const assetUrl = p => { const s = String(p || ""); return s.startsWith("assets/") ? "/" + s : s; };

/* ---------- API Supabase ---------- */
function authHeaders() {
  const h = { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" };
  if (state.token) h.Authorization = `Bearer ${state.token}`;
  return h;
}
/* ---------- sessão persistente (localStorage + refresh token) ---------- */
function loadStoredSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || !s.access_token) return null;
    return s;
  } catch (e) { return null; }
}
function saveSession(data) {
  const s = {
    access_token: data.access_token,
    refresh_token: data.refresh_token || state.refreshToken || "",
    expires_at: Date.now() + (data.expires_in ? data.expires_in * 1000 : 3600 * 1000),
    user: data.user || null,
  };
  state.token = s.access_token;
  state.refreshToken = s.refresh_token;
  state.tokenExpiresAt = s.expires_at;
  if (s.user) {
    state.userEmail = s.user.email || state.userEmail;
    state.userId = s.user.id || state.userId;
  }
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (e) { /* sem armazenamento */ }
}
function clearSession() {
  state.token = "";
  state.refreshToken = "";
  state.tokenExpiresAt = 0;
  try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* ignora */ }
}
/* Troca o refresh_token por um access_token novo (o Supabase gira os dois). */
async function refreshSession() {
  if (!state.refreshToken) throw new Error("sem refresh token");
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: state.refreshToken }),
  });
  if (!res.ok) throw new Error("refresh inválido");
  const data = await res.json();
  saveSession(data);
  return data;
}
/* Devolve um access_token válido, renovando antes de vencer. */
async function getValidToken() {
  if (!state.token) throw new Error("sem sessão");
  if (state.tokenExpiresAt && Date.now() > state.tokenExpiresAt - 60000) {
    await refreshSession();
  }
  return state.token;
}

async function sb(path, { method = "GET", body = null, prefer = null } = {}) {
  const doFetch = async () => {
    const headers = authHeaders();
    if (prefer) headers.Prefer = prefer;
    /* Sem travar para sempre: se a rede travar, falha em 20s e quem
       chamou decide o que mostrar, em vez de deixar o painel parado. */
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      const res = await fetch(`${SUPABASE_URL}${path}`, {
        method, headers, body: body ? JSON.stringify(body) : null, signal: ctrl.signal,
      });
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
      return { res, data };
    } finally { clearTimeout(timer); }
  };
  let { res, data } = await doFetch();
  /* Token venceu no meio do uso: renova uma vez e tenta de novo. */
  if (res.status === 401 && state.refreshToken) {
    try {
      await refreshSession();
      ({ res, data } = await doFetch());
    } catch (e) { /* segue com o erro original */ }
  }
  if (!res.ok) {
    const msg = (data && data.message) || data?.msg || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  /* Salvou algo: avisa as abas do site abertas para atualizarem na hora. */
  if (method !== "GET") notifySiteUpdated();
  return data;
}
/* Avisa as abas do site abertas que algo mudou, para atualizarem na hora
   (o site também confere sozinho a cada 5s, caso a aba esteja noutro
   navegador ou aparelho). */
let aolChannel = null;
function notifySiteUpdated() {
  try {
    if (!("BroadcastChannel" in window)) return;
    if (!aolChannel) aolChannel = new BroadcastChannel("aol-site");
    aolChannel.postMessage({ type: "aol-updated", at: Date.now() });
  } catch (e) { /* sem BroadcastChannel: vale a checagem de 5s do site */ }
}
async function sbPublic(path) {
  const res = await fetch(`${SUPABASE_URL}${path}`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
  });
  if (!res.ok) throw new Error("Supabase " + res.status);
  return res.json();
}

/* ---------- toast ---------- */
let toastTimer = null;
function toast(msg, isError = false) {
  const t = $("#adminToast");
  t.textContent = msg;
  t.classList.toggle("error", isError);
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3500);
}

/* ---------- login / logout ---------- */
async function doLogin(login, password) {
  const email = login.trim().toLowerCase() + ADMIN_EMAIL_SUFFIX;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error("Login ou senha inválidos.");
  const data = await res.json();
  saveSession(data);
  state.userEmail = data.user?.email || email;
  state.userId = data.user?.id || "";
  await discoverScope(data.user);
  if (!state.scope.length) {
    doLogout(true);
    throw new Error("Este acesso não tem permissão para o painel.");
  }
}
function doLogout(silent = false) {
  clearSession();
  state.userEmail = "";
  state.userId = "";
  state.scope = [];
  state.isAdmin = false;
  state.myYoutuberId = null;
  if (!silent) location.reload();
}
function showLogin() {
  $("#loginView").hidden = false;
  $("#appView").hidden = true;
  $("#adminMenuBar").hidden = true;
  $("#adminMobilePanel").hidden = true;
  $("#adminSideNav").hidden = true;
  document.body.classList.remove("admin-logged-in");
}
function showApp() {
  $("#loginView").hidden = true;
  $("#appView").hidden = false;
  $("#adminMenuBar").hidden = false;
  $("#adminMobilePanel").hidden = false;
  $("#adminSideNav").hidden = false;
  document.body.classList.add("admin-logged-in");
  const u = $("#adminUser");
  u.textContent = (state.userEmail || "").split("@")[0];
  u.hidden = false;
}

/* ---------- carregamento dos dados ---------- */
/* Tudo em paralelo: antes era uma busca atrás da outra, e uma rede lenta
   deixava o painel minutos sem carregar (ou travado para sempre). Cada
   busca tem seu próprio erro tratado, então uma que falha não derruba
   as outras. */
async function loadData() {
  const jobs = [
    sb("/rest/v1/site_content?select=key,data").then(rows => {
      state.content = {};
      rows.forEach(r => { state.content[r.key] = r.data || {}; });
      state.contentReady = true;
      $("#setupWarning").hidden = true;
    }).catch(() => {
      state.content = {};
      state.contentReady = false;
      $("#setupWarning").hidden = false;
    }),
    sb("/rest/v1/news_posts?select=*&order=created_at.desc").then(r => { state.news = r; }).catch(() => { state.news = []; }),
    sb("/rest/v1/events?select=*&order=starts_at.asc.nullsfirst,created_at.desc").then(r => { state.events = r; }).catch(() => { state.events = []; }),
    sb("/rest/v1/youtubers?select=*&order=sort.asc,created_at.asc").then(r => { state.youtubers = r; }).catch(() => { state.youtubers = []; }),
    sb("/rest/v1/youtuber_posts?select=*&order=published_at.desc").then(r => { state.youtuberPosts = r; }).catch(() => { state.youtuberPosts = []; }),
    sb("/rest/v1/supporters?select=*&order=sort.asc,created_at.asc").then(r => { state.supporters = r; }).catch(() => { state.supporters = []; }),
    sb("/rest/v1/site_settings?select=*&id=eq.main").then(s => { state.settings = s[0] || null; }).catch(() => { state.settings = null; }),
    sb("/rest/v1/site_media?select=*&order=created_at.desc").then(r => { state.media = r; }).catch(() => { state.media = []; }),
  ];
  if (state.isAdmin) {
    jobs.push(sb("/rest/v1/admin_permissions?select=user_id,role,login,created_at&order=created_at.asc").then(r => { state.accesses = r; }).catch(() => { state.accesses = []; }));
  }
  await Promise.all(jobs);
  resolveMyYoutuber();
}

/* ---------- helpers de formulário ---------- */
function field(label, name, value, opts = {}) {
  const type = opts.type || "text";
  const hint = opts.hint ? `<p class="hint">${opts.hint}</p>` : "";
  if (type === "textarea") {
    return `<div class="admin-field"><label>${label}</label><div class="fmt-toolbar"><button type="button" class="btn btn-ghost btn-small" data-act="fmt-bold" title="Negrito — envolve o texto selecionado com **">B</button><button type="button" class="btn btn-ghost btn-small" data-act="fmt-italic" title="Itálico — envolve o texto selecionado com *">I</button></div><textarea data-field="${name}" rows="${opts.rows || 3}">${esc(value)}</textarea>${hint}</div>`;
  }
  if (type === "select") {
    const options = opts.options.map(o => `<option value="${escAttr(o.value)}" ${String(o.value) === String(value) ? "selected" : ""}>${esc(o.label)}</option>`).join("");
    return `<div class="admin-field"><label>${label}</label><select data-field="${name}">${options}</select>${hint}</div>`;
  }
  if (type === "date") {
    const v = value ? String(value).slice(0, 10) : "";
    return `<div class="admin-field"><label>${label}</label><input type="date" data-field="${name}" value="${escAttr(v)}">${hint}</div>`;
  }
  if (type === "datetime-local") {
    const v = value ? toLocalInput(value) : "";
    return `<div class="admin-field"><label>${label}</label><input type="datetime-local" data-field="${name}" value="${escAttr(v)}">${hint}</div>`;
  }
  return `<div class="admin-field"><label>${label}</label><input type="${type}" data-field="${name}" value="${escAttr(value)}" ${opts.placeholder ? `placeholder="${escAttr(opts.placeholder)}"` : ""}>${hint}</div>`;
}
function imageField(label, name, value, fieldOpts = {}) {
  const opts = [`<option value="">— escolher uma imagem do site —</option>`]
    .concat(ASSETS.map(a => `<option value="${a}" ${a === value ? "selected" : ""}>${a}</option>`)).join("");
  return `<div class="admin-field"><label>${label}</label>
    <input type="text" data-field="${name}" value="${escAttr(value || "")}" placeholder="assets/... ou https://...">
    <select data-asset-select="${name}" style="margin-top:8px">${opts}</select>
    <div class="upload-row"><label class="btn btn-ghost btn-small">Enviar arquivo<input type="file" data-upload-target="${name}" accept="${fieldOpts.accept || "image/*,video/*,audio/*"}" hidden></label><button type="button" class="btn btn-ghost btn-small" data-act="clear-field" data-target="${name}" title="Remover a mídia atual e deixar sem">✕ Remover</button><span class="upload-status"></span></div>
    ${value ? mediaPreviewHTML(value, "admin-img-preview") : ""}
    <p class="hint">${fieldOpts.hint || "Cole a URL (imagem, gif, vídeo ou áudio — link direto, página do Giphy ou arquivo do Drive), escolha uma mídia do site ou envie um arquivo novo — ele vai para o Storage do AOL e já fica registrado na aba Mídia."}</p></div>`;
}
/* ---------- upload direto para o Supabase Storage (bucket site-media) ----------
   O arquivo vai do navegador do admin direto para o Storage; a URL pública
   volta e preenche o campo. Só quem está logado consegue enviar (a política
   do bucket exige auth.uid()); a leitura é pública para o site mostrar. */
const STORAGE_BUCKET = "site-media";
const storagePublicUrl = path => `${SUPABASE_URL}/storage/v1/object/public/${STORAGE_BUCKET}/${path}`;
function mediaKindForFile(file) {
  const t = String(file.type || "");
  if (t.startsWith("video/")) return "video";
  if (t.startsWith("audio/")) return "audio";
  if (t === "image/gif" || /\.gif$/i.test(file.name || "")) return "gif";
  if (/\.(mp4|webm|mov|mkv)$/i.test(file.name || "")) return "video";
  if (/\.(mp3|wav|ogg|oga|m4a|flac)$/i.test(file.name || "")) return "audio";
  return "image";
}
/* Tipo de mídia pela URL colada (imagem/gif/vídeo/áudio) e normalização de
   links (página do Giphy vira o gif direto; arquivo do Drive vira download
   direto). Igual ao js/main.js, para a prévia do painel e o site lerem os
   mesmos links. */
function mediaKindForUrl(url) {
  const raw = String(url || "");
  const u = raw.trim().toLowerCase().split(/[?#]/)[0];
  if (/\.(mp4|webm|mov|mkv|avi)$/.test(u)) return "video";
  if (/\.(mp3|wav|ogg|oga|m4a|flac)$/.test(u)) return "audio";
  if (/\.gif$/.test(u) || /giphy\.com\/gifs\//.test(raw)) return "gif";
  return "image";
}
function normalizeMediaUrl(url) {
  const u = String(url || "").trim();
  if (!u) return u;
  const g = gifUrl(u);
  if (g !== u) return g;
  const dm = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  if (dm) return `https://drive.google.com/uc?export=download&id=${dm[1]}`;
  return u;
}
/* Prévia da mídia no painel conforme o tipo: <video> com controles para
   mp4, <audio> para wav/mp3, <img> para imagem/gif. */
function mediaPreviewHTML(url, cls) {
  const raw = String(url || "").trim();
  if (!raw) return "";
  const kind = mediaKindForUrl(raw);
  const src = escAttr(assetUrl(normalizeMediaUrl(raw)));
  const c = cls ? ` class="${cls}"` : "";
  if (kind === "video") return `<video${c} src="${src}" controls preload="metadata"></video>`;
  if (kind === "audio") return `<audio${c} src="${src}" controls preload="metadata"></audio>`;
  return `<img${c} src="${src}" alt="">`;
}
function sanitizeUploadName(name) {
  const base = String(name || "arquivo").replace(/\.[^.]+$/, "").toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  const ext = String(name || "").split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  return { base: base || "arquivo", ext };
}

/* Compressor automatico de imagens (2026-12-14, pedido do Kaue):
   imagem raster grande (>300 KB) e otimizada no navegador antes do
   upload — maximo 2560px no maior lado, WebP q0.82 com transparencia.
   GIF/SVG/video/audio/PDF/ZIP/download nunca sao tocados; nome com
   "qr" mantem PNG. Qualquer falha = arquivo original, upload nunca
   e bloqueado pela compressao. */
let lastOptimizedUpload = null;
function fmtBytes(n) {
  return n >= 1024 * 1024 ? (n / 1048576).toFixed(1).replace(".", ",") + " MB"
    : Math.max(1, Math.round(n / 1024)) + " KB";
}
async function compressImageFile(file) {
  const ext = String(file.name || "").split(".").pop().toLowerCase();
  const raster = ["png", "jpg", "jpeg", "webp", "bmp", "avif"].includes(ext)
    || /^image\/(png|jpe?g|webp|bmp|avif)$/.test(file.type || "");
  if (!raster || file.size <= 300 * 1024) return file;
  const isQr = /qr/i.test(file.name || "");
  let bmp = null, url = null;
  try {
    try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch (e) { bmp = await createImageBitmap(file); }
  } catch (e) {
    url = URL.createObjectURL(file);
    bmp = await new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = url;
    });
  }
  try {
    const w0 = bmp.naturalWidth || bmp.width, h0 = bmp.naturalHeight || bmp.height;
    if (!w0 || !h0) return file;
    if (isQr && Math.max(w0, h0) <= 2560) return file;
    const scale = Math.min(1, 2560 / Math.max(w0, h0));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w0 * scale));
    canvas.height = Math.max(1, Math.round(h0 * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const type = isQr ? "image/png" : "image/webp";
    const blob = await new Promise(res => canvas.toBlob(res, type, 0.82));
    if (!blob || blob.size >= file.size) return file;
    const name = String(file.name || "imagem").replace(/\.[^.]+$/, "") + (isQr ? ".png" : ".webp");
    const out = new File([blob], name, { type, lastModified: Date.now() });
    lastOptimizedUpload = { from: file.size, to: out.size, name };
    toast(`Imagem otimizada de ${fmtBytes(file.size)} para ${fmtBytes(out.size)}`);
    return out;
  } finally {
    if (bmp && bmp.close) bmp.close();
    if (url) URL.revokeObjectURL(url);
  }
}

async function uploadMediaFile(originalFile) {
  lastOptimizedUpload = null;
  const file = await compressImageFile(originalFile).catch(() => originalFile);
  const { base, ext } = sanitizeUploadName(file.name);
  const path = `uploads/${Date.now()}-${base}.${ext}`;
  /* Plano B (2026-12-14): mídia nova vai para o Vercel Blob quando a env
     BLOB_READ_WRITE_TOKEN existe (GET /api/upload diz). Sem ela, cai no
     caminho antigo (Supabase Storage) e nada quebra. O arquivo vai do
     navegador direto para o Blob; a sessão é validada em api/upload.js. */
  /* Blob configurado mas falhando NAO cai em silencio no Supabase
     (foi assim que um upload de 2026-12-14 foi parar no Storage sem
     ninguem ver): o erro aparece para o admin. Fallback silencioso
     so quando o Blob nao esta configurado (blob:false). */
  /* Sonda com retry (2026-12-16, mesmo furo da Wiki): falha transitória
     da sonda NÃO manda o upload escondido pro Supabase. 3 tentativas com
     espera curta; sem confirmação, erro visível pedindo tentar de novo.
     Fallback Supabase só com blob:false explícito da API. */
  let blobConfigured = null;
  for (let attempt = 0; attempt < 3 && blobConfigured === null; attempt++) {
    if (attempt > 0) await new Promise(r => setTimeout(r, attempt * 800));
    try {
      const probe = await fetch("/api/upload", { cache: "no-store" });
      const info = probe.ok ? await probe.json().catch(() => null) : null;
      if (info && typeof info.blob === "boolean") blobConfigured = info.blob;
    } catch (e) { /* tenta de novo */ }
  }
  if (blobConfigured === null) {
    throw new Error("Não consegui confirmar o armazenamento de mídia (Blob). Nada foi enviado — confira a conexão e tente de novo em instantes.");
  }
  if (blobConfigured) {
    try {
      const { uploadPresigned } = await import("https://esm.sh/@vercel/blob@2/client");
      const blob = await uploadPresigned(path, file, {
        access: "public",
        handleUploadUrl: "/api/upload",
        clientPayload: await getValidToken(),
        multipart: file.size > 50 * 1024 * 1024,
      });
      return blob.url;
    } catch (e) {
      throw new Error("Upload para o Vercel Blob falhou: " + String((e && e.message) || e || "erro desconhecido"));
    }
  }
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${STORAGE_BUCKET}/${path}`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${await getValidToken()}`, "Content-Type": file.type || "application/octet-stream", "x-upsert": "true" },
    body: file,
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try { const j = await res.json(); if (j && (j.message || j.msg)) msg = j.message || j.msg; } catch (e) { /* resposta sem JSON */ }
    throw new Error(msg);
  }
  return storagePublicUrl(path);
}
async function registerMedia(name, url, kind) {
  /* Não engole o erro: quem chama decide o que avisar. Um registro falho
     (ex.: tipo não aceito pela tabela) não pode passar por sucesso. */
  await sb("/rest/v1/site_media", { method: "POST", body: { name: name || url, url, kind, uploaded_by: state.userId || null }, prefer: "return=representation" });
  state.media = await sb("/rest/v1/site_media?select=*&order=created_at.desc");
}
function checkField(label, name, checked) {
  return `<label class="admin-check"><input type="checkbox" data-field="${name}" ${checked ? "checked" : ""}> ${label}</label>`;
}
function sectionHead(title, desc, saveKey) {
  return `<div class="admin-card" data-section="${saveKey}">
    <h2>${title}</h2><p>${desc}</p>`;
}
function sectionFoot(saveKey, extra = "") {
  return `${extra}<div class="admin-actions">
    <button class="btn btn-gold" type="button" data-act="save-section" data-key="${saveKey}">Salvar e publicar</button>
  </div></div>`;
}
/* Bloco "+" recolhível para organizar o painel inteiro (pedido do dono):
   agrupa campos soltos de cada aba sob um título claro. NÃO usa a classe
   .list-item de propósito — o collectForm trata .list-item como item de
   lista e pularia os campos daqui; dentro do .admin-plus eles continuam
   sendo coletados normalmente, mesmo com o bloco fechado (hidden).
   Abrir/fechar só alterna o hidden, sem re-renderizar: edições não
   salvas ficam intactas e abrir um bloco não fecha os outros. */
function adminPlus(title, bodyHTML, open = false) {
  return `<div class="admin-plus">
    <div class="list-item-head menu-item-head">
      <button type="button" class="icon-btn menu-toggle" data-act="menu-toggle" aria-expanded="${open ? "true" : "false"}" title="Abrir/fechar">${open ? "−" : "+"}</button>
      <strong>${esc(title)}</strong>
    </div>
    <div class="menu-item-body"${open ? "" : " hidden"}>${bodyHTML}</div>
  </div>`;
}
/* ---------- estilo da seção (miolo + gradiente de cima/baixo) ----------
   Um único bloco, incluído no render de TODAS as páginas de seção e na
   aba "Seções". Guarda em data.section_style = { background_color,
   background_image, text_color, gradient_top_enabled/color/height,
   gradient_bottom_enabled/color/height, background_size,
   background_position } dentro de site_content.
   Linguagem do editor (pedido do dono, que não entendia o "gradiente"):
   - "Cor de fundo da seção" é o MIOLO;
   - "Gradiente de cima" mescla a cor do topo com o miolo nos primeiros
     X px (por padrão, a cor da seção que está acima — ex.: o verde
     #173f3a no topo do FAQ vem da seção Mapas);
   - "Gradiente de baixo" mescla o miolo com a cor da base nos últimos
     X px (desligado por padrão).
   Campo vazio = padrão daquela seção, mostrado com nome, swatch e hex
   real (SECTION_STYLE_META espelha o CSS do site). Legado
   (gradient_enabled/color1/color2, gradiente de tela cheia antigo):
   continua valendo no site e é preservado ao salvar, até o dono ligar
   o gradiente de cima ou de baixo — aí o novo substitui o antigo. */
const SECTION_STYLE_META = {
  hero:       { page: "Página inicial (topo)", bg: ["#000000", "preto atrás da imagem/vídeo"], top: null, text: ["#ffffff", "branco do hero"] },
  classes:    { page: "Página inicial", bg: ["#e7dec6", "pergaminho escuro"], top: ["#000000", "preto do Download", 150] },
  mapas:      { page: "Página inicial", bg: ["#173f3a", "verde-azulado"], top: ["#e7dec6", "pergaminho escuro da Equipe", 150] },
  dungeons:   { page: "Página inicial", bg: ["#f2eee3", "pergaminho"], top: ["#e7dec6", "pergaminho escuro das Classes", 150] },
  equipe:     { page: "Página inicial", bg: ["#e7dec6", "pergaminho escuro"], top: ["#f2eee3", "pergaminho das Dungeons", 150] },
  download:   { page: "Página inicial", bg: ["#000000", "preto"], top: null },
  conta:      { page: "Página inicial", bg: ["#f2eee3", "pergaminho"], top: ["#000000", "preto do Download", 150] },
  progresso:  { page: "Página DEV", bg: ["#f2eee3", "pergaminho"], top: null },
  suporte:    { page: "Página de Suporte", bg: ["#f2eee3", "pergaminho"], top: null },
  faq:        { page: "Página inicial", bg: ["#f2eee3", "pergaminho"], top: ["#173f3a", "verde-azulado dos Mapas", 150] },
  menu:       { page: "Menu do topo e menu mobile (todas as páginas)", bg: ["rgba(20,14,10,.55)", "vidro escuro translúcido do menu"], top: null, text: ["#f4ead2", "creme dos itens"] },
  footer:     { page: "Rodapé (todas as páginas)", bg: ["#0b0a08", "quase preto"], top: null, text: ["#c9b896", "dourado claro do rodapé"] },
  novidades:  { page: "Página de Novidades", bg: ["#f2eee3", "pergaminho"], top: ["#0d0a08", "escuro do hero", 90] },
  eventos:    { page: "Página de Eventos", bg: ["#f2eee3", "pergaminho"], top: ["#0d0a08", "escuro do hero", 150] },
  youtubers:  { page: "Página de Youtubers", bg: ["#f2eee3", "pergaminho"], top: ["#0d0a08", "escuro do hero", 150] },
  apoiadores: { page: "Página de Apoiadores", bg: ["#f2eee3", "pergaminho"], top: ["#0d0a08", "escuro do hero", 150] },
  servidor:   { page: "Bolinha de status no menu", bg: ["rgba(0,0,0,.35)", "preto translúcido da bolinha"], top: null, text: ["#f4ead2", "creme do rótulo"] },
  /* "midia" não entra: é só a biblioteca do painel, sem elemento no site
     público onde fundo/gradiente pudessem valer. */
};
function sectionStyleMeta(key) {
  return SECTION_STYLE_META[key] || { page: "Site", bg: ["#f2eee3", "pergaminho"], top: null };
}
/* Cores que estão valendo HOJE numa seção (personalizado ou padrão). */
function sectionEffectiveColors(key, s) {
  const meta = sectionStyleMeta(key);
  const bg = (s.background_color || "").trim() || meta.bg[0];
  const topOn = s.gradient_top_enabled === true && !!(s.gradient_top_color || "").trim();
  const topOff = s.gradient_top_enabled === false;
  const bottomOn = s.gradient_bottom_enabled === true && !!(s.gradient_bottom_color || "").trim();
  return {
    bg,
    top: topOn ? s.gradient_top_color.trim() : topOff ? null : (meta.top ? meta.top[0] : null),
    topH: topOn ? (parseInt(s.gradient_top_height, 10) || 150) : (meta.top ? meta.top[2] : 150),
    bottom: bottomOn ? s.gradient_bottom_color.trim() : null,
    bottomH: bottomOn ? (parseInt(s.gradient_bottom_height, 10) || 150) : 150,
  };
}
function gradPreviewCSS(c) {
  const th = c.top ? Math.min(90, Math.max(0, c.topH)) : 0;
  const bh = c.bottom ? Math.min(90, Math.max(0, c.bottomH)) : 0;
  return `linear-gradient(180deg, ${c.top || c.bg} 0, ${c.bg} ${th}px, ${c.bg} calc(100% - ${bh}px), ${c.bottom || c.bg} 100%)`;
}
function swatchHTML(color, label) {
  return `<span class="grad-swatch"><i style="background:${escAttr(color)}"></i>${esc(label)} <code>${esc(color)}</code></span>`;
}
/* ---------- seletor de cor do painel (quadrado saturação×brilho) ----------
   Substitui o input type=color nativo (limitado no celular) em TODOS os
   campos .color-row: clicar na amostra abre um popover com quadrado de
   saturação × brilho (ponto arrastável, mouse e toque), barra de matiz,
   barra de opacidade e campo para digitar o hex com #. O campo de texto
   [data-field] continua sendo a fonte do valor salvo (coleta intacta);
   campo vazio = padrão da seção/menu (abrir o seletor NÃO preenche). */
/* color-picker-pure:start */
function cpClamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
/* Aceita #rgb, #rgba, #rrggbb, #rrggbbaa (com ou sem #) e rgb()/rgba().
   Retorna {r,g,b,a} (0-255, alfa 0-1) ou null se inválido. */
function cpParseColor(str) {
  const s = String(str == null ? "" : str).trim().toLowerCase();
  if (!s) return null;
  const hex = s.replace(/^#/, "");
  if (/^[0-9a-f]+$/.test(hex) && [3, 4, 6, 8].includes(hex.length)) {
    const full = hex.length <= 4 ? hex.split("").map(c => c + c).join("") : hex;
    return {
      r: parseInt(full.slice(0, 2), 16),
      g: parseInt(full.slice(2, 4), 16),
      b: parseInt(full.slice(4, 6), 16),
      a: full.length === 8 ? parseInt(full.slice(6, 8), 16) / 255 : 1,
    };
  }
  const m = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+%?)\s*)?\)$/);
  if (m) {
    const a = m[4] === undefined ? 1 : (m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]));
    if (![m[1], m[2], m[3]].every(v => Number.isFinite(parseFloat(v))) || !Number.isFinite(a)) return null;
    return {
      r: Math.round(cpClamp(parseFloat(m[1]), 0, 255)),
      g: Math.round(cpClamp(parseFloat(m[2]), 0, 255)),
      b: Math.round(cpClamp(parseFloat(m[3]), 0, 255)),
      a: cpClamp(a, 0, 1),
    };
  }
  return null;
}
/* Cor nomeada (red, gold...) via canvas do navegador; fora dele, null. */
function cpParseNamed(str) {
  const s = String(str == null ? "" : str).trim().toLowerCase();
  if (!/^[a-z]+$/.test(s) || typeof document === "undefined") return null;
  try {
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.fillStyle = "#010203";
    ctx.fillStyle = s;
    if (ctx.fillStyle === "#010203" && s !== "transparent") return null;
    return cpParseColor(ctx.fillStyle);
  } catch (e) { return null; }
}
function cpParseAny(str) { return cpParseColor(str) || cpParseNamed(str); }
function cpRgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}
function cpHsvToRgb(h, s, v) {
  h = ((h % 360) + 360) % 360;
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  };
}
function cpToHex(r, g, b) {
  const p = n => Math.round(cpClamp(n, 0, 255)).toString(16).padStart(2, "0");
  return "#" + p(r) + p(g) + p(b);
}
/* Valor salvo: hex de 6 dígitos; com opacidade < 100%, rgba(). */
function cpFormat(r, g, b, a) {
  if (a === undefined || a >= 0.999) return cpToHex(r, g, b);
  const alpha = Math.round(cpClamp(a, 0, 1) * 100) / 100;
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`;
}
/* color-picker-pure:end */

/* Amostra clicável que abre o seletor. Mostra a cor atual; se o campo
   está vazio, mostra a cor padrão (com marca de "padrão") sem gravar nada. */
function colorSwatchHTML(name, value, defaultColor, label) {
  const parsed = cpParseAny(value);
  const shown = parsed ? cpFormat(parsed.r, parsed.g, parsed.b, parsed.a) : (defaultColor || "#ffffff");
  const empty = !String(value || "").trim();
  return `<button type="button" class="color-swatch${empty ? " is-default" : ""}" data-color-for="${escAttr(name)}" data-color-default="${escAttr(defaultColor || "#ffffff")}" aria-label="Escolher ${escAttr(String(label || "cor").toLowerCase())} — arrastar o ponto ou digitar o código #" title="Escolher cor: arrastar o ponto ou digitar o #"><i style="background:${escAttr(shown)}"></i></button>`;
}
function syncColorSwatch(row) {
  if (!row) return;
  const btn = row.querySelector("[data-color-for]");
  const input = row.querySelector("[data-field]");
  if (!btn || !input) return;
  const parsed = cpParseAny(input.value);
  const shown = parsed ? cpFormat(parsed.r, parsed.g, parsed.b, parsed.a) : (btn.dataset.colorDefault || "#ffffff");
  const fill = btn.querySelector("i");
  if (fill) fill.style.background = shown;
  btn.classList.toggle("is-default", !String(input.value || "").trim());
}

let cpPop = null;      /* popover único, reaproveitado */
let cpState = null;    /* {btn, input, h, s, v, a, applying} */
function cpEnsurePop() {
  if (cpPop) return cpPop;
  cpPop = document.createElement("div");
  cpPop.className = "aol-color-pop";
  cpPop.hidden = true;
  cpPop.innerHTML = `
    <div class="cp-sv" data-cp="sv" role="slider" aria-label="Saturação e brilho"><span class="cp-thumb" data-cp-thumb="sv"></span></div>
    <div class="cp-bar cp-hue" data-cp="hue" role="slider" aria-label="Matiz"><span class="cp-thumb" data-cp-thumb="hue"></span></div>
    <div class="cp-bar cp-alpha" data-cp="alpha" role="slider" aria-label="Opacidade"><span class="cp-thumb" data-cp-thumb="alpha"></span></div>
    <div class="cp-row">
      <span class="cp-preview"><i data-cp-preview></i></span>
      <input type="text" class="cp-hex" data-cp-hex maxlength="9" spellcheck="false" autocomplete="off" aria-label="Código hexadecimal da cor" placeholder="#rrggbb">
      <label class="cp-alpha-num"><input type="number" data-cp-alpha-num min="0" max="100" step="1" aria-label="Opacidade em porcentagem">%</label>
    </div>
    <div class="cp-actions">
      <button type="button" class="btn btn-ghost btn-small" data-cp-clear>Limpar (usar padrão)</button>
      <button type="button" class="btn btn-gold btn-small" data-cp-close>Fechar</button>
    </div>`;
  document.body.appendChild(cpPop);
  ["sv", "hue", "alpha"].forEach(kind => {
    const el = cpPop.querySelector(`[data-cp="${kind}"]`);
    el.addEventListener("pointerdown", e => {
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* sem captura: move no próprio elemento */ }
      cpDragTo(kind, el, e);
      const move = ev => cpDragTo(kind, el, ev);
      const up = () => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", up);
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
    });
  });
  const hexInput = cpPop.querySelector("[data-cp-hex]");
  hexInput.addEventListener("input", () => {
    if (!cpState) return;
    const parsed = cpParseColor(hexInput.value);
    hexInput.classList.toggle("cp-invalid", !!hexInput.value.trim() && !parsed);
    if (!parsed) return; /* só aplica quando válido */
    const hsv = cpRgbToHsv(parsed.r, parsed.g, parsed.b);
    if (hsv.s > 0) cpState.h = hsv.h;
    cpState.s = hsv.s; cpState.v = hsv.v; cpState.a = parsed.a;
    cpRender(true);
    cpApply();
  });
  hexInput.addEventListener("blur", () => { if (cpState) cpRender(false); });
  const alphaNum = cpPop.querySelector("[data-cp-alpha-num]");
  alphaNum.addEventListener("input", () => {
    if (!cpState || alphaNum.value === "") return;
    const n = parseFloat(alphaNum.value);
    if (!Number.isFinite(n)) return;
    cpState.a = cpClamp(n, 0, 100) / 100;
    cpRender(true);
    cpApply();
  });
  cpPop.querySelector("[data-cp-clear]").addEventListener("click", () => {
    if (!cpState) return;
    cpState.input.value = "";
    cpState.applying = true;
    cpState.input.dispatchEvent(new Event("input", { bubbles: true }));
    cpState.applying = false;
    const def = cpParseAny(cpState.btn.dataset.colorDefault) || { r: 255, g: 255, b: 255, a: 1 };
    const hsv = cpRgbToHsv(def.r, def.g, def.b);
    cpState.h = hsv.h; cpState.s = hsv.s; cpState.v = hsv.v; cpState.a = def.a;
    cpRender(false);
  });
  cpPop.querySelector("[data-cp-close]").addEventListener("click", cpClose);
  return cpPop;
}
function cpDragTo(kind, el, e) {
  if (!cpState) return;
  const rect = el.getBoundingClientRect();
  const x = cpClamp((e.clientX - rect.left) / rect.width, 0, 1);
  const y = cpClamp((e.clientY - rect.top) / rect.height, 0, 1);
  if (kind === "sv") { cpState.s = x; cpState.v = 1 - y; }
  else if (kind === "hue") { cpState.h = x * 360; }
  else { cpState.a = x; }
  cpRender(false);
  cpApply();
}
function cpCurrentRgb() { return cpHsvToRgb(cpState.h, cpState.s, cpState.v); }
function cpRender(keepHexTyping) {
  if (!cpPop || !cpState) return;
  const { h, s, v, a } = cpState;
  const rgb = cpCurrentRgb();
  const sv = cpPop.querySelector('[data-cp="sv"]');
  sv.style.backgroundColor = `hsl(${h}, 100%, 50%)`;
  const svThumb = cpPop.querySelector('[data-cp-thumb="sv"]');
  svThumb.style.left = (s * 100) + "%";
  svThumb.style.top = ((1 - v) * 100) + "%";
  svThumb.style.background = cpToHex(rgb.r, rgb.g, rgb.b);
  const hueThumb = cpPop.querySelector('[data-cp-thumb="hue"]');
  hueThumb.style.left = ((h % 360) / 360 * 100) + "%";
  hueThumb.style.background = `hsl(${h}, 100%, 50%)`;
  const alphaBar = cpPop.querySelector('[data-cp="alpha"]');
  alphaBar.style.backgroundImage =
    `linear-gradient(90deg, rgba(${rgb.r},${rgb.g},${rgb.b},0), rgb(${rgb.r},${rgb.g},${rgb.b}))`;
  const alphaThumb = cpPop.querySelector('[data-cp-thumb="alpha"]');
  alphaThumb.style.left = (a * 100) + "%";
  alphaThumb.style.background = cpFormat(rgb.r, rgb.g, rgb.b, a);
  cpPop.querySelector("[data-cp-preview]").style.background = cpFormat(rgb.r, rgb.g, rgb.b, a);
  const hexInput = cpPop.querySelector("[data-cp-hex]");
  if (!keepHexTyping) {
    hexInput.value = a >= 0.999 ? cpToHex(rgb.r, rgb.g, rgb.b)
      : cpToHex(rgb.r, rgb.g, rgb.b) + Math.round(a * 255).toString(16).padStart(2, "0");
    hexInput.classList.remove("cp-invalid");
  }
  const alphaNum = cpPop.querySelector("[data-cp-alpha-num]");
  if (document.activeElement !== alphaNum) alphaNum.value = Math.round(a * 100);
}
function cpApply() {
  if (!cpState) return;
  const rgb = cpCurrentRgb();
  cpState.input.value = cpFormat(rgb.r, rgb.g, rgb.b, cpState.a);
  cpState.applying = true;
  cpState.input.dispatchEvent(new Event("input", { bubbles: true }));
  cpState.applying = false;
}
function cpPosition() {
  if (!cpPop || !cpState) return;
  const rect = cpState.btn.getBoundingClientRect();
  const w = cpPop.offsetWidth, hgt = cpPop.offsetHeight;
  let left = cpClamp(rect.left, 8, Math.max(8, innerWidth - w - 8));
  let top = rect.bottom + 8;
  if (top + hgt > innerHeight - 8) top = Math.max(8, rect.top - hgt - 8);
  cpPop.style.left = left + "px";
  cpPop.style.top = top + "px";
}
function cpOpen(btn) {
  const row = btn.closest(".color-row");
  const input = row && row.querySelector(`[data-field="${btn.dataset.colorFor}"]`);
  if (!input) return;
  cpEnsurePop();
  const parsed = cpParseAny(input.value) || cpParseAny(btn.dataset.colorDefault) || { r: 255, g: 255, b: 255, a: 1 };
  const hsv = cpRgbToHsv(parsed.r, parsed.g, parsed.b);
  cpState = { btn, input, h: hsv.h, s: hsv.s, v: hsv.v, a: parsed.a, applying: false };
  cpPop.hidden = false;
  cpRender(false);
  cpPosition();
}
function cpClose() {
  if (cpPop) cpPop.hidden = true;
  cpState = null;
}
/* Delegação: funciona em campos gerados dinamicamente (templates, listas). */
document.addEventListener("click", e => {
  const btn = e.target.closest && e.target.closest("button[data-color-for]");
  if (!btn) return;
  e.preventDefault();
  if (cpState && cpState.btn === btn && cpPop && !cpPop.hidden) cpClose();
  else cpOpen(btn);
});
document.addEventListener("pointerdown", e => {
  if (!cpState || !cpPop || cpPop.hidden) return;
  if (cpPop.contains(e.target)) return;
  if (e.target.closest && e.target.closest("button[data-color-for]")) return; /* o clique alterna/troca */
  cpClose();
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && cpState) cpClose();
});
addEventListener("resize", () => { if (cpState) cpPosition(); });
addEventListener("scroll", () => { if (cpState) cpPosition(); }, { passive: true, capture: true });
function colorFieldHTML(label, name, value, defaultColor, placeholder) {
  return `<div class="admin-field"><label>${label}</label>
    <div class="color-row">${colorSwatchHTML(name, value, defaultColor, label)}<input type="text" data-field="${name}" value="${escAttr(value || "")}" placeholder="${escAttr(placeholder)}"></div></div>`;
}
function sectionStyleEditor(key, d) {
  const s = (d && d.section_style) || {};
  const meta = sectionStyleMeta(key);
  const eff = sectionEffectiveColors(key, s);
  const legacy = s.gradient_enabled === true && s.gradient_color1 && s.gradient_color2;
  const topChecked = s.gradient_top_enabled === true || (s.gradient_top_enabled === undefined && !!meta.top && !legacy);
  const bottomChecked = s.gradient_bottom_enabled === true;
  const topColor = s.gradient_top_color || "";
  const bottomColor = s.gradient_bottom_color || "";
  return `<div class="section-style" data-grad-editor="${escAttr(key)}"
      data-def-bg="${escAttr(meta.bg[0])}" data-def-top="${escAttr(meta.top ? meta.top[0] : "")}" data-def-top-h="${meta.top ? meta.top[2] : 150}">
    <p class="hint">Fica em: <strong>${esc(meta.page)}</strong>. Hoje vale: topo ${eff.top ? `<code>${esc(eff.top)}</code>` : "sem mescla"} · fundo <code>${esc(eff.bg)}</code> · base ${eff.bottom ? `<code>${esc(eff.bottom)}</code>` : "sem mescla"}. Campo vazio = padrão desta seção. Salve a página para valer no site.</p>
    <div class="grad-preview" data-grad-preview style="background:${escAttr(gradPreviewCSS(eff))}" aria-hidden="true">
      <span>topo</span><span>miolo</span><span>base</span>
    </div>
    <div class="grad-swatches">
      <span data-grad-swatch="top">${swatchHTML(eff.top || eff.bg, "Topo")}</span>
      <span data-grad-swatch="bg">${swatchHTML(eff.bg, "Fundo (miolo)")}</span>
      <span data-grad-swatch="bottom">${swatchHTML(eff.bottom || eff.bg, "Base")}</span>
    </div>
    ${legacy ? `<p class="hint"><strong>Gradiente antigo ativo</strong> (tela cheia, de <code>${esc(s.gradient_color1)}</code> para <code>${esc(s.gradient_color2)}</code>). Ele continua valendo e é preservado ao salvar — só é substituído se você ligar o gradiente de cima ou de baixo abaixo.</p>
    <input type="hidden" data-field="section_style_legacy_gradient" value="${escAttr(JSON.stringify({ gradient_enabled: true, gradient_type: s.gradient_type || "linear", gradient_color1: s.gradient_color1, gradient_color2: s.gradient_color2, gradient_angle: s.gradient_angle || "" }))}">` : ""}
    <div class="admin-row">
      ${colorFieldHTML("Cor de fundo da seção (o miolo)", "section_style_background_color", s.background_color, meta.bg[0], `${meta.bg[0]} — ${meta.bg[1]} (padrão)`)}
      ${colorFieldHTML("Cor do texto", "section_style_text_color", s.text_color, meta.text ? meta.text[0] : "#241f1a", meta.text ? `${meta.text[0]} — ${meta.text[1]} (padrão)` : "#241f1a (vazio = padrão)")}
    </div>
    ${adminPlus("Gradiente de cima", `<p class="hint">Mescla a cor do topo com o fundo nos primeiros X px da seção${meta.top ? ` — por padrão é o <strong>${esc(meta.top[1])}</strong> (<code>${esc(meta.top[0])}</code>) em ${meta.top[2]}px, acompanhando a seção que estiver acima na aba Ordem Site` : " — nesta seção ele vem desligado por padrão"}.</p>
    ${checkField("Usar gradiente de cima", "section_style_gradient_top_enabled", topChecked)}
    <div class="admin-row">
      ${colorFieldHTML("Cor do topo", "section_style_gradient_top_color", topColor, meta.top ? meta.top[0] : eff.bg, meta.top ? `${meta.top[0]} — ${meta.top[1]} (padrão)` : "escolha a cor do topo")}
      ${field("Altura do gradiente de cima (px)", "section_style_gradient_top_height", s.gradient_top_height ?? "", { type: "number", placeholder: String(meta.top ? meta.top[2] : 150) })}
    </div>
    <p class="hint grad-warn" data-grad-top-warn${topChecked && !topColor && !meta.top ? `>⚠ Gradiente de cima ligado, mas sem cor do topo ele fica invisível nesta área — escolha uma cor para a mescla aparecer.</p>` : " hidden></p>"}`)}
    ${adminPlus("Gradiente de baixo", `<p class="hint">Mescla o fundo com a cor da base nos últimos X px da seção — desligado por padrão (base sólida na cor do fundo). Com imagem de fundo, o gradiente fica por cima da imagem (e o texto sempre por cima de tudo).</p>
    ${checkField("Usar gradiente de baixo", "section_style_gradient_bottom_enabled", bottomChecked)}
    <div class="admin-row">
      ${colorFieldHTML("Cor da base", "section_style_gradient_bottom_color", bottomColor, eff.bg, "escolha uma cor diferente do fundo")}
      ${field("Altura do gradiente de baixo (px)", "section_style_gradient_bottom_height", s.gradient_bottom_height ?? "", { type: "number", placeholder: "150" })}
    </div>
    <p class="hint grad-warn" data-grad-bottom-warn${bottomChecked && !bottomColor ? `>⚠ Gradiente de baixo ligado, mas sem cor da base ele fica invisível — escolha uma cor diferente do fundo para a mescla aparecer.</p>`
      : bottomChecked && bottomColor.toLowerCase() === eff.bg.toLowerCase() ? `>⚠ A cor da base é igual à cor do fundo — a mescla fica invisível. Escolha uma cor diferente para aparecer.</p>`
      : " hidden></p>"}`)}
    ${adminPlus("Imagem de fundo", imageField("Imagem de fundo", "section_style_background_image", s.background_image || "") +
    `<div class="admin-row">
      ${field("Tamanho do fundo", "section_style_background_size", s.background_size || "", { type: "select", options: [{ value: "", label: "Padrão (cover)" }, { value: "cover", label: "Cover (preencher)" }, { value: "contain", label: "Contain (caber inteiro)" }] })}
      ${field("Posição do fundo", "section_style_background_position", s.background_position || "", { type: "select", options: [{ value: "", label: "Padrão (center)" }, { value: "center", label: "Centro" }, { value: "top", label: "Topo" }, { value: "bottom", label: "Base" }] })}
    </div>`)}
    <p class="hint">Com imagem de fundo, o gradiente fica por cima da imagem. "Remover estilo" apaga tudo e volta ao padrão desta seção.</p>
    <div class="admin-actions"><button class="btn btn-ghost btn-small" type="button" data-act="clear-section-style">Remover estilo</button></div>
  </div>`;
}
/* Prévia ao vivo do editor de gradiente: lê os campos do bloco e
   repinta a faixa topo -> miolo -> base. */
function updateGradPreview(box) {
  if (!box) return;
  const get = name => box.querySelector(`[data-field="section_style_${name}"]`);
  const val = name => { const el = get(name); return el ? String(el.value || "").trim() : ""; };
  const checked = name => { const el = get(name); return !!(el && el.checked); };
  const bg = val("background_color") || box.dataset.defBg || "#f2eee3";
  const top = checked("gradient_top_enabled") ? (val("gradient_top_color") || box.dataset.defTop || null) : null;
  const bottom = checked("gradient_bottom_enabled") ? (val("gradient_bottom_color") || null) : null;
  const c = {
    bg, top, bottom,
    topH: parseInt(val("gradient_top_height"), 10) || parseInt(box.dataset.defTopH, 10) || 150,
    bottomH: parseInt(val("gradient_bottom_height"), 10) || 150,
  };
  const prev = box.querySelector("[data-grad-preview]");
  if (prev) prev.style.background = gradPreviewCSS(c);
  /* Amostras acompanham a edição (antes só a faixa mudava). */
  const setSwatch = (name, color) => {
    const el = box.querySelector(`[data-grad-swatch="${name}"]`);
    if (el) el.innerHTML = swatchHTML(color, name === "top" ? "Topo" : name === "bg" ? "Fundo (miolo)" : "Base");
  };
  setSwatch("top", c.top || c.bg);
  setSwatch("bg", c.bg);
  setSwatch("bottom", c.bottom || c.bg);
  /* Base ligada sem cor (ou com a cor do fundo) é invisível no site:
     avisa na hora, em vez de parecer que "não funciona". */
  const topWarn = box.querySelector("[data-grad-top-warn]");
  if (topWarn) {
    const topColor = val("gradient_top_color");
    const msg = checked("gradient_top_enabled") && !topColor && !box.dataset.defTop
      ? "⚠ Gradiente de cima ligado, mas sem cor do topo ele fica invisível nesta área — escolha uma cor para a mescla aparecer."
      : "";
    topWarn.textContent = msg;
    topWarn.hidden = !msg;
  }
  const warn = box.querySelector("[data-grad-bottom-warn]");
  if (warn) {
    const bottomColor = val("gradient_bottom_color");
    let msg = "";
    if (checked("gradient_bottom_enabled") && !bottomColor) {
      msg = "⚠ Gradiente de baixo ligado, mas sem cor da base ele fica invisível — escolha uma cor diferente do fundo para a mescla aparecer.";
    } else if (checked("gradient_bottom_enabled") && bottomColor.toLowerCase() === bg.toLowerCase()) {
      msg = "⚠ A cor da base é igual à cor do fundo — a mescla fica invisível. Escolha uma cor diferente para aparecer.";
    }
    warn.textContent = msg;
    warn.hidden = !msg;
  }
}
/* Junta os campos section_style_* do formulário no objeto aninhado
   data.section_style; campos vazios não entram (padrão do site).
   Gradiente de cima/baixo só grava cor/altura quando ligado; desligar
   um gradiente que vem ligado por padrão grava enabled:false (é assim
   que o site sabe que foi escolha do dono, não ausência de config).
   O gradiente antigo (legado) é preservado enquanto nenhum dos novos
   estiver ligado. */
function collectSectionStyle(data, key) {
  const style = {};
  ["background_color", "background_image", "text_color", "background_size", "background_position"].forEach(k => {
    const v = data["section_style_" + k];
    if (v !== undefined && String(v).trim() !== "") style[k] = String(v).trim();
    delete data["section_style_" + k];
  });
  let newGradientOn = false;
  ["top", "bottom"].forEach(side => {
    const enabled = data[`section_style_gradient_${side}_enabled`];
    const color = String(data[`section_style_gradient_${side}_color`] || "").trim();
    const heightRaw = String(data[`section_style_gradient_${side}_height`] ?? "").trim();
    delete data[`section_style_gradient_${side}_enabled`];
    delete data[`section_style_gradient_${side}_color`];
    delete data[`section_style_gradient_${side}_height`];
    if (enabled === true) {
      /* Ligado sempre grava o enabled (antes, ligar o de baixo sem
         preencher cor/altura não gravava nada e parecia não funcionar).
         Cor/altura só entram quando preenchidas: topo sem cor acompanha
         a vizinha; baixo sem cor fica invisível até escolher uma cor
         (o editor avisa). */
      const h = parseInt(heightRaw, 10);
      if (color || Number.isFinite(h)) newGradientOn = true;
      style[`gradient_${side}_enabled`] = true;
      if (color) style[`gradient_${side}_color`] = color;
      if (Number.isFinite(h)) style[`gradient_${side}_height`] = Math.min(600, Math.max(0, h));
    } else if (enabled === false && side === "top" && sectionStyleMeta(key).top) {
      /* Desligar só precisa ser gravado onde o padrão é ligado. */
      style.gradient_top_enabled = false;
    }
  });
  const legacyRaw = data.section_style_legacy_gradient;
  delete data.section_style_legacy_gradient;
  if (legacyRaw && !newGradientOn) {
    try {
      const legacy = JSON.parse(legacyRaw);
      if (legacy && legacy.gradient_enabled && legacy.gradient_color1 && legacy.gradient_color2) {
        style.gradient_enabled = true;
        style.gradient_type = legacy.gradient_type || "linear";
        style.gradient_color1 = legacy.gradient_color1;
        style.gradient_color2 = legacy.gradient_color2;
        if (legacy.gradient_angle) style.gradient_angle = legacy.gradient_angle;
        /* Legado valendo: os enabled:false dos novos não fazem sentido. */
        delete style.gradient_top_enabled;
        delete style.gradient_bottom_enabled;
      }
    } catch (e) { /* legado ilegível: ignora, vale o novo */ }
  }
  if (Object.keys(style).length) data.section_style = style;
  return data;
}

/* ---------- botões das seções (aba "Seções") ----------
   Todos os botões de link de cada seção são editáveis aqui: texto,
   destino (rota /dev, âncora #faq ou link https://), mesma aba ou
   nova, posição, alinhamento, estilo, ordem (↑↓), remover e
   adicionar. Config em site_content, chave "section_buttons":
   { secao: [botões] }. Sem a chave, o editor mostra os padrões do
   site (os mesmos de js/main.js — manter os dois iguais). Botões
   funcionais (baixar nos cards, votar, enviar ticket, setas,
   cookies) não entram: executam ação, não são link de seção. */
/* section-buttons-pure:start */
const SECTION_BUTTON_KEYS = ["hero", "download", "conta", "classes", "dungeons", "equipe", "mapas", "faq",
  "novidades", "progresso", "eventos", "youtubers", "apoiadores", "suporte", "footer"];
const SECTION_BUTTONS_DEFAULTS = {
  hero: [{ id: "hero-principal", label: "Jogar agora", href: "/conta", target: "_self", position: "bottom", align: "center", style: "hero" }],
  download: [],
  conta: [],
  classes: [{ id: "classes-dev", label: "Novas Classes em Desenvolvimento", href: "/dev", target: "_self", position: "bottom", align: "center", style: "hero" }],
  dungeons: [],
  equipe: [],
  mapas: [],
  faq: [],
  novidades: [],
  progresso: [],
  eventos: [],
  youtubers: [],
  apoiadores: [],
  suporte: [],
  footer: [{ id: "footer-discord", label: "Entre no Discord", href: "https://discord.gg/CAfmBDkgA", target: "_blank", position: "bottom", align: "left", style: "discord" }],
};
function sectionButtonHrefOk(href) {
  const h = String(href || "").trim();
  return /^(#[\w-]+|\/(?!\/)[^\s]*|https?:\/\/[^\s]+|mailto:[^\s]+)$/i.test(h);
}
function normalizeSectionButtons(config) {
  const out = {};
  const src = (config && typeof config === "object") ? config : {};
  SECTION_BUTTON_KEYS.forEach(key => {
    const list = Array.isArray(src[key]) ? src[key] : [];
    out[key] = list.filter(b => b && String(b.label || "").trim() && sectionButtonHrefOk(b.href)).map((b, i) => ({
      id: String(b.id || (key + "-" + (i + 1))).trim() || (key + "-" + (i + 1)),
      label: String(b.label).trim(),
      href: String(b.href).trim(),
      target: b.target === "_blank" ? "_blank" : "_self",
      position: ["top", "title", "bottom"].includes(b.position) ? b.position : "bottom",
      align: ["left", "center", "right"].includes(b.align) ? b.align : "center",
      style: ["hero", "gold", "ghost", "discord"].includes(b.style) ? b.style : "gold",
    }));
  });
  return out;
}
/* section-buttons-pure:end */
function sectionButtonsOf(key) {
  const saved = contentOf("section_buttons");
  const has = saved && Object.keys(saved).length > 0;
  const cfg = normalizeSectionButtons(has ? saved : SECTION_BUTTONS_DEFAULTS);
  return cfg[key] || [];
}
function sectionButtonItemHTML(b, i) {
  b = b || {};
  return listItemHTML(`Botão — ${esc(b.label || "novo botão")}`,
    `<input type="hidden" data-field="id" value="${escAttr(b.id || "")}">` +
    `<div class="admin-row">${field("Texto do botão", "label", b.label || "")}` +
    `${field("Destino (rota, âncora ou link)", "href", b.href || "", { placeholder: "/dev, #faq ou https://...", hint: "Rota interna: /dev. Âncora de seção: #faq, #download. Link externo: https://..." })}</div>` +
    `<div class="admin-row">` +
    field("Posição na seção", "position", b.position || "bottom", { type: "select", options: [
      { value: "top", label: "Acima do conteúdo" },
      { value: "title", label: "Abaixo do título" },
      { value: "bottom", label: "Abaixo do conteúdo" }] }) +
    field("Alinhamento", "align", b.align || "center", { type: "select", options: [
      { value: "left", label: "Esquerda" }, { value: "center", label: "Centro" },
      { value: "right", label: "Direita" }] }) +
    `</div><div class="admin-row">` +
    field("Estilo do botão", "style", b.style || "gold", { type: "select", options: [
      { value: "hero", label: "Branco do hero (com losangos)" },
      { value: "gold", label: "Branco/dourado" },
      { value: "ghost", label: "Fantasma (contorno)" },
      { value: "discord", label: "Discord (rodapé)" }] }) +
    field("Abrir o destino", "target", b.target || "_self", { type: "select", options: [
      { value: "_self", label: "Na mesma aba" }, { value: "_blank", label: "Em nova aba" }] }) +
    `</div>`, i);
}
function sectionButtonsEditor(key) {
  if (!SECTION_BUTTON_KEYS.includes(key)) return "";
  const listName = "section_buttons_" + key;
  const buttons = sectionButtonsOf(key);
  return `<div class="section-buttons-editor">
    <p class="hint">Botões de link desta seção no site: mude o texto, o destino (rota, âncora ou link), a posição e o alinhamento, reordene com ↑ ↓, remova com ✕ ou adicione novos. Salvar publica na hora. Botões que executam ação (baixar nos cards, votar, enviar ticket, setas do carrossel) não ficam aqui — eles continuam nas suas abas.</p>
    ${itemsList(listName, buttons, sectionButtonItemHTML, "+ Adicionar botão")}
  </div>`;
}
/* serializa um formulário de seção: campos fora de listas + listas [data-list].
   Listas podem ser aninhadas (subitens do menu dentro do item): cada item
   coleta só os campos dele mesmo (closest(".list-item") === item) e as
   listas filhas dele — sem isso, os campos do subitem (label, href etc.,
   mesmos nomes) sobrescreveriam os do item pai. */
function collectForm(root) {
  const collectItem = item => {
    const obj = {};
    item.querySelectorAll("[data-field]").forEach(el => {
      if (el.closest(".list-item") !== item) return;
      obj[el.dataset.field] = el.type === "checkbox" ? el.checked : el.value;
    });
    item.querySelectorAll("div[data-list]").forEach(listEl => {
      if (listEl.closest(".list-item") !== item) return;
      obj[listEl.dataset.list] = [...listEl.querySelectorAll(":scope > .list-item")].map(collectItem);
    });
    return obj;
  };
  const data = {};
  root.querySelectorAll("[data-field]").forEach(el => {
    if (el.closest(".list-item")) return;
    data[el.dataset.field] = el.type === "checkbox" ? el.checked : el.value;
  });
  root.querySelectorAll("div[data-list]").forEach(listEl => {
    /* Só <div data-list> é lista de verdade: o botão "+ Adicionar item"
       também carrega data-list e, com o seletor antigo ("[data-list]"),
       zerava a lista coletada logo depois de lê-la — salvar o hero (ou
       classes, mapas etc.) apagava todos os itens do banco. Listas dentro
       de um item são coletadas pelo collectItem, não aqui. */
    if (listEl.closest(".list-item")) return;
    data[listEl.dataset.list] = [...listEl.querySelectorAll(":scope > .list-item")].map(collectItem);
  });
  return data;
}
/* Item de lista dentro de um bloco "+": fechado mostra só o nome e as
   ferramentas (↑ ↓ ✕); os campos ficam no corpo recolhível e continuam
   sendo coletados pelo collectForm mesmo fechados. Item novo (botão
   "+ Adicionar") já nasce aberto para editar sem clique extra. */
function listItemHTML(head, bodyHTML, idx, extraTools = "") {
  return `<div class="list-item menu-item" data-idx="${idx}">
    <div class="list-item-head menu-item-head">
      <button type="button" class="icon-btn menu-toggle" data-act="menu-toggle" aria-expanded="false" title="Abrir/fechar">+</button>
      <strong>${head}</strong>
      <span class="list-item-tools">${extraTools}
        <button type="button" class="icon-btn" data-act="item-up" title="Mover para cima">↑</button>
        <button type="button" class="icon-btn" data-act="item-down" title="Mover para baixo">↓</button>
        <button type="button" class="icon-btn danger" data-act="item-del" title="Excluir">✕</button>
      </span></div>
    <div class="menu-item-body" hidden>${bodyHTML}</div></div>`;
}
function slugify(text) {
  return String(text || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "noticia";
}
/* data/hora para <input type="datetime-local"> (horário local do navegador) */
function toLocalInput(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return "";
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function fromLocalInput(v) {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d) ? null : d.toISOString();
}

/* ---------- abas (filtradas pelo escopo do acesso) ---------- */
const TABS = [
  { id: "dashboard", label: "Dashboard", scope: "dashboard" },
  { id: "hero", label: "Hero", scope: "hero" },
  { id: "classes", label: "Classes", scope: "classes" },
  { id: "mapas", label: "Mapas", scope: "mapas" },
  { id: "dungeons", label: "Dungeons", scope: "dungeons" },
  { id: "equipe", label: "Equipe", scope: "equipe" },
  { id: "download", label: "Download", scope: "download" },
  { id: "progresso", label: "Progresso", scope: "progresso" },
  { id: "conta", label: "Conta", scope: "conta" },
  { id: "personagem", label: "Página do Personagem", scope: "conta" },
  { id: "conquistas", label: "Conquistas", scope: "conta" },
  { id: "suporte", label: "Suporte", scope: "suporte" },
  { id: "faq", label: "FAQ", scope: "faq" },
  { id: "menu", label: "Menu e Links", scope: "menu" },
  { id: "footer", label: "Rodapé e Legal", scope: "footer" },
  { id: "secoes", label: "Seções", scope: "secoes" },
  { id: "secoes-site", label: "Ordem Site", scope: "secoes-site" },
  { id: "novidades", label: "Novidades", scope: "novidades" },
  { id: "eventos", label: "Eventos", scope: "eventos" },
  { id: "youtubers", label: "Youtubers", scope: "youtubers" },
  { id: "posts", label: "Posts", scope: "youtubers" },
  { id: "apoiadores", label: "Apoiadores", scope: "apoiadores" },
  { id: "loja", label: "Loja", scope: "loja" },
  { id: "servidor", label: "Servidor", scope: "servidor" },
  { id: "manutencao", label: "Manutenção", scope: "*", adminOnly: true },
  { id: "midia", label: "Mídia", scope: "midia" },
  { id: "acessos", label: "Acessos", scope: "*", adminOnly: true },
];
/* Seções que têm estilo editável na aba "Seções". */
const SECTION_STYLE_KEYS = ["hero", "classes", "mapas", "dungeons", "equipe", "download", "conta", "progresso", "suporte", "faq", "menu", "footer", "novidades", "eventos", "youtubers", "apoiadores", "servidor"];
function visibleTabs() {
  return TABS.filter(t => {
    if (t.adminOnly && !state.isAdmin) return false;
    /* "Posts" é a aba individual do youtuber vinculado ao acesso: só ele
       a vê (o admin gerencia os posts de cada canal pela aba Youtubers).
       O moderador vinculado não vê a aba Youtubers inteira, para não
       poluir nem confundir — só o individual dele. */
    if (t.id === "posts") return isLinkedYoutuberMod() && canEdit("youtubers");
    if (t.id === "youtubers" && isLinkedYoutuberMod()) return false;
    /* "Seções" aparece se o acesso pode editar ao menos uma seção com
       estilo — para o youtuber vinculado, o escopo youtubers sozinho não
       conta (ele não edita o estilo da página de Youtubers). */
    if (t.id === "secoes") return SECTION_STYLE_KEYS.some(k => canEdit(k) && !(isLinkedYoutuberMod() && k === "youtubers"));
    return state.scope.includes("*") || state.scope.includes(t.scope);
  });
}
/* O menu do painel (links para as páginas admin/*, filtrado pelo escopo),
   montado nos DOIS lugares do menu do site público: .nav-links (desktop)
   e .mobile-panel (celular, aberto pelo hambúrguer). "Alterar senha" e
   "Sair" ficam DENTRO do menu e só existem após o login, pois o menu só é
   montado no renderTab, depois de entrar.
   ATENÇÃO: o nome desta função NÃO pode ser renderMenu — já existe outra
   renderMenu() neste arquivo (a página editora de "Menu e Links") e, em
   JavaScript, a última declaração com o mesmo nome vence, o que deixava
   o menu superior sempre vazio. */
/* Menu do painel em grupos (igual ao menu do site: "O jogo", "Comunidade"):
   17 páginas numa linha só ficavam cortadas, principalmente no celular.
   Cada grupo só aparece se tiver ao menos 1 página liberada para o acesso. */
const MENU_GROUPS = [
  { label: "Painel", ids: ["dashboard"] },
  { label: "Conteúdo", ids: ["novidades", "eventos", "youtubers", "posts", "apoiadores", "loja"] },
  { label: "O jogo", ids: ["hero", "classes", "mapas", "dungeons", "equipe", "download", "conta", "personagem", "conquistas", "progresso", "suporte", "faq"] },
  { label: "Site", ids: ["menu", "footer", "secoes", "secoes-site", "servidor", "manutencao", "midia", "acessos"] },
];
/* Ordem do side nav do DESKTOP (igual à do menu do site): lista plana.
   O menu hambúrguer do celular continua usando MENU_GROUPS acima. */
const NAV_ORDER = ["dashboard", "hero", "novidades", "download", "progresso", "eventos", "youtubers", "posts", "apoiadores", "loja", "equipe", "classes", "mapas", "dungeons", "faq", "conta", "personagem", "conquistas", "suporte", "menu", "footer", "secoes", "secoes-site", "servidor", "manutencao", "midia", "acessos"];
/* Ícones do menu do painel (SVG inline na identidade dourada do AOL). */
const TAB_ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  hero: '<path d="M12 3l2.2 5.3L20 9l-4.2 3.9 1.2 5.6L12 15.7 7 18.5l1.2-5.6L4 9l5.8-.7z"/>',
  novidades: '<path d="M4 11v3l13 5V6L4 11z"/><path d="M7 14v5a2 2 0 0 0 4 0v-3.5"/>',
  download: '<path d="M12 4v11"/><path d="M6 11l6 6 6-6"/><path d="M4 20h16"/>',
  progresso: '<path d="M4 19L9 12l4 3 7-9"/><path d="M15 6h5v5"/>',
  eventos: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  youtubers: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M10.5 9.8l4.5 2.7-4.5 2.7z"/>',
  posts: '<path d="M5 4h14v16H5z"/><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4"/>',
  apoiadores: '<path d="M12 20s-7-4.3-9-9c-1.2-3 .8-6.5 4-6.5 2 0 3.7 1.2 5 3 1.3-1.8 3-3 5-3 3.2 0 5.2 3.5 4 6.5-2 4.7-9 9-9 9z"/>',
  loja: '<path d="M5 8h14l-1.2 12.2a1.8 1.8 0 0 1-1.8 1.8H8a1.8 1.8 0 0 1-1.8-1.8z"/><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10"/>',
  equipe: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5"/><circle cx="17" cy="9" r="2.6"/><path d="M15.5 14.6c2.4.1 4.3 1.5 4.9 4.4"/>',
  classes: '<path d="M5 19L16.5 7.5"/><path d="M14 4l6 6-2.5 1L15 8.5z"/><path d="M4 16l4 4"/>',
  mapas: '<path d="M12 21s-6.5-5.4-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.6 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.4"/>',
  dungeons: '<path d="M5 21V9l3-4 4 3 4-3 3 4v12"/><path d="M10 21v-5a2 2 0 0 1 4 0v5"/>',
  faq: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.3A2.6 2.6 0 1 1 12 12.5V14"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
  conta: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.8-3.6 3.4-5.4 7-5.4s6.2 1.8 7 5.4"/>',
  personagem: '<path d="M8 21h11a2 2 0 0 0 2-2v-2H10v2a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2h4"/><path d="M19 17H5a2 2 0 0 0-2 2v2h16z"/><path d="M9 8h8M9 12h6"/>',
  conquistas: '<circle cx="12" cy="14" r="5.5"/><path d="M12 11.5l.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2L9.1 13.6l2-.3z"/><path d="M8.5 9.5L6 3.5h4l2 3.2 2-3.2h4l-2.5 6"/>',
  suporte: '<path d="M4 13a8 8 0 0 1 16 0"/><rect x="3" y="13" width="4" height="6" rx="2"/><rect x="17" y="13" width="4" height="6" rx="2"/><path d="M19 19a3 3 0 0 1-3 2h-2"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  footer: '<path d="M5 4h14v16H5z"/><path d="M5 16h14"/>',
  secoes: '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="7" cy="18" r="2"/>',
  "secoes-site": '<path d="M8 5h12M8 12h12M8 19h12"/><path d="M4 5h.01M4 12h.01M4 19h.01"/>',
  servidor: '<rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/><circle cx="8" cy="7.5" r=".8" fill="currentColor"/><circle cx="8" cy="16.5" r=".8" fill="currentColor"/>',
  manutencao: '<path d="M14.5 6.5a4.5 4.5 0 0 1 5.7-4.3l-3 3 1.3 2.7 3-1a4.5 4.5 0 0 1-5.9 4.4L8 19.2a2.1 2.1 0 0 1-3-3l7.9-7.6a4.5 4.5 0 0 1 1.6-2.1z"/>',
  midia: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M3 17l5.5-4.5L14 17l3-2.5L21 18"/>',
  acessos: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.4"/>',
};
function tabIcon(id) {
  const paths = TAB_ICONS[id];
  if (!paths) return "";
  return `<svg class="tab-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}
/* Primeira área que este acesso pode ver: Dashboard (quem tem a
   permissão), senão os Posts do youtuber vinculado, senão a 1ª aba. */
function firstAllowedTab() {
  const tabs = visibleTabs();
  return tabs.find(t => t.id === "dashboard")
    || (isLinkedYoutuberMod() && tabs.find(t => t.id === "posts"))
    || NAV_ORDER.map(id => tabs.find(t => t.id === id)).find(Boolean)
    || tabs[0] || null;
}
function closeAdminDrops() {
  document.querySelectorAll("#adminNav .nav-drop.open").forEach(d => {
    d.classList.remove("open");
    d.querySelector(".nav-drop-btn")?.setAttribute("aria-expanded", "false");
  });
}
/* Grupos do menu como dropdowns recolhíveis (sidebar desktop e menu
   mobile): clicar no título abre/fecha os itens. O estado é lembrado
   entre páginas no localStorage — separado por superfície, porque no
   desktop os grupos nascem abertos e no celular só o da página atual.
   O grupo da página atual sempre nasce aberto, mesmo se foi fechado
   antes, para o item ativo nunca ficar escondido. */
const NAV_GROUP_STATE_KEY = "aol-admin-nav-groups";
function navGroupState() {
  try {
    const raw = JSON.parse(localStorage.getItem(NAV_GROUP_STATE_KEY) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch (e) { return {}; }
}
function navGroupOpen(surface, label, hasActive) {
  if (hasActive) return true;
  const saved = (navGroupState()[surface] || {})[label];
  if (typeof saved === "boolean") return saved;
  return surface === "side";
}
function saveNavGroupState(surface, label, open) {
  try {
    const all = navGroupState();
    all[surface] = { ...(all[surface] || {}), [label]: open };
    localStorage.setItem(NAV_GROUP_STATE_KEY, JSON.stringify(all));
  } catch (e) { /* sem localStorage: o grupo só não lembra o estado */ }
}
function toggleNavGroup(btn) {
  /* O botão também carrega data-nav-group (para salvar o estado), então
     closest("[data-nav-group]") devolveria o próprio botão e a classe
     "open" alternaria nele — sem efeito visual, só aparecendo no reload.
     O grupo de verdade é o contêiner .sidenav-group/.mobile-drop. */
  const group = btn.closest(".sidenav-group, .mobile-drop");
  if (!group) return;
  const open = group.classList.toggle("open");
  btn.setAttribute("aria-expanded", String(open));
  saveNavGroupState(btn.dataset.navSurface, btn.dataset.navGroup, open);
}
function renderTopMenu() {
  const tabs = visibleTabs();
  /* NÃO trocar state.tab aqui: URL direta sem permissão precisa cair na
     página "Acesso não permitido", não deslizar para outra aba. */
  const byId = Object.fromEntries(tabs.map(t => [t.id, t]));
  const tabLink = t => `<a href="/admin/${t.id}" class="${state.tab === t.id ? "active" : ""}">${tabIcon(t.id)}<span>${t.label}</span></a>`;
  const groups = MENU_GROUPS.map(g => ({ label: g.label, items: g.ids.map(id => byId[id]).filter(Boolean) })).filter(g => g.items.length);
  const account = `<a href="#" class="nav-action" data-act="open-pass">Alterar senha</a>` +
    `<a href="#" class="nav-action nav-logout" data-act="logout">Sair</a>`;
  const nav = $("#adminNav");
  if (nav) nav.innerHTML = groups.map(g => {
    const active = g.items.some(t => t.id === state.tab);
    return `<div class="nav-drop"><button type="button" class="nav-drop-btn${active ? " active" : ""}" aria-haspopup="true" aria-expanded="false">${g.label} <span class="caret">▾</span></button><div class="nav-drop-menu">${g.items.map(tabLink).join("")}</div></div>`;
  }).join("") + account;
  const panel = $("#adminMobilePanel");
  if (panel) panel.innerHTML = groups.map(g => {
    const open = navGroupOpen("mobile", g.label, g.items.some(t => t.id === state.tab));
    return `<div class="mobile-drop${open ? " open" : ""}" data-nav-group="${escAttr(g.label)}"><button type="button" class="mobile-drop-btn" data-nav-surface="mobile" data-nav-group="${escAttr(g.label)}" aria-expanded="${open}">${g.label} <span class="caret" aria-hidden="true">▾</span></button><div class="mobile-drop-menu"><div class="mobile-drop-inner">${g.items.map(tabLink).join("")}</div></div></div>`;
  }).join("") + `<a href="/" target="_blank" rel="noopener">Ver site</a>` + account;
  /* Side nav do DESKTOP: agrupada igual ao menu do celular (MENU_GROUPS),
     com ícones, logo oficial do AOL e item ativo dourado. Cada grupo é
     um dropdown recolhível (título clicável com setinha). Filtrada pelo
     escopo do acesso: cada um só vê as áreas que pode abrir, e grupo
     sem item permitido nem aparece. */
  const side = $("#adminSideNav");
  if (side) {
    const grouped = groups.map(g => {
      const hasActive = g.items.some(t => t.id === state.tab);
      const open = navGroupOpen("side", g.label, hasActive);
      return `
      <div class="sidenav-group${open ? " open" : ""}" data-nav-group="${escAttr(g.label)}">
        <button type="button" class="sidenav-group-title${hasActive ? " has-active" : ""}" data-nav-surface="side" data-nav-group="${escAttr(g.label)}" aria-expanded="${open}"><span>${g.label}</span><span class="caret" aria-hidden="true">▾</span></button>
        <div class="sidenav-group-menu"><div class="sidenav-group-inner">${g.items.map(tabLink).join("")}</div></div>
      </div>`;
    }).join("");
    side.innerHTML = `<a class="sidenav-logo" href="/admin" aria-label="Painel Administrativo AOL">
        <img src="/assets/logo-aol-2026.webp" alt="AOL — Adventure of Liberty">
        <span class="sidenav-logo-sub">Painel Admin</span>
      </a>
      <nav class="sidenav-links" aria-label="Páginas do painel">${grouped}</nav>
      <div class="sidenav-foot">
        <span class="sidenav-user"><i class="sidenav-dot" aria-hidden="true"></i>${esc((state.userEmail || "").split("@")[0])}</span>
        <a href="/" target="_blank" rel="noopener">Ver site ↗</a>
        <a href="#" data-act="open-pass">Alterar senha</a>
        <a href="#" class="sidenav-logout" data-act="logout">Sair</a>
      </div>`;
  }
}
function contentOf(key) { return state.content[key] || {}; }
function needSetup() {
  return `<div class="admin-note">A tabela <code>site_content</code> ainda não foi criada no Supabase. Rode o arquivo <code>supabase-setup.sql</code> no SQL Editor do projeto aolonline e recarregue esta página para editar esta seção.</div>`;
}

async function saveSection(key, data, scopeKey) {
  if (!canEdit(scopeKey || key)) { toast("Seu acesso não pode editar esta seção.", true); return; }
  await sb("/rest/v1/site_content?on_conflict=key", {
    method: "POST", body: { key, data },
    prefer: "resolution=merge-duplicates,return=representation",
  });
  state.content[key] = data;
  toast("Salvo e publicado no site.");
}

/* ---------- descoberta do escopo no login / restauração ---------- */
async function discoverScope(user) {
  state.isAdmin = false;
  state.scope = [];
  /* A role da própria linha em admin_permissions é a fonte da verdade:
     só role "admin" é admin total. Não usar o RPC is_aol_admin aqui —
     ele retorna true para qualquer linha da tabela, inclusive
     moderador, e isso fazia moderador ver o painel inteiro. */
  if (state.userId) {
    try {
      const rows = await sb(`/rest/v1/admin_permissions?select=role&user_id=eq.${state.userId}`);
      const role = rows && rows[0] && rows[0].role;
      if (role) {
        state.isAdmin = role === "admin";
        state.scope = roleToScope(role);
        return;
      }
    } catch (e) { /* sem a tabela/política ainda: usa o user_metadata */ }
  }
  if (user?.user_metadata && Array.isArray(user.user_metadata.permissions)) {
    state.scope = user.user_metadata.permissions;
  }
}

/* ---------- renderizadores de seção ---------- */
function sectionFields(d, defs) {
  return defs.map(([label, name, opts]) => field(label, name, d[name] ?? "", opts || {})).join("");
}
/* A lista traz um <template> com um item em branco: é ele que o botão
   "+ Adicionar item" copia. Antes, o botão clonava o último item da lista
   e, com a lista vazia, não deixava adicionar nada ("A lista está vazia").
   O template fica fora do <div data-list>, então não entra na hora de
   salvar. */
function itemsList(listName, items, itemHTML, addLabel) {
  return `<div data-list="${listName}">${items.map((it, i) => itemHTML(it, i)).join("")}</div>
  <template class="list-blank" data-for="${listName}">${itemHTML({}, items.length)}</template>
  <div class="admin-actions"><button class="btn btn-ghost btn-small" type="button" data-act="item-add" data-add-list="${listName}">${addLabel || "+ Adicionar item"}</button></div>`;
}

/* Salvar o hero não apaga campos antigos dos slides (cta/primary/
   show_button de quando o botão era por slide): mescla por posição. */
function normalizeHeroData(data) {
  const base = { ...(contentOf("hero") || {}), ...data };
  const existing = Array.isArray(contentOf("hero").slides) ? contentOf("hero").slides : [];
  base.slides = (Array.isArray(data.slides) ? data.slides : []).map((s, i) => ({ ...(existing[i] || {}), ...s }));
  return base;
}
function renderHero() {
  const d = contentOf("hero");
  const slides = d.slides || [];
  return sectionHead("Hero", "Slides do topo do site, na ordem em que aparecem. Cada slide tem imagem (ou vídeo, colando a URL do vídeo no campo da imagem), textos próprios (kicker, título, chips, texto) e botão branco próprio (texto + destino). Apagar qualquer texto esconde só ele, sem deixar espaço — vale para todos os slides, existentes e futuros.", "hero") +
    (state.contentReady ? "" : needSetup()) +
    adminPlus("Logotipo do hero", imageField("Logotipo do hero", "logo", d.logo || ""), true) +
    adminPlus("Slides do hero", itemsList("slides", slides, (s, i) => listItemHTML(`Slide ${i + 1} — ${esc(s.title || "sem título")}`,
      imageField("Imagem / vídeo do slide", "img", s.img || "") +
      `<div class="admin-row">${field("Kicker — texto pequeno (vazio some)", "kicker", s.kicker ?? (i === 0 ? "AOL — Adventure of Liberty" : ""))}${field("Título (vazio some)", "title", s.title ?? (i === 0 ? "Lute pela Liberdade" : ""))}</div>` +
      `<div class="admin-row">${field("Chip 1 (vazio some)", "chip_1", s.chip_1 ?? (i === 0 ? "Alpha Fechado" : ""))}${field("Chip 2 (vazio some)", "chip_2", s.chip_2 ?? (i === 0 ? "PC + Android" : ""))}${field("Chip 3 (vazio some)", "chip_3", s.chip_3 ?? (i === 0 ? "MMORPG Épico" : ""))}</div>` +
      field("Texto (vazio some)", "text", s.text ?? "", { type: "textarea", rows: 2 }) +
      `<div class="admin-row">${field("Miniatura (rótulo)", "thumb", s.thumb || "")}${field("Imagem mobile (opcional)", "img_mobile", s.img_mobile || "")}</div>` +
      `<div class="admin-row">${field("Botão deste slide (texto; vazio esconde)", "cta_label", s.cta_label ?? s.cta ?? "")}${field("Botão deste slide (destino, ex.: /apoiadores)", "cta_href", s.cta_href || "")}</div>` +
      `<div class="admin-row">${field("Pôster do vídeo (opcional)", "poster", s.poster || "")}</div>` +
      checkField("Esconder o logotipo neste slide", "hide_logo", !!s.hide_logo), i))) +
    sectionFoot("hero");
}
/* ---------- ícone da classe: imagem, SVG editável ou preset ----------
   Prioridade no site: imagem do ícone (icon_image) > SVG personalizado
   (icon_svg) > preset do select "Ícone do card". Os presets abaixo são
   os mesmos do js/main.js (CLASS_ICONS) — manter os dois iguais. */
const CLASS_ICON_PRESETS = {
  mago: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="24" cy="11" r="5"/><path d="M24 16v24"/><path d="M18 44h12"/><path d="M37 5l2-2M11 5l-2-2M41 14h3M4 14h3"/></svg>',
  curandeiro: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="24" cy="24" r="17"/><path d="M24 15v18M15 24h18"/></svg>',
  assassino: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M33 5l9 9-14 14-9-9z"/><path d="M35 9l-8 8"/><path d="M17 29l4 4"/><path d="M14 33l-6 6"/></svg>',
  guerreiro: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M24 5l15 5v12c0 10-6.5 17-15 21C15.5 39 9 32 9 22V10z"/><path d="M24 13v22"/><path d="M18 19l6 5 6-5"/></svg>',
  arcano: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="24" cy="8" rx="8" ry="3"/><path d="M36 13c-10 1-18 8-20 18-.8 5 1.5 8 5.5 7C30 35 36 24 36 13z"/><path d="M21 37l-7 7"/></svg>',
};
/* Só desenho entra no SVG do ícone: remove script, foreignObject,
   iframe/object/embed, style, animações SMIL, atributos on*, href/src
   externos ou javascript: e qualquer coisa executável. A mesma função
   existe no js/main.js (sanitiza ao renderizar) — manter iguais. */
function sanitizeSvgIcon(svg) {
  let s = String(svg || "").trim();
  if (!s) return "";
  const m = s.match(/<svg[\s>][\s\S]*<\/svg\s*>/i);
  if (!m) return "";
  s = m[0];
  s = s.replace(/<!--[\s\S]*?-->/g, "").replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "");
  s = s.replace(/<\s*(script|foreignObject|iframe|object|embed|style|link|meta|base|form|animate|animateTransform|animateMotion|set|mpath|handler|listener)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "");
  s = s.replace(/<\s*(script|foreignObject|iframe|object|embed|style|link|meta|base|form|input|button|animate|animateTransform|animateMotion|set|mpath|handler|listener)\b[^>]*\/?>/gi, "");
  s = s.replace(/<\s*\/?\s*a\b[^>]*>/gi, "");
  s = s.replace(/\s([a-zA-Z_:][\w:.-]*)\s*=\s*("[^"]*"|'[^']*'|[^\s"'`=<>]+)/g, (full, name, rawVal) => {
    const n = name.toLowerCase();
    const val = rawVal.replace(/^["']|["']$/g, "").trim();
    if (n.startsWith("on")) return "";
    if (n === "src") return "";
    if ((n === "href" || n === "xlink:href") && !val.startsWith("#")) return "";
    if (/^(javascript|vbscript|data\s*:\s*text\/html)/i.test(val.replace(/[\s\u0000-\u0020]+/g, ""))) return "";
    if (n === "style" && /(url\s*\(|expression|javascript|behavior|-moz-binding)/i.test(val)) return "";
    return full;
  });
  return s;
}
function classIconPreset(c) {
  return CLASS_ICON_PRESETS[(c && (c.icon || c.id))] || CLASS_ICON_PRESETS.mago;
}
/* Prévia do ícone na mesma prioridade do site: imagem > SVG > preset. */
function classIconPreviewHTML(c) {
  if (c && String(c.icon_image || "").trim()) {
    return `<img src="${escAttr(assetUrl(String(c.icon_image).trim()))}" alt="">`;
  }
  const custom = sanitizeSvgIcon(c && c.icon_svg);
  return custom || classIconPreset(c);
}
function classIconFieldsHTML(c) {
  const preset = classIconPreset(c);
  const svgValue = String(c.icon_svg || "").trim() ? c.icon_svg : preset;
  return imageField("Imagem do ícone (opcional — tem prioridade sobre o SVG)", "icon_image", c.icon_image || "") +
    `<div class="admin-field"><label>SVG do ícone</label>
      <div class="class-icon-row">
        <div class="class-icon-preview" data-class-icon-preview>${classIconPreviewHTML(c)}</div>
        <div class="class-icon-edit">
          <textarea data-field="icon_svg" rows="4" spellcheck="false">${esc(svgValue)}</textarea>
          <div class="admin-actions" style="margin-top:8px">
            <button class="btn btn-ghost btn-small" type="button" data-act="restore-class-icon">Restaurar padrão</button>
          </div>
        </div>
      </div>
      <p class="hint">Código SVG do ícone do card. Edite à vontade — a prévia ao lado mostra como fica. Se houver imagem do ícone acima, ela aparece no lugar do SVG. "Restaurar padrão" volta ao desenho do preset escolhido em "Ícone do card". Só desenho é aceito: scripts e links são removidos ao salvar.</p></div>`;
}
/* Prévia ao vivo enquanto edita imagem/SVG/preset da classe. */
function updateClassIconPreview(item) {
  if (!item) return;
  const own = {};
  item.querySelectorAll("[data-field]").forEach(el => {
    if (el.closest(".list-item") !== item) return;
    own[el.dataset.field] = el.value;
  });
  const preview = item.querySelector("[data-class-icon-preview]");
  if (preview) preview.innerHTML = classIconPreviewHTML(own);
}
/* Normaliza as classes coletadas antes de salvar: mescla com o registro
   atual (nenhum campo da classe se perde), sanitiza o SVG e só grava
   icon_svg quando ele difere do preset (igual ao preset = padrão, o
   select continua mandando). */
function normalizeClassesData(data) {
  const base = { ...(contentOf("classes") || {}), ...data };
  const existing = Array.isArray(contentOf("classes").items) ? contentOf("classes").items : [];
  base.items = (Array.isArray(data.items) ? data.items : []).map(it => {
    const prev = it.id ? existing.find(x => x && x.id === it.id) : null;
    const item = { ...(prev || {}), ...it };
    item.icon_image = String(item.icon_image || "").trim();
    const clean = sanitizeSvgIcon(item.icon_svg);
    if (!clean || clean === classIconPreset(item)) delete item.icon_svg;
    else item.icon_svg = clean;
    return item;
  });
  return base;
}
function renderClasses() {
  const d = contentOf("classes");
  return sectionHead("Classes", "As 5 classes do AOL. Edite textos, imagens e ordem — ou adicione/remova classes.", "classes") +
    (state.contentReady ? "" : needSetup()) +
    adminPlus("Textos da seção", sectionFields(d, [["Eyebrow (texto pequeno)", "eyebrow"], ["Título", "heading"], ["Introdução", "intro", { type: "textarea", rows: 3 }]]) +
    `<p class="hint">O botão abaixo das classes fica na aba Seções, dentro do + das Classes (Botões da seção).</p>`, true) +
    adminPlus("Classes", itemsList("items", d.items || [], (c, i) => listItemHTML(`Classe — ${esc(c.name || "sem nome")}`,
      `<div class="admin-row">${field("ID", "id", c.id || "", { hint: "Identificador interno, sem espaços (ex.: mago)." })}${field("Nome", "name", c.name || "")}</div>` +
      imageField("Imagem (masculino + feminino lado a lado)", "img", c.img || "") +
      field("Ícone do card (diferente da imagem da classe)", "icon", c.icon || c.id || "mago", { type: "select", options: [
        { value: "mago", label: "Cajado (Mago)" }, { value: "curandeiro", label: "Cruz de cura (Curandeiro)" },
        { value: "assassino", label: "Adaga (Assassino)" }, { value: "guerreiro", label: "Escudo (Guerreiro)" },
        { value: "arcano", label: "Pena angelical (Arcano)" }] }) +
      classIconFieldsHTML(c) +
      field("Tag (ex.: Dano mágico • Longo alcance)", "tag", c.tag || "") +
      field("Descrição", "desc", c.desc || "", { type: "textarea", rows: 3, hint: "Dica: escreva [palavra](https://...) para transformar uma palavra em link clicável." }), i))) +
    sectionFoot("classes");
}
function renderMapas() {
  const d = contentOf("mapas");
  return sectionHead("Mapas", "Os mapas do mundo do AOL (ex.: Red Forest).", "mapas") +
    (state.contentReady ? "" : needSetup()) +
    adminPlus("Textos da seção", sectionFields(d, [["Eyebrow (texto pequeno)", "eyebrow"], ["Título", "heading"]]), true) +
    adminPlus("Mapas", itemsList("items", d.items || [], (m, i) => listItemHTML(`Mapa — ${esc(m.name || "sem nome")}`,
      `<div class="admin-row">${field("ID", "id", m.id || "")}${field("Nome", "name", m.name || "")}</div>` +
      imageField("Imagem do mapa", "img", m.img || "") +
      field("Descrição", "desc", m.desc || "", { type: "textarea", rows: 3, hint: "Dica: escreva [palavra](https://...) para transformar uma palavra em link clicável." }), i))) +
    sectionFoot("mapas");
}
function renderDungeons() {
  const d = contentOf("dungeons");
  return sectionHead("Dungeons", "As dungeons do jogo (ex.: Ninho da Aranha).", "dungeons") +
    (state.contentReady ? "" : needSetup()) +
    adminPlus("Textos da seção", sectionFields(d, [["Eyebrow (texto pequeno)", "eyebrow"], ["Título", "heading"], ["Introdução", "intro", { type: "textarea", rows: 2 }]]), true) +
    adminPlus("Dungeons", itemsList("items", d.items || [], (g, i) => listItemHTML(`Dungeon — ${esc(g.name || "sem nome")}`,
      `<div class="admin-row">${field("ID", "id", g.id || "")}${field("Nome", "name", g.name || "")}</div>` +
      imageField("Imagem da dungeon", "img", g.img || "") +
      field("Descrição", "desc", g.desc || "", { type: "textarea", rows: 3, hint: "Dica: escreva [palavra](https://...) para transformar uma palavra em link clicável." }) +
      field("Descrição 2 (texto complementar)", "desc2", g.desc2 || "", { type: "textarea", rows: 2 }), i))) +
    sectionFoot("dungeons");
}
/* Olho de visibilidade do membro: aberto = aparece no site (home e
   Character Page), fechado = some na hora, sem excluir o membro.
   O estado mora em members[].visivel (site_content 'equipe'); ausente
   = visível (membros antigos). Clicar salva na hora (tempo real). */
function memberEyeHTML(m) {
  const vis = !m || m.visivel !== false;
  const eye = vis
    ? '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>'
    : '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 8 10 8a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.5 8 10 8a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/></svg>';
  return `<button type="button" class="icon-btn member-eye${vis ? "" : " is-off"}" data-act="member-eye" aria-pressed="${vis}" title="${vis ? "Visível no site — clique para ocultar" : "Oculto do site — clique para mostrar"}">${eye}</button>`;
}
function memberVisivelField(m) {
  return `<input type="checkbox" data-field="visivel" ${!m || m.visivel !== false ? "checked" : ""} hidden>`;
}
function renderEquipe() {
  const d = contentOf("equipe");
  return sectionHead("Equipe", "As pessoas por trás do AOL, na ordem de exibição.", "equipe") +
    (state.contentReady ? "" : needSetup()) +
    adminPlus("Textos da seção", sectionFields(d, [["Eyebrow (texto pequeno)", "eyebrow"], ["Título", "heading"], ["Introdução", "intro", { type: "textarea", rows: 2 }]]), true) +
    adminPlus("Membros da equipe", `<p class="hint">Olho aberto = membro visível no site (home e Página do Personagem). Olho fechado = some na hora, sem excluir — clique de novo para ele voltar. Salva em tempo real.</p>` + itemsList("members", d.members || [], (m, i) => listItemHTML(`Membro — ${esc(m.name || "sem nome")}${m.visivel === false ? " (oculto)" : ""}`,
      memberVisivelField(m) +
      `<div class="admin-row">${field("Nome", "name", m.name || "")}${field("Função", "role", m.role || "")}</div>` +
      imageField("Foto (fundo transparente)", "img", m.img || "") +
      field("Descrição", "desc", m.desc || "", { type: "textarea", rows: 3, hint: "Dica: escreva [palavra](https://...) para transformar uma palavra em link clicável." }), i, memberEyeHTML(m)))) +
    sectionFoot("equipe");
}
/* ---------- download: wallpaper arrastável + prévia ao vivo ----------
   O dono fez um wallpaper novo e quer posicionar arrastando, vendo a
   edição em tempo real: arrastar o fundo ajusta o foco
   (object-position % salvo em wallpaper_position), arrastar os textos
   e a área de downloads ajusta offsets salvos em layout (unidades
   vw/vh com clamp; no celular o site ignora os offsets). O toggle
   show_card_backgrounds liga/desliga só o fundo/moldura dos cards —
   textos, imagens e botões ficam. Padrões = visual de hoje. */
/* dl-drag-pure:start */
function dlClamp(v, min, max) { return Math.min(max, Math.max(min, v)); }
function dlNum(v, fallback) { const n = parseFloat(v); return Number.isFinite(n) ? n : fallback; }
/* Arrastar o wallpaper: puxar a imagem para a direita mostra mais o
   lado esquerdo dela, ou seja, o object-position % diminui. */
function dlWallpaperDrag(start, dx, dy, w, h) {
  return {
    x: Math.round(dlClamp(start.x - (w ? dx / w * 100 : 0), 0, 100) * 10) / 10,
    y: Math.round(dlClamp(start.y - (h ? dy / h * 100 : 0), 0, 100) * 10) / 10,
  };
}
/* Arrastar textos/downloads: offset em % da prévia (≈ vw/vh no site),
   limitado para o bloco nunca fugir da seção. */
function dlBlockDrag(start, dx, dy, w, h) {
  return {
    x: Math.round(dlClamp(start.x + (w ? dx / w * 100 : 0), -15, 15) * 10) / 10,
    y: Math.round(dlClamp(start.y + (w ? dy / w * 100 : 0), -12, 12) * 10) / 10,
  };
}
/* dl-drag-pure:end */
function dlLayoutOf(d) {
  const pos = (d && d.wallpaper_position) || {};
  const lay = (d && d.layout) || {};
  const pt = o => ({ x: dlClamp(dlNum(o && o.x, 0), -15, 15), y: dlClamp(dlNum(o && o.y, 0), -12, 12) });
  return {
    wallpaper: (d && d.wallpaper) || ((d && d.section_style && d.section_style.background_image) || ""),
    pos: { x: dlClamp(dlNum(pos.x, 50), 0, 100), y: dlClamp(dlNum(pos.y, 50), 0, 100) },
    texts: pt(lay.texts), cards: pt(lay.cards),
    buttons: (Array.isArray(lay.buttons) ? lay.buttons : []).map(o => ({ ...pt(o), s: dlClamp(dlNum(o && o.s, 100), 50, 150) })),
    showCardBg: !d || d.show_card_backgrounds !== false,
  };
}
function dlPreviewCardsHTML(cards, buttons) {
  return (cards && cards.length ? cards : [{ title: "Versão Para Computador", btn_label: "Baixar para PC" }, { title: "Versão Para Celular", btn_label: "Baixar para Celular" }])
    .map((c, i) => {
      const b = (buttons && buttons[i]) || { x: 0, y: 0, s: 100 };
      return `<article class="dlp-card">${c.img ? mediaPreviewHTML(c.img, "dlp-card-img") : ""}<div class="dlp-body"><h3>${esc(c.title || "Download")}</h3>${c.desc ? `<p class="dlp-desc">${esc(c.desc)}</p>` : ""}<span class="dlp-btn" data-dl-drag="button" data-dl-btn="${i}" title="Arraste para mover só este botão" style="transform:translate(calc(${b.x} * 1cqw),calc(${b.y} * 1cqw)) scale(${(b.s || 100) / 100})">${esc(String(("btn_label" in c ? c.btn_label : "Baixar") || "").trim())}</span></div></article>`;
    }).join("");
}
function dlPreviewHTML(d) {
  const L = dlLayoutOf(d);
  const bg = L.wallpaper ? assetUrl(normalizeMediaUrl(L.wallpaper)) : "/assets/download-fundo.webp";
  return `<div class="dl-preview${L.showCardBg ? "" : " dlp-no-card-bg"}" data-dl-preview>
    <div class="dlp-bg" data-dl-drag="wallpaper" title="Arraste para posicionar o wallpaper"><img src="${escAttr(bg)}" alt="" draggable="false" style="object-position:${L.pos.x}% ${L.pos.y}%"></div>
    <div class="dlp-overlay"></div>
    <div class="dlp-content">
      <div class="dlp-texts" data-dl-drag="texts" title="Arraste para mover os textos" style="transform:translate(calc(${L.texts.x} * 1cqw),calc(${L.texts.y} * 1cqw))">
        <p class="dlp-eyebrow" data-dlp-eyebrow${d.eyebrow !== undefined && !String(d.eyebrow).trim() ? " hidden" : ""}>${esc(d.eyebrow === undefined ? "Download AOL — Versão Alpha" : String(d.eyebrow).trim())}</p>
        <h2 data-dlp-heading>${esc(d.heading || "Download")}</h2>
        <div class="dlp-gold-line"></div>
      </div>
      <div class="dlp-grid" data-dl-drag="cards" title="Arraste para mover a área de downloads" style="transform:translate(calc(${L.cards.x} * 1cqw),calc(${L.cards.y} * 1cqw))">${dlPreviewCardsHTML(d.cards, L.buttons)}</div>
    </div>
    <span class="dlp-tag">Prévia ao vivo — arraste o wallpaper, os textos, a área de downloads ou cada botão</span>
  </div>`;
}
function renderDownload() {
  const d = contentOf("download");
  const L = dlLayoutOf(d);
  const hidden = (name, v) => `<input type="hidden" data-field="${name}" value="${v}">`;
  return sectionHead("Download", "Os cards de download do Alpha. Atenção: os botões hoje levam ao Discord; só troque o link quando houver um link real de download.", "download") +
    (state.contentReady ? "" : needSetup()) +
    adminPlus("Textos da seção", sectionFields(d, [["Eyebrow (texto pequeno)", "eyebrow"], ["Título", "heading"]]), true) +
    adminPlus("Wallpaper e posição (arrastar na prévia)",
      imageField("Wallpaper da página de Download", "wallpaper", L.wallpaper) +
      checkField("Mostrar fundo dos cards de download (desligar tira só o fundo/moldura — textos, imagens e botões ficam)", "show_card_backgrounds", L.showCardBg) +
      hidden("wallpaper_pos_x", L.pos.x) + hidden("wallpaper_pos_y", L.pos.y) +
      hidden("layout_texts_x", L.texts.x) + hidden("layout_texts_y", L.texts.y) +
      hidden("layout_cards_x", L.cards.x) + hidden("layout_cards_y", L.cards.y) +
      Array.from({ length: Math.max(2, (d.cards || []).length) }, (_, i) =>
        hidden(`layout_btn${i}_x`, (L.buttons[i] || {}).x || 0) + hidden(`layout_btn${i}_y`, (L.buttons[i] || {}).y || 0) +
        hidden(`layout_btn${i}_s`, (L.buttons[i] || {}).s || 100)).join("") +
      `<p class="hint">Arraste direto na prévia: o <strong>wallpaper</strong> (foco da imagem), os <strong>textos</strong>, a <strong>área de downloads</strong> (pelo fundo dos cards, move o conjunto) ou <strong>cada botão</strong> de PC/Android individualmente (arrastando pelo próprio botão). A prévia muda na hora; clique em “Salvar e publicar” para valer no site. No celular os textos/downloads voltam ao centro (só o foco do wallpaper vale), para não quebrar o layout.</p>` +
      dlPreviewHTML(d) +
      `<div class="admin-actions"><button class="btn btn-ghost btn-small" type="button" data-act="dl-reset-pos">Resetar posições</button></div>`, true) +
    adminPlus("Textos e botões de download",
      `<p class="hint">Texto e botão de cada download, separados da criação de cards. A prévia acima acompanha na hora; salve para valer no site.</p>` +
      (d.cards && d.cards.length ? d.cards : [{ title: "Versão Para Computador", btn_label: "Baixar para PC" }, { title: "Versão Para Celular", btn_label: "Baixar para Celular" }])
        .map((c, i) => `<div class="dl-text-btn-block" data-dl-btn-block="${i}"><h4>${i === 0 ? "PC / Computador" : i === 1 ? "Android / Celular" : "Download " + (i + 1)} — ${esc(c.title || "sem título")}</h4>` +
          field("Texto do card (título)", `dlcard${i}_title`, c.title || "") +
          field("Texto do card (descrição)", `dlcard${i}_desc`, c.desc || "", { type: "textarea", rows: 2 }) +
          `<div class="admin-row">${field("Texto do botão", `dlcard${i}_btn_label`, c.btn_label || "")}${field("Link do botão", `dlcard${i}_btn_link`, c.btn_link || "", { hint: "Cole um link manualmente ou envie o arquivo abaixo — o envio preenche este campo com a URL pública." })}</div>` +
          `<div class="admin-field"><label>Tamanho do botão: <span data-dl-btn-size-label="${i}">${(L.buttons[i] || {}).s || 100}%</span></label><input type="range" min="50" max="150" step="5" value="${(L.buttons[i] || {}).s || 100}" data-dl-btn-size="${i}"><p class="hint">Arraste para diminuir ou aumentar só este botão (50% a 150%). A prévia muda na hora.</p></div>` +
          `<div class="upload-row"><label class="btn btn-gold btn-small">Incluir Arquivos<input type="file" data-upload-target="download_file" hidden></label><span class="upload-status"></span><span class="hint">Envia o arquivo do jogo e coloca a URL pública no "Link do botão" deste download.</span></div></div>`).join(""), true) +
    adminPlus("Cards de download (criar itens)", itemsList("cards", d.cards || [], (c, i) => listItemHTML(`Card — ${esc(c.title || "sem título")}`,
      imageField("Imagem do card", "img", c.img || "") +
      `<p class="hint">Texto e botão deste card ficam no bloco "Textos e botões de download" acima.</p>`, i))) +
    sectionFoot("download");
}
/* Prévia do Download acompanha a edição (textos, wallpaper, toggle e
   cards) sem re-renderizar a aba — edições não salvas ficam intactas. */
function updateDownloadPreview() {
  const card = document.querySelector('[data-section="download"]');
  const prev = card && card.querySelector("[data-dl-preview]");
  if (!prev) return;
  /* Toggle do fundo primeiro e isolado: se qualquer outra parte da
     prévia falhar, desligar/ligar o fundo continua refletindo na hora. */
  const toggle = card.querySelector('[data-field="show_card_backgrounds"]');
  prev.classList.toggle("dlp-no-card-bg", !!(toggle && !toggle.checked));
  /* Sliders de tamanho dos botões -> campos ocultos + rótulo %. */
  card.querySelectorAll("[data-dl-btn-size]").forEach(sl => {
    const i = sl.dataset.dlBtnSize;
    const hid = card.querySelector(`[data-field="layout_btn${i}_s"]`);
    if (hid) hid.value = sl.value;
    const lab = card.querySelector(`[data-dl-btn-size-label="${i}"]`);
    if (lab) lab.textContent = sl.value + "%";
  });
  const val = name => { const el = card.querySelector(`[data-field="${name}"]`); return el ? el.value : ""; };
  const eyebrow = prev.querySelector("[data-dlp-eyebrow]");
  const heading = prev.querySelector("[data-dlp-heading]");
  if (eyebrow) { eyebrow.textContent = val("eyebrow").trim(); eyebrow.hidden = !eyebrow.textContent; }
  if (heading) heading.textContent = val("heading") || "Download";
  const img = prev.querySelector(".dlp-bg img");
  if (img) {
    const wp = String(val("wallpaper") || "").trim();
    img.src = wp ? assetUrl(normalizeMediaUrl(wp)) : "/assets/download-fundo.webp";
    img.style.objectPosition = `${dlNum(val("wallpaper_pos_x"), 50)}% ${dlNum(val("wallpaper_pos_y"), 50)}%`;
  }
  const texts = prev.querySelector('[data-dl-drag="texts"]');
  const grid = prev.querySelector('[data-dl-drag="cards"]');
  if (texts) texts.style.transform = `translate(calc(${dlNum(val("layout_texts_x"), 0)} * 1cqw),calc(${dlNum(val("layout_texts_y"), 0)} * 1cqw))`;
  if (grid) {
    grid.style.transform = `translate(calc(${dlNum(val("layout_cards_x"), 0)} * 1cqw),calc(${dlNum(val("layout_cards_y"), 0)} * 1cqw))`;
    const items = [...card.querySelectorAll('div[data-list="cards"] > .list-item')];
    const count = Math.max(items.length, card.querySelectorAll("[data-dl-btn-block]").length);
    const cards = Array.from({ length: count }, (_, i) => {
      const item = items[i];
      const get = n => { const el = item && [...item.querySelectorAll(`[data-field="${n}"]`)].find(x => x.closest(".list-item") === item); return el ? el.value : ""; };
      return { title: val(`dlcard${i}_title`), desc: val(`dlcard${i}_desc`), btn_label: val(`dlcard${i}_btn_label`), img: get("img") };
    });
    const buttons = cards.map((_, i) => ({ x: dlNum(val(`layout_btn${i}_x`), 0), y: dlNum(val(`layout_btn${i}_y`), 0), s: dlClamp(dlNum(val(`layout_btn${i}_s`), 100), 50, 150) }));
    grid.innerHTML = dlPreviewCardsHTML(cards, buttons);
  }
}
/* ---------- progresso (página DEV) ----------
   Categorias com itens, cada um com imagem e % digitável. A % da
   categoria é a média dos itens e o progresso geral é a média de
   todos — calculados no site (js/dev.js) e aqui só para a prévia.
   O padrão abaixo é igual à semente do banco e ao fallback do site;
   só aparece se a chave "progresso" ainda não existir. */
const PROGRESSO_DEFAULT = {
  eyebrow: "DEV",
  title: "Progresso do Desenvolvimento",
  subtitle: "Acompanhe a criação de Adventure of Liberty",
  text: "Abra categoria por categoria e acompanhe como o mundo de Adventure of Liberty está sendo construído: mapas, dungeons, história, classes e mobs. As barras sobem conforme cada parte do jogo avança — volte sempre para conferir o que mudou.",
  hero_image: "assets/hero-mundo.webp",
  show_overall: true,
  categories: [
    { name: "Mundo", items: [
      { title: "Red Forest", image: "", percent: 80, description: "O primeiro mapa do jogo, com suas árvores vermelhas gigantes." },
      { title: "Ninho da Aranha (Dungeon)", image: "", percent: 65, description: "Dungeon para 8 jogadores nas profundezas tomadas por teias." },
      { title: "Novos mapas", image: "", percent: 20, description: "Novas regiões do mundo em criação." },
    ]},
    { name: "História", items: [
      { title: "História principal", image: "", percent: 40, description: "A trama central de Adventure of Liberty." },
      { title: "Quests", image: "", percent: 35, description: "Missões e objetivos espalhados pelo mundo." },
    ]},
    { name: "Classes", items: [
      { title: "Guerreiro", image: "", percent: 85, description: "Tanque de linha de frente, armadura prateada e capa vermelha." },
      { title: "Mago", image: "", percent: 70, description: "Dano mágico de longo alcance com cajado de cristal." },
      { title: "Curandeiro", image: "", percent: 65, description: "Cura e suporte para manter o grupo de pé." },
      { title: "Assassino", image: "", percent: 75, description: "Ataques rápidos e precisos vindos das sombras." },
      { title: "Arcano", image: "", percent: 60, description: "Magia angelical em branco, azul e ouro." },
    ]},
    { name: "Mobs", items: [
      { title: "Red Fungo", image: "", percent: 90, description: "O primeiro mob do jogo, habitante da Red Forest." },
      { title: "Aranhas do Ninho", image: "", percent: 55, description: "As criaturas que guardam o Ninho da Aranha." },
      { title: "Bosses", image: "", percent: 30, description: "Chefões colossais das dungeons e do mundo." },
    ]},
  ],
};
const clampPercent = v => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0;
};
const progressoCatPercent = items =>
  !items || !items.length ? 0 : Math.round(items.reduce((sum, it) => sum + clampPercent(it.percent), 0) / items.length);
function percentField(value) {
  const p = clampPercent(value);
  return `<div class="admin-field"><label>Progresso (%)</label>
    <div class="percent-row">
      <input type="range" data-percent-range min="0" max="100" step="1" value="${p}" aria-label="Progresso em porcentagem">
      <input type="number" data-field="percent" min="0" max="100" step="1" value="${p}">
      <span class="percent-sign">%</span>
    </div>
    <div class="dev-admin-bar"><i style="width:${p}%"></i></div>
    <p class="hint">Digite a % ou arraste a barrinha. A % da categoria e o progresso geral são calculados sozinhos.</p></div>`;
}
function progressoItemHTML(it, i) {
  const p = clampPercent(it.percent);
  return `<div class="list-item menu-item dev-item" data-idx="${i}">
    <div class="list-item-head menu-item-head">
      <button type="button" class="icon-btn menu-toggle" data-act="menu-toggle" aria-expanded="false" title="Abrir/fechar">+</button>
      <strong data-dev-title>Item — ${esc(it.title || "sem título")}</strong>
      <span class="menu-item-preview dev-item-preview" data-dev-preview>${p}%</span>
      <span class="list-item-tools">
        <button type="button" class="icon-btn" data-act="item-up" title="Mover para cima">↑</button>
        <button type="button" class="icon-btn" data-act="item-down" title="Mover para baixo">↓</button>
        <button type="button" class="icon-btn danger" data-act="item-del" title="Excluir">✕</button>
      </span>
    </div>
    <div class="menu-item-body" hidden>
      ${field("Título", "title", it.title || "")}
      ${imageField("Imagem do card", "image", it.image || "")}
      ${percentField(it.percent)}
      ${field("Descrição (opcional)", "description", it.description || "", { type: "textarea", rows: 2, hint: "Texto curto ao lado da imagem, acima da barra. Dica: [palavra](https://...) vira link clicável." })}
    </div>
  </div>`;
}
function progressoCatHTML(cat, i) {
  const items = Array.isArray(cat.items) ? cat.items : [];
  return `<div class="list-item menu-item dev-cat" data-idx="${i}">
    <div class="list-item-head menu-item-head">
      <button type="button" class="icon-btn menu-toggle" data-act="menu-toggle" aria-expanded="false" title="Abrir/fechar">+</button>
      <strong data-dev-title>Categoria — ${esc(cat.name || "sem nome")}</strong>
      <span class="menu-item-preview dev-cat-preview" data-dev-preview>${progressoCatPercent(items)}%</span>
      <span class="list-item-tools">
        <button type="button" class="icon-btn" data-act="item-up" title="Mover para cima">↑</button>
        <button type="button" class="icon-btn" data-act="item-down" title="Mover para baixo">↓</button>
        <button type="button" class="icon-btn danger" data-act="item-del" title="Excluir">✕</button>
      </span>
    </div>
    <div class="menu-item-body" hidden>
      ${field("Nome da categoria", "name", cat.name || "", { hint: "Ex.: Mundo, História, Classes, Mobs. A % da categoria é a média dos itens e aparece sozinha no site." })}
      <div class="menu-children">
        <h4>Itens</h4>
        <div data-list="items">${items.map((it, j) => progressoItemHTML(it, j)).join("")}</div>
        <template class="dev-item-blank">${progressoItemHTML({}, items.length)}</template>
        <div class="admin-actions"><button class="btn btn-ghost btn-small" type="button" data-act="dev-item-add">+ Adicionar item</button></div>
      </div>
    </div>
  </div>`;
}
/* Texto livre da página DEV: mesmo markdown simples do site
   (js/dev.js devTextHTML) — manter os dois iguais. # Título,
   ## Subtítulo, ### Título menor, **negrito**, *itálico*,
   [palavra](https://...) link, "- item" lista, parágrafos por linha
   em branco. HTML cru é escapado; só a marcação vira HTML. */
const devInlineHTML = s => esc(s)
  .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a class="inline-link" href="$2" target="_blank" rel="noopener">$1</a>')
  .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
  .replace(/\*([^*]+)\*/g, "<em>$1</em>");
function devMarkdownHTML(text) {
  const lines = String(text ?? "").replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let para = [];
  let list = null;
  const flushPara = () => {
    if (para.length) out.push(`<p>${para.map(devInlineHTML).join("<br>")}</p>`);
    para = [];
  };
  const flushList = () => {
    if (list) out.push(`<ul>${list.map(item => `<li>${devInlineHTML(item)}</li>`).join("")}</ul>`);
    list = null;
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flushPara(); flushList(); continue; }
    const head = line.match(/^(#{1,3})\s+(.+)$/);
    if (head) {
      flushPara(); flushList();
      const level = head[1].length;
      out.push(`<h${level + 1} class="dev-text-h${level}">${devInlineHTML(head[2].trim())}</h${level + 1}>`);
      continue;
    }
    const item = line.match(/^[-•]\s+(.+)$/);
    if (item) {
      flushPara();
      if (!list) list = [];
      list.push(item[1].trim());
      continue;
    }
    flushList();
    para.push(line);
  }
  flushPara(); flushList();
  return out.join("");
}
/* Campo do texto livre com botões de formatação e prévia ao vivo.
   Continua sendo o campo "text" de sempre (collectForm/normalize
   inalterados) — só a edição e a exibição ganham a formatação. */
function progressoTextField(value, label = "Texto abaixo do subtítulo (livre, com títulos)", name = "text") {
  const btn = (act, label, title) =>
    `<button type="button" class="btn btn-ghost btn-small" data-act="${act}" title="${title}">${label}</button>`;
  return `<div class="admin-field"><label>${label}</label>
    <div class="fmt-toolbar">
      ${btn("fmt-h1", "Título", "Título — põe # no começo da linha")}
      ${btn("fmt-h2", "Subtítulo", "Subtítulo — põe ## no começo da linha")}
      ${btn("fmt-h3", "Título menor", "Título menor — põe ### no começo da linha")}
      ${btn("fmt-bold", "B", "Negrito — envolve o texto selecionado com **")}
      ${btn("fmt-italic", "I", "Itálico — envolve o texto selecionado com *")}
      ${btn("fmt-link", "Link", "Link — transforma o texto selecionado em [texto](https://...)")}
      ${btn("fmt-list", "Lista", "Lista — põe - no começo de cada linha selecionada")}
    </div>
    <textarea data-field="${name}" data-dev-text rows="8">${esc(value || "")}</textarea>
    <p class="hint">Texto livre: <b># Título</b>, <b>## Subtítulo</b>, <b>### Título menor</b>, <b>**negrito**</b>, <b>*itálico*</b>, <b>[palavra](https://...)</b> vira link clicável, <b>- item</b> vira lista e uma linha em branco separa parágrafos. Use os botões acima ou digite a marcação — a prévia abaixo mostra como fica no site.</p>
    <label class="dev-preview-label">Prévia</label>
    <div class="dev-text dev-text-preview" data-dev-text-preview>${devMarkdownHTML(value || "")}</div>
  </div>`;
}
function renderProgresso() {
  const saved = contentOf("progresso");
  const d = saved && Object.keys(saved).length ? saved : PROGRESSO_DEFAULT;
  const cats = Array.isArray(d.categories) ? d.categories : [];
  return sectionHead("Progresso", "A página DEV do site: o progresso de desenvolvimento do jogo, por categoria. O texto abaixo do subtítulo é livre (títulos, negrito, listas e links pelos botões de formatação). Clique no + de cada categoria para editar os itens, as imagens e a % de cada um. A % da categoria e o progresso geral são calculados automaticamente.", "progresso") +
    (state.contentReady ? "" : needSetup()) +
    adminPlus("Topo da página DEV", sectionFields(d, [["Eyebrow (texto pequeno)", "eyebrow"], ["Título", "title"], ["Subtítulo", "subtitle"]]) +
    progressoTextField(d.text || "") +
    imageField("Imagem de fundo do topo (hero)", "hero_image", d.hero_image || "") +
    checkField("Mostrar a barra de progresso geral", "show_overall", d.show_overall !== false), true) +
    adminPlus("Categorias e itens do progresso", `<div data-list="categories">${cats.map((c, i) => progressoCatHTML(c, i)).join("")}</div>
     <template class="list-blank" data-for="categories">${progressoCatHTML({}, cats.length)}</template>
     <div class="admin-actions"><button class="btn btn-ghost btn-small" type="button" data-act="item-add" data-add-list="categories">+ Adicionar categoria</button></div>`) +
    sectionFoot("progresso");
}
/* Normaliza o progresso coletado antes de salvar: % inteira entre 0 e
   100, item sem título fora, categoria sem nome e sem itens fora. */
function normalizeProgressoData(data) {
  data.eyebrow = String(data.eyebrow || "").trim();
  data.title = String(data.title || "").trim();
  data.subtitle = String(data.subtitle || "").trim();
  data.text = String(data.text || "").trim();
  data.hero_image = String(data.hero_image || "").trim();
  data.show_overall = data.show_overall === true;
  data.categories = (Array.isArray(data.categories) ? data.categories : [])
    .map(cat => ({
      name: String(cat.name || "").trim(),
      items: (Array.isArray(cat.items) ? cat.items : [])
        .map(it => ({
          title: String(it.title || "").trim(),
          image: String(it.image || "").trim(),
          percent: clampPercent(it.percent),
          description: String(it.description || "").trim(),
        }))
        .filter(it => it.title),
    }))
    .filter(cat => cat.name || cat.items.length)
    .map(cat => ({ ...cat, name: cat.name || "Categoria" }));
  return data;
}
/* Prévia ao vivo: nome e % no cabeçalho do item/categoria acompanham a
   edição (a % da categoria é a média dos itens dela). */
function updateProgressoPreview(item) {
  if (!item) return;
  const own = {};
  item.querySelectorAll("[data-field]").forEach(el => {
    if (el.closest(".list-item") !== item) return;
    own[el.dataset.field] = el.type === "checkbox" ? el.checked : el.value;
  });
  const isCat = item.classList.contains("dev-cat");
  const title = item.querySelector(":scope > .menu-item-head [data-dev-title]");
  if (title) title.textContent = `${isCat ? "Categoria" : "Item"} — ${(isCat ? own.name : own.title) || (isCat ? "sem nome" : "sem título")}`;
  const preview = item.querySelector(":scope > .menu-item-head [data-dev-preview]");
  if (preview) {
    if (isCat) {
      const percents = [...item.querySelectorAll('.dev-item [data-field="percent"]')].map(el => ({ percent: el.value }));
      preview.textContent = progressoCatPercent(percents) + "%";
    } else {
      preview.textContent = clampPercent(own.percent) + "%";
    }
  }
  /* A categoria mãe também atualiza a média dela. */
  const parentCat = item.parentElement && item.parentElement.closest(".dev-cat");
  if (parentCat && parentCat !== item) updateProgressoPreview(parentCat);
}
/* ---------- suporte (página /suporte: FAQ + ticket) ----------
   Tudo editável aqui: textos da página, FAQ por categoria, tipos de
   suporte com tópicos, questionário (campos configuráveis), textos do
   formulário e limites de mídia. O padrão abaixo é igual à semente do
   banco e ao fallback do site; só aparece se a chave "suporte" ainda
   não existir. O destino do ticket NUNCA fica aqui nem no site: é
   variável de ambiente da função /api/ticket. */
const SUPORTE_DEFAULT = {
  "eyebrow": "SUPORTE",
  "faq_categories": [
    {
      "name": "Ajuda com a conta",
      "questions": [
        {
          "a": "Na tela de login do jogo, use a opção de recuperar a senha e siga as instruções enviadas para o e-mail da conta. Confira também a caixa de spam/lixo eletrônico.\n\nSe o e-mail não chegar ou você não tiver mais acesso a ele, abra um ticket em **Ajuda com a conta → Recuperar conta** informando o nome no jogo e o e-mail cadastrado. Nunca envie a sua senha no ticket.",
          "q": "Esqueci minha senha. Como recupero o acesso?"
        },
        {
          "a": "Com a conta logada, abra as configurações do jogo e altere a senha ou o e-mail confirmando pelo e-mail atual.\n\nSe você perdeu o acesso ao e-mail antigo, abra um ticket em **Ajuda com a conta → Alterar e-mail** explicando a situação. A equipe pode pedir informações para confirmar que a conta é sua.",
          "q": "Como altero a senha ou o e-mail da conta?"
        },
        {
          "a": "Troque a senha imediatamente, se ainda conseguir entrar, e não compartilhe códigos de verificação com ninguém.\n\nDepois abra um ticket em **Ajuda com a conta → Conta hackeada/roubada** contando quando percebeu o problema e o que mudou (itens, gold, personagem). Quanto antes você avisar, maior a chance de recuperar tudo.",
          "q": "Acho que minha conta foi hackeada. O que faço?"
        },
        {
          "a": "Confira se o servidor está online (a bolinha de status fica no menu do site), se a sua internet está estável e se o jogo está atualizado na versão mais recente.\n\nSe aparecer uma mensagem de erro, tire uma foto/print dela e abra um ticket em **Ajuda com a conta → Não consigo entrar**, anexando a imagem.",
          "q": "Não consigo entrar no jogo. O que pode ser?"
        }
      ]
    },
    {
      "name": "Ajuda com jogo",
      "questions": [
        {
          "a": "Feche outros aplicativos, prefira Wi-Fi estável ou rede móvel forte e reinicie o jogo. Evite baixar arquivos grandes enquanto joga.\n\nSe continuar, anote o horário, o mapa onde estava e abra um ticket em **Ajuda com jogo → Lag ou desconexão** — isso ajuda a equipe a encontrar o problema no servidor.",
          "q": "O jogo está com lag ou desconectando. Como resolvo?"
        },
        {
          "a": "Tente sair e entrar de novo no personagem. Se ele continuar travado no mapa, não force fechamentos repetidos.\n\nAbra um ticket em **Ajuda com jogo → Bug ou erro no jogo** (ou **Personagem travado**) dizendo onde estava, o que estava fazendo e anexando foto ou vídeo do problema, se conseguir.",
          "q": "Encontrei um bug ou o personagem travou. E agora?"
        },
        {
          "a": "O download oficial fica na página **Download** deste site. Baixe somente daqui ou dos links oficiais do Discord — arquivos de outros lugares podem ser falsos e roubar sua conta.\n\nSe a instalação falhar, libere espaço no aparelho, reinicie e tente de novo. Persistindo, abra um ticket em **Ajuda com jogo → Download e instalação** com o modelo do aparelho.",
          "q": "Como baixo e instalo o jogo?"
        },
        {
          "a": "O AOL está em desenvolvimento e os requisitos podem mudar a cada atualização. Se o jogo fechar sozinho ou ficar muito lento, reduza a qualidade gráfica nas configurações e feche aplicativos em segundo plano.\n\nInforme o modelo do aparelho e a versão do sistema em um ticket de **Ajuda com jogo → Requisitos do aparelho** para a equipe avaliar.",
          "q": "Meu aparelho roda o AOL? Quais são os requisitos?"
        }
      ]
    },
    {
      "name": "Ajuda com itens/inventário",
      "questions": [
        {
          "a": "Primeiro confira se o item não está em outro personagem, no banco/cofre ou equipado. Veja também se ele não foi vendido ou descartado sem querer.\n\nSe realmente sumiu, abra um ticket em **Ajuda com itens/inventário → Item sumiu** com o nome do item, quando você o viu pela última vez e uma imagem, se tiver.",
          "q": "Um item sumiu do meu inventário. Dá para recuperar?"
        },
        {
          "a": "Confira compras recentes, reparos, taxas e trocas com outros jogadores — muitas vezes o gold foi gasto sem perceber.\n\nSe não reconhecer a movimentação, abra um ticket em **Ajuda com itens/inventário → Gold zerou ou sumiu** informando o valor aproximado e quando percebeu. Se desconfiar de invasão, troque a senha antes.",
          "q": "Meu gold zerou ou diminuiu sozinho. O que aconteceu?"
        },
        {
          "a": "Aguarde alguns minutos e reinicie o jogo: entregas podem atrasar. Confira o inventário, o correio do jogo e se o inventário não estava cheio.\n\nSe não chegar, abra um ticket em **Ajuda com itens/inventário → Compra não chegou** com a data, o item comprado e o comprovante (sem dados do cartão).",
          "q": "Fiz uma compra e o item não chegou. E agora?"
        },
        {
          "a": "Venda itens comuns, guarde o que é importante no banco/cofre e descarte o que não usa. Itens de missão e equipamentos raros devem ser guardados.\n\nSe algum item importante foi perdido por falta de espaço, abra um ticket em **Ajuda com itens/inventário → Inventário cheio** explicando o que aconteceu.",
          "q": "Meu inventário está cheio e não consigo pegar itens."
        }
      ]
    }
  ],
  "faq_intro": "Escolha uma categoria e clique na pergunta para ver a resposta.",
  "faq_title": "Perguntas frequentes",
  "fields": [
    {
      "help": "",
      "key": "nome",
      "label": "Seu nome",
      "max": 80,
      "options": "",
      "placeholder": "Como podemos te chamar?",
      "required": true,
      "type": "text"
    },
    {
      "help": "É para este e-mail que a equipe vai responder.",
      "key": "email",
      "label": "E-mail usado na conta",
      "max": 120,
      "options": "",
      "placeholder": "voce@email.com",
      "required": true,
      "type": "email"
    },
    {
      "help": "",
      "key": "nome_jogo",
      "label": "Nome no jogo",
      "max": 40,
      "options": "",
      "placeholder": "Nome do seu personagem",
      "required": true,
      "type": "text"
    },
    {
      "help": "Máximo de 50 caracteres.",
      "key": "titulo",
      "label": "Título do ticket",
      "max": 50,
      "options": "",
      "placeholder": "Resuma o problema em poucas palavras",
      "required": true,
      "type": "text"
    },
    {
      "help": "Máximo de 300 caracteres. Nunca envie sua senha.",
      "key": "descricao",
      "label": "Descreva o problema",
      "max": 300,
      "options": "",
      "placeholder": "Conte o que aconteceu, quando aconteceu e o que você já tentou.",
      "required": true,
      "type": "textarea"
    },
    {
      "help": "Ajuda a equipe a te encontrar mais rápido na comunidade.",
      "key": "discord",
      "label": "Nome de usuário do Discord (opcional, mas preferencial)",
      "max": 60,
      "options": "",
      "placeholder": "usuario#0000 ou @usuario",
      "required": false,
      "type": "text"
    },
    {
      "help": "",
      "key": "telefone",
      "label": "Telefone para contato (WhatsApp) (opcional)",
      "max": 25,
      "options": "",
      "placeholder": "(00) 90000-0000",
      "required": false,
      "type": "tel"
    }
  ],
  "form_texts": {
    "consent": "Autorizo o uso dos dados e mídias enviados apenas para atender este ticket, conforme a Política de Privacidade e a LGPD.",
    "error": "Não foi possível enviar o ticket agora. Confira os campos e tente de novo — seu preenchimento foi mantido.",
    "error_config": "O envio de tickets está temporariamente indisponível. Tente de novo mais tarde ou fale com a equipe no Discord oficial.",
    "media_add": "Adicionar mídias",
    "media_error": "Confira as mídias: até 5 arquivos, imagens comuns ou vídeo MP4, até 50 MB cada.",
    "media_help": "Até 5 arquivos: imagens (JPG, JPEG, PNG, GIF, WEBP ou BMP) e vídeos somente MP4, até 50 MB cada.",
    "media_label": "Mídias (opcional, mas ajuda)",
    "required_error": "Preencha os campos obrigatórios marcados com *.",
    "sending": "Enviando…",
    "submit": "Enviar ticket",
    "success": "Ticket enviado com sucesso! Guarde o seu protocolo:",
    "success_note": "A equipe vai responder no e-mail informado. Confira também a caixa de spam.",
    "topic_label": "Tópico",
    "topic_placeholder": "Escolha o tópico",
    "type_label": "Tipo de suporte",
    "type_placeholder": "Escolha o tipo de suporte"
  },
  "hero_image": "assets/hero-mundo.webp",
  "media": {
    "max_files": 5,
    "max_mb": 50
  },
  "subtitle": "Encontre a solução ou abra um ticket com a equipe do AOL",
  "text": "Antes de abrir um ticket, confira as respostas abaixo: a maioria dos problemas de conta, jogo e itens se resolve em poucos minutos. Se mesmo assim não resolver, abra um ticket no formulário desta página — a equipe responde direto no seu e-mail.\n\n**Importante:** a equipe do AOL **nunca** pede a sua senha, nem por ticket, nem pelo Discord. Não envie sua senha para ninguém.",
  "ticket_text": "Preencha o formulário abaixo com o máximo de detalhes. A equipe responde direto no e-mail informado — confira se ele está correto.\n\n- **Nunca envie sua senha.** A equipe não precisa dela para ajudar.\n- Fotos e vídeos do problema ajudam muito (até 5 mídias).\n- Guarde o número do protocolo que aparece ao enviar.",
  "ticket_title": "Não resolveu? Abra um ticket",
  "title": "Central de Suporte",
  "types": [
    {
      "description": "Recuperar conta, alterar senha, alterar e-mail e acesso.",
      "name": "Ajuda com a conta",
      "topics": [
        {
          "name": "Recuperar conta"
        },
        {
          "name": "Alterar senha"
        },
        {
          "name": "Alterar e-mail"
        },
        {
          "name": "Conta hackeada/roubada"
        },
        {
          "name": "Não consigo entrar"
        },
        {
          "name": "Outro assunto de conta"
        }
      ]
    },
    {
      "description": "Bugs, lag, download, instalação e funcionamento do jogo.",
      "name": "Ajuda com jogo",
      "topics": [
        {
          "name": "Lag ou desconexão"
        },
        {
          "name": "Bug ou erro no jogo"
        },
        {
          "name": "Download e instalação"
        },
        {
          "name": "Requisitos do aparelho"
        },
        {
          "name": "Personagem travado"
        },
        {
          "name": "Outro assunto do jogo"
        }
      ]
    },
    {
      "description": "Itens sumidos, gold, compras e inventário.",
      "name": "Ajuda com itens/inventário",
      "topics": [
        {
          "name": "Item sumiu"
        },
        {
          "name": "Gold zerou ou sumiu"
        },
        {
          "name": "Compra não chegou"
        },
        {
          "name": "Inventário cheio"
        },
        {
          "name": "Item trocado/vendido sem querer"
        },
        {
          "name": "Outro assunto de itens"
        }
      ]
    }
  ]
};
function supItemHead(title) {
  return `<div class="list-item-head menu-item-head">
      <button type="button" class="icon-btn menu-toggle" data-act="menu-toggle" aria-expanded="false" title="Abrir/fechar">+</button>
      <strong>${esc(title)}</strong>
      <span class="list-item-tools">
        <button type="button" class="icon-btn" data-act="item-up" title="Mover para cima">↑</button>
        <button type="button" class="icon-btn" data-act="item-down" title="Mover para baixo">↓</button>
        <button type="button" class="icon-btn danger" data-act="item-del" title="Excluir">✕</button>
      </span>
    </div>`;
}
function supQuestionHTML(item, i) {
  return `<div class="list-item menu-item" data-idx="${i}">
    ${supItemHead(`Pergunta — ${item.q || "sem pergunta"}`)}
    <div class="menu-item-body" hidden>
      ${field("Pergunta", "q", item.q || "")}
      ${field("Resposta (aceita **negrito**, *itálico*, [link](https://...), - lista e ## título)", "a", item.a || "", { type: "textarea", rows: 5 })}
    </div>
  </div>`;
}
function supFaqCatHTML(cat, i) {
  const questions = Array.isArray(cat.questions) ? cat.questions : [];
  return `<div class="list-item menu-item sup-faq-cat" data-idx="${i}">
    ${supItemHead(`Categoria do FAQ — ${cat.name || "sem nome"}`)}
    <div class="menu-item-body" hidden>
      ${field("Nome da categoria", "name", cat.name || "")}
      <div class="menu-children">
        <h4>Perguntas</h4>
        <div data-list="questions">${questions.map((q, j) => supQuestionHTML(q, j)).join("")}</div>
        <template class="sup-child-blank">${supQuestionHTML({}, questions.length)}</template>
        <div class="admin-actions"><button class="btn btn-ghost btn-small" type="button" data-act="sup-child-add" data-add-list="questions">+ Adicionar pergunta</button></div>
      </div>
    </div>
  </div>`;
}
function supTopicHTML(topic, i) {
  return `<div class="list-item menu-item" data-idx="${i}">
    ${supItemHead(`Tópico — ${topic.name || "sem nome"}`)}
    <div class="menu-item-body" hidden>
      ${field("Nome do tópico", "name", topic.name || "")}
    </div>
  </div>`;
}
function supTypeHTML(type, i) {
  const topics = Array.isArray(type.topics) ? type.topics : [];
  return `<div class="list-item menu-item sup-type" data-idx="${i}">
    ${supItemHead(`Tipo — ${type.name || "sem nome"}`)}
    <div class="menu-item-body" hidden>
      ${field("Nome do tipo de suporte", "name", type.name || "")}
      ${field("Descrição curta (aparece ao escolher o tipo)", "description", type.description || "", { type: "textarea", rows: 2 })}
      <div class="menu-children">
        <h4>Tópicos deste tipo</h4>
        <div data-list="topics">${topics.map((t, j) => supTopicHTML(t, j)).join("")}</div>
        <template class="sup-child-blank">${supTopicHTML({}, topics.length)}</template>
        <div class="admin-actions"><button class="btn btn-ghost btn-small" type="button" data-act="sup-child-add" data-add-list="topics">+ Adicionar tópico</button></div>
      </div>
    </div>
  </div>`;
}
function supFieldHTML(f, i) {
  return `<div class="list-item menu-item" data-idx="${i}">
    ${supItemHead(`Campo — ${f.label || f.key || "sem rótulo"}`)}
    <div class="menu-item-body" hidden>
      ${field("Chave do campo (identificador, sem espaços)", "key", f.key || "", { hint: "Ex.: nome, email, nome_jogo, titulo, descricao. Não mude a chave de campos já usados sem necessidade." })}
      ${field("Rótulo (texto que a pessoa vê)", "label", f.label || "")}
      ${field("Tipo do campo", "type", f.type || "text", { type: "select", options: [
        { value: "text", label: "Texto curto" }, { value: "email", label: "E-mail" },
        { value: "tel", label: "Telefone" }, { value: "textarea", label: "Texto longo" },
        { value: "select", label: "Lista de opções" },
      ] })}
      ${checkField("Campo obrigatório", "required", f.required === true)}
      ${field("Máximo de caracteres (0 = sem limite)", "max", f.max ?? 0, { type: "number" })}
      ${field("Placeholder (texto de exemplo dentro do campo)", "placeholder", f.placeholder || "")}
      ${field("Ajuda (texto pequeno abaixo do campo)", "help", f.help || "")}
      ${field("Opções da lista (só para tipo Lista, uma por linha)", "options", f.options || "", { type: "textarea", rows: 3 })}
    </div>
  </div>`;
}
function renderSuporte() {
  const saved = contentOf("suporte");
  const d = saved && Object.keys(saved).length ? saved : SUPORTE_DEFAULT;
  const ft = d.form_texts || {};
  const media = d.media || {};
  const faqCats = Array.isArray(d.faq_categories) ? d.faq_categories : [];
  const types = Array.isArray(d.types) ? d.types : [];
  const fields = Array.isArray(d.fields) ? d.fields : [];
  return sectionHead("Suporte", "A página /suporte do site: FAQ por categoria e abertura de ticket por e-mail. Edite textos, perguntas, tipos, tópicos, questionário, textos do formulário e limites de mídia — salvar publica em tempo real. O e-mail que recebe os tickets fica só nas variáveis de ambiente da Vercel, nunca aparece no site.", "suporte") +
    (state.contentReady ? "" : needSetup()) +
    adminPlus("Topo da página", sectionFields(d, [["Eyebrow (texto pequeno)", "eyebrow"], ["Título", "title"], ["Subtítulo", "subtitle"]]) +
    progressoTextField(d.text || "", "Texto abaixo do subtítulo (livre, com títulos)", "text") +
    imageField("Imagem de fundo do topo (hero)", "hero_image", d.hero_image || ""), true) +
    adminPlus("FAQ — categorias e perguntas", sectionFields(d, [["Título do FAQ", "faq_title"], ["Introdução do FAQ", "faq_intro", { type: "textarea", rows: 2 }]]) +
    `<div data-list="faq_categories">${faqCats.map((c, i) => supFaqCatHTML(c, i)).join("")}</div>
     <template class="list-blank" data-for="faq_categories">${supFaqCatHTML({}, faqCats.length)}</template>
     <div class="admin-actions"><button class="btn btn-ghost btn-small" type="button" data-act="item-add" data-add-list="faq_categories">+ Adicionar categoria do FAQ</button></div>`) +
    adminPlus("Ticket — tipos, tópicos e questionário", sectionFields(d, [["Título do ticket", "ticket_title"]]) +
    progressoTextField(d.ticket_text || "", "Texto antes do formulário (livre, com títulos)", "ticket_text") +
    `<h4>Tipos de suporte e tópicos</h4>
     <div data-list="types">${types.map((t, i) => supTypeHTML(t, i)).join("")}</div>
     <template class="list-blank" data-for="types">${supTypeHTML({}, types.length)}</template>
     <div class="admin-actions"><button class="btn btn-ghost btn-small" type="button" data-act="item-add" data-add-list="types">+ Adicionar tipo de suporte</button></div>` +
    `<h4 style="margin-top:18px">Questionário (campos do formulário)</h4>
     <div data-list="fields">${fields.map((f, i) => supFieldHTML(f, i)).join("")}</div>
     <template class="list-blank" data-for="fields">${supFieldHTML({}, fields.length)}</template>
     <div class="admin-actions"><button class="btn btn-ghost btn-small" type="button" data-act="item-add" data-add-list="fields">+ Adicionar campo</button></div>`) +
    adminPlus("Textos do formulário", field("Rótulo do tipo de suporte", "form_type_label", ft.type_label || "") +
    field("Placeholder do tipo", "form_type_placeholder", ft.type_placeholder || "") +
    field("Rótulo do tópico", "form_topic_label", ft.topic_label || "") +
    field("Placeholder do tópico", "form_topic_placeholder", ft.topic_placeholder || "") +
    field("Rótulo das mídias", "form_media_label", ft.media_label || "") +
    field("Ajuda das mídias", "form_media_help", ft.media_help || "", { type: "textarea", rows: 2 }) +
    field("Botão de adicionar mídias", "form_media_add", ft.media_add || "") +
    field("Texto do consentimento (LGPD)", "form_consent", ft.consent || "", { type: "textarea", rows: 2 }) +
    field("Botão de enviar", "form_submit", ft.submit || "") +
    field("Texto enquanto envia", "form_sending", ft.sending || "") +
    field("Mensagem de sucesso (antes do protocolo)", "form_success", ft.success || "", { type: "textarea", rows: 2 }) +
    field("Nota após o sucesso", "form_success_note", ft.success_note || "", { type: "textarea", rows: 2 }) +
    field("Mensagem de erro genérica", "form_error", ft.error || "", { type: "textarea", rows: 2 }) +
    field("Mensagem quando o envio está indisponível", "form_error_config", ft.error_config || "", { type: "textarea", rows: 2 }) +
    field("Mensagem de campos obrigatórios", "form_required_error", ft.required_error || "") +
    field("Mensagem de erro de mídia", "form_media_error", ft.media_error || "", { type: "textarea", rows: 2 })) +
    adminPlus("Limites de mídia", field("Máximo de arquivos por ticket", "media_max_files", media.max_files ?? 5, { type: "number", hint: "Imagens JPG, JPEG, PNG, GIF, WEBP ou BMP e vídeos somente MP4." }) +
    field("Tamanho máximo por arquivo (MB)", "media_max_mb", media.max_mb ?? 50, { type: "number", hint: "Até 50 MB por arquivo." })) +
    adminPlus("Estilo da seção", sectionStyleEditor("suporte", d)) +
    sectionFoot("suporte");
}
/* Normaliza o suporte coletado antes de salvar: textos aparados, itens
   vazios fora, chaves de campo únicas e seguras, limites de mídia
   dentro do permitido. Preserva section_style. */
function normalizeSuporteData(data) {
  const str = v => String(v ?? "").trim();
  const out = {};
  ["eyebrow", "title", "subtitle", "text", "hero_image", "faq_title", "faq_intro", "ticket_title", "ticket_text"]
    .forEach(k => { out[k] = str(data[k]); });
  out.faq_categories = (Array.isArray(data.faq_categories) ? data.faq_categories : [])
    .map(cat => ({
      name: str(cat.name),
      questions: (Array.isArray(cat.questions) ? cat.questions : [])
        .map(q => ({ q: str(q.q), a: str(q.a) }))
        .filter(q => q.q),
    }))
    .filter(cat => cat.name || cat.questions.length)
    .map(cat => ({ ...cat, name: cat.name || "Categoria" }));
  out.types = (Array.isArray(data.types) ? data.types : [])
    .map(type => ({
      name: str(type.name),
      description: str(type.description),
      topics: (Array.isArray(type.topics) ? type.topics : [])
        .map(t => ({ name: str(t.name) }))
        .filter(t => t.name),
    }))
    .filter(type => type.name);
  const seenKeys = new Set();
  out.fields = (Array.isArray(data.fields) ? data.fields : [])
    .map(f => {
      let key = str(f.key).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
      if (!key) key = slugify(f.label || "campo").replace(/-/g, "_");
      let unique = key;
      let n = 2;
      while (seenKeys.has(unique)) unique = `${key}_${n++}`;
      seenKeys.add(unique);
      return {
        key: unique,
        label: str(f.label) || unique,
        type: ["text", "email", "tel", "textarea", "select"].includes(f.type) ? f.type : "text",
        required: f.required === true,
        max: Math.max(0, Math.round(Number(f.max)) || 0),
        placeholder: str(f.placeholder),
        help: str(f.help),
        options: str(f.options),
      };
    })
    .filter(f => f.label);
  out.form_texts = {};
  ["type_label", "type_placeholder", "topic_label", "topic_placeholder", "media_label", "media_help",
   "media_add", "consent", "submit", "sending", "success", "success_note", "error", "error_config",
   "required_error", "media_error"].forEach(k => { out.form_texts[k] = str(data["form_" + k]); });
  out.media = {
    max_files: Math.min(10, Math.max(0, Math.round(Number(data.media_max_files)) || 5)),
    max_mb: Math.min(50, Math.max(1, Number(data.media_max_mb) || 50)),
  };
  if (data.section_style) out.section_style = data.section_style;
  return out;
}
/* Aba Conta: edita só os textos visíveis da seção Conta da página
   inicial (site_content, chave "conta"). O destino é fixo (/conta) e
   os textos internos da página /conta não são editados aqui — ela é
   ligada ao servidor do jogo e não deve ser alterada por este painel. */
const CONTA_TEXT_DEFAULTS = {
  eyebrow: "Sua jornada começa aqui", heading: "Crie sua conta",
  intro: "Crie sua conta de Adventure of Liberty e entre no reino com o seu nome de herói. A mesma conta vale no site e no jogo — e, se esquecer a senha, você recupera pelo e-mail em poucos instantes.",
  button_label: "Criar conta", recover_label: "Recuperar senha", manage_label: "Gerenciar Conta",
  note: "Já tem conta e esqueceu a senha? Recupere na página da conta.",
};
const CONTA_PAGINA_DEFAULTS = {
  hero_image: "", section_color: "",
  welcome_title: "Bem-vindo a Liberty, aventureiro!",
  welcome_text: "Crie sua conta para entrar no mundo de Adventure of Liberty com o seu nome de herói. É a mesma conta no site e no jogo, então preencha tudo com atenção — principalmente o seu e-mail, é por ele que você recupera a senha se esquecer.\n\nGuarde sua senha em segredo e nunca compartilhe com ninguém: a equipe do AOL nunca pede a sua senha, nem no jogo, nem no Discord, nem por e-mail.",
  help_label: "Precisa de ajuda específica?",
};
function renderConta() {
  const saved = contentOf("conta");
  const d = { ...CONTA_TEXT_DEFAULTS, ...saved };
  const pg = { ...CONTA_PAGINA_DEFAULTS, ...((saved && saved.pagina) || {}) };
  const gr = { title: "Gerenciar Conta", intro: "Veja seu personagem, suas moedas, amigos e inventário — e cuide da segurança da sua conta.", ...((saved && saved.gerenciar) || {}) };
  return sectionHead("Conta", "Textos da seção Conta da página inicial, que leva o jogador para a página de criar conta e recuperar a senha (/conta). Só os textos visíveis são editáveis aqui: o botão sempre aponta para /conta e nada da ligação com o servidor do jogo é alterado. Campo apagado some da página inicial.", "conta") +
    (state.contentReady ? "" : needSetup()) +
    adminPlus("Textos da seção Conta", sectionFields(d, [
      ["Eyebrow (texto pequeno)", "eyebrow"], ["Título", "heading"],
      ["Descrição", "intro", { type: "textarea", rows: 3 }],
      ["Texto do botão (leva para /conta)", "button_label"],
      ["Texto do link de recuperar senha (leva para /conta#senha)", "recover_label"],
      ["Texto do card/botão Gerenciar Conta (leva para /gerenciar-conta; apagar esconde o card)", "manage_label"],
      ["Nota abaixo do botão", "note", { type: "textarea", rows: 2 }],
    ]), true) +
    adminPlus("Página Conta (/conta) — hero, cor e boas-vindas",
      imageField("Imagem da hero da página Conta (vazio = arte padrão SUA CONTA)", "pagina_hero_image", pg.hero_image) +
      colorFieldHTML("Cor da seção do formulário (vazio = padrão escuro)", "pagina_section_color", pg.section_color, "#0d0a06", "#0d0a06 (padrão)") +
      sectionFields({ pagina_welcome_title: pg.welcome_title, pagina_welcome_text: pg.welcome_text, pagina_help_label: pg.help_label }, [
        ["Título de boas-vindas", "pagina_welcome_title"],
        ["Texto de boas-vindas (linha em branco separa parágrafos)", "pagina_welcome_text", { type: "textarea", rows: 5 }],
        ["Texto do botão de ajuda (leva para /suporte)", "pagina_help_label"],
      ]) + '<p class="hint">Só o visual da página: formulário, criação de conta e ligação com o servidor do jogo não mudam por aqui. Para ver como o jogador vê: <a href="/conta" target="_blank" rel="noopener">abrir /conta</a>.</p>', true) +
    adminPlus("Página Gerenciar Conta (/gerenciar-conta) — textos",
      sectionFields({ gerenciar_title: gr.title, gerenciar_intro: gr.intro }, [
        ["Título da página", "gerenciar_title"],
        ["Texto de introdução", "gerenciar_intro", { type: "textarea", rows: 3 }],
      ]) + '<p class="hint">Só textos visíveis: login e dados do jogador vêm do servidor do jogo e não mudam por aqui. <a href="/gerenciar-conta" target="_blank" rel="noopener">abrir /gerenciar-conta</a>.</p>', true) +
    sectionFoot("conta");
}
function renderFaq() {
  const d = contentOf("faq");
  return sectionHead("FAQ", "As perguntas e respostas do site.", "faq") +
    (state.contentReady ? "" : needSetup()) +
    adminPlus("Textos da seção", sectionFields(d, [["Eyebrow (texto pequeno)", "eyebrow"], ["Título", "heading"], ["Introdução", "intro", { type: "textarea", rows: 2 }]]), true) +
    adminPlus("Perguntas e respostas", itemsList("items", d.items || [], (f, i) => listItemHTML(`Pergunta — ${esc(f.q || "sem pergunta")}`,
      field("Pergunta", "q", f.q || "") +
      field("Resposta", "a", f.a || "", { type: "textarea", rows: 3 }), i))) +
    sectionFoot("faq");
}
/* Seções do site que podem virar item de menu: escolher aqui preenche o
   link automaticamente (âncora da seção). */
const MENU_SECTION_OPTIONS = [
  { value: "", label: "— escolher uma seção —" },
  { value: "/", label: "Início" },
  { value: "/novidades", label: "Novidades" },
  { value: "/eventos", label: "Eventos" },
  { value: "/youtubers", label: "Youtubers" },
  { value: "/apoiadores", label: "Apoiadores" },
  { value: "/equipe", label: "Equipe" },
  { value: "/classes", label: "Classes" },
  { value: "/mapas", label: "Mapas" },
  { value: "/dungeons", label: "Dungeons" },
  { value: "/download", label: "Download" },
  { value: "/dev", label: "DEV (progresso)" },
  { value: "/conta", label: "Conta" },
  { value: "/suporte", label: "Suporte" },
  { value: "/faq", label: "FAQ" },
  { value: "https://wiki.adventureofliberty.com", label: "Wiki (site externo)" },
];
/* ---------- estilo individual dos itens do menu ----------
   Cada item/subitem pode ter bold, font, color, hover_color e bg_color
   próprios (igual ao menu da Wiki). Campo ausente/vazio = visual atual
   do menu; nada é gravado no banco para o padrão. A fonte é guardada
   como token e traduzida para a família CSS aqui (prévia) e no
   js/main.js (site público) — manter os dois mapas iguais. */
const MENU_FONT_OPTIONS = [
  { value: "", label: "Padrão do menu" },
  { value: "cinzel", label: "Cinzel" },
  { value: "cinzel-decorative", label: "Cinzel Decorative" },
  { value: "body", label: "Fonte de texto" },
];
const MENU_FONT_CSS = {
  "cinzel": '"Cinzel",Georgia,serif',
  "cinzel-decorative": '"Cinzel Decorative","Cinzel",Georgia,serif',
  "body": 'system-ui,-apple-system,"Segoe UI",Arial,sans-serif',
};
const menuColorOk = v => /^(?:#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})|[a-z]+|rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*(?:,\s*[\d.]+\s*)?\))$/i.test(String(v || "").trim());
function menuPreviewStyle(it) {
  const parts = [];
  if (it.bold) parts.push("font-weight:900");
  if (MENU_FONT_CSS[it.font]) parts.push(`font-family:${MENU_FONT_CSS[it.font]}`);
  if (menuColorOk(it.color)) parts.push(`color:${String(it.color).trim()}`);
  if (menuColorOk(it.bg_color)) parts.push(`background-color:${String(it.bg_color).trim()}`);
  return parts.join(";");
}
function menuColorField(label, name, value, pickerDefault) {
  return `<div class="admin-field"><label>${label}</label>
    <div class="color-row">${colorSwatchHTML(name, value, pickerDefault, label)}<input type="text" data-field="${name}" value="${escAttr(value || "")}" placeholder="Padrão"><button type="button" class="btn btn-ghost btn-small" data-act="clear-color" title="Voltar à cor padrão do menu">Padrão</button></div></div>`;
}
function menuStyleFields(it) {
  return `<div class="menu-style-fields">
    <div class="admin-row">${field("Fonte", "font", it.font || "", { type: "select", options: MENU_FONT_OPTIONS })}<div class="admin-field"><label>Negrito</label>${checkField("Texto em negrito", "bold", !!it.bold)}</div></div>
    <div class="admin-row">${menuColorField("Cor do texto", "color", it.color, "#f4ead2")}${menuColorField("Cor ao passar o mouse", "hover_color", it.hover_color, "#f0c75e")}</div>
    <div class="admin-row">${menuColorField("Cor de fundo", "bg_color", it.bg_color, "#171210")}</div>
    <p class="hint">Estilo só deste item, como no menu da Wiki. Campo vazio (ou botão “Padrão”) = visual atual do menu. A prévia ao lado do nome mostra como fica.</p>
  </div>`;
}
/* Um item (ou subitem) do menu dentro de um "+" expansível: fechado mostra
   o nome e a prévia com o estilo; aberto, os campos de link e de estilo.
   Subitens são itens de verdade (lista aninhada div[data-list="children"]),
   cada um no seu "+", com as mesmas opções do pai. */
function menuItemHTML(m, i, depth) {
  const isChild = depth > 0;
  const secVal = MENU_SECTION_OPTIONS.some(o => o.value && o.value === (m.href || "")) ? m.href : "";
  const childrenHTML = depth >= 2 ? "" : `
      <div class="menu-children">
        <h4>Subitens</h4>
        <div data-list="children">${(m.children || []).map((c, j) => menuItemHTML(c, j, depth + 1)).join("")}</div>
        <template class="menu-child-blank">${menuItemHTML({}, (m.children || []).length, depth + 1)}</template>
        <div class="admin-actions"><button class="btn btn-ghost btn-small" type="button" data-act="menu-child-add">+ Adicionar ${depth ? "sub-subitem" : "subitem"}</button></div>
      </div>`;
  return `<div class="list-item menu-item${isChild ? " menu-child" : ""}" data-idx="${i}">
    <div class="list-item-head menu-item-head">
      <button type="button" class="icon-btn menu-toggle" data-act="menu-toggle" aria-expanded="false" title="Abrir/fechar">+</button>
      <strong data-menu-title>${depth >= 2 ? "Sub-subitem" : isChild ? "Subitem" : "Item"} — ${esc(m.label || "sem rótulo")}</strong>
      <span class="menu-item-preview" data-menu-preview style="${escAttr(menuPreviewStyle(m))}">${esc(m.label || "Item")}</span>
      <span class="list-item-tools">
        <button type="button" class="icon-btn" data-act="item-up" title="Mover para cima">↑</button>
        <button type="button" class="icon-btn" data-act="item-down" title="Mover para baixo">↓</button>
        <button type="button" class="icon-btn danger" data-act="item-del" title="Excluir">✕</button>
      </span>
    </div>
    <div class="menu-item-body" hidden>
      <div class="admin-row">${field("Rótulo", "label", m.label || "")}${field("Seção (âncora)", "section_select", secVal, { type: "select", options: MENU_SECTION_OPTIONS, hint: "Escolhe a seção e preenche o link — ou deixe em branco e digite um link próprio abaixo." })}</div>
      ${field("Link (href)", "href", m.href || "", { hint: "Ex.: /novidades, /download ou uma URL completa." })}
      ${field("Abrir em", "target", m.target || "", { type: "select", options: [{ value: "", label: "Mesma aba" }, { value: "_blank", label: "Nova aba" }] })}
      ${menuStyleFields(m)}${childrenHTML}
    </div>
  </div>`;
}
/* Normaliza o menu coletado antes de salvar: só grava o que difere do
   padrão (sem bold/font/cores vazios), descarta o section_select e
   subitens sem rótulo. Item sem estilo volta exatamente como era. */
function normalizeMenuData(data) {
  const cleanItem = it => {
    const out = { label: String(it.label || "").trim(), href: String(it.href || "").trim() };
    if (it.target) out.target = it.target;
    if (it.bold) out.bold = true;
    if (MENU_FONT_CSS[it.font]) out.font = it.font;
    ["color", "hover_color", "bg_color"].forEach(k => {
      const v = String(it[k] || "").trim();
      if (menuColorOk(v)) out[k] = v;
    });
    return out;
  };
  const cleanTree = (items, depth) => (items || []).map(it => ({
    ...cleanItem(it),
    children: depth >= 2 ? [] : cleanTree(it.children, depth + 1).filter(c => c.label),
  }));
  data.items = cleanTree(data.items, 0);
  return data;
}
/* Prévia ao vivo do item/subitem do menu: lê só os campos dele mesmo
   (não os dos subitens) e atualiza o nome e a prévia no cabeçalho. */
function updateMenuPreview(item) {
  if (!item) return;
  const own = {};
  item.querySelectorAll("[data-field]").forEach(el => {
    if (el.closest(".list-item") !== item) return;
    own[el.dataset.field] = el.type === "checkbox" ? el.checked : el.value;
  });
  const title = item.querySelector(":scope > .menu-item-head [data-menu-title]");
  if (title) title.textContent = `${item.classList.contains("menu-child") ? "Subitem" : "Item"} — ${own.label || "sem rótulo"}`;
  const preview = item.querySelector(":scope > .menu-item-head [data-menu-preview]");
  if (preview) {
    preview.textContent = own.label || "Item";
    preview.setAttribute("style", menuPreviewStyle(own));
  }
}
function renderMenu() {
  const d = contentOf("menu");
  const l = contentOf("links");
  return sectionHead("Menu e Links", "Os itens do menu do site (incluindo o grupo “O jogo”) e os links principais. Clique no + de cada item para editar o link, os subitens e o estilo dele (negrito, fonte e cores, como no menu da Wiki). Para incluir um item, use “+ Adicionar item” no fim da lista; para remover, o ✕ do item e depois “Salvar e publicar”.", "menu") +
    (state.contentReady ? "" : needSetup()) +
    adminPlus("Itens do menu", itemsList("items", d.items || [], (m, i) => menuItemHTML(m, i, 0)), true) +
    sectionFoot("menu") +
    `<div class="admin-card" data-section="links"><h2>Links principais</h2><p>Usados nos botões do site e no rodapé.</p>` +
    adminPlus("Links principais", field("Convite do Discord", "discord", l.discord || "") +
    field("Wiki (URL)", "wiki", l.wiki || "") +
    field("YouTube (URL do canal oficial)", "youtube", l.youtube || "") +
    field("Instagram (URL oficial)", "instagram", l.instagram || ""), true) +
    `<div class="admin-actions"><button class="btn btn-gold" type="button" data-act="save-section" data-key="links">Salvar e publicar</button></div></div>`;
}
function renderFooter() {
  const f = contentOf("footer");
  const legal = contentOf("legal");
  const cookies = contentOf("cookies");
  const legalCard = (key, doc) =>
    `<div class="admin-card" data-section="legal-${key}"><h2>${esc(doc.title || key)}</h2><p>Texto do pop-up legal. Use HTML simples (&lt;h4&gt;, &lt;p&gt;).</p>` +
    adminPlus("Texto legal", field("Título", "title", doc.title || "") +
    field("Conteúdo", "body", doc.body || "", { type: "textarea", rows: 8 })) +
    `<div class="admin-actions"><button class="btn btn-gold" type="button" data-act="save-legal" data-key="${key}">Salvar e publicar</button></div></div>`;
  return `<div class="admin-card" data-section="footer"><h2>Rodapé</h2><p>Textos do rodapé do site.</p>` +
    (state.contentReady ? "" : needSetup()) +
    adminPlus("Textos do rodapé", field("Sobre (coluna 1)", "about", f.about || "", { type: "textarea", rows: 3 }) +
    field("Texto do Discord", "tagline", f.tagline || "", { type: "textarea", rows: 2 }) +
    field("Nota", "note", f.note || "", { type: "textarea", rows: 2 }) +
    field("Contato oficial / privacidade / direitos autorais", "contact", f.contact || "", { type: "textarea", rows: 2 }) +
    field("Copyright", "copyright", f.copyright || ""), true) +
    `<div class="admin-actions"><button class="btn btn-gold" type="button" data-act="save-section" data-key="footer">Salvar e publicar</button></div></div>` +
    legalCard("termos", legal.termos || { title: "Termos de Serviço" }) +
    legalCard("privacidade", legal.privacidade || { title: "Política de Privacidade" }) +
    legalCard("conduta", legal.conduta || { title: "Código de Conduta" }) +
    legalCard("banimentos", legal.banimentos || { title: "Política de Banimentos" }) +
    legalCard("compras", legal.compras || { title: "Compras e Reembolsos" }) +
    legalCard("conteudo", legal.conteudo || { title: "Conteúdo dos Jogadores" }) +
    legalCard("cookies", legal.cookies || { title: "Política de Cookies" }) +
    legalCard("lgpd", legal.lgpd || { title: "LGPD — Seus Direitos" }) +
    `<div class="admin-card" data-section="cookies"><h2>Banner de cookies</h2><p>Textos do banner de consentimento (LGPD).</p>` +
    adminPlus("Textos do banner de cookies", field("Título", "title", cookies.title || "") +
    field("Texto", "text", cookies.text || "", { type: "textarea", rows: 4 })) +
    `<div class="admin-actions"><button class="btn btn-gold" type="button" data-act="save-section" data-key="cookies">Salvar e publicar</button></div></div>`;
}

/* ---------- novidades (editor com prévia ao vivo) ---------- */
function parseNewsBlocks(content) {
  const text = String(content || "");
  try {
    const parsed = JSON.parse(text);
    if (parsed && Array.isArray(parsed.blocks) && parsed.blocks.length) return parsed.blocks;
  } catch (e) { /* texto simples */ }
  return text.split("\n").filter(p => p.trim()).map(p => ({ type: "text", content: p }));
}
/* Links compartilhados e código embed nos blocos de vídeo/gif: aceita o link
   de compartilhamento (YouTube, Vimeo, Drive, Giphy) ou o <iframe> colado,
   e normaliza para o formato que o site exibe. */
function extractIframeSrc(raw) {
  const m = String(raw || "").match(/<iframe[^>]*\ssrc=["']([^"']+)["']/i);
  return m ? m[1] : null;
}
function youtubeIdA(url) {
  const src = extractIframeSrc(url) || String(url || "");
  const m = src.match(/(?:youtube\.com\/(?:watch\?[^#]*?v=|embed\/|shorts\/|live\/)|music\.youtube\.com\/watch\?[^#]*?v=|youtu\.be\/)([\w-]{6,})/)
    || src.match(/youtube\.com\/attribution_link\?[^#]*?v%3D([\w-]{6,})/);
  return m ? m[1] : null;
}
function vimeoIdA(url) {
  const src = extractIframeSrc(url) || String(url || "");
  const m = src.match(/vimeo\.com\/(?:video\/|channels\/[^\/]+\/|groups\/[^\/]+\/videos\/)?(\d{6,})/);
  return m ? m[1] : null;
}
function drivePreviewUrlA(url) {
  const m = String(url || "").match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  return m ? `https://drive.google.com/file/d/${m[1]}/preview` : null;
}
function gifUrl(url) {
  const u = String(url || "").trim();
  const m = u.match(/giphy\.com\/gifs\/(?:[^\/?#]*-)?([a-zA-Z0-9]+)\/?(?:[?#]|$)/);
  if (m) return `https://media.giphy.com/media/${m[1]}/giphy.gif`;
  return u;
}
function videoPreviewHTML(raw) {
  const c = String(raw || "").trim();
  if (!c) return "";
  if (mediaKindForUrl(c) === "audio") return `<audio src="${escAttr(assetUrl(normalizeMediaUrl(c)))}" controls></audio>`;
  const yt = youtubeIdA(c);
  if (yt) return `<iframe src="https://www.youtube.com/embed/${yt}" frameborder="0" allowfullscreen></iframe>`;
  const vm = vimeoIdA(c);
  if (vm) return `<iframe src="https://player.vimeo.com/video/${vm}" frameborder="0" allowfullscreen></iframe>`;
  const drive = drivePreviewUrlA(c);
  if (drive) return `<iframe src="${escAttr(drive)}" frameborder="0" allowfullscreen></iframe>`;
  const src = extractIframeSrc(c);
  if (src && /^(https:\/\/)?(www\.youtube\.com|www\.youtube-nocookie\.com|player\.vimeo\.com|drive\.google\.com)\//.test(src)) return `<iframe src="${escAttr(src)}" frameborder="0" allowfullscreen></iframe>`;
  return `<video src="${escAttr(assetUrl(normalizeMediaUrl(c)))}" controls></video>`;
}
function blockPreviewHTML(b) {
  const c = String(b.content || "");
  if (b.type === "title") return c ? `<h4 class="preview-block-title">${esc(c)}</h4>` : "";
  if (b.type === "image" || b.type === "gif") return c ? mediaPreviewHTML(b.type === "gif" ? gifUrl(c) : c, "") : "";
  if (b.type === "video") {
    return c ? videoPreviewHTML(c) : "";
  }
  return `<p>${esc(c)}</p>`;
}
function newsPreviewHTML(n) {
  const blocks = n.blocks || [];
  return `<div class="news-preview-card">
    ${n.cover_image_url ? mediaPreviewHTML(n.cover_image_url, "") : ""}
    <time>${esc(n.published_at ? String(n.published_at).slice(0, 10).split("-").reverse().join("/") : "")}</time>
    <h3>${esc(n.title || "Título da notícia")}</h3>
    <p class="preview-summary">${esc(n.excerpt || "")}</p>
    ${blocks.map(blockPreviewHTML).join("") || "<p>Adicione blocos de título, texto, imagem, vídeo ou gif.</p>"}
  </div>`;
}
function blockItemHTML(b, i) {
  const typeLabel = { title: "Título", text: "Texto", image: "Imagem", video: "Vídeo", gif: "GIF" }[b.type] || "Texto";
  const uploadAccept = b.type === "video" ? "video/*,audio/*" : b.type === "gif" ? "image/gif,video/*" : "image/*,video/*,audio/*";
  const uploadRow = (b.type === "image" || b.type === "gif" || b.type === "video")
    ? `<div class="upload-row"><label class="btn btn-ghost btn-small">Enviar arquivo<input type="file" data-upload-target="block" accept="${uploadAccept}" hidden></label><button type="button" class="btn btn-ghost btn-small" data-act="clear-field" data-target="content" title="Remover a mídia atual e deixar sem">✕ Remover</button><span class="upload-status"></span></div>` : "";
  return listItemHTML(`Bloco ${i + 1} — ${typeLabel}`,
    field("Tipo do bloco", "type", b.type || "text", { type: "select", options: [
      { value: "title", label: "Título" }, { value: "text", label: "Texto" }, { value: "image", label: "Imagem" },
      { value: "video", label: "Vídeo" }, { value: "gif", label: "GIF" }] }) +
    field(b.type === "title" ? "Título (destaque dentro da notícia)" : b.type === "text" ? "Texto" : "URL da imagem / vídeo / gif", "content", b.content || "",
      { type: "textarea", rows: b.type === "title" ? 1 : b.type === "text" ? 4 : 2,
        hint: b.type === "video" ? "Cole a URL do YouTube, o link de compartilhamento (YouTube, Vimeo, Google Drive), o código <iframe> de incorporação ou o link direto do vídeo (.mp4) — ou envie o arquivo abaixo." : b.type === "title" ? "Aparece como título em destaque no site. Use as setas ↑ ↓ para colocá-lo acima ou abaixo dos outros blocos." : b.type === "text" ? "Dica: escreva [palavra](https://...) para transformar uma palavra em link clicável. Cada quebra de linha vira uma linha separada no site — escreva uma regra por linha. Use **negrito** e *itálico* (ou os botões B e I acima)." : b.type === "gif" ? "Cole a URL direta do gif, o link da página do Giphy ou envie o arquivo abaixo." : "Cole a URL ou envie o arquivo abaixo." }) + uploadRow, i);
}
function renderNovidades() {
  if (state.editingNews) return renderNewsEditor();
  const rows = state.news.map(n => {
    const date = n.published_at ? String(n.published_at).slice(0, 10).split("-").reverse().join("/") : "";
    return `<div class="list-item"><div class="list-item-head"><strong>${esc(n.title)}</strong>
      <span class="list-item-tools">
        <button type="button" class="icon-btn" data-act="edit-news" data-id="${n.id}">Editar</button>
        <button type="button" class="icon-btn danger" data-act="del-news" data-id="${n.id}">Excluir</button>
      </span></div>
      <p style="color:#6f6a5e;font-size:13px">${esc(date)} • ${n.status === "published" ? "Publicada" : "Rascunho"}</p>
      <p style="color:#3a3128;font-size:14px">${esc(n.excerpt || "")}</p>
      ${n.slug ? `<p style="font-size:13px"><a href="/novidades/${escAttr(n.slug)}" target="_blank" rel="noopener">Ver página da notícia ↗</a></p>` : ""}</div>`;
  }).join("");
  return `<div class="admin-card"><h2>Novidades</h2><p>As notícias da página Novidades. Publicar aqui aparece no site na hora.</p>
    <div class="admin-actions" style="margin:0 0 18px"><button class="btn btn-gold" type="button" data-act="new-news">+ Nova notícia</button></div>
    ${adminPlus("Wallpaper da página de Novidades",
      imageField("Wallpaper (imagem de fundo da página)", "novidades_wallpaper", ((contentOf("novidades").section_style || {}).background_image) || "") +
      `<p class="hint">É o fundo da seção de Novidades no site. Envie o arquivo, escolha uma mídia do site ou cole a URL; ✕ Remover volta ao fundo padrão. Salve aqui para valer no site (também dá para ajustar na aba Seções).</p>
      <div class="admin-actions"><button class="btn btn-gold btn-small" type="button" data-act="save-novidades-wallpaper">Salvar wallpaper</button></div>`, true) +
    adminPlus("Notícias", rows || '<p class="admin-empty">Nenhuma notícia ainda.</p>', true)}</div>`;
}
function renderNewsEditor() {
  const n = state.editingNews;
  return `<div class="admin-card"><h2>${n.id ? "Editar notícia" : "Nova notícia"}</h2>
    <p>Monte a notícia com blocos: inclua título, texto, imagem, vídeo ou gif na ordem que quiser e mova os blocos com as setas ↑ ↓ para colocá-los acima ou abaixo dos outros. A prévia ao lado mostra como fica no site.</p>
    <div class="news-editor"><div data-news-form>
      ${adminPlus("Dados da notícia", field("Título", "title", n.title || "") +
      field("Slug (URL)", "slug", n.slug || "", { hint: "Gerado do título se ficar vazio." }) +
      field("Resumo", "excerpt", n.excerpt || "", { type: "textarea", rows: 2 }) +
      imageField("Capa (imagem ou vídeo sem áudio)", "cover_image_url", n.cover_image_url || "", { accept: "image/*,video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov", hint: "Capa da novidade: imagem, gif ou VÍDEO sem áudio (MP4, WebM ou MOV) — no site o vídeo toca sozinho, em loop e sem som, na lista e na novidade aberta. Envie o arquivo, escolha uma mídia do site ou cole a URL direta." }) +
      `<div class="admin-row">
        <div class="field"><label>Status atual</label><p class="hint" style="margin:6px 0 0">${n.status === "published" ? "🟢 Publicada — está no site. Use <strong>Postar</strong> para manter publicada ou <strong>Salvar como rascunho</strong> para tirar do site." : "🟡 Rascunho — NÃO está no site. Use <strong>Postar</strong> para publicar de verdade."}</p></div>
        ${field("Data de publicação", "published_at", n.published_at || "", { type: "date" })}
      </div>`, true)}
      ${adminPlus("Conteúdo da notícia (blocos)", `<div data-list="blocks">${(n.blocks || []).map(blockItemHTML).join("")}</div>
      <div class="block-add">
        <button type="button" class="btn btn-ghost btn-small" data-act="add-block" data-type="title">+ incluir título</button>
        <button type="button" class="btn btn-ghost btn-small" data-act="add-block" data-type="text">+ incluir texto</button>
        <button type="button" class="btn btn-ghost btn-small" data-act="add-block" data-type="image">+ incluir imagem</button>
        <button type="button" class="btn btn-ghost btn-small" data-act="add-block" data-type="video">+ incluir vídeo</button>
        <button type="button" class="btn btn-ghost btn-small" data-act="add-block" data-type="gif">+ incluir gif</button>
      </div>`)}
      <div class="admin-actions">
        <button class="btn btn-gold" type="button" data-act="save-news" data-status="published">Postar novidade</button>
        <button class="btn btn-ghost" type="button" data-act="save-news" data-status="draft">Salvar como rascunho</button>
        <button class="btn btn-ghost" type="button" data-act="cancel-news">Voltar para a lista</button>
      </div>
    </div>
    <div class="news-preview"><div class="preview-label">Prévia ao vivo — como fica no site</div>
      <div id="newsPreview">${newsPreviewHTML(n)}</div>
    </div></div></div>`;
}
function collectNewsForm() {
  const form = $("[data-news-form]");
  const data = collectForm(form);
  data.blocks = (data.blocks || []).map(b => ({ type: b.type || "text", content: b.content || "" }))
    .filter(b => String(b.content).trim());
  return data;
}
async function saveNews(status) {
  if (!canEdit("novidades")) { toast("Seu acesso não pode editar Novidades.", true); return; }
  const n = state.editingNews;
  const d = collectNewsForm();
  if (!d.title.trim()) { toast("A notícia precisa de um título.", true); return; }
  const cover = String(d.cover_image_url || "").trim();
  if (/\.(mp3|wav|ogg|oga|m4a|flac|mkv|avi)(\?|#|$)/i.test(cover)) {
    toast("A capa precisa ser imagem, gif ou vídeo MP4/WebM/MOV (sem áudio) — esse arquivo não toca como capa no site.", true);
    return;
  }
  const body = {
    title: d.title.trim(),
    slug: d.slug.trim() || slugify(d.title),
    excerpt: d.excerpt || "",
    content: d.blocks.length ? JSON.stringify({ blocks: d.blocks }) : "",
    cover_image_url: d.cover_image_url || null,
    status: status === "published" ? "published" : "draft",
    published_at: d.published_at ? `${d.published_at}T12:00:00Z` : new Date().toISOString(),
  };
  try {
    if (n.id) {
      await sb(`/rest/v1/news_posts?id=eq.${n.id}`, { method: "PATCH", body, prefer: "return=representation" });
    } else {
      await sb("/rest/v1/news_posts", { method: "POST", body, prefer: "return=representation" });
    }
    state.news = await sb("/rest/v1/news_posts?select=*&order=created_at.desc");
    state.editingNews = null;
    renderTab();
    toast(body.status === "published" ? "Novidade postada! Já está no site. ✅" : "Novidade salva como rascunho — ela NÃO está no site.");
  } catch (e) { toast("Erro ao salvar a notícia: " + e.message, true); }
}

/* ---------- eventos ---------- */
function eventStatusLabel(ev) {
  const now = Date.now();
  if (ev.ends_at && new Date(ev.ends_at).getTime() < now) return "Encerrado";
  if (ev.starts_at && new Date(ev.starts_at).getTime() > now) return "Em breve";
  if (ev.status === "ended") return "Encerrado";
  if (ev.starts_at) return "Ativo";
  return ev.status === "active" ? "Ativo" : "Em breve";
}
function parseBlocks(content) {
  if (content && Array.isArray(content.blocks)) return content.blocks;
  if (typeof content === "string") {
    try { const p = JSON.parse(content); if (p && Array.isArray(p.blocks)) return p.blocks; } catch (e) {}
    return content.split("\n").filter(x => x.trim()).map(x => ({ type: "text", content: x }));
  }
  return [{ type: "text", content: "" }];
}
function eventPreviewHTML(ev) {
  return newsPreviewHTML({ cover_image_url: ev.banner_image_url, published_at: ev.starts_at, title: ev.title || "Título do evento", excerpt: ev.excerpt || ev.subtitle || "", blocks: ev.blocks || [] });
}
function renderEventos() {
  if (state.votesEvent) return renderEventVotes();
  if (state.editingEvent) return renderEventEditor();
  const t = contentOf("eventos");
  const rows = state.events.map(ev => {
    const dates = [ev.starts_at, ev.ends_at].filter(Boolean).map(d => new Date(d).toLocaleDateString("pt-BR")).join(" — ");
    return `<div class="list-item"><div class="list-item-head"><strong>${esc(ev.title)}</strong>
      <span class="list-item-tools">
        <a class="icon-btn" href="/eventos/${escAttr(ev.slug)}" target="_blank" rel="noopener">Ver página ↗</a>
        ${pollEnabledOf(ev) ? `<button type="button" class="icon-btn" data-act="view-votes" data-id="${ev.id}">Ver votos</button>` : ""}
        <button type="button" class="icon-btn" data-act="edit-event" data-id="${ev.id}">Editar</button>
        <button type="button" class="icon-btn danger" data-act="del-event" data-id="${ev.id}">Excluir</button>
      </span></div>
      <p style="color:#6f6a5e;font-size:13px">${esc(eventStatusLabel(ev))}${dates ? " • " + esc(dates) : ""}${pollEnabledOf(ev) ? ` • Votação ligada (${pollOptionsOf(ev).filter(o => o.label.trim()).length} opção(ões))` : " • Sem votação"}</p>
      <p style="color:#3a3128;font-size:14px">${esc(ev.excerpt || ev.subtitle || "")}</p></div>`;
  }).join("");
  return `<div class="admin-card" data-section="eventos"><h2>Eventos</h2><p>Textos da página de Eventos. O evento ativo aparece em destaque no site; os futuros aparecem embaçados com “Em breve” e contagem regressiva; os encerrados vão para “Eventos anteriores”.</p>
    ${adminPlus("Textos da página", field("Texto pequeno (eyebrow)", "eyebrow", t.eyebrow || "") +
    field("Título da página", "heading", t.heading || "") +
    field("Introdução", "intro", t.intro || "", { type: "textarea", rows: 2 }) +
    imageField("Banner da página", "banner_image_url", t.banner_image_url || "") +
    field("Texto quando não há evento", "empty_text", t.empty_text || "", { hint: "Mostrado quando não há nenhum evento ativo nem futuro." }), true)}
    <div class="admin-actions"><button class="btn btn-gold" type="button" data-act="save-section" data-key="eventos">Salvar textos da página</button></div></div>
  <div class="admin-card"><h2>Todos os eventos</h2>
    <div class="admin-actions" style="margin:0 0 18px"><button class="btn btn-gold" type="button" data-act="new-event">+ Novo evento</button></div>
    ${adminPlus("Eventos", rows || '<p class="admin-empty">Nenhum evento ainda.</p>', true)}</div>`;
}
/* Opção de votação: texto + mídia (imagem/vídeo/gif pelo upload
   existente do painel). O id da tabela event_poll_options é casado
   pelo texto ao salvar, para editar/reordenar não apagar os votos. */
function pollOptionItemHTML(o, i) {
  return listItemHTML(`Opção ${i + 1}${o.label ? " — " + o.label : ""}`,
    field("Texto da opção (participante)", "label", o.label || "") +
    field("Autor (nome de quem fez)", "author", o.author || "", { hint: "Aparece acima do desenho no card da votação, na fonte de título e em marrom. Deixe em branco para não mostrar autor." }) +
    imageField("Imagem ou vídeo da opção", "media_url", o.media_url || "") +
    field("Descrição curta (opcional)", "description", o.description || "", { type: "textarea", rows: 2 }), i);
}
function pollOptionsOf(ev) {
  return (Array.isArray(ev.poll_options) ? ev.poll_options : []).map(o => {
    const obj = o && typeof o === "object" ? o : { label: String(o || "") };
    return {
      label: obj.label || "",
      media_url: obj.media_url || obj.image_url || obj.video_url || obj.media || obj.image || obj.video || "",
      description: obj.description || "",
      author: obj.author || obj.autor || "",
    };
  });
}
function pollEnabledOf(ev) {
  if (typeof ev.poll_enabled === "boolean") return ev.poll_enabled;
  /* Banco sem a coluna (setup da votação não rodado): vale o formato
     antigo — pergunta + opções = votação ligada. */
  return !!(String(ev.poll_question || "").trim() && pollOptionsOf(ev).some(o => o.label.trim()));
}

/* ---------- votos do evento (somente leitura + snapshot) ---------- */
function voteSnapshotKey(ev) { return "aol-vote-snapshots-" + (ev.slug || ev.id); }
function loadVoteSnapshots(ev) {
  try { const v = JSON.parse(localStorage.getItem(voteSnapshotKey(ev)) || "[]"); return Array.isArray(v) ? v : []; }
  catch (e) { return []; }
}
function storeVoteSnapshots(ev, list) { localStorage.setItem(voteSnapshotKey(ev), JSON.stringify(list.slice(0, 50))); }
function voteReportOf(data, savedAt) {
  const ev = (data && data.evento) || {};
  return {
    saved_at: savedAt || new Date().toISOString(),
    event: { id: ev.id || null, slug: ev.slug || "", title: ev.title || "", status: ev.status || "", poll_question: ev.poll_question || "" },
    total_votos: Number(data && data.total_votos) || 0,
    options: ((data && data.opcoes) || []).map(o => ({
      label: o.label || "", author: o.author || "", media_url: o.media_url || "",
      votos: Number(o.votos) || 0, pct: Number(o.pct) || 0,
    })),
  };
}
function downloadVoteCSV(report) {
  const cell = v => '"' + String(v ?? "").replace(/"/g, '""') + '"';
  const rows = [
    ["Evento", report.event.title], ["Slug", report.event.slug], ["Pergunta", report.event.poll_question],
    ["Salvo em", new Date(report.saved_at).toLocaleString("pt-BR")], ["Total de votos", report.total_votos], [],
    ["Posicao", "Opcao/Imagem", "Autor", "Votos", "Percentual", "Midia"],
    ...[...report.options].sort((a,b)=>b.votos-a.votos).map((o,i)=>[i+1,o.label,o.author,o.votos,o.pct+"%",o.media_url]),
  ];
  const blob = new Blob(["\ufeff" + rows.map(r=>r.map(cell).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "votos-" + (report.event.slug || "evento") + "-" + report.saved_at.slice(0,19).replace(/[:T]/g,"-") + ".csv";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href), 1000);
}
async function fetchEventVotes(silent) {
  const ev = state.votesEvent; if (!ev) return;
  if (!silent) { state.votesLoading = true; state.votesError = ""; refreshVotesPanel(); }
  try {
    const res = await fetch("/api/votacao?slug=" + encodeURIComponent(ev.slug || "") + "&_=" + Date.now(), { cache: "no-store" });
    const data = await res.json().catch(()=>null);
    if (!res.ok || !data || !data.ok) throw new Error((data && data.message) || ("HTTP " + res.status));
    state.votesData = data; state.votesUpdatedAt = new Date(); state.votesError = "";
  } catch (e) { state.votesError = e.message || String(e); }
  state.votesLoading = false; refreshVotesPanel();
}
function refreshVotesPanel() {
  const el = document.getElementById("eventVotesBody");
  if (el && state.votesEvent) el.innerHTML = eventVotesBodyHTML();
}
function openEventVotes(ev) {
  state.votesEvent = ev; state.votesData = null; state.votesError = ""; state.votesUpdatedAt = null;
  renderTab();
  fetchEventVotes(false);
  clearInterval(state.votesTimer);
  state.votesTimer = setInterval(()=>{ if (state.votesEvent && document.getElementById("eventVotesBody")) fetchEventVotes(true); }, 10000);
}
function closeEventVotes() {
  clearInterval(state.votesTimer); state.votesTimer = null;
  state.votesEvent = null; state.votesData = null; renderTab();
}
function eventVotesBodyHTML() {
  const ev = state.votesEvent, data = state.votesData;
  if (state.votesLoading && !data) return '<p class="admin-loading">Carregando votos…</p>';
  if (state.votesError && !data) return `<p class="admin-empty">Não foi possível carregar os votos: ${esc(state.votesError)}</p>`;
  if (!data) return '<p class="admin-empty">Sem dados de votação ainda.</p>';
  const options = [...(data.opcoes || [])].sort((a,b)=>(Number(b.votos)||0)-(Number(a.votos)||0));
  const cards = options.map((o,i)=>{
    const media = o.media_url
      ? (o.media_type === "video"
        ? `<video src="${escAttr(o.media_url)}" muted playsinline preload="metadata"></video>`
        : `<img src="${escAttr(o.media_url)}" alt="${escAttr(o.label || "")}" loading="lazy">`)
      : '<div class="vote-media-empty">Sem imagem</div>';
    return `<article class="vote-card">
      <div class="vote-media">${media}<span class="vote-rank">${i+1}º</span></div>
      <div class="vote-info">
        ${o.author ? `<div class="vote-author">Autor: ${esc(o.author)}</div>` : ""}
        <h3>${esc(o.label || "Opção")}</h3>
        <div class="vote-count"><strong>${Number(o.votos)||0}</strong> voto(s) <span>${Number(o.pct)||0}%</span></div>
        <div class="vote-bar"><i style="width:${Math.max(0,Math.min(100,Number(o.pct)||0))}%"></i></div>
      </div></article>`;
  }).join("");
  const snaps = loadVoteSnapshots(ev);
  const snapRows = snaps.length ? snaps.map((r,i)=>`<div class="vote-snapshot">
      <span><strong>${esc(new Date(r.saved_at).toLocaleString("pt-BR"))}</strong> — ${Number(r.total_votos)||0} voto(s) no total</span>
      <span class="list-item-tools">
        <button type="button" class="icon-btn" data-act="votes-snapshot-export" data-idx="${i}">Exportar CSV</button>
        <button type="button" class="icon-btn danger" data-act="votes-snapshot-del" data-idx="${i}">Excluir</button>
      </span></div>`).join("") : '<p class="admin-empty">Nenhum snapshot salvo neste navegador ainda.</p>';
  return `
    ${state.votesError ? `<p class="hint">Última atualização falhou (${esc(state.votesError)}); mostrando a contagem anterior.</p>` : ""}
    <div class="vote-summary"><strong>${Number(data.total_votos)||0}</strong> voto(s) no total
      <span>${state.votesUpdatedAt ? "Atualizado às " + state.votesUpdatedAt.toLocaleTimeString("pt-BR") + " · atualiza sozinho a cada 10s" : ""}</span></div>
    <div class="vote-grid">${cards || '<p class="admin-empty">Este evento ainda não tem opções de votação.</p>'}</div>
    <h3 class="vote-snap-title">Snapshots salvos</h3>
    <p class="hint">Snapshot é uma foto da contagem neste momento, salva neste navegador para consultar/exportar depois. Ele não altera os votos do evento.</p>
    ${snapRows}`;
}
function renderEventVotes() {
  const ev = state.votesEvent;
  return `<div class="admin-card"><h2>Votos — ${esc(ev.title || "Evento")}</h2>
    <p>Contagem somente leitura, por imagem/opção. Aqui não dá para editar nem inserir votos manualmente.</p>
    <div class="admin-actions" style="margin:0 0 18px">
      <button type="button" class="btn btn-gold btn-small" data-act="votes-save-snapshot">Salvar snapshot agora</button>
      <button type="button" class="btn btn-ghost btn-small" data-act="votes-export">Exportar CSV atual</button>
      <button type="button" class="btn btn-ghost btn-small" data-act="votes-copy">Copiar relatório</button>
      <button type="button" class="btn btn-ghost btn-small" data-act="votes-refresh">Atualizar</button>
      <button type="button" class="btn btn-ghost btn-small" data-act="votes-back">Voltar</button>
    </div>
    <div id="eventVotesBody">${eventVotesBodyHTML()}</div></div>`;
}

function renderEventEditor() {
  const ev = state.editingEvent;
  const poll = pollOptionsOf(ev);
  return `<div class="admin-card"><h2>${ev.id ? "Editar evento" : "Novo evento"}</h2>
    <p>Monte o evento com banner, textos e blocos, igual às notícias. Na votação, escolha se este evento terá votação, monte as opções com imagem/vídeo e o jogador logado vota na página do evento (1 voto por conta, podendo mudar o voto; contagem em tempo real).</p>
    <div class="news-editor"><div data-news-form>
      ${adminPlus("Dados do evento", field("Título", "title", ev.title || "") +
      field("Slug (URL)", "slug", ev.slug || "", { hint: "Gerado do título se ficar vazio. A página fica em /eventos/<slug>." }) +
      field("Subtítulo", "subtitle", ev.subtitle || "", { type: "textarea", rows: 2 }) +
      field("Resumo (cartão e 'Em breve')", "excerpt", ev.excerpt || "", { type: "textarea", rows: 2 }) +
      imageField("Imagem banner", "banner_image_url", ev.banner_image_url || "") +
      field("Status", "status", ev.status || "upcoming", { type: "select", options: [{ value: "active", label: "Ativo" }, { value: "upcoming", label: "Em breve (futuro)" }, { value: "ended", label: "Encerrado" }], hint: "Se as datas estiverem preenchidas, o site usa as datas: antes do início é “Em breve”, depois do fim é “Encerrado”." }) +
      `<div class="admin-row">
        ${field("Início do evento", "starts_at", ev.starts_at || "", { type: "datetime-local" })}
        ${field("Fim do evento", "ends_at", ev.ends_at || "", { type: "datetime-local" })}
      </div>`, true)}
      ${adminPlus("Votação", field("Este evento terá votação?", "poll_enabled", pollEnabledOf(ev) ? "sim" : "nao", { type: "select", options: [{ value: "sim", label: "Sim — votação ligada" }, { value: "nao", label: "Não — sem votação" }], hint: "Ligada sem opções, a página mostra a votação em preparação até você adicionar as opções aqui. Só conta logada vota (1 voto por conta, pode mudar)." }) +
      field("Pergunta da votação", "poll_question", ev.poll_question || "", { hint: "Ex.: Qual desenho deve virar o mascote do AOL?" }) +
      `<div data-list="poll_options">${poll.map((o, i) => pollOptionItemHTML(o, i)).join("")}</div>
      <div class="block-add"><button type="button" class="btn btn-ghost btn-small" data-act="add-poll">+ incluir opção de votação</button></div>
      <p class="hint">Cada opção vira um card lado a lado na página do evento, com a mídia em cima e o botão Votar dentro do card. Renomear o texto de uma opção cria uma opção nova (os votos da antiga somem); trocar só a mídia/descrição ou reordenar mantém os votos.</p>
      ${ev.id && pollEnabledOf(ev) ? `<div class="admin-actions"><button type="button" class="btn btn-ghost btn-small" data-act="view-votes" data-id="${ev.id}">Ver votos deste evento</button></div>` : ""}`)}
      ${adminPlus("Conteúdo do evento (blocos)", `<div data-list="blocks">${(ev.blocks || []).map(blockItemHTML).join("")}</div>
      <div class="block-add">
        <button type="button" class="btn btn-ghost btn-small" data-act="add-block" data-type="title">+ incluir título</button>
        <button type="button" class="btn btn-ghost btn-small" data-act="add-block" data-type="text">+ incluir texto</button>
        <button type="button" class="btn btn-ghost btn-small" data-act="add-block" data-type="image">+ incluir imagem</button>
        <button type="button" class="btn btn-ghost btn-small" data-act="add-block" data-type="video">+ incluir vídeo</button>
        <button type="button" class="btn btn-ghost btn-small" data-act="add-block" data-type="gif">+ incluir gif</button>
      </div>`)}
      <div class="admin-actions">
        <button class="btn btn-gold" type="button" data-act="save-event">Salvar evento</button>
        <button class="btn btn-ghost" type="button" data-act="cancel-event">Voltar para a lista</button>
      </div>
    </div>
    <div class="news-preview"><div class="preview-label">Prévia ao vivo — como fica no site</div>
      <div id="eventPreview">${eventPreviewHTML(ev)}</div>
    </div></div></div>`;
}
function collectEventForm() {
  const form = $("[data-news-form]");
  const data = collectForm(form);
  data.blocks = (data.blocks || []).map(b => ({ type: b.type || "text", content: b.content || "" }))
    .filter(b => String(b.content).trim());
  data.poll_options = (data.poll_options || []).map(o => ({
    label: (o.label || "").trim(),
    media_url: (o.media_url || "").trim(),
    description: (o.description || "").trim(),
    author: (o.author || "").trim(),
  })).filter(o => o.label);
  data.poll_enabled = data.poll_enabled === "sim";
  return data;
}
async function saveEvent() {
  if (!canEdit("eventos")) { toast("Seu acesso não pode editar Eventos.", true); return; }
  const ev = state.editingEvent;
  const d = collectEventForm();
  if (!d.title.trim()) { toast("O evento precisa de um título.", true); return; }
  const body = {
    title: d.title.trim(),
    slug: d.slug.trim() || slugify(d.title),
    subtitle: d.subtitle || "",
    excerpt: d.excerpt || "",
    banner_image_url: d.banner_image_url || null,
    content: { blocks: d.blocks },
    status: d.status || "upcoming",
    starts_at: fromLocalInput(d.starts_at),
    ends_at: fromLocalInput(d.ends_at),
    poll_question: d.poll_question || "",
    poll_options: d.poll_options || [],
    poll_enabled: !!d.poll_enabled,
  };
  try {
    let saved = null, semColuna = false;
    try {
      saved = ev.id
        ? await sb(`/rest/v1/events?id=eq.${ev.id}`, { method: "PATCH", body, prefer: "return=representation" })
        : await sb("/rest/v1/events", { method: "POST", body, prefer: "return=representation" });
    } catch (e) {
      /* Banco sem poll_enabled (supabase-setup-evento-votacao.sql não
         rodado): salva no formato antigo e avisa, sem perder o evento. */
      if (!/poll_enabled/.test(e.message)) throw e;
      semColuna = true;
      const { poll_enabled, ...legacy } = body;
      saved = ev.id
        ? await sb(`/rest/v1/events?id=eq.${ev.id}`, { method: "PATCH", body: legacy, prefer: "return=representation" })
        : await sb("/rest/v1/events", { method: "POST", body: legacy, prefer: "return=representation" });
    }
    const eventId = (saved && saved[0] && saved[0].id) || ev.id;
    let syncErro = "";
    if (eventId) {
      try { await syncPollOptions(eventId, d.poll_options || []); }
      catch (e) { syncErro = e.message; }
    }
    state.events = await sb("/rest/v1/events?select=*&order=starts_at.asc.nullsfirst,created_at.desc");
    state.editingEvent = null;
    renderTab();
    if (semColuna || syncErro) {
      toast("Evento salvo, mas a votação precisa do setup: rode supabase-setup-evento-votacao.sql no Supabase para ligar a votação e gravar as opções com mídia.", true);
    } else {
      toast(body.poll_enabled
        ? `Evento salvo e publicado, com votação ligada (${body.poll_options.length} opção(ões)).`
        : "Evento salvo e publicado, sem votação.");
    }
  } catch (e) { toast("Erro ao salvar o evento: " + e.message, true); }
}
/* Sincroniza event_poll_options casando pelo texto da opção: editar
   mídia/descrição e reordenar preserva o id (e os votos); opção nova
   entra, opção removida/renomeada sai (votos dela são apagados). */
async function syncPollOptions(eventId, options) {
  const mediaType = url => /\.(mp4|webm|mov|mkv)(\?|#|$)/i.test(url) ? "video"
    : /\.gif(\?|#|$)/i.test(url) ? "gif" : url ? "image" : null;
  const existing = await sb(`/rest/v1/event_poll_options?select=id,label&event_id=eq.${eventId}&order=sort.asc,created_at.asc`);
  const livres = [...(existing || [])];
  for (const [i, o] of options.entries()) {
    const idx = livres.findIndex(x => x.label === o.label);
    const row = {
      event_id: eventId, label: o.label,
      media_url: o.media_url || null, media_type: mediaType(o.media_url || ""),
      description: o.description || null, author: o.author || null, sort: i,
    };
    const gravar = async r => {
      if (idx >= 0) await sb(`/rest/v1/event_poll_options?id=eq.${livres[idx].id}`, { method: "PATCH", body: r, prefer: "return=minimal" });
      else await sb("/rest/v1/event_poll_options", { method: "POST", body: r, prefer: "return=minimal" });
    };
    try { await gravar(row); }
    catch (e) {
      /* Banco sem a coluna author: o autor fica nas poll_options do
         evento (JSON) e a API o mescla pelo texto da opção. */
      if (!/author/.test(e.message)) throw e;
      const { author, ...semAutor } = row;
      await gravar(semAutor);
    }
    if (idx >= 0) livres.splice(idx, 1);
  }
  for (const rest of livres) {
    await sb(`/rest/v1/event_poll_options?id=eq.${rest.id}`, { method: "DELETE", prefer: "return=minimal" });
  }
}

/* ---------- youtubers ---------- */
function renderYoutubers() {
  if (state.editingYtPost) return renderYtPostEditor();
  if (state.editingYoutuber) return renderYoutuberEditor();
  if (state.ytPostsFor) return renderYtPosts();
  const t = contentOf("youtubers");
  const rows = state.youtubers.map(y => `<div class="list-item"><div class="list-item-head"><strong>${esc(y.name)}</strong>
    <span class="list-item-tools">
      <button type="button" class="icon-btn" data-act="yt-posts" data-id="${y.id}">Posts</button>
      <a class="icon-btn" href="/youtubers/${escAttr(y.slug)}" target="_blank" rel="noopener">Ver página ↗</a>
      <button type="button" class="icon-btn" data-act="edit-youtuber" data-id="${y.id}">Editar</button>
      <button type="button" class="icon-btn danger" data-act="del-youtuber" data-id="${y.id}">Excluir</button>
    </span></div>
    <p style="color:#3a3128;font-size:14px">${esc(y.description || "")}</p>
    ${y.channel_url ? `<p style="font-size:13px"><a href="${escAttr(y.channel_url)}" target="_blank" rel="noopener">Canal ↗</a></p>` : ""}</div>`).join("");
  return `<div class="admin-card" data-section="youtubers"><h2>Youtubers</h2><p>Textos da página de Youtubers e os canais parceiros. Cada canal tem a sua página com banner, botão para o canal e a lista de posts dele.</p>
    ${adminPlus("Textos da página", field("Texto pequeno (eyebrow)", "eyebrow", t.eyebrow || "") +
    field("Título da página", "heading", t.heading || "") +
    field("Introdução", "intro", t.intro || "", { type: "textarea", rows: 2 }) +
    imageField("Banner da página", "banner_image_url", t.banner_image_url || ""), true)}
    <div class="admin-actions"><button class="btn btn-gold" type="button" data-act="save-section" data-key="youtubers">Salvar textos da página</button></div></div>
  <div class="admin-card"><h2>Canais</h2>
    <div class="admin-actions" style="margin:0 0 18px"><button class="btn btn-gold" type="button" data-act="new-youtuber">+ Novo youtuber</button></div>
    ${adminPlus("Canais", rows || '<p class="admin-empty">Nenhum youtuber ainda.</p>', true)}</div>`;
}
function renderYoutuberEditor() {
  const y = state.editingYoutuber;
  return `<div class="admin-card"><h2>${y.id ? "Editar youtuber" : "Novo youtuber"}</h2>
    <p>Dados do canal. Depois de salvar, use o botão “Posts” na lista para publicar os posts dele.</p>
    <div data-news-form>
      ${adminPlus("Dados do canal", field("Nome do canal", "name", y.name || "") +
      field("Slug (URL)", "slug", y.slug || "", { hint: "Gerado do nome se ficar vazio. A página fica em /youtubers/<slug>." }) +
      field("Link do canal (YouTube)", "channel_url", y.channel_url || "") +
      imageField("Banner do canal", "banner_image_url", y.banner_image_url || "") +
      imageField("Foto / avatar do canal", "avatar_image_url", y.avatar_image_url || ""), true)}
      ${adminPlus("Descrição e ordem", field("Descrição", "description", y.description || "", { type: "textarea", rows: 3, hint: "Aparece no verso do card do youtuber, ao virar." }) +
      field("Ordem na lista", "sort", y.sort ?? 0, { type: "number", hint: "Menor aparece primeiro." }))}
      <div class="admin-actions">
        <button class="btn btn-gold" type="button" data-act="save-youtuber">Salvar youtuber</button>
        <button class="btn btn-ghost" type="button" data-act="cancel-youtuber">Voltar para a lista</button>
      </div>
    </div></div>`;
}
async function saveYoutuber() {
  if (!canEdit("youtubers")) { toast("Seu acesso não pode editar Youtubers.", true); return; }
  const y = state.editingYoutuber;
  const d = collectForm($("[data-news-form]"));
  if (!String(d.name || "").trim()) { toast("O canal precisa de um nome.", true); return; }
  const body = {
    name: String(d.name).trim(),
    slug: String(d.slug || "").trim() || slugify(d.name),
    channel_url: d.channel_url || "",
    banner_image_url: d.banner_image_url || null,
    avatar_image_url: d.avatar_image_url || null,
    description: d.description || "",
    sort: Number(d.sort) || 0,
  };
  try {
    if (y.id) await sb(`/rest/v1/youtubers?id=eq.${y.id}`, { method: "PATCH", body, prefer: "return=representation" });
    else await sb("/rest/v1/youtubers", { method: "POST", body, prefer: "return=representation" });
    state.youtubers = await sb("/rest/v1/youtubers?select=*&order=sort.asc,created_at.asc");
    state.editingYoutuber = null;
    renderTab();
    toast("Youtuber salvo.");
  } catch (e) { toast("Erro ao salvar: " + e.message, true); }
}
/* Aba individual "Posts" do youtuber vinculado: força o canal dele e
   reaproveita a mesma lista/editor da aba Youtubers. */
function renderPosts() {
  state.ytPostsFor = state.myYoutuberId;
  if (state.editingYtPost) return renderYtPostEditor();
  return renderYtPosts(true);
}
function renderYtPosts(individual = false) {
  const y = state.youtubers.find(x => String(x.id) === String(state.ytPostsFor));
  const posts = state.youtuberPosts.filter(p => String(p.youtuber_id) === String(state.ytPostsFor));
  const rows = posts.map(p => {
    const date = p.published_at ? String(p.published_at).slice(0, 10).split("-").reverse().join("/") : "";
    return `<div class="list-item"><div class="list-item-head"><strong>${esc(p.title)}</strong>
      <span class="list-item-tools">
        <a class="icon-btn" href="/youtubers/${escAttr(y ? y.slug : "")}/${escAttr(p.slug)}" target="_blank" rel="noopener">Ver página ↗</a>
        <button type="button" class="icon-btn" data-act="edit-yt-post" data-id="${p.id}">Editar</button>
        <button type="button" class="icon-btn danger" data-act="del-yt-post" data-id="${p.id}">Excluir</button>
      </span></div>
      <p style="color:#6f6a5e;font-size:13px">${esc(date)} • ${p.status === "published" ? "Publicado" : "Rascunho"}</p>
      <p style="color:#3a3128;font-size:14px">${esc(p.excerpt || "")}</p></div>`;
  }).join("");
  return `<div class="admin-card"><h2>Posts — ${esc(y ? y.name : "")}</h2><p>${individual
      ? "Os posts do seu canal, no mesmo estilo das Novidades. Os posts publicados aparecem na página do seu canal."
      : "Os posts deste canal, no mesmo estilo das Novidades. Publicar aqui aparece na página do canal na hora."}</p>
    <div class="admin-actions" style="margin:0 0 18px">
      <button class="btn btn-gold" type="button" data-act="new-yt-post">+ Novo post</button>
      ${individual
        ? `<a class="btn btn-ghost" href="/youtubers/${escAttr(y ? y.slug : "")}" target="_blank" rel="noopener">Ver minha página ↗</a>`
        : `<button class="btn btn-ghost" type="button" data-act="yt-back">Voltar para Youtubers</button>`}
    </div>
    ${adminPlus("Posts do canal", rows || `<p class="admin-empty">${individual ? "Nenhum post ainda. Clique em + Novo post para publicar no seu canal." : "Nenhum post ainda."}</p>`, true)}</div>`;
}
function renderYtPostEditor() {
  const p = state.editingYtPost;
  return `<div class="admin-card"><h2>${p.id ? "Editar post" : "Novo post"}</h2>
    <p>Monte o post com blocos, igual às notícias. Se tiver vídeo do YouTube, ele aparece no topo da página do post.</p>
    <div class="news-editor"><div data-news-form>
      ${adminPlus("Dados do post", field("Título", "title", p.title || "") +
      field("Slug (URL)", "slug", p.slug || "", { hint: "Gerado do título se ficar vazio." }) +
      field("Resumo", "excerpt", p.excerpt || "", { type: "textarea", rows: 2 }) +
      field("Link do vídeo (YouTube)", "video_url", p.video_url || "", { hint: "Cole a URL do YouTube, o link de compartilhamento (YouTube, Vimeo, Google Drive), o código <iframe> ou o link direto do vídeo." }) +
      `<div class="upload-row"><label class="btn btn-ghost btn-small">Ou enviar arquivo de vídeo<input type="file" data-upload-target="video_url" accept="video/*,audio/*" hidden></label><button type="button" class="btn btn-ghost btn-small" data-act="clear-field" data-target="video_url" title="Remover o vídeo atual e deixar sem">✕ Remover</button><span class="upload-status"></span></div>` +
      imageField("Imagem de capa", "cover_image_url", p.cover_image_url || "") +
      `<div class="admin-row">
        <div class="field"><label>Status atual</label><p class="hint" style="margin:6px 0 0">${p.status === "published" ? "🟢 Publicado — está no site. Use <strong>Postar</strong> para manter publicado ou <strong>Salvar como rascunho</strong> para tirar do site." : "🟡 Rascunho — NÃO está no site. Use <strong>Postar</strong> para publicar de verdade."}</p></div>
        ${field("Data de publicação", "published_at", p.published_at || "", { type: "date" })}
      </div>`, true)}
      ${adminPlus("Conteúdo do post (blocos)", `<div data-list="blocks">${(p.blocks || []).map(blockItemHTML).join("")}</div>
      <div class="block-add">
        <button type="button" class="btn btn-ghost btn-small" data-act="add-block" data-type="title">+ incluir título</button>
        <button type="button" class="btn btn-ghost btn-small" data-act="add-block" data-type="text">+ incluir texto</button>
        <button type="button" class="btn btn-ghost btn-small" data-act="add-block" data-type="image">+ incluir imagem</button>
        <button type="button" class="btn btn-ghost btn-small" data-act="add-block" data-type="video">+ incluir vídeo</button>
        <button type="button" class="btn btn-ghost btn-small" data-act="add-block" data-type="gif">+ incluir gif</button>
      </div>`)}
      <div class="admin-actions">
        <button class="btn btn-gold" type="button" data-act="save-yt-post" data-status="published">Postar</button>
        <button class="btn btn-ghost" type="button" data-act="save-yt-post" data-status="draft">Salvar como rascunho</button>
        <button class="btn btn-ghost" type="button" data-act="cancel-yt-post">Voltar para a lista</button>
      </div>
    </div></div></div>`;
}
async function saveYtPost(status) {
  if (!canEdit("youtubers")) { toast("Seu acesso não pode editar posts.", true); return; }
  const p = state.editingYtPost;
  /* Moderador vinculado só salva post do próprio canal, sempre. */
  if (isLinkedYoutuberMod() && p.id && String(p.youtuber_id) !== String(state.myYoutuberId)) {
    toast("Seu acesso só pode editar os posts do seu canal.", true); return;
  }
  const form = $("[data-news-form]");
  const d = collectForm(form);
  d.blocks = (d.blocks || []).map(b => ({ type: b.type || "text", content: b.content || "" })).filter(b => String(b.content).trim());
  if (!String(d.title || "").trim()) { toast("O post precisa de um título.", true); return; }
  const body = {
    youtuber_id: isLinkedYoutuberMod() ? state.myYoutuberId : state.ytPostsFor,
    title: String(d.title).trim(),
    slug: String(d.slug || "").trim() || slugify(d.title),
    excerpt: d.excerpt || "",
    cover_image_url: d.cover_image_url || null,
    video_url: d.video_url || null,
    content: { blocks: d.blocks },
    status: status === "published" ? "published" : "draft",
    published_at: d.published_at ? `${d.published_at}T12:00:00Z` : new Date().toISOString(),
  };
  try {
    if (p.id) await sb(`/rest/v1/youtuber_posts?id=eq.${p.id}`, { method: "PATCH", body, prefer: "return=representation" });
    else await sb("/rest/v1/youtuber_posts", { method: "POST", body, prefer: "return=representation" });
    state.youtuberPosts = await sb("/rest/v1/youtuber_posts?select=*&order=published_at.desc");
    state.editingYtPost = null;
    renderTab();
    toast(body.status === "published" ? "Post postado! Já está no site. ✅" : "Post salvo como rascunho — ele NÃO está no site.");
  } catch (e) { toast("Erro ao salvar o post: " + e.message, true); }
}

/* ---------- apoiadores ---------- */
function renderApoiadores() {
  if (state.editingSupporter) return renderSupporterEditor();
  const t = contentOf("apoiadores");
  const rows = state.supporters.map(s => `<div class="list-item"><div class="list-item-head"><strong>${esc(s.name)}</strong>
    <span class="list-item-tools">
      <button type="button" class="icon-btn" data-act="edit-supporter" data-id="${s.id}">Editar</button>
      <button type="button" class="icon-btn danger" data-act="del-supporter" data-id="${s.id}">Excluir</button>
    </span></div>
    <p style="color:#6f6a5e;font-size:13px">${esc(s.role || "")}</p>
    ${s.link ? `<p style="font-size:13px"><a href="${escAttr(s.link)}" target="_blank" rel="noopener">Link ↗</a></p>` : ""}</div>`).join("");
  return `<div class="admin-card" data-section="apoiadores"><h2>Apoiadores</h2><p>Textos da página de Apoiadores e a lista de apoiadores oficiais, no estilo da seção Equipe.</p>
    ${adminPlus("Textos da página", field("Texto pequeno (eyebrow)", "eyebrow", t.eyebrow || "") +
    field("Título da página", "heading", t.heading || "") +
    field("Introdução", "intro", t.intro || "", { type: "textarea", rows: 2 }) +
    imageField("Banner da página", "banner_image_url", t.banner_image_url || ""), true)}
    ${adminPlus("Bloco de apoio com QR Code", `<p style="color:#6f6a5e;font-size:13px">Bloco épico à esquerda dos cards dos apoiadores, para incentivar o apoio ao AOL. Campo vazio = texto/imagem padrão do site.</p>` +
    checkField("Mostrar o bloco de apoio com QR Code", "support_enabled", t.support_enabled !== false) +
    field("Título do bloco de apoio", "support_title", t.support_title || "", { placeholder: "Seja um Apoiador" }) +
    field("Texto de incentivo", "support_text", t.support_text || "", { type: "textarea", rows: 3, placeholder: "Apoie o AOL durante os testes e seja eternizado. Aponte a câmera para o QR Code ou copie o código Pix…" }) +
    field("Aviso abaixo do botão (Brasil / internacional)", "support_notice", t.support_notice || "", { type: "textarea", rows: 2, placeholder: "QR Code válido apenas para o Brasil. Para transferência internacional, fale com o Ozy no Discord." }) +
    imageField("Imagem do QR Code", "support_qr_image", t.support_qr_image || "") +
    field("Código Pix copia-e-cola (botão Copiar)", "support_pix_code", t.support_pix_code || "", { type: "textarea", rows: 3, hint: "O mesmo código do QR Code, para quem abre o site no próprio celular copiar e colar no banco. Não aparece escrito na página — só é copiado pelo botão. Deixe vazio para manter o código atual." }) +
    imageField("Logotipo do bloco (opcional)", "support_logo", t.support_logo || ""))}
    <div class="admin-actions"><button class="btn btn-gold" type="button" data-act="save-section" data-key="apoiadores">Salvar textos da página</button></div></div>
  <div class="admin-card"><h2>Apoiadores oficiais</h2>
    <div class="admin-actions" style="margin:0 0 18px"><button class="btn btn-gold" type="button" data-act="new-supporter">+ Novo apoiador</button></div>
    ${adminPlus("Apoiadores oficiais", rows || '<p class="admin-empty">Nenhum apoiador ainda.</p>', true)}</div>`;
}
function renderSupporterEditor() {
  const s = state.editingSupporter;
  /* Texto do verso do card: a tabela supporters não tem coluna de
     descrição (Equipe usa desc, Youtubers usa description), então o
     verso fica na config da página, em supporter_back_texts { id: texto }
     dentro de site_content/apoiadores — salvar os textos da página
     mescla com o registro atual e nunca apaga esse mapa. */
  const backTexts = (contentOf("apoiadores") || {}).supporter_back_texts || {};
  const backText = s.id ? (backTexts[s.id] || "") : "";
  return `<div class="admin-card"><h2>${s.id ? "Editar apoiador" : "Novo apoiador"}</h2>
    <p>Dados do apoiador, mostrados na página de Apoiadores no estilo da Equipe.</p>
    <div data-news-form>
      ${adminPlus("Dados do apoiador", field("Nome", "name", s.name || "") +
      field("Cargo / tipo de apoio", "role", s.role || "", { hint: "Ex.: Apoiador Ouro, Apoiador Diamante." }) +
      imageField("Foto", "img", s.img || "") +
      field("Link (opcional)", "link", s.link || "", { hint: "Site ou perfil do apoiador. Deixe vazio se não tiver." }) +
      field("Ordem na lista", "sort", s.sort ?? 0, { type: "number", hint: "Menor aparece primeiro." }), true)}
      ${adminPlus("Verso do card", field("Texto do verso do card", "back_text", backText, { type: "textarea", rows: 4, hint: "Aparece quando o card vira (passar o mouse ou clicar), abaixo do nome — igual à descrição da Equipe. Aceita **negrito**, *itálico* e [palavra](https://...). Vazio = verso como está hoje (cargo e link)." }), true)}
      <div class="admin-actions">
        <button class="btn btn-gold" type="button" data-act="save-supporter">Salvar apoiador</button>
        <button class="btn btn-ghost" type="button" data-act="cancel-supporter">Voltar para a lista</button>
      </div>
    </div></div>`;
}
async function saveSupporter() {
  if (!canEdit("apoiadores")) { toast("Seu acesso não pode editar Apoiadores.", true); return; }
  const s = state.editingSupporter;
  const d = collectForm($("[data-news-form]"));
  if (!String(d.name || "").trim()) { toast("O apoiador precisa de um nome.", true); return; }
  const body = {
    name: String(d.name).trim(),
    role: d.role || "",
    img: d.img || null,
    link: d.link || null,
    sort: Number(d.sort) || 0,
  };
  try {
    let supporterId = s.id;
    if (s.id) await sb(`/rest/v1/supporters?id=eq.${s.id}`, { method: "PATCH", body, prefer: "return=representation" });
    else {
      const created = await sb("/rest/v1/supporters", { method: "POST", body, prefer: "return=representation" });
      supporterId = created && created[0] && created[0].id;
    }
    /* Verso do card no mapa da config da página (ver renderSupporterEditor):
       mescla com o registro atual de apoiadores — nenhum outro campo,
       texto do bloco QR ou verso de outro apoiador é apagado. Texto vazio
       remove só a entrada deste apoiador (verso volta ao padrão). */
    if (supporterId) {
      const current = { ...(contentOf("apoiadores") || {}) };
      const backTexts = { ...(current.supporter_back_texts || {}) };
      const backText = String(d.back_text || "").trim();
      if (backText) backTexts[supporterId] = backText;
      else delete backTexts[supporterId];
      current.supporter_back_texts = backTexts;
      await saveSection("apoiadores", current);
    }
    state.supporters = await sb("/rest/v1/supporters?select=*&order=sort.asc,created_at.asc");
    state.editingSupporter = null;
    renderTab();
    toast("Apoiador salvo.");
  } catch (e) { toast("Erro ao salvar: " + e.message, true); }
}

/* ---------- barra "Últimas Notícias" (ticker) ----------
   Configuração da barra, guardada em site_content, chave "ticker".
   Vazio = padrão do site (a barra continua funcionando como hoje). */
const TICKER_DEFAULTS_ADMIN = {
  title: "Últimas Notícias",
  title_text_color: "",
  title_bg_color: "",
  news_bg_color: "",
  news_bg_image: "",
  news_text_color: "",
  speed: 70,
  count: 3,
  show_logo: true,
};
function tickerEditor() {
  const t = { ...TICKER_DEFAULTS_ADMIN, ...(contentOf("ticker") || {}) };
  const colorRow = (label, name, value, placeholder) => `
    <div class="admin-field"><label>${label}</label>
      <div class="color-row">${colorSwatchHTML(name, value, (String(placeholder).match(/#[0-9a-f]{6}/i) || ["#ffffff"])[0], label)}<input type="text" data-field="${name}" value="${escAttr(value || "")}" placeholder="${placeholder}"></div></div>`;
  return `<div class="admin-card" data-ticker-card><h2>Barra de Notícias</h2>
    <p>Configuração da barra "Últimas Notícias" entre o Hero e o Download. Vazio = padrão do site.</p>
    ${adminPlus("Barra de notícias", field("Título da barra", "ticker_title", t.title || "", { placeholder: "Últimas Notícias" }) +
    `<div class="admin-row">
      ${colorRow("Cor do texto do título", "ticker_title_text_color", t.title_text_color || "", "#f0c75e (vazio = padrão)")}
      ${colorRow("Cor de fundo do título", "ticker_title_bg_color", t.title_bg_color || "", "#1c0302 (vazio = padrão)")}
    </div>
    <div class="admin-row">
      ${colorRow("Cor de fundo das notícias", "ticker_news_bg_color", t.news_bg_color || "", "#160202 (vazio = padrão)")}
      ${colorRow("Cor do texto das notícias", "ticker_news_text_color", t.news_text_color || "", "#f4ead2 (vazio = padrão)")}
    </div>` +
    imageField("Imagem de fundo das notícias", "ticker_news_bg_image", t.news_bg_image || "") +
    `<div class="admin-row">
      ${field("Velocidade (px por segundo)", "ticker_speed", t.speed ?? "", { type: "number", placeholder: "70" })}
      ${field("Quantidade de notícias", "ticker_count", t.count ?? "", { type: "number", placeholder: "3" })}
    </div>` +
    checkField("Mostrar o logotipo entre as notícias", "ticker_show_logo", t.show_logo !== false), true)}
    <div class="admin-actions">
      <button class="btn btn-gold" type="button" data-act="save-ticker">Salvar barra</button>
      <button class="btn btn-ghost btn-small" type="button" data-act="clear-ticker">Remover</button>
    </div></div>`;
}

/* ---------- seções (estilo de todas as seções, num só lugar) ----------
   Um card por seção que o acesso pode editar, só com o editor de estilo.
   O salvar daqui MESCLA o estilo no registro da seção (não apaga slides,
   textos e listas), ao contrário do "save-section" das páginas de conteúdo. */

/* ---------- seções site (ordem das seções de cada página) ----------
   O dono ordena as seções de cada página pública; a ordem fica em
   site_content, chave "section_order": { pagina: [ids...] }, e o site
   (js/main.js) aplica na hora. Menu e rodapé são fixos. Os ids e a
   ordem padrão aqui têm que espelhar SECTION_ORDER_DEFAULTS do
   main.js — seção nova no site entra nos dois lugares. */
const SECTION_ORDER_PAGES = [
  { id: "home", label: "Página inicial", sections: [
    ["hero", "Hero (topo)"], ["ticker", "Últimas notícias (barra)"], ["download", "Download"],
    ["conta", "Conta"], ["classes", "Classes"], ["dungeons", "Dungeons"], ["equipe", "Equipe"],
    ["mapas", "Mapas"], ["faq", "FAQ"],
  ] },
  { id: "novidades", label: "Novidades", sections: [["hero", "Hero (topo)"], ["novidades", "Lista de novidades"]] },
  { id: "dev", label: "DEV (progresso)", sections: [["hero", "Hero (topo)"], ["dev", "Progresso do desenvolvimento"]] },
  { id: "eventos", label: "Eventos", sections: [["hero", "Hero (topo)"], ["eventos", "Eventos (destaque, em breve e anteriores)"]] },
  { id: "youtubers", label: "Youtubers", sections: [["hero", "Hero (topo)"], ["youtubers", "Carrossel de youtubers"]] },
  { id: "apoiadores", label: "Apoiadores", sections: [["hero", "Hero (topo)"], ["apoiadores", "Carrossel de apoiadores"]] },
  { id: "suporte", label: "Suporte", sections: [["hero", "Hero (topo)"], ["suporte", "FAQ e abertura de ticket"]] },
];
/* Mesma junção do site público: id desconhecido fora, seção faltante
   volta na posição padrão relativa — a lista nunca perde seção. */
function resolveSectionOrderAdmin(defaults, config) {
  const known = new Set(defaults);
  const result = [];
  (Array.isArray(config) ? config : []).forEach(id => {
    if (known.has(id) && !result.includes(id)) result.push(id);
  });
  defaults.forEach((id, i) => {
    if (result.includes(id)) return;
    let prev = null;
    for (let j = i - 1; j >= 0; j--) if (result.includes(defaults[j])) { prev = defaults[j]; break; }
    if (prev) { result.splice(result.indexOf(prev) + 1, 0, id); return; }
    let next = null;
    for (let j = i + 1; j < defaults.length; j++) if (result.includes(defaults[j])) { next = defaults[j]; break; }
    if (next) result.splice(result.indexOf(next), 0, id);
    else result.push(id);
  });
  return result;
}
function sectionOrderItemHTML(page, id, label) {
  return `<div class="list-item order-item" draggable="true" data-order-id="${escAttr(id)}">
    <div class="list-item-head menu-item-head">
      <span class="order-grip" aria-hidden="true" title="Arraste para mover">⠿</span>
      <strong>${esc(label)}</strong>
      <span class="list-item-tools">
        <button type="button" class="icon-btn" data-act="item-up" title="Mover para cima" aria-label="Mover ${escAttr(label)} para cima">↑</button>
        <button type="button" class="icon-btn" data-act="item-down" title="Mover para baixo" aria-label="Mover ${escAttr(label)} para baixo">↓</button>
      </span>
    </div>
  </div>`;
}
function renderSecoesSite() {
  const saved = contentOf("section_order");
  const pages = SECTION_ORDER_PAGES.map((page, pi) => {
    const labels = Object.fromEntries(page.sections);
    const defaults = page.sections.map(([id]) => id);
    const order = resolveSectionOrderAdmin(defaults, saved[page.id]);
    const open = pi === 0;
    return `<div class="list-item order-page" data-order-page="${escAttr(page.id)}">
      <div class="list-item-head menu-item-head">
        <button type="button" class="icon-btn menu-toggle" data-act="menu-toggle" aria-expanded="${open}" title="Abrir/fechar">${open ? "−" : "+"}</button>
        <strong>${esc(page.label)}</strong>
        <span class="list-item-tools">
          <button type="button" class="btn btn-ghost btn-small" data-act="order-restore" data-page="${escAttr(page.id)}">Restaurar ordem padrão</button>
        </span>
      </div>
      <div class="menu-item-body"${open ? "" : " hidden"}>
        <div data-list="page_${escAttr(page.id)}">${order.map(id => sectionOrderItemHTML(page, id, labels[id])).join("")}</div>
      </div>
    </div>`;
  }).join("");
  return `<div class="admin-card" data-section="section_order">
    <h2>Ordem Site</h2>
    <p>Ordene as seções de cada página do site: abra a página no +, mova as seções com as setas ↑ ↓ (ou arrastando) e salve — o site principal muda na hora. O menu do topo e o rodapé são fixos e não entram na ordenação. "Restaurar ordem padrão" volta a página para a ordem original (ainda precisa salvar).</p>
    ${pages}
    <div class="admin-actions">
      <button class="btn btn-gold" type="button" data-act="save-section-order">Salvar e publicar</button>
    </div>
  </div>`;
}
/* Lê a ordem atual dos blocos da aba: { pagina: [ids...] }. */
function collectSectionOrder(root) {
  const data = {};
  (root || document).querySelectorAll("[data-order-page]").forEach(pageEl => {
    data[pageEl.dataset.orderPage] = [...pageEl.querySelectorAll(".order-item")]
      .map(el => el.dataset.orderId).filter(Boolean);
  });
  return data;
}

/* Aba "Seções" agrupada por página, na ordem das páginas e, dentro de
   cada uma, na ordem em que as seções aparecem no site (a home respeita
   a ordem atual da aba Ordem Site). Função pura para teste. */
const SECTION_STYLE_GROUPS = [
  { page: "home", label: "Página inicial", items: ["hero", "ticker", "download", "conta", "classes", "dungeons", "equipe", "mapas", "faq"] },
  { page: "novidades", label: "Novidades", items: ["novidades"] },
  { page: "dev", label: "DEV", items: ["progresso"] },
  { page: "eventos", label: "Eventos", items: ["eventos"] },
  { page: "youtubers", label: "Youtubers", items: ["youtubers"] },
  { page: "apoiadores", label: "Apoiadores", items: ["apoiadores"] },
  { page: "suporte", label: "Suporte", items: ["suporte"] },
  { page: "outros", label: "Todas as páginas e outros", items: ["menu", "footer", "servidor"] },
];
const SECTION_STYLE_ITEM_LABELS = { ticker: "Últimas Notícias (barra)", progresso: "Progresso" };
function buildSectionStyleGroups(savedOrder, allowed) {
  const ok = new Set(allowed || []);
  return SECTION_STYLE_GROUPS.map(group => {
    let items = group.items;
    if (group.page === "home") {
      items = resolveSectionOrderAdmin(group.items, savedOrder && savedOrder.home);
    }
    return {
      page: group.page, label: group.label,
      items: items.filter(k => ok.has(k))
        .map(k => ({ key: k, label: SECTION_STYLE_ITEM_LABELS[k] || SCOPE_LABELS[k] || k })),
    };
  }).filter(g => g.items.length);
}
/* Cabeçalho do bloco "+": nome + página + amostras topo/fundo/base. */
function sectionStyleHeadHTML(key, label, pageLabel) {
  if (key === "ticker") {
    return `<strong>${esc(label)}</strong><span class="secoes-head-page">${esc(pageLabel)}</span>`;
  }
  const eff = sectionEffectiveColors(key, (contentOf(key) || {}).section_style || {});
  const dot = (color, title) => `<i class="secoes-dot" title="${escAttr(title)}: ${escAttr(color)}" style="background:${escAttr(color)}"></i>`;
  return `<strong>${esc(label)}</strong><span class="secoes-head-page">${esc(pageLabel)}</span>
    <span class="secoes-head-dots" aria-hidden="true">${dot(eff.top || eff.bg, "Topo")}${dot(eff.bg, "Fundo")}${dot(eff.bottom || eff.bg, "Base")}</span>`;
}
function renderSecoes() {
  const keys = SECTION_STYLE_KEYS.filter(k => canEdit(k) && !(isLinkedYoutuberMod() && k === "youtubers"));
  const allowed = canEdit("ticker") ? [...keys, "ticker"] : keys;
  if (!allowed.length) return `<div class="admin-card"><h2>Sem permissão</h2><p>Este acesso não pode editar o estilo de nenhuma seção.</p></div>`;
  const groups = buildSectionStyleGroups(contentOf("section_order"), allowed);
  /* Cada seção num bloco "+" fechado; abrir/fechar só esconde o corpo
     (hidden), sem re-renderizar — edições não salvas ficam intactas e
     abrir um não fecha os outros. */
  return `<div class="admin-card"><h2>Seções</h2>
    <p>Estilo e botões de cada seção do site público, agrupado por página e na ordem em que aparecem no site. Abra a seção no + para editar fundo, gradientes e os botões da seção.</p></div>`
    + groups.map(group => `<h3 class="secoes-group-title">${esc(group.label)}</h3>`
      + group.items.map(({ key, label }) => {
        if (key === "ticker") {
          return `<div class="admin-card secoes-item">
            <div class="list-item-head menu-item-head secoes-head">
              <button type="button" class="icon-btn menu-toggle" data-act="menu-toggle" aria-expanded="false" title="Abrir/fechar">+</button>
              ${sectionStyleHeadHTML(key, label, group.label)}
            </div>
            <div class="menu-item-body" hidden>${tickerEditor()}</div>
          </div>`;
        }
        const d = contentOf(key);
        return `<div class="admin-card secoes-item" data-section-style="${key}">
          <div class="list-item-head menu-item-head secoes-head">
            <button type="button" class="icon-btn menu-toggle" data-act="menu-toggle" aria-expanded="false" title="Abrir/fechar">+</button>
            ${sectionStyleHeadHTML(key, label, group.label)}
          </div>
          <div class="menu-item-body" hidden>
            <p>Estilo da seção no site público — ${esc(sectionStyleMeta(key).page)}.</p>
            ${adminPlus("Estilo da seção", sectionStyleEditor(key, d), true)}
            ${adminPlus("Botões da seção", sectionButtonsEditor(key))}
            <div class="admin-actions"><button class="btn btn-gold" type="button" data-act="save-section-style" data-key="${key}">Salvar estilo e botões</button></div>
          </div>
        </div>`;
      }).join("")).join("");
}

/* ---------- servidor ---------- */
function renderServidor() {
  const s = state.settings || {};
  const current = s.game_status || "online";
  const label = s.game_status_label || "";
  const opt = (key, title, desc) =>
    `<div class="status-opt ${current === key ? "active" : ""}" data-status="${key}" role="button" tabindex="0">
      <div class="dot"></div><strong>${title}</strong><span>${desc}</span></div>`;
  return `<div class="admin-card"><h2>Status do servidor</h2>
    <p>Escolha o status que aparece como uma bolinha colorida no menu do site. Passe o mouse sobre a bolinha para ver o texto.</p>
    ${adminPlus("Status do servidor", `<div class="status-options" id="statusOptions">
      ${opt("online", "Server On", "Bolinha verde")}
      ${opt("offline", "Server Off", "Bolinha vermelha")}
      ${opt("maintenance", "Manutenção", "Bolinha amarela")}
    </div>` +
    field("Texto do status (mostrado ao passar o mouse)", "game_status_label", label, { hint: "Ex.: Server On, Server Off ou Manutenção." }), true)}
    <div class="admin-actions"><button class="btn btn-gold" type="button" data-act="save-server">Salvar status</button></div></div>`;
}

/* ---------- manutenção (só admin total) ---------- */
/* Trava o site: quando ativada, todas as páginas públicas levam os
   visitantes para /manutencao. O admin continua vendo o site normal
   (sessão do painel) e pode desligar aqui. A configuração fica em
   site_content, chave "manutencao" (sem mudar o banco). */
const MAINT_DEFAULTS = {
  enabled: false,
  title: "Manutenção em andamento",
  message: "Estamos preparando grandes novidades para o mundo de AOL. Volte em breve e aproveite a jornada!",
  image_url: "",
};
function renderManutencao() {
  const d = { ...MAINT_DEFAULTS, ...(contentOf("manutencao") || {}) };
  const enabled = d.enabled === true;
  const opt = (key, active, title, desc) =>
    `<div class="status-opt ${active ? "active" : ""}" data-status="${key === "on" ? "maintenance" : "online"}" data-maint="${key}" role="button" tabindex="0">
      <div class="dot"></div><strong>${title}</strong><span>${desc}</span></div>`;
  return `<div class="admin-card" data-section="manutencao"><h2>Manutenção do site</h2>
    <p>Quando <strong>ativada</strong>, todas as páginas públicas levam os visitantes para a página de manutenção — use para atualizações grandes, sem que ninguém veja bugs no meio do caminho. Você (admin) continua vendo o site normalmente. <strong>Desative</strong> para o site voltar ao normal para todos.</p>
    ${adminPlus("Ligar / desligar a manutenção", `<div class="status-options" id="maintOptions">
      ${opt("on", enabled, "Manutenção ativada", "Site travado para visitantes")}
      ${opt("off", !enabled, "Manutenção desativada", "Site normal para todos")}
    </div>`, true)}
    ${adminPlus("Página de manutenção", field("Título da página de manutenção", "title", d.title || "") +
    field("Mensagem da página de manutenção", "message", d.message || "", { type: "textarea", rows: 3 }) +
    imageField("Imagem da página de manutenção", "image_url", d.image_url || ""))}
    <div class="admin-actions"><button class="btn btn-gold" type="button" data-act="save-maintenance">Salvar manutenção</button>
    <a class="btn btn-ghost" href="/manutencao" target="_blank" rel="noopener">Ver página de manutenção</a>
    <a class="btn btn-ghost" href="/" target="_blank" rel="noopener">Ver site durante manutenção</a></div></div>`;
}

/* ---------- mídia ---------- */
/* Prévia visual de um item enviado, conforme o tipo: imagem/gif mostra a
   imagem, vídeo mostra o primeiro quadro, áudio mostra o player. */
const MEDIA_KIND_LABEL = { image: "Imagem", gif: "GIF", video: "Vídeo", audio: "Áudio" };
/* Assets fixos (lista ASSETS) removidos da galeria: a lista de ocultos
   fica em site_content, chave "galeria_assets_ocultos" ({ assets: [...] }),
   para valer em qualquer navegador. Remover da galeria NÃO apaga o
   arquivo do repositório nem muda onde ele é usado no site. */
function hiddenGalleryAssets() {
  const d = state.content?.galeria_assets_ocultos;
  const list = Array.isArray(d) ? d : (Array.isArray(d?.assets) ? d.assets : []);
  return list.filter(a => ASSETS.includes(a));
}
async function saveHiddenGalleryAssets(list) {
  await sb("/rest/v1/site_content?on_conflict=key", {
    method: "POST", body: { key: "galeria_assets_ocultos", data: { assets: list } },
    prefer: "resolution=merge-duplicates,return=representation",
  });
  state.content.galeria_assets_ocultos = { assets: list };
}
/* Onde este arquivo aparece no conteúdo carregado (site_content, notícias,
   eventos, youtubers/posts, apoiadores, configurações). Conta ocorrências
   do caminho/URL para avisar antes de remover — remover da galeria não
   troca essas referências. */
function mediaRefCount(rawUrl) {
  const url = String(rawUrl || "").trim();
  if (!url) return 0;
  const path = url.replace(/^\/+/, "");
  const needles = [...new Set([url, path, "/" + path])].filter(n => n.length > 3);
  const content = { ...(state.content || {}) };
  delete content.galeria_assets_ocultos;
  const haystack = JSON.stringify([content, state.news, state.events,
    state.youtubers, state.youtuberPosts, state.supporters, state.settings]);
  /* "/assets/x" contém "assets/x": conta só pela forma mais longa que
     aparecer, para não dobrar a mesma referência. */
  for (const n of needles.sort((a, b) => b.length - a.length)) {
    const count = haystack.split(n).length - 1;
    if (count) return count;
  }
  return 0;
}
function mediaStorageKind(url) {
  const u = String(url || "");
  if (/\.public\.blob\.vercel-storage\.com\//.test(u)) return "blob";
  if (/\/storage\/v1\/object\/public\/site-media\//.test(u)) return "supabase";
  if (/^\/?assets\//.test(u)) return "assets";
  return "externo";
}
function mediaRefWarning(url) {
  const refs = mediaRefCount(url);
  return refs
    ? `\n\n⚠️ Este arquivo aparece ${refs} ${refs === 1 ? "vez" : "vezes"} no conteúdo do site. Remover da galeria NÃO troca essas referências — onde ele é usado, continua como está.`
    : "\n\nNão encontrei este arquivo no conteúdo carregado do site.";
}
function galleryItemHTML(m) {
  const kind = m.kind || "image";
  const url = m.url || "";
  const label = `${m.name || m.url} • ${MEDIA_KIND_LABEL[kind] || kind}`;
  const preview = kind === "video"
    ? `<video src="${escAttr(url)}" muted loop playsinline preload="metadata"></video>`
    : kind === "audio"
    ? `<audio src="${escAttr(url)}" controls preload="metadata"></audio>`
    : `<img src="${escAttr(url)}" alt="" loading="lazy">`;
  /* ✕ nos itens de site_media: exclui o registro e, conforme a origem,
     o arquivo (Blob/Supabase) ou só o registro (assets/ e link externo).
     A confirmação explica cada caso e avisa as referências no conteúdo. */
  return `<div class="media-item" data-act="copy-media" data-url="${escAttr(url)}" title="Clique para copiar a URL">${preview}<span>${esc(label)}</span><button type="button" class="media-del" data-act="del-media" data-id="${m.id}" title="Remover esta mídia da galeria">✕</button></div>`;
}
function renderMidia() {
  const items = state.media.map(m =>
    `<div class="list-item"><div class="list-item-head"><strong>${esc(m.name || m.url)}</strong>
      <span class="list-item-tools"><button type="button" class="icon-btn danger" data-act="del-media" data-id="${m.id}">Excluir</button></span></div>
      <p style="color:#6f6a5e;font-size:13px;word-break:break-all">${esc(m.url || "")} • ${esc(m.kind || "image")}</p></div>`).join("");
  return `<div class="admin-card"><h2>Enviar arquivo</h2>
    <p>Envie uma imagem, vídeo, gif ou áudio do seu computador ou celular. O arquivo vai para o Storage do AOL e já fica registrado abaixo, pronto para usar em qualquer campo de mídia do painel.</p>
    ${adminPlus("Enviar arquivo", `<div class="upload-row"><label class="btn btn-gold btn-small">Escolher arquivo<input type="file" data-upload-target="midia" accept="image/*,video/*,audio/*" hidden></label><span class="upload-status"></span></div>
    <p class="hint">Tamanho máximo por arquivo: 100 MB. Para vídeos grandes, prefira colar o link do YouTube.</p>`, true)}</div>
  <div class="admin-card"><h2>Mídia</h2>
    <p>Imagens do site (pasta <code>assets/</code>) e arquivos enviados. Clique num item para copiar o caminho ou a URL e usar no painel. O ✕ remove o item da galeria — a confirmação explica o que acontece com o arquivo em cada caso.</p>
    ${adminPlus("Galeria de mídia", `<div class="media-grid">${ASSETS.filter(a => !hiddenGalleryAssets().includes(a)).map(a => `<div class="media-item" data-act="copy-asset" data-asset="${a}" title="Clique para copiar"><img src="${escAttr(assetUrl(a))}" alt="" loading="lazy"><span>${a}</span><button type="button" class="media-del" data-act="del-asset" data-asset="${a}" title="Remover este asset da galeria">✕</button></div>`).join("")}${state.media.map(galleryItemHTML).join("")}</div>` +
      (hiddenGalleryAssets().length ? `<p class="hint">${hiddenGalleryAssets().length} ${hiddenGalleryAssets().length === 1 ? "asset removido" : "assets removidos"} da galeria (os arquivos continuam no site). <button type="button" class="btn btn-ghost btn-small" data-act="restore-assets">Mostrar de novo na galeria</button></p>` : ""), true)}</div>
  <div class="admin-card"><h2>Registro de mídia (site_media)</h2><p>Links de imagem, vídeo ou gif cadastrados para uso nas notícias.</p>
    ${adminPlus("Adicionar mídia por URL", `<div class="admin-row">
      ${field("Nome", "media_name", "", { placeholder: "Ex.: arte do evento" })}
      ${field("Tipo", "media_kind", "image", { type: "select", options: [{ value: "image", label: "Imagem" }, { value: "video", label: "Vídeo" }, { value: "gif", label: "GIF" }, { value: "audio", label: "Áudio" }] })}
    </div>` +
    field("URL", "media_url", "", { placeholder: "https://... ou assets/..." }) +
    `<div class="admin-actions"><button class="btn btn-gold" type="button" data-act="add-media">Adicionar à mídia</button></div>`)}
    ${adminPlus("Mídia registrada", items || '<p class="admin-empty">Nenhum item registrado.</p>')}</div>`;
}

/* ---------- acessos (só admin total) ---------- */
function scopeChecksHTML(selected, prefix) {
  return `<div class="scope-checks">${SCOPE_OPTIONS.map(o =>
    `<label><input type="checkbox" data-scope="${prefix}" value="${o.key}" ${selected.includes(o.key) ? "checked" : ""}> ${o.label}</label>`).join("")}
    <label><input type="checkbox" data-scope="${prefix}" value="*" ${selected.includes("*") ? "checked" : ""}> Tudo, como o admin</label></div>`;
}
function renderAcessos() {
  const links = ytAccessLinks();
  const rows = state.accesses.map(a => {
    const scope = roleToScope(a.role);
    const isAdminRow = a.role === "admin";
    const linkedId = links[a.user_id] || "";
    const linkedChannel = linkedId ? state.youtubers.find(y => String(y.id) === String(linkedId)) : null;
    return `<div class="list-item" data-access="${a.user_id}">
      <div class="list-item-head"><span><span class="access-login">${esc(a.login || "(sem login registrado)")}</span>
        <span class="scope-chips"><span>${isAdminRow ? "Admin total" : "Moderador"}</span></span></span>
        <span class="list-item-tools">
          ${isAdminRow ? "" : `<button type="button" class="icon-btn" data-act="edit-access" data-id="${a.user_id}">Editar</button>
          <button type="button" class="icon-btn danger" data-act="del-access" data-id="${a.user_id}">Excluir</button>`}
        </span></div>
      <p class="access-meta">Pode editar: ${esc(scopeLabel(scope))}</p>
      ${linkedId ? `<p class="access-meta">Posts do canal: ${esc(linkedChannel ? linkedChannel.name : linkedId)}</p>` : ""}
      <p class="access-meta">ID: ${esc(a.user_id)} • criado em ${esc(String(a.created_at || "").slice(0, 10))}</p>
      <div class="access-editor" hidden>
        ${field("Login (rótulo deste acesso)", "edit_login", a.login || "", { hint: "O nome que aparece na lista. Não muda o e-mail de entrada do acesso." })}
        ${scopeChecksHTML(scope, "edit")}
        ${ytChannelField("edit_yt_channel", linkedId)}
        <div class="admin-actions"><button class="btn btn-gold btn-small" type="button" data-act="save-access" data-id="${a.user_id}">Salvar</button>
        <button class="btn btn-ghost btn-small" type="button" data-act="cancel-access">Cancelar</button></div>
        <p class="hint">O novo escopo e o rótulo passam a valer no próximo login desse acesso.</p>
      </div></div>`;
  }).join("");
  /* Acessos excluídos nesta sessão: a linha saiu do banco, mas a lista
     mostra que o login foi revogado (some ao recarregar a página). */
  const revoked = state.revokedAccesses.map(r =>
    `<div class="list-item"><div class="list-item-head"><span><span class="access-login">${esc(r.login)}</span>
      <span class="scope-chips"><span>Revogado</span></span></span></div>
      <p class="access-meta">Acesso revogado em ${esc(r.when)} — não entra mais no painel.</p></div>`).join("");
  return `<div class="admin-card"><h2>Criar acesso de moderador</h2>
    <p>Defina o login e a senha da pessoa e marque o que ela poderá mudar. A senha vai direto do formulário para o Supabase — ela não fica salva em nenhum arquivo.</p>
    ${adminPlus("Novo acesso de moderador", `<div class="admin-note">A confirmação de e-mail está desligada no projeto: o acesso criado já nasce pronto para entrar, sem precisar confirmar nada.</div>
    <div class="admin-row">
      ${field("Login do moderador", "new_login", "", { placeholder: "ex.: marcos" })}
      ${field("Senha do moderador", "new_password", "", { type: "password", placeholder: "mínimo 6 caracteres" })}
    </div>
    <label style="font-family:var(--font-rune);font-size:11px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:var(--gold)">O que este acesso pode editar</label>` +
    scopeChecksHTML([], "new") +
    ytChannelField("new_yt_channel", "") +
    `<div class="admin-actions">
      <button class="btn btn-ghost btn-small" type="button" data-act="preset-access" data-preset="dashboard">Somente Dashboard</button>
      <button class="btn btn-ghost btn-small" type="button" data-act="preset-access" data-preset="novidades">Somente Novidades</button>
      <button class="btn btn-ghost btn-small" type="button" data-act="preset-access" data-preset="yt-posts">Somente Posts de youtuber</button>
      <button class="btn btn-ghost btn-small" type="button" data-act="preset-access" data-preset="all">Tudo, como o admin</button>
    </div>`, true)}
    <div class="admin-actions"><button class="btn btn-gold" type="button" data-act="create-access">Criar acesso</button></div></div>
  <div class="admin-card"><h2>Acessos criados</h2><p>Quem pode entrar neste painel e o que cada acesso pode editar.</p>
    ${adminPlus("Acessos criados", (rows || '<p class="admin-empty">Nenhum acesso além do admin.</p>') + revoked, true)}</div>`;
}
async function createAccess() {
  const card = $("#adminContent");
  const login = ($('[data-field="new_login"]', card)?.value || "").trim().toLowerCase();
  const password = $('[data-field="new_password"]', card)?.value || "";
  const scope = $$('[data-scope="new"]:checked', card).map(c => c.value);
  const channelId = $('[data-field="new_yt_channel"]', card)?.value || "";
  /* Posts individuais exigem o escopo youtubers (a role continua
     exatamente "mod:youtubers" quando é só isso). */
  if (channelId && !scope.includes("*") && !scope.includes("youtubers")) scope.push("youtubers");
  if (!/^[a-z0-9._-]{3,30}$/.test(login)) { toast("Login inválido: use 3 a 30 letras, números, ponto, _ ou -.", true); return; }
  if (password.length < 6) { toast("A senha precisa de ao menos 6 caracteres.", true); return; }
  if (!scope.length) { toast("Marque ao menos uma seção que este acesso poderá editar.", true); return; }
  const email = login + ADMIN_EMAIL_SUFFIX;
  let created = null;
  try {
    /* Cadastro público (anon): sem o token do admin no header, para não
       misturar as sessões. O user_metadata guarda o escopo do acesso. */
    const res = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
      method: "POST",
      headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, data: { display_name: login, permissions: scope } }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.msg || data.message || `Falha no cadastro (${res.status}).`);
    created = data;
  } catch (e) { toast("Erro ao criar o acesso: " + e.message, true); return; }
  const userId = created?.user?.id;
  if (userId) {
    try {
      await sb("/rest/v1/admin_permissions", {
        method: "POST", body: { user_id: userId, role: scopeToRole(scope), login },
        prefer: "return=representation",
      });
    } catch (e) {
      toast("Conta criada, mas o registro do escopo falhou (" + e.message + "). O escopo ficou salvo no cadastro do usuário e o login deve funcionar mesmo assim.", true);
    }
  }
  /* Vínculo com o canal (Posts individuais), gravado depois do usuário e
     da linha em admin_permissions. Se falhar, a criação NÃO é desfeita:
     o admin ajusta depois em Editar. */
  let linkError = null;
  if (userId && channelId) {
    try { await saveYtAccessLinks({ ...ytAccessLinks(), [userId]: channelId }); }
    catch (e) { linkError = e; }
  }
  try { state.accesses = await sb("/rest/v1/admin_permissions?select=user_id,role,login,created_at&order=created_at.asc"); } catch (e) { /* mantém a lista atual */ }
  renderTab();
  const channelName = channelId ? (state.youtubers.find(y => String(y.id) === String(channelId))?.name || channelId) : "";
  const ready = !!(created?.access_token || created?.session || created?.user?.email_confirmed_at);
  if (linkError) {
    toast(`Acesso "${login}" criado, mas o vínculo com o canal ${channelName} falhou (${linkError.message}). Ajuste o canal em Editar, na lista de acessos.`, true);
  } else if (ready) {
    toast(`Acesso "${login}" criado e pronto para uso.${channelId ? ` Posts do canal: ${channelName}.` : ""} Pode editar: ${scopeLabel(scope)}.`);
  } else {
    toast(`Acesso "${login}" criado, mas aguardando confirmação de e-mail. Confirme o usuário em Supabase > Authentication > Users para ele conseguir entrar.`, true);
  }
}

/* ---------- trocar a própria senha ---------- */
function openPassModal() {
  $("#passModal").hidden = false;
  $("#passError").hidden = true;
  $("#passForm").reset();
  $("#currentPass").focus();
}
function closePassModal() { $("#passModal").hidden = true; }
async function changePassword() {
  const err = $("#passError");
  const current = $("#currentPass").value;
  const next = $("#newPass").value;
  const next2 = $("#newPass2").value;
  err.hidden = true;
  if (!current || !next) { err.textContent = "Preencha a senha atual e a nova senha."; err.hidden = false; return; }
  if (next.length < 6) { err.textContent = "A nova senha precisa de ao menos 6 caracteres."; err.hidden = false; return; }
  if (next !== next2) { err.textContent = "A confirmação não confere com a nova senha."; err.hidden = false; return; }
  const btn = $("#passSaveBtn");
  btn.disabled = true; btn.textContent = "Salvando…";
  try {
    /* Confere a senha atual com um novo login e usa o token novo na troca. */
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email: state.userEmail, password: current }),
    });
    if (!res.ok) throw new Error("Senha atual incorreta.");
    const data = await res.json();
    saveSession(data);
    const upd = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      method: "PUT",
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${state.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ password: next }),
    });
    if (!upd.ok) {
      const d = await upd.json().catch(() => ({}));
      throw new Error(d.msg || d.message || `Falha ao trocar a senha (${upd.status}).`);
    }
    closePassModal();
    toast("Senha alterada com sucesso.");
  } catch (e) { err.textContent = e.message; err.hidden = false; }
  finally { btn.disabled = false; btn.textContent = "Salvar nova senha"; }
}

/* ---------- acesso não permitido (URL direta sem permissão) ---------- */
function renderAccessDenied() {
  const first = firstAllowedTab();
  const back = first
    ? `<a class="btn btn-gold" href="/admin/${first.id}">Voltar para ${esc(first.label)}</a>`
    : `<a class="btn btn-gold" href="/">Voltar para o site</a>`;
  return `<div class="denied-wrap">
    <div class="denied-card">
      <img class="denied-logo" src="/assets/logo-aol-2026.webp" alt="AOL — Adventure of Liberty">
      <span class="denied-seal" aria-hidden="true">${tabIcon("acessos")}</span>
      <h2>Acesso não permitido</h2>
      <p>Esta área do painel não está liberada para o seu acesso.<br>
      Solicite ao adm para liberar esta permissão para você.</p>
      <div class="admin-actions denied-actions">${back}</div>
    </div>
  </div>`;
}

/* ---------- Dashboard Admin (tráfego do site) ----------
   Dados da contagem própria e anônima (api/analytics.js): agregados
   por dia, sem IP, sem rastreador de terceiros, histórico completo
   desde o início da contagem (nada é apagado). Só vê quem tem o
   escopo "dashboard" (ou admin total) — o servidor confere de novo.
   Sub-abas por informação + período dia/semana/mês/ano/todo o tempo,
   sempre separado por dias, com comparação ao período anterior. */
let dashData = null;
let dashTab = "geral";
let dashMode = "mes"; /* dia | semana | mes | ano | tudo */
let dashAnchor = null; /* data de referência AAAA-MM-DD (null = hoje) */
const DASH_CLICKS = [
  ["download", "Download"], ["discord", "Discord"],
  ["pix", "Copiar código Pix"], ["jogar", "Jogar agora"],
];
const DASH_TABS = [
  ["geral", "Visão geral"], ["receita", "💰 Receita"], ["visitas", "Visitas"], ["paginas", "Páginas"],
  ["cliques", "Cliques"], ["tickets", "Tickets"], ["paises", "Países"],
];
let dashReceita = null; /* /api/loja-receita (pedidos reais) ou {erro} */
const DASH_MODES = [
  ["dia", "Dia"], ["semana", "Semana"], ["mes", "Mês"],
  ["ano", "Ano"], ["tudo", "Todo o tempo"],
];
function dashFmt(n) { return Number(n || 0).toLocaleString("pt-BR"); }
function dashToday() { return dashData?.today || new Date().toISOString().slice(0, 10); }
function dashShift(key, delta) {
  const d = new Date(key + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}
function dashDayData(key) {
  return (dashData?.days || {})[key]
    || { visits: 0, pageviews: 0, views: 0, uniques: 0, pages: {}, clicks: {}, countries: {}, tickets: 0 };
}
/* Visita = 1 por dispositivo/navegador por dia (visitante único);
   páginas vistas = cada página aberta. Fallbacks p/ dados antigos. */
function dashVisits(d) { return d.visits ?? d.uniques ?? 0; }
function dashPageviews(d) { return d.pageviews ?? d.views ?? 0; }
function dashClicksTotal(d) {
  return DASH_CLICKS.reduce((a, [k]) => a + ((d.clicks || {})[k] || 0), 0);
}
function dashStarted() {
  if (dashData?.started_at) return dashData.started_at;
  const keys = Object.keys(dashData?.days || {}).sort();
  return keys[0] || dashToday();
}
/* Intervalo [start, end] do período que contém a âncora. Semana
   começa na segunda. "tudo" = do início da contagem até hoje. */
function dashRange(mode, anchor) {
  const today = dashToday();
  const a = anchor || today;
  if (mode === "tudo") return { start: dashStarted(), end: today };
  if (mode === "dia") return { start: a, end: a };
  if (mode === "semana") {
    const dow = (new Date(a + "T12:00:00Z").getUTCDay() + 6) % 7;
    const start = dashShift(a, -dow);
    return { start, end: dashShift(start, 6) };
  }
  if (mode === "ano") return { start: a.slice(0, 4) + "-01-01", end: a.slice(0, 4) + "-12-31" };
  const [y, m] = a.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { start: `${a.slice(0, 7)}-01`, end: `${a.slice(0, 7)}-${String(last).padStart(2, "0")}` };
}
function dashMoveAnchor(mode, anchor, dir) {
  const a = anchor || dashToday();
  if (mode === "dia") return dashShift(a, dir);
  if (mode === "semana") return dashShift(a, dir * 7);
  if (mode === "ano") return `${Number(a.slice(0, 4)) + dir}-01-01`;
  const [y, m] = a.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + dir, 1));
  return d.toISOString().slice(0, 10);
}
function dashKeysBetween(start, end) {
  const out = [];
  for (let k = start; k <= end; k = dashShift(k, 1)) out.push(k);
  return out;
}
/* Agrega um intervalo: totais + série diária separada por dias. O fim
   é cortado em hoje (dia futuro não entra nem como zero). */
function dashAggregateRange(range) {
  const today = dashToday();
  const end = range.end > today ? today : range.end;
  const agg = {
    start: range.start, end, fullEnd: range.end, daily: [],
    visits: 0, pageviews: 0, tickets: 0, clicksTotal: 0,
    clicks: {}, pages: {}, countries: {}, countriesTotal: 0,
  };
  if (range.start > end) return agg;
  for (const key of dashKeysBetween(range.start, end)) {
    const d = dashDayData(key);
    const row = {
      key, visits: dashVisits(d), pageviews: dashPageviews(d),
      tickets: d.tickets || 0, clicks: {}, clicksTotal: dashClicksTotal(d),
      pages: d.pages || {}, countries: d.countries || {},
    };
    for (const [k] of DASH_CLICKS) row.clicks[k] = (d.clicks || {})[k] || 0;
    agg.daily.push(row);
    agg.visits += row.visits; agg.pageviews += row.pageviews;
    agg.tickets += row.tickets; agg.clicksTotal += row.clicksTotal;
    for (const [k] of DASH_CLICKS) agg.clicks[k] = (agg.clicks[k] || 0) + row.clicks[k];
    for (const [k, n] of Object.entries(row.pages)) agg.pages[k] = (agg.pages[k] || 0) + n;
    for (const [k, n] of Object.entries(row.countries)) {
      agg.countries[k] = (agg.countries[k] || 0) + n; agg.countriesTotal += n;
    }
  }
  return agg;
}
/* Período anterior equivalente: mesmo nº de dias decorridos, para a
   comparação ser justa no meio do mês/semana/ano. */
function dashPreviousAggregate(mode, anchor, current) {
  if (mode === "tudo") return null;
  const prevRange = dashRange(mode, dashMoveAnchor(mode, anchor, -1));
  const elapsed = Math.max(1, current.daily.length);
  const end = dashShift(prevRange.start, elapsed - 1);
  return dashAggregateRange({ start: prevRange.start, end: end < prevRange.end ? end : prevRange.end });
}
function dashDelta(cur, prev) {
  const label = { dia: "vs. dia anterior", semana: "vs. semana anterior",
    mes: "vs. mês anterior", ano: "vs. ano anterior" }[dashMode] || "vs. período anterior";
  if (prev == null) return `<small>histórico completo</small>`;
  if (!prev) return cur ? `<span class="dash-delta up">novo</span><small>${label}</small>` : `<small>${label}</small>`;
  const pct = Math.round(((cur - prev) / prev) * 1000) / 10;
  const cls = pct >= 0 ? "up" : "down";
  return `<span class="dash-delta ${cls}">${pct >= 0 ? "▲" : "▼"} ${Math.abs(pct).toLocaleString("pt-BR")}%</span><small>${label}</small>`;
}
function dashDateLabel(key, opts) {
  return new Date(key + "T12:00:00").toLocaleDateString("pt-BR",
    opts || { day: "2-digit", month: "2-digit", year: "numeric" });
}
function dashPeriodLabel(range) {
  if (dashMode === "tudo") return `Todo o tempo · desde ${dashDateLabel(range.start)}`;
  if (dashMode === "dia") return dashDateLabel(range.start, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  if (dashMode === "mes") {
    const s = dashDateLabel(range.start, { month: "long", year: "numeric" });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  if (dashMode === "ano") return `Ano de ${range.start.slice(0, 4)}`;
  return `${dashDateLabel(range.start, { day: "2-digit", month: "2-digit" })} a ${dashDateLabel(range.fullEnd)}`;
}
function renderDashboard() {
  return `<div class="dash-head">
      <div>
        <h2>Dashboard Admin</h2>
        <p>Tráfego e desempenho do site · histórico completo, separado por dias</p>
      </div>
      <div class="dash-head-actions">
        <button type="button" class="btn btn-ghost btn-small" data-dash-refresh>Atualizar</button>
      </div>
    </div>
    <div id="dashControls"></div>
    <div id="dashBody"><p class="admin-loading">Carregando os números do reino…</p></div>`;
}
function paintDashControls(range) {
  const el = $("#dashControls");
  if (!el) return;
  const today = dashToday();
  const anchor = dashAnchor || today;
  const nextStart = dashMode === "tudo" ? null : dashRange(dashMode, dashMoveAnchor(dashMode, anchor, 1)).start;
  const canNext = !!nextStart && nextStart <= today;
  el.innerHTML = `
    <div class="dash-subtabs" role="tablist" aria-label="Informações do Dashboard">
      ${DASH_TABS.map(([k, label]) => `<button type="button" role="tab" data-dash-tab="${k}"
        aria-selected="${dashTab === k}" class="${dashTab === k ? "active" : ""}">${label}</button>`).join("")}
    </div>
    <div class="dash-controls">
      <div class="dash-period" role="group" aria-label="Período">
        ${DASH_MODES.map(([k, label]) => `<button type="button" data-dash-mode="${k}"
          class="${dashMode === k ? "active" : ""}">${label}</button>`).join("")}
      </div>
      <div class="dash-nav">
        <button type="button" class="btn btn-ghost btn-small" data-dash-move="-1"
          ${dashMode === "tudo" ? "disabled" : ""} aria-label="Período anterior">‹ Anterior</button>
        <strong class="dash-period-label">${esc(dashPeriodLabel(range))}</strong>
        <button type="button" class="btn btn-ghost btn-small" data-dash-move="1"
          ${canNext ? "" : "disabled"} aria-label="Próximo período">Próximo ›</button>
        ${dashMode !== "tudo" ? `<label class="dash-date-pick">Ir para
          <input type="date" data-dash-date value="${anchor}" max="${today}" min="${dashStarted()}"></label>` : ""}
      </div>
    </div>`;
  $$("[data-dash-tab]").forEach(b => b.addEventListener("click", () => { dashTab = b.dataset.dashTab; paintDashboard(); }));
  $$("[data-dash-mode]").forEach(b => b.addEventListener("click", () => { dashMode = b.dataset.dashMode; paintDashboard(); }));
  $$("[data-dash-move]").forEach(b => b.addEventListener("click", () => {
    dashAnchor = dashMoveAnchor(dashMode, dashAnchor || dashToday(), Number(b.dataset.dashMove));
    paintDashboard();
  }));
  $("[data-dash-date]")?.addEventListener("change", e => {
    if (e.target.value) { dashAnchor = e.target.value; paintDashboard(); }
  });
}
async function initDashboard() {
  const body = $("#dashBody");
  if (!body) return;
  $("[data-dash-refresh]")?.addEventListener("click", () => { dashData = null; dashReceita = null; initDashboard(); });
  if (dashData) { paintDashboard(); return; }
  try {
    const token = await getValidToken();
    const res = await fetch("/api/analytics", {
      headers: { Authorization: "Bearer " + token },
      cache: "no-store",
    });
    if (res.status === 401 || res.status === 403) {
      body.innerHTML = renderAccessDenied();
      return;
    }
    if (!res.ok) throw new Error("falha");
    dashData = await res.json();
    try {
      const rres = await fetch("/api/loja-receita", {
        headers: { Authorization: "Bearer " + token }, cache: "no-store",
      });
      dashReceita = rres.ok ? await rres.json()
        : { erro: (await rres.json().catch(() => ({}))).message || "Receita indisponível agora." };
    } catch (e) { dashReceita = { erro: "Receita indisponível agora." }; }
    if (!dashAnchor) dashAnchor = dashData.today || null;
    paintDashboard();
  } catch (e) {
    body.innerHTML = `<div class="admin-card"><h2>Não consegui carregar o Dashboard</h2>
      <p>A conexão com o servidor falhou. Tente o botão Atualizar em instantes.</p></div>`;
  }
}
function dashKpi(icon, label, value, deltaHtml) {
  return `<div class="dash-kpi">
      <span class="dash-kpi-ico">${tabIcon(icon)}</span>
      <span class="dash-kpi-label">${label}</span>
      <strong>${typeof value === "number" ? dashFmt(value) : esc(String(value))}</strong>
      <span class="dash-kpi-delta">${deltaHtml || ""}</span>
    </div>`;
}
function dashChartCard(title, unit) {
  return `<section class="dash-card dash-chart-card">
      <header><h3>${title}</h3><span class="dash-live"><i></i>Contagem própria do AOL</span></header>
      <div class="dash-chart-wrap">
        <canvas id="dashChart" aria-label="Gráfico de ${esc(unit)} por dia"></canvas>
        <div class="dash-tooltip" id="dashTooltip" hidden></div>
      </div>
      <footer id="dashChartFoot"></footer>
    </section>`;
}
function dashTableCard(title, head, rowsHtml) {
  return `<section class="dash-card"><header><h3>${title}</h3>
      <span class="dash-live">separado por dias</span></header>
    <div class="dash-table-wrap"><table class="dash-table">
      <thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead>
      <tbody>${rowsHtml || `<tr><td colspan="${head.length}" class="dash-none">Sem dados neste período.</td></tr>`}</tbody>
    </table></div></section>`;
}
function dashDayCell(key) {
  const wd = dashDateLabel(key, { weekday: "short" }).replace(".", "");
  return `<td class="dash-td-day">${dashDateLabel(key, { day: "2-digit", month: "2-digit", year: "numeric" })} <small>${esc(wd)}</small></td>`;
}
function dashTopEntry(map) {
  const e = Object.entries(map || {}).sort((a, b) => b[1] - a[1])[0];
  return e ? { key: e[0], value: e[1] } : null;
}
function dashCountryLabel(code, total) {
  let name = code;
  try { name = new Intl.DisplayNames(["pt-BR"], { type: "region" }).of(code) || code; } catch (e) {}
  const flag = /^[A-Z]{2}$/.test(code)
    ? String.fromCodePoint(...[...code].map(c => 0x1F1E6 + c.charCodeAt(0) - 65)) : "🌐";
  return `${flag} ${esc(name)}${total ? ` · ${Math.round((arguments[2] / total) * 100)}%` : ""}`;
}
function dashBarRows(rows, emptyText) {
  if (!rows.length) return `<p class="dash-none">${emptyText}</p>`;
  const max = Math.max(1, ...rows.map(r => r.value));
  return rows.map(r => `<div class="dash-row">
      <span class="dash-row-label">${r.label}</span>
      <span class="dash-row-value">${dashFmt(r.value)}</span>
      <span class="dash-row-bar"><i style="width:${Math.max(2, Math.round((r.value / max) * 100))}%"></i></span>
    </div>`).join("");
}
function dashPagesRows(agg, limit) {
  return Object.entries(agg.pages).sort((a, b) => b[1] - a[1])
    .slice(0, limit || Infinity)
    .map(([path, value]) => ({
      label: `${esc(path)}${agg.pageviews ? ` · ${Math.round((value / agg.pageviews) * 100)}%` : ""}`,
      value,
    }));
}
function dashCountriesRows(agg, limit) {
  return Object.entries(agg.countries).sort((a, b) => b[1] - a[1])
    .slice(0, limit || Infinity)
    .map(([code, value]) => ({ label: dashCountryLabel(code, agg.countriesTotal, value), value }));
}
function dashClicksList(agg) {
  return DASH_CLICKS.map(([key, label]) => `
      <div class="dash-click-row">
        <span class="dash-click-ico">${tabIcon(key === "pix" ? "apoiadores" : key === "jogar" ? "hero" : key === "discord" ? "novidades" : key)}</span>
        <span>${label}${agg.clicksTotal ? ` · ${Math.round(((agg.clicks[key] || 0) / agg.clicksTotal) * 100)}%` : ""}</span>
        <strong>${dashFmt(agg.clicks[key] || 0)}</strong>
      </div>`).join("");
}
function paintDashboard() {
  const body = $("#dashBody");
  if (!body || !dashData) return;
  const range = dashRange(dashMode, dashAnchor || dashToday());
  paintDashControls(range);
  const agg = dashAggregateRange(range);
  const prev = dashPreviousAggregate(dashMode, dashAnchor || dashToday(), agg);
  const started = dashDateLabel(dashStarted());
  const hasAny = Object.values(dashData.days || {}).some(d => dashVisits(d) > 0);
  const emptyNote = !hasAny
    ? `<div class="dash-empty">✦ A contagem começou em ${started} — os gráficos enchem conforme o site recebe visitas. Nenhum número aqui é inventado.</div>`
    : (agg.daily.length && agg.visits === 0 && agg.pageviews === 0
      ? `<div class="dash-empty">Sem movimento contado neste período. A contagem começou em ${started}; períodos anteriores a isso ficam vazios de verdade.</div>` : "");
  const days = Math.max(1, agg.daily.length);
  const peakOf = field => agg.daily.reduce((a, r) => (r[field] > (a?.[field] ?? -1) ? r : a), null);
  const ratio = agg.visits ? (agg.pageviews / agg.visits) : 0;
  let html = emptyNote, chart = null, week = false;

  if (dashTab === "geral") {
    html += `<div class="dash-kpis">
      ${dashKpi("mapas", "Visitas no período", agg.visits, dashDelta(agg.visits, prev?.visits))}
      ${dashKpi("equipe", "Páginas vistas", agg.pageviews, dashDelta(agg.pageviews, prev?.pageviews))}
      ${dashKpi("download", "Cliques em Download", agg.clicks.download || 0, dashDelta(agg.clicks.download || 0, prev?.clicks.download || 0))}
      ${dashKpi("suporte", "Tickets de suporte", agg.tickets, dashDelta(agg.tickets, prev?.tickets))}
    </div>
    <div class="dash-grid-main">
      ${dashChartCard("Visitas por dia", "visitas")}
      <section class="dash-card"><header><h3>Visitas por dia da semana</h3></header>
        <div class="dash-week" id="dashWeek"></div><footer id="dashWeekFoot"></footer></section>
    </div>
    <div class="dash-grid-bottom">
      <section class="dash-card"><header><h3>Páginas mais visitadas</h3><span class="dash-live">visualizações</span></header>
        ${dashBarRows(dashPagesRows(agg, 6), "Nenhuma página contada neste período.")}</section>
      <section class="dash-card"><header><h3>Cliques importantes</h3></header>${dashClicksList(agg)}</section>
      <section class="dash-card"><header><h3>De onde vêm</h3></header>
        ${dashBarRows(dashCountriesRows(agg, 6), "O país de origem aparece com as primeiras visitas.")}
        ${agg.countriesTotal ? `<p class="dash-none">Total: ${dashFmt(agg.countriesTotal)} visitas com país no período.</p>` : ""}</section>
    </div>`;
    chart = { series: agg.daily.map(r => ({ key: r.key, value: r.visits })), unit: "visitas" };
    week = true;
  } else if (dashTab === "visitas") {
    const peak = peakOf("visits");
    html += `<div class="dash-kpis">
      ${dashKpi("mapas", "Visitas (únicas/dia)", agg.visits, dashDelta(agg.visits, prev?.visits))}
      ${dashKpi("equipe", "Páginas vistas", agg.pageviews, dashDelta(agg.pageviews, prev?.pageviews))}
      ${dashKpi("progresso", "Média de visitas/dia", Math.round(agg.visits / days), dashDelta(Math.round(agg.visits / days), prev ? Math.round(prev.visits / Math.max(1, prev.daily.length)) : null))}
      ${dashKpi("hero", "Páginas por visita", ratio ? ratio.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "0", `<small>${peak && peak.visits ? `pico: ${dashFmt(peak.visits)} em ${dashDateLabel(peak.key, { day: "2-digit", month: "2-digit" })}` : "sem pico ainda"}</small>`)}
    </div>
    <div class="dash-grid-main">${dashChartCard("Visitas por dia", "visitas")}
      <section class="dash-card"><header><h3>Visitas por dia da semana</h3></header>
        <div class="dash-week" id="dashWeek"></div><footer id="dashWeekFoot"></footer></section>
    </div>
    ${dashTableCard("Visitas dia a dia", ["Dia", "Visitas", "Páginas vistas", "Páginas/visita"],
      agg.daily.map(r => `<tr>${dashDayCell(r.key)}<td>${dashFmt(r.visits)}</td><td>${dashFmt(r.pageviews)}</td>
        <td>${r.visits ? (r.pageviews / r.visits).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "—"}</td></tr>`).join(""))}`;
    chart = { series: agg.daily.map(r => ({ key: r.key, value: r.visits })), unit: "visitas" };
    week = true;
  } else if (dashTab === "paginas") {
    const top = dashTopEntry(agg.pages);
    html += `<div class="dash-kpis">
      ${dashKpi("equipe", "Páginas vistas", agg.pageviews, dashDelta(agg.pageviews, prev?.pageviews))}
      ${dashKpi("secoes", "Páginas diferentes", Object.keys(agg.pages).length, `<small>no período</small>`)}
      ${dashKpi("progresso", "Média/dia", Math.round(agg.pageviews / days), dashDelta(Math.round(agg.pageviews / days), prev ? Math.round(prev.pageviews / Math.max(1, prev.daily.length)) : null))}
      ${dashKpi("hero", "Mais visitada", top ? top.key : "—", `<small>${top ? dashFmt(top.value) + " visualizações" : "sem dados"}</small>`)}
    </div>
    <div class="dash-grid-main">${dashChartCard("Páginas vistas por dia", "páginas vistas")}
      <section class="dash-card"><header><h3>Todas as páginas do período</h3><span class="dash-live">visualizações</span></header>
        <div class="dash-scroll-list">${dashBarRows(dashPagesRows(agg), "Nenhuma página contada neste período.")}</div></section>
    </div>
    ${dashTableCard("Páginas dia a dia", ["Dia", "Páginas vistas", "Página mais vista do dia"],
      agg.daily.map(r => { const t = dashTopEntry(r.pages); return `<tr>${dashDayCell(r.key)}<td>${dashFmt(r.pageviews)}</td>
        <td>${t ? `${esc(t.key)} (${dashFmt(t.value)})` : "—"}</td></tr>`; }).join(""))}`;
    chart = { series: agg.daily.map(r => ({ key: r.key, value: r.pageviews })), unit: "páginas vistas" };
  } else if (dashTab === "cliques") {
    html += `<div class="dash-kpis">
      ${dashKpi("download", "Cliques em Download", agg.clicks.download || 0, dashDelta(agg.clicks.download || 0, prev?.clicks.download || 0))}
      ${dashKpi("novidades", "Cliques no Discord", agg.clicks.discord || 0, dashDelta(agg.clicks.discord || 0, prev?.clicks.discord || 0))}
      ${dashKpi("apoiadores", "Copiar código Pix", agg.clicks.pix || 0, dashDelta(agg.clicks.pix || 0, prev?.clicks.pix || 0))}
      ${dashKpi("hero", "Jogar agora", agg.clicks.jogar || 0, dashDelta(agg.clicks.jogar || 0, prev?.clicks.jogar || 0))}
    </div>
    <div class="dash-grid-main">${dashChartCard("Cliques importantes por dia", "cliques")}
      <section class="dash-card"><header><h3>Todos os cliques do período</h3></header>${dashClicksList(agg)}
        <p class="dash-none">Total: ${dashFmt(agg.clicksTotal)} cliques${agg.visits ? ` · ${(agg.clicksTotal / agg.visits).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} por visita` : ""}.</p></section>
    </div>
    ${dashTableCard("Cliques dia a dia", ["Dia", "Download", "Discord", "Pix", "Jogar agora", "Total"],
      agg.daily.map(r => `<tr>${dashDayCell(r.key)}<td>${dashFmt(r.clicks.download)}</td><td>${dashFmt(r.clicks.discord)}</td>
        <td>${dashFmt(r.clicks.pix)}</td><td>${dashFmt(r.clicks.jogar)}</td><td><strong>${dashFmt(r.clicksTotal)}</strong></td></tr>`).join(""))}`;
    chart = { series: agg.daily.map(r => ({ key: r.key, value: r.clicksTotal })), unit: "cliques" };
  } else if (dashTab === "tickets") {
    const peak = peakOf("tickets");
    const activeDays = agg.daily.filter(r => r.tickets > 0).length;
    html += `<div class="dash-kpis">
      ${dashKpi("suporte", "Tickets no período", agg.tickets, dashDelta(agg.tickets, prev?.tickets))}
      ${dashKpi("progresso", "Média/dia", (agg.tickets / days).toLocaleString("pt-BR", { maximumFractionDigits: 1 }), `<small>no período</small>`)}
      ${dashKpi("eventos", "Dias com ticket", activeDays, `<small>de ${dashFmt(agg.daily.length)} dias</small>`)}
      ${dashKpi("hero", "Pico em um dia", peak ? peak.tickets : 0, `<small>${peak && peak.tickets ? dashDateLabel(peak.key) : "sem tickets ainda"}</small>`)}
    </div>
    ${dashChartCard("Tickets de suporte por dia", "tickets")}
    ${dashTableCard("Tickets dia a dia", ["Dia", "Tickets"],
      agg.daily.map(r => `<tr>${dashDayCell(r.key)}<td>${dashFmt(r.tickets)}</td></tr>`).join(""))}`;
    chart = { series: agg.daily.map(r => ({ key: r.key, value: r.tickets })), unit: "tickets" };

  } else if (dashTab === "receita") {
    const R = dashReceita;
    const money = c => (Number(c || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    if (!R || R.erro) {
      html += `<div class="dash-empty">💰 ${esc((R && R.erro) || "Carregando a receita da loja…")}</div>`;
    } else {
      const metodos = [["pix", "Pix (Stripe)"], ["cartao", "Cartão (Stripe)"],
        ["paypal", "PayPal"], ["stripe_outro", "Stripe (método não registrado)"]]
        .filter(([k]) => R.metodos[k] && R.metodos[k].pedidos > 0);
      const maxMet = Math.max(1, ...metodos.map(([k]) => R.metodos[k].receita_cents));
      html += `
      ${R.total.pedidos === 0 ? `<div class="dash-empty">✦ Nenhuma venda paga ainda — a receita aparece aqui em tempo real quando o primeiro pedido for confirmado pelo Pix, cartão ou PayPal. Nenhum número aqui é inventado.</div>` : ""}
      <div class="dash-kpis dash-kpis-receita">
        ${dashKpi("apoiadores", "Receita hoje", money(R.hoje.receita_cents), `<small>${dashFmt(R.hoje.pedidos)} pedido(s)</small>`)}
        ${dashKpi("progresso", "Últimos 7 dias", money(R.d7.receita_cents), `<small>${dashFmt(R.d7.pedidos)} pedido(s)</small>`)}
        ${dashKpi("hero", "Últimos 30 dias", money(R.d30.receita_cents), `<small>${dashFmt(R.d30.pedidos)} pedido(s)</small>`)}
        ${dashKpi("loja", "Ticket médio (30d)", money(R.ticket_medio_cents), `<small>total geral: ${money(R.total.receita_cents)}</small>`)}
      </div>
      <div class="dash-grid-main">
        ${dashChartCard("Receita por dia (30 dias)", "de receita")}
        <section class="dash-card"><header><h3>Por método de pagamento</h3><span class="dash-live">últimos 30 dias</span></header>
          ${metodos.length ? metodos.map(([k, label]) => `
            <div class="dash-row"><span class="dash-row-label">${label} · ${dashFmt(R.metodos[k].pedidos)} pedido(s)</span>
            <span class="dash-row-value">${money(R.metodos[k].receita_cents)}</span>
            <span class="dash-row-bar"><i style="width:${Math.max(2, Math.round((R.metodos[k].receita_cents / maxMet) * 100))}%"></i></span></div>`).join("")
            : `<p class="dash-none">Sem vendas pagas nos últimos 30 dias.</p>`}
          <p class="dash-none">Reembolsos/chargebacks: ${dashFmt(R.reembolsos.pedidos)} pedido(s) · ${money(R.reembolsos.valor_cents)}${R.reembolsos.chargebacks ? ` (${dashFmt(R.reembolsos.chargebacks)} chargeback)` : ""} — fora da receita acima.</p>
          <p class="dash-none">Aguardando pagamento: ${dashFmt(R.aguardando)} pedido(s).</p>
        </section>
      </div>
      <section class="dash-card"><header><h3>Produtos mais vendidos</h3><span class="dash-live">últimos 30 dias</span></header>
        ${R.produtos.length ? R.produtos.map(p => `
          <div class="dash-row"><span class="dash-row-label">${esc(p.nome)} · ${dashFmt(p.qtd)} un.</span>
          <span class="dash-row-value">${money(p.receita_cents)}</span>
          <span class="dash-row-bar"><i style="width:${Math.max(2, Math.round((p.receita_cents / Math.max(1, R.produtos[0].receita_cents)) * 100))}%"></i></span></div>`).join("")
          : `<p class="dash-none">Nenhum produto vendido ainda.</p>`}
      </section>`;
      chart = { series: R.diario.map(r => ({ key: r.dia, value: r.receita_cents })),
        unit: "de receita", fmt: money };
    }
  } else { /* paises */
    const top = dashTopEntry(agg.countries);
    html += `<div class="dash-kpis">
      ${dashKpi("mapas", "Visitas com país", agg.countriesTotal, dashDelta(agg.countriesTotal, prev?.countriesTotal))}
      ${dashKpi("equipe", "Países diferentes", Object.keys(agg.countries).length, `<small>no período</small>`)}
      ${dashKpi("progresso", "Média/dia", Math.round(agg.countriesTotal / days), `<small>visitas com país</small>`)}
      ${dashKpi("hero", "País nº 1", top ? dashCountryLabel(top.key, 0, 0).replace(/<[^>]+>/g, "") : "—",
        `<small>${top ? dashFmt(top.value) + " visitas" : "sem dados"}</small>`)}
    </div>
    <div class="dash-grid-main">${dashChartCard("Visitas com país por dia", "visitas com país")}
      <section class="dash-card"><header><h3>Todos os países do período</h3></header>
        <div class="dash-scroll-list">${dashBarRows(dashCountriesRows(agg), "O país de origem aparece com as primeiras visitas.")}</div></section>
    </div>
    ${dashTableCard("Países dia a dia", ["Dia", "Visitas com país", "País mais presente do dia"],
      agg.daily.map(r => { const t = dashTopEntry(r.countries);
        const total = Object.values(r.countries).reduce((a, n) => a + n, 0);
        return `<tr>${dashDayCell(r.key)}<td>${dashFmt(total)}</td>
        <td>${t ? `${dashCountryLabel(t.key, 0, 0)} (${dashFmt(t.value)})` : "—"}</td></tr>`; }).join(""))}`;
    chart = {
      series: agg.daily.map(r => ({ key: r.key, value: Object.values(r.countries).reduce((a, n) => a + n, 0) })),
      unit: "visitas com país",
    };
  }
  body.innerHTML = html;
  if (chart) paintDashChart(chart.series, chart.unit, chart.fmt);
  if (week) paintDashWeek(agg);
}
function paintDashChart(series, unit, fmt) {
  const fmtV = fmt || dashFmt;
  const canvas = $("#dashChart");
  if (!canvas || !series.length) return;
  const foot = $("#dashChartFoot");
  const total = series.reduce((a, p) => a + p.value, 0);
  const peak = series.reduce((a, p) => (p.value > a.value ? p : a), series[0]);
  if (foot) {
    foot.textContent = total
      ? `Total: ${fmtV(total)} ${unit} · Média: ${fmtV(Math.round(total / series.length))}/dia · Pico: ${fmtV(peak.value)} em ${dashDateLabel(peak.key, { day: "2-digit", month: "2-digit", year: "numeric" })}`
      : `Ainda sem ${unit} contados neste período.`;
  }
  const wrap = canvas.parentElement;
  const W = Math.max(280, wrap.clientWidth || 640);
  const H = 300;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr; canvas.height = H * dpr;
  canvas.style.width = W + "px"; canvas.style.height = H + "px";
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  const padL = 44, padR = 14, padT = 18, padB = 30;
  const iw = W - padL - padR, ih = H - padT - padB;
  const max = Math.max(4, ...series.map(p => p.value)) * 1.15;
  const X = i => padL + (series.length === 1 ? iw / 2 : (i / (series.length - 1)) * iw);
  const Y = v => padT + ih - (v / max) * ih;
  const points = series.map((p, i) => ({ x: X(i), y: Y(p.value), ...p }));

  function smoothPath(pts, dy) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y + dy);
    if (pts.length === 1) { ctx.lineTo(pts[0].x + 1, pts[0].y + dy); return; }
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      ctx.bezierCurveTo(
        p1.x + (p2.x - p0.x) / 6, p1.y + dy + (p2.y - p0.y) / 6,
        p2.x - (p3.x - p1.x) / 6, p2.y + dy - (p3.y - p1.y) / 6,
        p2.x, p2.y + dy);
    }
  }
  function draw(progress) {
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(232,179,60,.14)"; ctx.lineWidth = 1;
    ctx.fillStyle = "rgba(244,234,210,.55)"; ctx.font = "11px system-ui, sans-serif";
    ctx.textAlign = "right";
    for (let g = 0; g <= 4; g++) {
      const v = (max / 4) * g, y = Y(v);
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
      ctx.fillText(fmtV(Math.round(v)), padL - 8, y + 4);
    }
    ctx.textAlign = "center";
    const step = Math.ceil(series.length / 6);
    series.forEach((p, i) => {
      if (i % step && i !== series.length - 1) return;
      ctx.fillText(dashDateLabel(p.key, { day: "2-digit", month: "2-digit" }), X(i), H - 8);
    });
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, padL + iw * progress + 2, H); ctx.clip();
    const layers = [
      { dy: 16, alpha: .10 }, { dy: 10, alpha: .16 }, { dy: 5, alpha: .24 },
    ];
    for (const layer of layers) {
      smoothPath(points, layer.dy);
      ctx.lineTo(points[points.length - 1].x, padT + ih);
      ctx.lineTo(points[0].x, padT + ih);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, padT, 0, padT + ih);
      grad.addColorStop(0, `rgba(255,214,110,${layer.alpha + .12})`);
      grad.addColorStop(1, "rgba(138,100,32,0)");
      ctx.fillStyle = grad; ctx.fill();
    }
    smoothPath(points, 0);
    ctx.lineTo(points[points.length - 1].x, padT + ih);
    ctx.lineTo(points[0].x, padT + ih);
    ctx.closePath();
    const main = ctx.createLinearGradient(0, padT, 0, padT + ih);
    main.addColorStop(0, "rgba(255,224,138,.75)");
    main.addColorStop(.55, "rgba(232,179,60,.38)");
    main.addColorStop(1, "rgba(138,100,32,.02)");
    ctx.fillStyle = main; ctx.fill();
    smoothPath(points, 0);
    ctx.strokeStyle = "#ffe9a8"; ctx.lineWidth = 2.4;
    ctx.shadowColor = "rgba(255,201,71,.9)"; ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.shadowBlur = 0;
    /* ponto único (período de 1 dia) ganha marcador visível */
    if (points.length === 1) {
      ctx.beginPath(); ctx.arc(points[0].x, points[0].y, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#ffe9a8"; ctx.fill();
    }
    ctx.restore();
  }
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) { draw(1); }
  else {
    const t0 = performance.now();
    const tick = now => {
      const p = Math.min(1, (now - t0) / 950);
      draw(1 - Math.pow(1 - p, 3));
      if (p < 1 && document.body.contains(canvas)) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  const tip = $("#dashTooltip");
  canvas.addEventListener("mousemove", e => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    let best = points[0], bd = Infinity;
    for (const p of points) { const d = Math.abs(p.x - mx); if (d < bd) { bd = d; best = p; } }
    if (!best || !tip) return;
    const when = dashDateLabel(best.key, { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });
    tip.innerHTML = `<strong>${fmtV(best.value)}</strong> ${esc(unit)}<br><small>${when}</small>`;
    tip.hidden = false;
    tip.style.left = Math.min(W - 110, Math.max(4, best.x - 50)) + "px";
    tip.style.top = Math.max(2, best.y - 58) + "px";
  });
  canvas.addEventListener("mouseleave", () => { if (tip) tip.hidden = true; });
}
function paintDashWeek(agg) {
  const el = $("#dashWeek");
  if (!el) return;
  const names = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const sums = [0, 0, 0, 0, 0, 0, 0];
  for (const r of agg.daily) sums[new Date(r.key + "T12:00:00Z").getUTCDay()] += r.visits;
  const max = Math.max(1, ...sums);
  const peak = sums.indexOf(Math.max(...sums));
  el.innerHTML = sums.map((v, i) => `
    <div class="dash-week-col${i === peak && v > 0 ? " peak" : ""}">
      <span class="dash-week-value">${v ? dashFmt(v) : ""}</span>
      <div class="dash-week-track"><i style="--h:${Math.max(3, Math.round((v / max) * 100))}%"></i></div>
      <span class="dash-week-name">${names[i]}</span>
    </div>`).join("");
  const foot = $("#dashWeekFoot");
  if (foot) {
    const total = sums.reduce((a, b) => a + b, 0);
    foot.textContent = total
      ? `${["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"][peak]} com maior movimento no período.`
      : "Os dias da semana aparecem conforme as visitas chegam.";
  }
  requestAnimationFrame(() => el.classList.add("in"));
}


/* ---------- AOL 2 / Imagens do site (aba removida do menu) ----------
   A aba "AOL 2 · Imagens" saiu do painel (pedido do Kaue): sem item
   em TABS/MENU_GROUPS/NAV_ORDER e /admin/aol2 redireciona para
   /admin/midia. As funções editoras abaixo ficam preservadas (não
   deletadas) porque as abas próprias/Mídia editam as mesmas chaves
   de site_content e o snapshot pode reaproveitá-las; nenhuma é
   chamada pelo menu.
   Página única e organizada com TODAS as imagens e textos das seções
   do AOL 2 (hero/chips, download, conta, equipe, classes, mapas —
   Red Forest —, dungeons — Ninho da Aranha —, novidades, eventos,
   DEV, youtubers, apoiadores, suporte, FAQ, rodapé e menu).
   Regras de segurança/dados:
   - nada de chave nova solta: salva nas chaves reais já usadas
     (site_content: hero, classes, mapas, dungeons, equipe, download,
     conta, progresso, suporte, faq, menu, links, footer, novidades,
     eventos, youtubers, apoiadores, ticker) e nas tabelas reais
     (news_posts, events, youtubers, youtuber_posts, supporters);
   - artes que hoje só existem fixas no front AOL 2 (ART.* em
     aol2-src/src/aol2/assets.ts) ficam num sub-objeto "aol2" dentro
     da chave da própria seção (ex.: hero.aol2.bg_image) — salvam de
     verdade no banco, sem apagar nenhum campo existente, e o front
     passa a mostrar assim que ler esse sub-objeto;
   - salvar MESCLA com o registro atual: listas, section_style,
     layout, Pix, filhos do menu etc. nunca são apagados por aqui;
   - permissão por seção: cada grupo só abre/salva com o escopo da
     própria seção (admin total vê tudo); youtuber vinculado não vê
     o grupo Youtubers (continua só nos Posts dele);
   - adicionar/remover/reordenar itens continua nas abas próprias
     (link em cada grupo); aqui edita imagem+texto de cada item.
   Estado real do front AOL 2 hoje (aol2-src/src/api.ts): lê ao vivo
   classes, equipe e novidades (news_posts). O resto do AOL 2 ainda
   usa arte/texto fixo no código — por isso cada grupo traz o selo
   "Ao vivo no AOL 2" ou "Salva no banco · front AOL 2 ainda fixo". */
const AOL2_ART = {
  hero: "assets/hero-mundo.webp", logo: "assets/logo-aol-2026.webp",
  classesBg: "assets/hero-classes.webp", gates: "assets/hero-cta.webp",
  forest: "assets/hero-red-forest.webp", spider: "assets/media/capa-raid-aranha.webp",
  contaHero: "assets/media/conta-hero-pagina.webp",
  downloadPc: "assets/media/icones/icone-computador.svg",
  downloadMobile: "assets/media/icones/icone-android.svg",
  confira: "assets/media/confira-ultimas-novidades.webp",
  bannerEventos: "assets/banner-eventos.webp",
  bannerYoutubers: "assets/banner-youtubers.webp",
  bannerApoiadores: "assets/banner-apoiadores.webp",
};
const AOL2_GROUPS = [
  { id: "hero", label: "Hero e chips", scope: "hero", tab: "hero", status: "saved" },
  { id: "download", label: "Download", scope: "download", tab: "download", status: "saved" },
  { id: "conta", label: "Conta (cards)", scope: "conta", tab: "conta", status: "saved" },
  { id: "classes", label: "Classes", scope: "classes", tab: "classes", status: "live" },
  { id: "mapas", label: "Mapas · Red Forest", scope: "mapas", tab: "mapas", status: "saved" },
  { id: "dungeons", label: "Dungeons · Ninho da Aranha", scope: "dungeons", tab: "dungeons", status: "saved" },
  { id: "equipe", label: "Equipe", scope: "equipe", tab: "equipe", status: "live" },
  { id: "novidades", label: "Novidades", scope: "novidades", tab: "novidades", status: "mixed" },
  { id: "eventos", label: "Eventos", scope: "eventos", tab: "eventos", status: "saved" },
  { id: "progresso", label: "DEV / Progresso", scope: "progresso", tab: "progresso", status: "saved" },
  { id: "youtubers", label: "Youtubers", scope: "youtubers", tab: "youtubers", status: "saved" },
  { id: "apoiadores", label: "Apoiadores", scope: "apoiadores", tab: "apoiadores", status: "saved" },
  { id: "suporte", label: "Suporte", scope: "suporte", tab: "suporte", status: "saved" },
  { id: "faq", label: "FAQ", scope: "faq", tab: "faq", status: "saved" },
  { id: "menu", label: "Menu e links", scope: "menu", tab: "menu", status: "saved" },
  { id: "footer", label: "Rodapé", scope: "footer", tab: "footer", status: "saved" },
];
function aol2StatusBadge(status) {
  if (status === "live") return `<span class="aol2-badge aol2-badge-live">Ao vivo no AOL 2</span>`;
  if (status === "mixed") return `<span class="aol2-badge aol2-badge-mixed">Capas ao vivo · banners salvam no banco</span>`;
  return `<span class="aol2-badge">Salva no banco · front AOL 2 ainda usa arte fixa</span>`;
}
function aol2CanGroup(g) {
  if (g.id === "youtubers" && isLinkedYoutuberMod()) return false;
  return canEdit(g.scope);
}
function aol2Group(g, desc, bodyHTML) {
  if (!aol2CanGroup(g)) {
    return `<div class="admin-card aol2-card aol2-locked" id="aol2-${g.id}">
      <div class="aol2-card-head"><h2>${esc(g.label)}</h2>${aol2StatusBadge(g.status)}</div>
      <p>Seu acesso não pode editar esta seção. ${g.id === "youtubers" && isLinkedYoutuberMod()
        ? `Você edita as capas dos posts do seu canal em <a href="/admin/posts">Posts</a>.`
        : `Quem tiver o escopo “${esc(g.scope)}” edita aqui ou na aba <a href="/admin/${g.tab}">${esc(g.label)}</a>.`}</p></div>`;
  }
  return `<div class="admin-card aol2-card" id="aol2-${g.id}" data-aol2-group="${g.id}">
    <div class="aol2-card-head"><h2>${esc(g.label)}</h2>${aol2StatusBadge(g.status)}</div>
    <p>${desc} <a class="aol2-tab-link" href="/admin/${g.tab}">Abrir aba completa (adicionar, remover e reordenar) ↗</a></p>
    ${bodyHTML}
    <div class="admin-actions aol2-save-row">
      <button class="btn btn-gold" type="button" data-act="save-aol2" data-group="${g.id}">Salvar ${esc(g.label)}</button>
    </div></div>`;
}
function aol2Item(list, idx, title, bodyHTML, extra = "") {
  return `<div class="aol2-item" data-aol2-item="${list}" data-idx="${idx}" ${extra}>
    <div class="aol2-item-head"><strong>${esc(title)}</strong></div>${bodyHTML}</div>`;
}
function aol2ItemsGrid(html) { return html ? `<div class="aol2-grid">${html}</div>` : ""; }
const aol2Arr = v => (Array.isArray(v) ? v : []);
const aol2Obj = v => (v && typeof v === "object" && !Array.isArray(v) ? v : {});

function renderAol2() {
  const hero = contentOf("hero"), heroA = aol2Obj(hero.aol2);
  const download = contentOf("download"), dlA = aol2Obj(download.aol2);
  const conta = contentOf("conta"), contaPg = aol2Obj(conta.pagina);
  const classes = contentOf("classes"), mapas = contentOf("mapas"), dungeons = contentOf("dungeons");
  const equipe = contentOf("equipe"), novidades = contentOf("novidades"), novA = aol2Obj(novidades.aol2);
  const eventos = contentOf("eventos"), evA = aol2Obj(eventos.aol2);
  const progresso = Object.keys(contentOf("progresso")).length ? contentOf("progresso") : PROGRESSO_DEFAULT;
  const youtubers = contentOf("youtubers"), apoiadores = contentOf("apoiadores");
  const suporte = Object.keys(contentOf("suporte")).length ? contentOf("suporte") : SUPORTE_DEFAULT;
  const faq = contentOf("faq"), menu = contentOf("menu"), links = contentOf("links"), footer = contentOf("footer");
  const ticker = contentOf("ticker");
  const G = Object.fromEntries(AOL2_GROUPS.map(g => [g.id, g]));

  /* Slides do hero sempre em 3 posições editáveis — 1 principal,
     2 apoiador, 3 vídeo — cada um com imagem/vídeo, textos e botão.
     Slide já salvo manda (inclusive campo apagado de propósito);
     posição que ainda não existe nasce com a arte/texto oficial
     atual. Slides extras já salvos (4+) continuam aparecendo. */
  const heroSlideDefaults = [
    { img: AOL2_ART.hero, kicker: "AOL — Adventure of Liberty", title: "Lute pela Liberdade",
      chip_1: "Alpha Fechado", chip_2: "PC + Android", chip_3: "MMORPG Épico",
      text: "Embarque em uma aventura lendária em Adventure of Liberty: explore mapas encantados, encare dungeons desafiadoras com o seu grupo e lute pela liberdade neste MMORPG épico.",
      thumb: "Principal", cta_label: "Jogar agora", cta_href: "/conta" },
    { img: AOL2_ART.bannerApoiadores, kicker: "Comunidade", title: "Apoiadores oficiais",
      text: "Quem acredita no AOL e ajuda o jogo a crescer: conheça os apoiadores oficiais de Adventure of Liberty.",
      thumb: "Apoiadores", cta_label: "Ver apoiadores", cta_href: "/apoiadores" },
    { img: "assets/media/1796995952989-video-do-arcano-masculino-com-giro-360.mp4",
      poster: AOL2_ART.gates, kicker: "Vídeo", title: "Adventure of Liberty em movimento",
      text: "", thumb: "Vídeo", cta_label: "Download — Versão Alpha", cta_href: "/download" },
  ];
  const savedSlides = aol2Arr(hero.slides);
  const heroSlides = heroSlideDefaults
    .map((d, i) => ({ ...d, ...(savedSlides[i] || {}) }))
    .concat(savedSlides.slice(3));
  const heroSlideName = (s, i) =>
    i === 0 ? "Slide 1 — Principal" : i === 1 ? "Slide 2 — Apoiador" : i === 2 ? "Slide 3 — Vídeo"
    : `Slide ${i + 1} — ${s.title || "sem título"}`;
  const classItems = aol2Arr(classes.items).length ? classes.items : [
    { id: "mago", name: "Mago", tag: "Dano mágico • Longo alcance", img: "assets/media/1796995940258-video-do-mago-com-cajado-e-giro-360-2.mp4", icon_image: "assets/media/1797136829568-mago.webp", desc: "" },
    { id: "curandeiro", name: "Curandeiro", tag: "Cura • Suporte", img: "assets/media/1796964851387-trailer-curandeiro-360-2.mp4", icon_image: "assets/media/1797136842587-curandeiro.webp", desc: "" },
    { id: "assassino", name: "Assassino", tag: "Dano físico • Agilidade", img: "assets/media/1796963746338-trailer-assassino-360-nome-na-frente.mp4", icon_image: "assets/media/1797136857208-assassino.webp", desc: "" },
    { id: "guerreiro", name: "Guerreiro", tag: "Tanque • Linha de frente", img: "assets/media/1796964398646-trailer-guerreiro-360-corpo-inteiro-2.mp4", icon_image: "assets/media/1797136871370-guerreiro.webp", desc: "" },
    { id: "arcano", name: "Arcano", tag: "Magia angelical • Penas de luz", img: "assets/media/1796995952989-video-do-arcano-masculino-com-giro-360.mp4", icon_image: "assets/media/1797136880956-arcano.webp", desc: "" },
  ];
  const mapaItems = aol2Arr(mapas.items).length ? mapas.items : [{
    id: "red-forest", name: "RED FOREST", tag: "Mapa • O primeiro mapa", img: AOL2_ART.forest,
    desc: "Uma floresta encantada de árvores vermelhas gigantes e cogumelos colossais banhados pela luz do sol: explore as trilhas da Red Forest, enfrente suas criaturas e descubra os segredos escondidos entre as raízes.",
  }];
  const dungeonItems = aol2Arr(dungeons.items).length ? dungeons.items : [{
    id: "ninho-da-aranha", name: "NINHO DA ARANHA", tag: "Dungeon • 8 jogadores", img: AOL2_ART.spider,
    desc: "Desça às profundezas de uma caverna tomada por teias, ovos venenosos e névoa verde: o Ninho da Aranha é uma dungeon para 8 jogadores, com um grande desafio esperando no coração do ninho.", desc2: "",
  }];
  const teamItems = aol2Arr(equipe.members);
  const dlCards = aol2Arr(download.cards).length ? download.cards : [
    { title: "Versão Para Computador", desc: "", btn_label: "Baixar para PC", btn_link: "", img: AOL2_ART.downloadPc },
    { title: "Versão Para Android", desc: "", btn_label: "Baixar para Android", btn_link: "", img: AOL2_ART.downloadMobile },
  ];
  const contaCards = aol2Arr(conta.aol2_cards).length ? conta.aol2_cards : [
    { title: "Criar conta", text: "Entre no reino com o seu nome de herói.", href: "/conta", img: "assets/media/icones/icone-criar-conta.svg" },
    { title: "Recuperar senha", text: "Recupere pelo e-mail em poucos instantes.", href: "/conta#senha", img: "assets/media/icones/icone-recuperar-senha.svg" },
    { title: "Gerenciar Conta", text: "Personagem, moedas, amigos e segurança.", href: "/gerenciar-conta", img: "assets/media/icones/icone-gerenciar-conta.svg" },
  ];
  const menuItems = aol2Arr(menu.items).length ? menu.items : [
    { label: "Início", href: "/" }, { label: "Novidades", href: "/novidades" },
    { label: "Eventos", href: "/eventos" }, { label: "DEV", href: "/dev" },
    { label: "Youtubers", href: "/youtubers" }, { label: "Apoiadores", href: "/apoiadores" },
    { label: "Download", href: "/download" }, { label: "Suporte", href: "/suporte" },
  ];

  const chips = AOL2_GROUPS.map(g =>
    `<a class="aol2-chip${aol2CanGroup(g) ? "" : " aol2-chip-locked"}" href="#aol2-${g.id}">${esc(g.label)}</a>`).join("");

  return `<div class="admin-card aol2-hero-card">
      <div class="aol2-card-head"><h2>AOL 2 / Imagens do site</h2><span class="aol2-badge aol2-badge-live">Tudo num lugar só</span></div>
      <p>Todas as imagens e textos das seções do AOL 2, organizados por seção, com <strong>upload e prévia</strong> em cada campo de imagem (mesmo padrão das outras abas: enviar arquivo, colar URL ou escolher uma mídia do site). Salvar grava nas <strong>chaves e tabelas reais</strong> do Supabase, mesclando com o que já existe — nada é apagado.</p>
      <p class="aol2-note"><strong>Honestidade do estado atual:</strong> o front AOL 2 já lê ao vivo <strong>Classes, Equipe e capas das Novidades</strong>. Nas outras seções ele ainda usa arte fixa no código, então o selo de cada grupo diz a verdade: salvar aqui grava no banco na hora, e a troca visual nessas seções acontece quando o front passar a ler a chave (o valor já fica pronto e editável). Os chips de tipo/data/tempo de leitura da novidade aberta são calculados pelo site, não são texto editável.</p>
      ${state.contentReady ? "" : needSetup()}
      <nav class="aol2-chips" aria-label="Seções do AOL 2">${chips}</nav>
    </div>` +

  aol2Group(G.hero, "Fundo do topo, logotipo, chip (eyebrow), título, subtítulo, botões e cada slide com sua imagem, miniatura e botão.",
    adminPlus("Hero do AOL 2", imageField("Imagem de fundo do hero (AOL 2)", "aol2_bg_image", heroA.bg_image || AOL2_ART.hero) +
      imageField("Logotipo do hero", "logo", hero.logo || AOL2_ART.logo) +
      field("Botão secundário do slide 1 (Download)", "aol2_secondary_label", heroA.secondary_label ?? "Download — Versão Alpha", { hint: "Os textos do hero (kicker, título, chips, texto e botão principal) são editados em cada slide, logo abaixo. Apagar um texto esconde só ele, sem deixar espaço." }), true) +
    adminPlus("Slides do hero — 1 principal · 2 apoiador · 3 vídeo (imagem, textos e botão de cada um)", aol2ItemsGrid(heroSlides.map((s, i) =>
      aol2Item("slides", i, heroSlideName(s, i),
        imageField("Imagem / vídeo do slide", "img", s.img || "") +
        imageField("Imagem mobile (opcional)", "img_mobile", s.img_mobile || "") +
        imageField("Pôster do vídeo (opcional)", "poster", s.poster || "") +
        `<div class="admin-row">${field("Kicker — texto pequeno (vazio some)", "kicker", s.kicker ?? "")}${field("Título (vazio some)", "title", s.title ?? "")}</div>` +
        `<div class="admin-row">${field("Chip 1 (vazio some)", "chip_1", s.chip_1 ?? "")}${field("Chip 2 (vazio some)", "chip_2", s.chip_2 ?? "")}${field("Chip 3 (vazio some)", "chip_3", s.chip_3 ?? "")}</div>` +
        field("Texto (vazio some)", "text", s.text ?? "", { type: "textarea", rows: 2 }) +
        `<div class="admin-row">${field("Miniatura (rótulo do chip)", "thumb", s.thumb || "")}${field("Botão (texto; vazio esconde)", "cta_label", s.cta_label ?? s.cta ?? "")}</div>` +
        field("Botão (destino)", "cta_href", s.cta_href || "") +
        checkField("Esconder o logotipo neste slide", "hide_logo", !!s.hide_logo))).join("")), true) +
    (canEdit("ticker") ? adminPlus("Barra de notícias (chip do topo)",
      field("Título da barra", "ticker_title", ticker.title || "") +
      imageField("Imagem de fundo das notícias da barra", "ticker_news_bg_image", ticker.news_bg_image || "") +
      checkField("Mostrar o logotipo entre as notícias", "ticker_show_logo", ticker.show_logo !== false)) : "")) +

  aol2Group(G.download, "Wallpaper, textos, chip “Versão Alpha” e os cards de PC/Android com imagem, texto e botão.",
    adminPlus("Textos e wallpaper", `<div class="admin-row">${field("Eyebrow", "eyebrow", download.eyebrow ?? "Download")}${field("Título", "heading", download.heading ?? "Sua jornada começa aqui")}</div>` +
      field("Introdução (AOL 2)", "aol2_intro", dlA.intro ?? "Baixe direto, sem página intermediária: a Versão Alpha do AOL para computador e para Android.", { type: "textarea", rows: 2 }) +
      field("Chip dos cards", "aol2_chip", dlA.chip ?? "Versão Alpha") +
      imageField("Wallpaper do Download", "wallpaper", download.wallpaper || "assets/download-fundo.webp"), true) +
    adminPlus("Cards de download", aol2ItemsGrid(dlCards.map((c, i) =>
      aol2Item("cards", i, `Card — ${c.title || "sem título"}`,
        imageField("Ícone do card (oficial editável)", "img", c.img && /icone|icon/i.test(c.img) ? c.img : (i === 0 ? AOL2_ART.downloadPc : AOL2_ART.downloadMobile)) +
        field("Título do card", "title", c.title || "") +
        field("Descrição", "desc", c.desc || "", { type: "textarea", rows: 2 }) +
        `<div class="admin-row">${field("Texto do botão", "btn_label", c.btn_label || "")}${field("Link do botão", "btn_link", c.btn_link || "")}</div>`)).join("")), true)) +

  aol2Group(G.conta, "Textos da seção Conta, hero da página /conta e os 3 cards (Criar conta, Recuperar senha, Gerenciar Conta) com imagem de fundo. Só visual/texto: formulário e servidor do jogo não mudam.",
    adminPlus("Textos da seção Conta", `<div class="admin-row">${field("Eyebrow", "eyebrow", conta.eyebrow ?? "")}${field("Título", "heading", conta.heading ?? "")}</div>` +
      field("Descrição", "intro", conta.intro ?? "", { type: "textarea", rows: 3 }) +
      `<div class="admin-row">${field("Botão Criar conta", "button_label", conta.button_label ?? "")}${field("Link Recuperar senha", "recover_label", conta.recover_label ?? "")}</div>` +
      `<div class="admin-row">${field("Card Gerenciar Conta", "manage_label", conta.manage_label ?? "")}${field("Nota", "note", conta.note ?? "")}</div>` +
      imageField("Imagem da hero da página Conta", "pagina_hero_image", contaPg.hero_image || AOL2_ART.contaHero), true) +
    adminPlus("Cards da Conta (AOL 2)", aol2ItemsGrid(contaCards.map((c, i) =>
      aol2Item("aol2_cards", i, `Card — ${c.title || "sem título"}`,
        imageField("Ícone do card (oficial editável)", "img", c.img && /icone|icon/i.test(c.img) ? c.img : ["assets/media/icones/icone-criar-conta.svg","assets/media/icones/icone-recuperar-senha.svg","assets/media/icones/icone-gerenciar-conta.svg"][i] || "") +
        field("Título", "title", c.title || "") +
        field("Texto", "text", c.text || "", { type: "textarea", rows: 2 }) +
        field("Destino (href)", "href", c.href || "", { hint: "Destinos atuais: /conta, /conta#senha e /gerenciar-conta. Mudar aqui não muda a ligação com o servidor." }))).join("")), true)) +

  aol2Group(G.classes, "Cada classe com vídeo/imagem, arte duo (pôster/ícone), chip de função e descrição. O AOL 2 lê esta chave ao vivo.",
    adminPlus("Textos da seção", `<div class="admin-row">${field("Eyebrow", "eyebrow", classes.eyebrow ?? "Escolha o seu destino")}${field("Título", "heading", classes.heading ?? "Cinco classes lendárias")}</div>` +
      field("Introdução", "intro", classes.intro ?? "", { type: "textarea", rows: 3 }), true) +
    adminPlus("Classes", aol2ItemsGrid(classItems.map((c, i) =>
      aol2Item("items", i, `Classe — ${c.name || "sem nome"}`,
        `<div class="admin-row">${field("ID", "id", c.id || "")}${field("Nome", "name", c.name || "")}</div>` +
        imageField("Vídeo ou imagem da classe", "img", c.img || "") +
        imageField("Arte duo / pôster / ícone", "icon_image", c.icon_image || "") +
        field("Chip / função (tag)", "tag", c.tag || "") +
        field("Descrição", "desc", c.desc || "", { type: "textarea", rows: 3 }))).join("")), true)) +

  aol2Group(G.mapas, "Mapas do mundo — a <strong>Red Forest</strong> já vem com a imagem oficial atual e upload para trocar.",
    adminPlus("Textos da seção", `<div class="admin-row">${field("Eyebrow", "eyebrow", mapas.eyebrow ?? "Explore o mundo")}${field("Título", "heading", mapas.heading ?? "Mapas")}</div>`, true) +
    adminPlus("Mapas", aol2ItemsGrid(mapaItems.map((m, i) =>
      aol2Item("items", i, `Mapa — ${m.name || "sem nome"}`,
        `<div class="admin-row">${field("ID", "id", m.id || "")}${field("Nome", "name", m.name || "")}</div>` +
        imageField("Imagem do mapa (upload ou URL)", "img", m.img || AOL2_ART.forest) +
        field("Chip / tag", "tag", m.tag || "") +
        field("Descrição", "desc", m.desc || "", { type: "textarea", rows: 3 }))).join("")), true)) +

  aol2Group(G.dungeons, "Dungeons — o <strong>Ninho da Aranha</strong> já vem com a imagem oficial atual e upload para trocar.",
    adminPlus("Textos da seção", `<div class="admin-row">${field("Eyebrow", "eyebrow", dungeons.eyebrow ?? "Explore o mundo")}${field("Título", "heading", dungeons.heading ?? "Dungeons")}</div>` +
      field("Introdução", "intro", dungeons.intro ?? "", { type: "textarea", rows: 2 }), true) +
    adminPlus("Dungeons", aol2ItemsGrid(dungeonItems.map((d, i) =>
      aol2Item("items", i, `Dungeon — ${d.name || "sem nome"}`,
        `<div class="admin-row">${field("ID", "id", d.id || "")}${field("Nome", "name", d.name || "")}</div>` +
        imageField("Imagem da dungeon (upload ou URL)", "img", d.img || AOL2_ART.spider) +
        field("Chip / tag", "tag", d.tag || "") +
        field("Descrição", "desc", d.desc || "", { type: "textarea", rows: 3 }) +
        field("Descrição 2", "desc2", d.desc2 || "", { type: "textarea", rows: 2 }))).join("")), true)) +

  aol2Group(G.equipe, "Cada membro com foto/vídeo, função e descrição. O AOL 2 lê esta chave ao vivo.",
    adminPlus("Textos da seção", `<div class="admin-row">${field("Eyebrow", "eyebrow", equipe.eyebrow ?? "Quem faz o jogo")}${field("Título", "heading", equipe.heading ?? "A Equipe")}</div>` +
      field("Introdução", "intro", equipe.intro ?? "", { type: "textarea", rows: 2 }), true) +
    adminPlus("Membros", teamItems.length ? aol2ItemsGrid(teamItems.map((m, i) =>
      aol2Item("members", i, `Membro — ${m.name || "sem nome"}`,
        `<div class="admin-row">${field("Nome", "name", m.name || "")}${field("Função", "role", m.role || "")}</div>` +
        imageField("Foto / vídeo (fundo transparente)", "img", m.img || "") +
        field("Descrição", "desc", m.desc || "", { type: "textarea", rows: 3 }))).join(""))
      : `<p class="admin-empty">Nenhum membro salvo ainda — adicione na aba Equipe.</p>`, true)) +

  aol2Group(G.novidades, "Banner da página, arte “Confira as últimas novidades”, textos e a capa de cada notícia (capa/título/resumo salvam na tabela news_posts, que o AOL 2 lê ao vivo).",
    adminPlus("Página de Novidades", `<div class="admin-row">${field("Eyebrow", "aol2_eyebrow", novA.eyebrow ?? "Novidades de Liberty")}${field("Título", "aol2_heading", novA.heading ?? "Novidades")}</div>` +
      field("Introdução", "aol2_intro", novA.intro ?? "", { type: "textarea", rows: 2 }) +
      imageField("Banner / fundo do topo (AOL 2)", "aol2_hero_bg", novA.hero_bg || AOL2_ART.spider) +
      imageField("Arte “Confira as últimas novidades”", "aol2_confira_image", novA.confira_image || AOL2_ART.confira) +
      imageField("Wallpaper da página (fundo da seção)", "novidades_wallpaper", (aol2Obj(novidades.section_style).background_image) || ""), true) +
    adminPlus("Capas das notícias", state.news.length ? aol2ItemsGrid(state.news.map((n, i) =>
      aol2Item("news", i, `Notícia — ${n.title || "sem título"}`,
        imageField("Capa (imagem ou vídeo sem áudio)", "cover_image_url", n.cover_image_url || "", { accept: "image/*,video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov", hint: "Capa da novidade: imagem, gif ou VÍDEO sem áudio (MP4, WebM ou MOV) — no site o vídeo toca sozinho, em loop e sem som, na lista e na novidade aberta. Envie o arquivo, escolha uma mídia do site ou cole a URL direta." }) +
        field("Título", "title", n.title || "") +
        field("Resumo", "excerpt", n.excerpt || "", { type: "textarea", rows: 2 }),
        `data-id="${escAttr(n.id)}"`)).join(""))
      : `<p class="admin-empty">Nenhuma notícia ainda — crie na aba Novidades.</p>`, true)) +

  aol2Group(G.eventos, "Banner da página, card do evento em destaque (imagem, chip e textos) e o banner de cada evento da tabela events.",
    adminPlus("Página de Eventos", `<div class="admin-row">${field("Eyebrow", "eyebrow", eventos.eyebrow ?? "Eventos do AOL")}${field("Título", "heading", eventos.heading ?? "Eventos")}</div>` +
      field("Introdução", "intro", eventos.intro ?? "", { type: "textarea", rows: 2 }) +
      imageField("Banner da página", "banner_image_url", eventos.banner_image_url || AOL2_ART.bannerEventos) +
      field("Texto quando não há evento", "empty_text", eventos.empty_text ?? "", { type: "textarea", rows: 2 }), true) +
    adminPlus("Evento em destaque (AOL 2)", imageField("Imagem do destaque", "aol2_featured_image", evA.featured_image || AOL2_ART.hero) +
      `<div class="admin-row">${field("Chip do destaque", "aol2_featured_chip", evA.featured_chip ?? "Encerrado em 23/12")}${field("Eyebrow do destaque", "aol2_featured_eyebrow", evA.featured_eyebrow ?? "Evento anterior")}</div>` +
      field("Título do destaque", "aol2_featured_title", evA.featured_title ?? "") +
      field("Texto do destaque", "aol2_featured_text", evA.featured_text ?? "", { type: "textarea", rows: 3 }), true) +
    adminPlus("Banners dos eventos", state.events.length ? aol2ItemsGrid(state.events.map((ev, i) =>
      aol2Item("events", i, `Evento — ${ev.title || "sem título"}`,
        imageField("Imagem banner", "banner_image_url", ev.banner_image_url || "") +
        field("Título", "title", ev.title || "") +
        field("Subtítulo", "subtitle", ev.subtitle || "") +
        field("Resumo", "excerpt", ev.excerpt || "", { type: "textarea", rows: 2 }),
        `data-id="${escAttr(ev.id)}"`)).join(""))
      : `<p class="admin-empty">Nenhum evento na tabela ainda — crie na aba Eventos. O destaque acima continua editável.</p>`, true)) +

  aol2Group(G.progresso, "Topo da página DEV e a imagem de cada item de progresso, por categoria.",
    adminPlus("Topo da página DEV", `<div class="admin-row">${field("Eyebrow", "eyebrow", progresso.eyebrow ?? "DEV")}${field("Título", "title", progresso.title ?? "")}</div>` +
      field("Subtítulo", "subtitle", progresso.subtitle ?? "") +
      imageField("Imagem de fundo do topo", "hero_image", progresso.hero_image || AOL2_ART.classesBg) +
      checkField("Mostrar a barra de progresso geral", "show_overall", progresso.show_overall !== false), true) +
    adminPlus("Itens do progresso (imagem e %)",
      aol2Arr(progresso.categories).map((cat, ci) =>
        `<h4 class="aol2-subhead">${esc(cat.name || "Categoria")}</h4>` + aol2ItemsGrid(aol2Arr(cat.items).map((it, ii) =>
          aol2Item("dev-items", ii, `${cat.name || "Categoria"} — ${it.title || "sem título"}`,
            field("Título", "title", it.title || "") +
            imageField("Imagem do item", "image", it.image || "") +
            field("Percentual (0–100)", "percent", it.percent ?? 0, { type: "number" }) +
            field("Descrição", "description", it.description || "", { type: "textarea", rows: 2 }),
            `data-cat="${ci}"`)).join(""))).join("") ||
      `<p class="admin-empty">Sem categorias salvas — monte na aba Progresso.</p>`, true)) +

  aol2Group(G.youtubers, "Banner da página, banner/avatar de cada canal e capa de cada post.",
    adminPlus("Página de Youtubers", `<div class="admin-row">${field("Eyebrow", "eyebrow", youtubers.eyebrow ?? "Comunidade")}${field("Título", "heading", youtubers.heading ?? "Youtubers")}</div>` +
      field("Introdução", "intro", youtubers.intro ?? "", { type: "textarea", rows: 2 }) +
      imageField("Banner da página", "banner_image_url", youtubers.banner_image_url || AOL2_ART.bannerYoutubers), true) +
    adminPlus("Canais", state.youtubers.length ? aol2ItemsGrid(state.youtubers.map((y, i) =>
      aol2Item("channels", i, `Canal — ${y.name || "sem nome"}`,
        imageField("Banner do canal", "banner_image_url", y.banner_image_url || AOL2_ART.bannerYoutubers) +
        imageField("Foto / avatar do canal", "avatar_image_url", y.avatar_image_url || "") +
        field("Nome do canal", "name", y.name || "") +
        field("Descrição", "description", y.description || "", { type: "textarea", rows: 3 }),
        `data-id="${escAttr(y.id)}"`)).join(""))
      : `<p class="admin-empty">Nenhum canal ainda — adicione na aba Youtubers.</p>`, true) +
    adminPlus("Capas dos posts", state.youtuberPosts.length ? aol2ItemsGrid(state.youtuberPosts.map((p, i) =>
      aol2Item("yt-posts", i, `Post — ${p.title || "sem título"}`,
        imageField("Imagem de capa", "cover_image_url", p.cover_image_url || "") +
        field("Título", "title", p.title || ""),
        `data-id="${escAttr(p.id)}"`)).join(""))
      : `<p class="admin-empty">Nenhum post ainda.</p>`)) +

  aol2Group(G.apoiadores, "Banner da página, bloco de apoio (QR e logotipo) e foto de cada apoiador. O código Pix não é mostrado aqui e nunca é apagado por esta página.",
    adminPlus("Página de Apoiadores", `<div class="admin-row">${field("Eyebrow", "eyebrow", apoiadores.eyebrow ?? "Comunidade")}${field("Título", "heading", apoiadores.heading ?? "Apoiadores oficiais")}</div>` +
      field("Introdução", "intro", apoiadores.intro ?? "", { type: "textarea", rows: 2 }) +
      imageField("Banner da página", "banner_image_url", apoiadores.banner_image_url || AOL2_ART.bannerApoiadores), true) +
    adminPlus("Bloco de apoio", checkField("Mostrar o bloco de apoio com QR Code", "support_enabled", apoiadores.support_enabled !== false) +
      field("Título do bloco", "support_title", apoiadores.support_title || "") +
      field("Texto de incentivo", "support_text", apoiadores.support_text || "", { type: "textarea", rows: 3 }) +
      field("Aviso abaixo do botão", "support_notice", apoiadores.support_notice || "", { type: "textarea", rows: 2 }) +
      imageField("Imagem do QR Code", "support_qr_image", apoiadores.support_qr_image || "") +
      imageField("Logotipo do bloco", "support_logo", apoiadores.support_logo || AOL2_ART.logo), true) +
    adminPlus("Apoiadores", state.supporters.length ? aol2ItemsGrid(state.supporters.map((s, i) =>
      aol2Item("supporters", i, `Apoiador — ${s.name || "sem nome"}`,
        imageField("Foto", "img", s.img || "") +
        field("Nome", "name", s.name || "") +
        field("Cargo / chip", "role", s.role || ""),
        `data-id="${escAttr(s.id)}"`)).join(""))
      : `<p class="admin-empty">Nenhum apoiador ainda — adicione na aba Apoiadores.</p>`, true)) +

  aol2Group(G.suporte, "Topo da Central de Suporte: imagem de fundo e textos. FAQ, tipos e formulário continuam na aba Suporte e são preservados ao salvar aqui.",
    adminPlus("Topo da página", `<div class="admin-row">${field("Eyebrow", "eyebrow", suporte.eyebrow ?? "Suporte")}${field("Título", "title", suporte.title ?? "Central de Suporte")}</div>` +
      field("Subtítulo", "subtitle", suporte.subtitle ?? "") +
      imageField("Imagem de fundo do topo", "hero_image", suporte.hero_image || AOL2_ART.hero), true)) +

  aol2Group(G.faq, "Textos da seção e cada pergunta/resposta.",
    adminPlus("Textos da seção", `<div class="admin-row">${field("Eyebrow", "eyebrow", faq.eyebrow ?? "Dúvidas frequentes")}${field("Título", "heading", faq.heading ?? "FAQ")}</div>` +
      field("Introdução", "intro", faq.intro ?? "", { type: "textarea", rows: 2 }), true) +
    adminPlus("Perguntas", aol2Arr(faq.items).length ? aol2ItemsGrid(faq.items.map((f, i) =>
      aol2Item("items", i, `Pergunta — ${f.q || "sem pergunta"}`,
        field("Pergunta", "q", f.q || "") +
        field("Resposta", "a", f.a || "", { type: "textarea", rows: 3 }))).join(""))
      : `<p class="admin-empty">Sem perguntas salvas — adicione na aba FAQ.</p>`, true)) +

  aol2Group(G.menu, "Logotipo do menu, itens (rótulo e destino; subitens e estilos são preservados) e links principais.",
    adminPlus("Logotipo e links", imageField("Logotipo do menu (AOL 2)", "aol2_logo", menu.aol2_logo || AOL2_ART.logo) +
      field("Convite do Discord", "links_discord", links.discord || "") +
      field("Wiki (URL)", "links_wiki", links.wiki || "") +
      field("YouTube (URL do canal oficial)", "links_youtube", links.youtube || "") +
      field("Instagram (URL oficial)", "links_instagram", links.instagram || ""), true) +
    adminPlus("Itens do menu", aol2ItemsGrid(menuItems.map((m, i) =>
      aol2Item("items", i, `Item — ${m.label || "sem rótulo"}`,
        `<div class="admin-row">${field("Rótulo", "label", m.label || "")}${field("Destino (href)", "href", m.href || "")}</div>`)).join("")), true)) +

  aol2Group(G.footer, "Logotipo do rodapé e textos. Documentos legais e banner de cookies continuam na aba Rodapé e Legal.",
    adminPlus("Rodapé", imageField("Logotipo do rodapé (AOL 2)", "aol2_logo", footer.aol2_logo || AOL2_ART.logo) +
      field("Sobre", "about", footer.about || "", { type: "textarea", rows: 3 }) +
      field("Texto do Discord", "tagline", footer.tagline || "", { type: "textarea", rows: 2 }) +
      field("Nota", "note", footer.note || "", { type: "textarea", rows: 2 }) +
      field("Contato oficial / privacidade", "contact", footer.contact || "", { type: "textarea", rows: 2 }) +
      field("Copyright", "copyright", footer.copyright || ""), true));
}

/* Coleta um grupo AOL 2: campos soltos + listas de itens (cada item só
   os campos dele). Nomes repetidos entre itens não se sobrescrevem. */
function aol2Collect(card) {
  const read = scope => {
    const obj = {};
    scope.querySelectorAll("[data-field]").forEach(el => {
      if (scope !== card && el.closest("[data-aol2-item]") !== scope) return;
      if (scope === card && el.closest("[data-aol2-item]")) return;
      obj[el.dataset.field] = el.type === "checkbox" ? el.checked : el.value;
    });
    return obj;
  };
  const lists = {};
  card.querySelectorAll("[data-aol2-item]").forEach(item => {
    const name = item.dataset.aol2Item;
    (lists[name] = lists[name] || []).push({
      _idx: parseInt(item.dataset.idx, 10) || 0,
      _id: item.dataset.id || "", _cat: parseInt(item.dataset.cat, 10),
      ...read(item),
    });
  });
  return { fields: read(card), lists };
}
const aol2Trim = v => String(v ?? "").trim();
/* Mescla itens editados sobre os salvos, por posição: campo não
   mostrado aqui (section_style do item, children, icon, sort…) fica. */
function aol2MergeItems(saved, edited) {
  const base = aol2Arr(saved);
  const out = base.map(x => ({ ...(x || {}) }));
  (edited || []).forEach(it => {
    const { _idx, _id, _cat, ...fields } = it;
    const clean = {};
    Object.entries(fields).forEach(([k, v]) => { clean[k] = typeof v === "string" ? v.trim() : v; });
    out[_idx] = { ...(out[_idx] || {}), ...clean };
  });
  return out;
}
/* Tabelas: PATCH só do que mudou de verdade, coluna por coluna. */
async function aol2PatchRows(table, rows, edited, columns, requiredCol) {
  let changed = 0;
  for (const it of edited || []) {
    const row = rows.find(r => String(r.id) === String(it._id));
    if (!row) continue;
    if (requiredCol && !aol2Trim(it[requiredCol])) throw new Error("Um item ficou sem título/nome — preencha antes de salvar.");
    const body = {};
    columns.forEach(col => {
      const next = aol2Trim(it[col]);
      if (next !== String(row[col] ?? "").trim()) body[col] = next || null;
    });
    if (!Object.keys(body).length) continue;
    await sb(`/rest/v1/${table}?id=eq.${encodeURIComponent(row.id)}`, {
      method: "PATCH", body, prefer: "return=representation",
    });
    Object.assign(row, body);
    changed++;
  }
  return changed;
}
async function saveAol2Group(groupId, card) {
  const g = AOL2_GROUPS.find(x => x.id === groupId);
  if (!g || !aol2CanGroup(g)) { toast("Seu acesso não pode editar esta seção.", true); return; }
  if (!state.contentReady) { toast("Os dados ainda não carregaram — aguarde um pouco e tente de novo.", true); return; }
  const { fields: f, lists } = aol2Collect(card);
  const pick = (obj, keys) => { const o = {}; keys.forEach(k => { if (k in obj) o[k] = typeof obj[k] === "string" ? obj[k].trim() : obj[k]; }); return o; };
  const aol2Sub = (base, map) => {
    const sub = { ...aol2Obj(base.aol2) };
    Object.entries(map).forEach(([fieldName, key]) => { if (fieldName in f) sub[key] = aol2Trim(f[fieldName]); });
    return sub;
  };

  if (groupId === "hero") {
    const base = { ...contentOf("hero") };
    const data = { ...base, logo: aol2Trim(f.logo),
      aol2: aol2Sub(base, { aol2_bg_image: "bg_image", aol2_secondary_label: "secondary_label" }),
      slides: aol2MergeItems(base.slides, lists.slides) };
    await saveSection("hero", normalizeHeroData(data), "hero");
    if (canEdit("ticker") && ("ticker_title" in f)) {
      const cfg = { ...contentOf("ticker") };
      if (aol2Trim(f.ticker_title)) cfg.title = aol2Trim(f.ticker_title);
      if (aol2Trim(f.ticker_news_bg_image)) cfg.news_bg_image = aol2Trim(f.ticker_news_bg_image);
      else delete cfg.news_bg_image;
      cfg.show_logo = f.ticker_show_logo === true;
      await saveSection("ticker", cfg, "ticker");
    }
    return;
  }
  if (groupId === "download") {
    const base = { ...contentOf("download") };
    await saveSection("download", { ...base, ...pick(f, ["eyebrow", "heading", "wallpaper"]),
      aol2: aol2Sub(base, { aol2_intro: "intro", aol2_chip: "chip" }),
      cards: aol2MergeItems(base.cards, lists.cards) }, "download");
    return;
  }
  if (groupId === "conta") {
    const base = { ...contentOf("conta") };
    await saveSection("conta", { ...base,
      ...pick(f, ["eyebrow", "heading", "intro", "button_label", "recover_label", "manage_label", "note"]),
      pagina: { ...aol2Obj(base.pagina), hero_image: aol2Trim(f.pagina_hero_image) },
      aol2_cards: aol2MergeItems(base.aol2_cards, lists.aol2_cards) }, "conta");
    return;
  }
  if (groupId === "classes") {
    const base = { ...contentOf("classes") };
    const data = { ...base, ...pick(f, ["eyebrow", "heading", "intro"]),
      items: aol2MergeItems(base.items, lists.items) };
    await saveSection("classes", normalizeClassesData(data), "classes");
    return;
  }
  if (groupId === "mapas" || groupId === "dungeons" || groupId === "equipe" || groupId === "faq") {
    const base = { ...contentOf(groupId) };
    const listKey = groupId === "equipe" ? "members" : "items";
    await saveSection(groupId, { ...base, ...pick(f, ["eyebrow", "heading", "intro"]),
      [listKey]: aol2MergeItems(base[listKey], lists[listKey]) }, groupId);
    return;
  }
  if (groupId === "novidades") {
    const base = { ...contentOf("novidades") };
    const style = { ...aol2Obj(base.section_style) };
    if (aol2Trim(f.novidades_wallpaper)) style.background_image = aol2Trim(f.novidades_wallpaper);
    else delete style.background_image;
    const data = { ...base, aol2: aol2Sub(base, { aol2_eyebrow: "eyebrow", aol2_heading: "heading", aol2_intro: "intro", aol2_hero_bg: "hero_bg", aol2_confira_image: "confira_image" }) };
    if (Object.keys(style).length) data.section_style = style; else delete data.section_style;
    await saveSection("novidades", data, "novidades");
    const n = await aol2PatchRows("news_posts", state.news, lists.news, ["cover_image_url", "title", "excerpt"], "title");
    if (n) toast(`${n} notícia(s) atualizada(s) na tabela.`);
    return;
  }
  if (groupId === "eventos") {
    const base = { ...contentOf("eventos") };
    await saveSection("eventos", { ...base, ...pick(f, ["eyebrow", "heading", "intro", "banner_image_url", "empty_text"]),
      aol2: aol2Sub(base, { aol2_featured_image: "featured_image", aol2_featured_chip: "featured_chip", aol2_featured_eyebrow: "featured_eyebrow", aol2_featured_title: "featured_title", aol2_featured_text: "featured_text" }) }, "eventos");
    const n = await aol2PatchRows("events", state.events, lists.events, ["banner_image_url", "title", "subtitle", "excerpt"], "title");
    if (n) toast(`${n} evento(s) atualizado(s) na tabela.`);
    return;
  }
  if (groupId === "progresso") {
    const saved = contentOf("progresso");
    const base = { ...(Object.keys(saved).length ? saved : PROGRESSO_DEFAULT) };
    const categories = aol2Arr(base.categories).map(cat => ({
      ...cat, items: aol2Arr(cat.items).map(it => ({ ...it })),
    }));
    (lists["dev-items"] || []).forEach(it => {
      const cat = categories[it._cat];
      if (!cat || !cat.items[it._idx]) return;
      cat.items[it._idx] = { ...cat.items[it._idx],
        title: aol2Trim(it.title), image: aol2Trim(it.image),
        percent: Math.min(100, Math.max(0, Math.round(Number(it.percent)) || 0)),
        description: aol2Trim(it.description) };
    });
    await saveSection("progresso", { ...base, ...pick(f, ["eyebrow", "title", "subtitle", "hero_image"]),
      show_overall: f.show_overall === true, categories }, "progresso");
    return;
  }
  if (groupId === "youtubers") {
    const base = { ...contentOf("youtubers") };
    await saveSection("youtubers", { ...base, ...pick(f, ["eyebrow", "heading", "intro", "banner_image_url"]) }, "youtubers");
    const a = await aol2PatchRows("youtubers", state.youtubers, lists.channels, ["banner_image_url", "avatar_image_url", "name", "description"], "name");
    const b = await aol2PatchRows("youtuber_posts", state.youtuberPosts, lists["yt-posts"], ["cover_image_url", "title"], "title");
    if (a || b) toast(`${a} canal(is) e ${b} post(s) atualizado(s) nas tabelas.`);
    return;
  }
  if (groupId === "apoiadores") {
    const base = { ...contentOf("apoiadores") }; /* support_pix_code fica intacto */
    await saveSection("apoiadores", { ...base,
      ...pick(f, ["eyebrow", "heading", "intro", "banner_image_url", "support_title", "support_text", "support_notice", "support_qr_image", "support_logo"]),
      support_enabled: f.support_enabled === true }, "apoiadores");
    const n = await aol2PatchRows("supporters", state.supporters, lists.supporters, ["img", "name", "role"], "name");
    if (n) toast(`${n} apoiador(es) atualizado(s) na tabela.`);
    return;
  }
  if (groupId === "suporte") {
    const saved = contentOf("suporte");
    const base = { ...(Object.keys(saved).length ? saved : SUPORTE_DEFAULT) };
    await saveSection("suporte", { ...base, ...pick(f, ["eyebrow", "title", "subtitle", "hero_image"]) }, "suporte");
    return;
  }
  if (groupId === "menu") {
    const base = { ...contentOf("menu") };
    await saveSection("menu", { ...base, aol2_logo: aol2Trim(f.aol2_logo),
      items: aol2MergeItems(base.items, lists.items) }, "menu");
    await saveSection("links", { ...contentOf("links"),
      discord: aol2Trim(f.links_discord), wiki: aol2Trim(f.links_wiki),
      youtube: aol2Trim(f.links_youtube), instagram: aol2Trim(f.links_instagram) }, "menu");
    return;
  }
  if (groupId === "footer") {
    const base = { ...contentOf("footer") };
    await saveSection("footer", { ...base, aol2_logo: aol2Trim(f.aol2_logo),
      ...pick(f, ["about", "tagline", "note", "contact", "copyright"]) }, "footer");
  }
}


/* ---------- dispatcher de abas ---------- */
const RENDERERS = {
  dashboard: renderDashboard,
  hero: renderHero, classes: renderClasses, mapas: renderMapas, dungeons: renderDungeons,
  equipe: renderEquipe, download: renderDownload, progresso: renderProgresso, suporte: renderSuporte,
  conta: renderConta, faq: renderFaq, menu: renderMenu, footer: renderFooter, secoes: renderSecoes, "secoes-site": renderSecoesSite, novidades: renderNovidades,
  eventos: renderEventos, youtubers: renderYoutubers, posts: renderPosts, apoiadores: renderApoiadores,
  servidor: renderServidor, manutencao: renderManutencao, midia: renderMidia, acessos: renderAcessos,
};
function renderTab() {
  renderTopMenu();
  const tabs = visibleTabs();
  const current = tabs.find(t => t.id === state.tab);
  if (!current) {
    document.title = "Acesso não permitido — Painel Administrativo AOL";
    $("#adminContent").innerHTML = renderAccessDenied();
    return;
  }
  document.title = `${current.label} — Painel Administrativo AOL`;
  const fn = RENDERERS[state.tab];
  $("#adminContent").innerHTML = fn ? fn() : '<p class="admin-empty">Seção indisponível para este acesso.</p>';
  if (state.tab === "dashboard") initDashboard();
}

/* ---------- eventos ---------- */
document.addEventListener("click", async e => {
  const btn = e.target.closest("[data-act]");
  if (!btn) return;
  const act = btn.dataset.act;
  if (act === "retry-boot") { boot(); return; }
  if (act === "open-pass") { e.preventDefault(); openPassModal(); return; }
  if (act === "logout") { e.preventDefault(); doLogout(); return; }
  if (act === "save-aol2") {
    const card = btn.closest("[data-aol2-group]");
    if (!card) return;
    const original = btn.textContent;
    btn.disabled = true; btn.textContent = "Salvando…";
    try { await saveAol2Group(btn.dataset.group, card); }
    catch (err) { toast("Erro ao salvar: " + err.message, true); }
    finally { btn.disabled = false; btn.textContent = original; }
    return;
  }
  if (act === "member-eye") {
    const item = btn.closest(".list-item");
    const card = btn.closest("[data-section]");
    const check = item && item.querySelector('[data-field="visivel"]');
    if (!item || !card || !check) return;
    if (!state.contentReady) { toast("Os dados ainda não carregaram — aguarde um pouco e tente de novo.", true); return; }
    check.checked = !check.checked;
    const vis = check.checked;
    btn.outerHTML = memberEyeHTML({ visivel: vis });
    const head = item.querySelector(".list-item-head strong");
    if (head) head.textContent = head.textContent.replace(/ \(oculto\)$/, "") + (vis ? "" : " (oculto)");
    try {
      const data = { ...(contentOf("equipe") || {}), ...collectForm(card) };
      await saveSection("equipe", data);
      toast(vis ? "Membro visível no site." : "Membro oculto do site (não foi excluído).");
    } catch (err) { toast("Erro ao salvar visibilidade: " + err.message, true); }
    return;
  }
  if (act === "save-section") {
    const key = btn.dataset.key;
    /* Trava de segurança: se os dados da página ainda não carregaram,
       salvar agora publicaria a página vazia e apagaria o conteúdo
       ao vivo. */
    if (!state.contentReady) { toast("Os dados desta página ainda não carregaram — aguarde um pouco e tente de novo.", true); return; }
    const card = btn.closest("[data-section]");
    let data = collectForm(card);
    collectSectionStyle(data, key);
    /* Cartões só de estilo (novidades/servidor): sem nada preenchido
       não há o que gravar — evita criar uma chave vazia no banco. */
    if (!Object.keys(data).length) { toast("Nada para salvar: preencha ao menos um campo do estilo.", true); return; }
    if (key === "menu") normalizeMenuData(data);
    if (key === "hero") data = normalizeHeroData(data);
    if (key === "classes") data = normalizeClassesData(data);
    if (key === "progresso") normalizeProgressoData(data);
    if (key === "suporte") data = normalizeSuporteData(data);
    /* Apoiadores: mescla com o registro atual para o salvar dos textos
       nunca apagar o estilo da seção (section_style, editado na aba
       Seções) nem outras chaves já salvas. */
    if (key === "download") {
      /* Wallpaper/posições/toggle viram campos estruturados e o salvar
         mescla com o registro atual: section_style e qualquer outra
         chave já salva nunca são apagados por este editor. */
      const num = (v, fb) => { const n = parseFloat(v); return Number.isFinite(n) ? n : fb; };
      const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
      data.wallpaper = String(data.wallpaper || "").trim();
      data.wallpaper_position = { x: clamp(num(data.wallpaper_pos_x, 50), 0, 100), y: clamp(num(data.wallpaper_pos_y, 50), 0, 100) };
      const btnCount = Math.max(2, Array.isArray(data.cards) ? data.cards.length : 0);
      data.layout = {
        texts: { x: clamp(num(data.layout_texts_x, 0), -15, 15), y: clamp(num(data.layout_texts_y, 0), -12, 12) },
        cards: { x: clamp(num(data.layout_cards_x, 0), -15, 15), y: clamp(num(data.layout_cards_y, 0), -12, 12) },
        buttons: Array.from({ length: btnCount }, (_, i) => ({
          x: clamp(num(data[`layout_btn${i}_x`], 0), -15, 15),
          y: clamp(num(data[`layout_btn${i}_y`], 0), -12, 12),
          s: clamp(num(data[`layout_btn${i}_s`], 100), 50, 150),
        })),
      };
      /* Lê o checkbox direto do DOM: é a fonte da verdade do toggle,
         sem depender de como o collectForm interpretou o campo. */
      const bgToggle = card.querySelector('[data-field="show_card_backgrounds"]');
      data.show_card_backgrounds = bgToggle ? !!bgToggle.checked : data.show_card_backgrounds !== false;
      ["wallpaper_pos_x", "wallpaper_pos_y", "layout_texts_x", "layout_texts_y", "layout_cards_x", "layout_cards_y"]
        .forEach(k => delete data[k]);
      Object.keys(data).filter(k => /^layout_btn\d+_[xys]$/.test(k)).forEach(k => delete data[k]);
      /* Textos/botões ficam em bloco separado (dlcard{i}_*): mescla nos
         cards por posição, preservando imagem e qualquer chave antiga. */
      const oldCards = Array.isArray((contentOf("download") || {}).cards) ? contentOf("download").cards : [];
      const listCards = Array.isArray(data.cards) ? data.cards : [];
      const total = Math.max(listCards.length, oldCards.length,
        ...Object.keys(data).filter(k => /^dlcard\d+_/.test(k)).map(k => parseInt(k.slice(6), 10) + 1), 0);
      data.cards = Array.from({ length: total }, (_, i) => {
        const c = { ...(oldCards[i] || {}), ...(listCards[i] || {}) };
        ["title", "desc", "btn_label", "btn_link"].forEach(f => {
          const k = `dlcard${i}_${f}`;
          if (k in data) c[f] = String(data[k] || "").trim();
        });
        return c;
      }).filter(c => c.title || c.btn_label || c.img);
      Object.keys(data).filter(k => /^dlcard\d+_/.test(k)).forEach(k => delete data[k]);
      data = { ...(contentOf("download") || {}), ...data };
    }
    if (key === "conta") {
      /* Campos pagina_* viram o objeto pagina (visual da /conta);
         mescla com o registro atual sem apagar textos da home nem
         o estilo da seção (section_style, aba Seções). */
      const pagina = {};
      ["hero_image", "section_color", "welcome_title", "welcome_text", "help_label"].forEach(f => {
        const k = "pagina_" + f;
        if (k in data) pagina[f] = String(data[k] || "").trim();
        delete data[k];
      });
      const gerenciar = {};
      ["title", "intro"].forEach(f => { const k = "gerenciar_" + f; if (k in data) gerenciar[f] = String(data[k] || "").trim(); delete data[k]; });
      data = { ...(contentOf("conta") || {}), ...data, pagina: { ...((contentOf("conta") || {}).pagina || {}), ...pagina }, gerenciar: { ...((contentOf("conta") || {}).gerenciar || {}), ...gerenciar } };
    }
    if (key === "apoiadores") {
      /* Código Pix vazio não apaga o salvo: campo limpo = manter o atual. */
      if (!String(data.support_pix_code || "").trim()) delete data.support_pix_code;
      else data.support_pix_code = String(data.support_pix_code).trim();
      data = { ...(contentOf("apoiadores") || {}), ...data };
    }
    btn.disabled = true; btn.textContent = "Salvando…";
    try { await saveSection(key, data); }
    catch (err) { toast("Erro ao salvar: " + err.message, true); }
    finally { btn.disabled = false; btn.textContent = "Salvar e publicar"; }
    return;
  }
  if (act === "save-novidades-wallpaper") {
    if (!state.contentReady) { toast("Os dados ainda não carregaram — aguarde um pouco e tente de novo.", true); return; }
    if (!canEdit("novidades")) { toast("Seu acesso não pode editar Novidades.", true); return; }
    const input = document.querySelector('[data-field="novidades_wallpaper"]');
    const url = input ? String(input.value || "").trim() : "";
    const base = { ...(contentOf("novidades") || {}) };
    const style = { ...(base.section_style || {}) };
    if (url) style.background_image = url; else delete style.background_image;
    if (Object.keys(style).length) base.section_style = style; else delete base.section_style;
    btn.disabled = true; btn.textContent = "Salvando…";
    try { await saveSection("novidades", base); }
    catch (err) { toast("Erro ao salvar o wallpaper: " + err.message, true); }
    finally { btn.disabled = false; btn.textContent = "Salvar wallpaper"; }
    return;
  }
  if (act === "dl-reset-pos") {
    const card = btn.closest('[data-section="download"]');
    if (!card) return;
    const set = (name, v) => { const el = card.querySelector(`[data-field="${name}"]`); if (el) el.value = v; };
    set("wallpaper_pos_x", 50); set("wallpaper_pos_y", 50);
    set("layout_texts_x", 0); set("layout_texts_y", 0);
    set("layout_cards_x", 0); set("layout_cards_y", 0);
    card.querySelectorAll('[data-field^="layout_btn"]').forEach(el => { el.value = /_s$/.test(el.dataset.field) ? 100 : 0; });
    card.querySelectorAll("[data-dl-btn-size]").forEach(el => { el.value = 100; });
    card.querySelectorAll("[data-dl-btn-size-label]").forEach(el => { el.textContent = "100%"; });
    updateDownloadPreview();
    toast("Posições resetadas na prévia — salve para valer no site.");
    return;
  }
  if (act === "save-section-style") {
    const key = btn.dataset.key;
    /* Mesma trava do save-section: sem os dados carregados, salvar
       publicaria o registro da seção sem o conteúdo atual. */
    if (!state.contentReady) { toast("Os dados desta página ainda não carregaram — aguarde um pouco e tente de novo.", true); return; }
    if (!canEdit(key)) { toast("Seu acesso não pode editar esta seção.", true); return; }
    const card = btn.closest("[data-section-style]");
    if (!card) return;
    const data = collectForm(card);
    collectSectionStyle(data, key);
    /* Botões da seção: a lista coletada vira a entrada desta seção na
       chave section_buttons, mesclada com as demais seções já salvas
       (ou com os padrões, na primeira vez) — salvar uma seção nunca
       apaga os botões das outras. */
    const buttonsList = data["section_buttons_" + key];
    delete data["section_buttons_" + key];
    let buttonsConfig = null;
    if (SECTION_BUTTON_KEYS.includes(key) && Array.isArray(buttonsList)) {
      const saved = contentOf("section_buttons");
      const has = saved && Object.keys(saved).length > 0;
      buttonsConfig = normalizeSectionButtons(has ? saved : SECTION_BUTTONS_DEFAULTS);
      buttonsConfig[key] = normalizeSectionButtons({ [key]: buttonsList })[key];
    }
    /* MESCLAGEM: o saveSection substitui o objeto data inteiro do registro,
       então parte do conteúdo atual da seção e só troca o section_style —
       sem isso, salvar o estilo apagaria slides, textos e listas. */
    const base = { ...(state.content[key] || {}) };
    /* Se o registro só tinha o estilo (ex.: novidades/servidor),
       remover o estilo deixa o base vazio — e é isso que deve ser salvo
       (limpa o estilo do banco). Só não há nada para salvar quando o
       registro nem existia e não há estilo para gravar. */
    const hadRecord = Object.keys(base).length > 0;
    if (data.section_style) base.section_style = data.section_style;
    else delete base.section_style;
    if (!Object.keys(base).length && !hadRecord && !buttonsConfig) { toast("Nada para salvar", true); return; }
    btn.disabled = true; btn.textContent = "Salvando…";
    try {
      if (buttonsConfig) await saveSection("section_buttons", buttonsConfig, key);
      if (Object.keys(base).length || hadRecord) await saveSection(key, base);
    }
    catch (err) { toast("Erro ao salvar: " + err.message, true); }
    finally { btn.disabled = false; btn.textContent = "Salvar estilo e botões"; }
    return;
  }
  if (act === "save-ticker") {
    /* Salva a configuração da barra "Últimas Notícias" no registro
       site_content de chave "ticker" (cria o registro se não existir).
       Campos vazios não entram (vale o padrão do site). */
    if (!state.contentReady) { toast("Os dados desta página ainda não carregaram — aguarde um pouco e tente de novo.", true); return; }
    if (!canEdit("ticker")) { toast("Seu acesso não pode editar a barra de notícias.", true); return; }
    const card = btn.closest("[data-ticker-card]");
    if (!card) return;
    const data = collectForm(card);
    const str = v => (v === undefined || v === null) ? "" : String(v).trim();
    const cfg = {};
    if (str(data.ticker_title)) cfg.title = str(data.ticker_title);
    if (str(data.ticker_title_text_color)) cfg.title_text_color = str(data.ticker_title_text_color);
    if (str(data.ticker_title_bg_color)) cfg.title_bg_color = str(data.ticker_title_bg_color);
    if (str(data.ticker_news_bg_color)) cfg.news_bg_color = str(data.ticker_news_bg_color);
    if (str(data.ticker_news_bg_image)) cfg.news_bg_image = str(data.ticker_news_bg_image);
    if (str(data.ticker_news_text_color)) cfg.news_text_color = str(data.ticker_news_text_color);
    const speed = parseInt(data.ticker_speed, 10);
    if (Number.isFinite(speed) && speed > 0) cfg.speed = speed;
    const count = parseInt(data.ticker_count, 10);
    if (Number.isFinite(count) && count > 0) cfg.count = count;
    cfg.show_logo = data.ticker_show_logo === true;
    btn.disabled = true; btn.textContent = "Salvando…";
    try { await saveSection("ticker", cfg); }
    catch (err) { toast("Erro ao salvar: " + err.message, true); }
    finally { btn.disabled = false; btn.textContent = "Salvar barra"; }
    return;
  }
  if (act === "save-legal") {
    const key = btn.dataset.key;
    /* Mesma trava de segurança do save-section: sem os dados carregados,
       salvar publicaria o texto legal vazio. */
    if (!state.contentReady) { toast("Os dados desta página ainda não carregaram — aguarde um pouco e tente de novo.", true); return; }
    const card = btn.closest("[data-section]");
    const data = collectForm(card);
    const legal = { ...(contentOf("legal") || {}) };
    legal[key] = { title: data.title || "", body: data.body || "" };
    btn.disabled = true; btn.textContent = "Salvando…";
    try { await saveSection("legal", legal); }
    catch (err) { toast("Erro ao salvar: " + err.message, true); }
    finally { btn.disabled = false; btn.textContent = "Salvar e publicar"; }
    return;
  }
  if (act === "save-section-order") {
    if (!state.contentReady) { toast("Os dados desta página ainda não carregaram — aguarde um pouco e tente de novo.", true); return; }
    if (!canEdit("secoes-site")) { toast("Seu acesso não pode editar esta seção.", true); return; }
    const card = btn.closest("[data-section]");
    const data = collectSectionOrder(card || document);
    btn.disabled = true; btn.textContent = "Salvando…";
    try { await saveSection("section_order", data, "secoes-site"); }
    catch (err) { toast("Erro ao salvar: " + err.message, true); }
    finally { btn.disabled = false; btn.textContent = "Salvar e publicar"; }
    return;
  }
  if (act === "order-restore") {
    const pageEl = btn.closest("[data-order-page]");
    const page = SECTION_ORDER_PAGES.find(p => p.id === btn.dataset.page);
    if (!pageEl || !page) return;
    const list = pageEl.querySelector("div[data-list]");
    if (!list) return;
    page.sections.forEach(([id]) => {
      const item = list.querySelector(`.order-item[data-order-id="${id}"]`);
      if (item) list.appendChild(item);
    });
    toast("Ordem padrão restaurada nesta página — salve para publicar.");
    return;
  }
  if (act === "menu-toggle") {
    const item = btn.closest(".list-item, .secoes-item, .admin-plus");
    const body = item && item.querySelector(":scope > .menu-item-body");
    if (!body) return;
    body.hidden = !body.hidden;
    btn.textContent = body.hidden ? "+" : "−";
    btn.setAttribute("aria-expanded", String(!body.hidden));
    return;
  }
  if (act === "menu-child-add") {
    const parent = btn.closest(".menu-item");
    const listEl = parent && parent.querySelector(':scope > .menu-item-body > .menu-children > div[data-list="children"]');
    const tpl = parent && parent.querySelector(':scope > .menu-item-body > .menu-children > template.menu-child-blank');
    if (!listEl || !tpl || !tpl.content.firstElementChild) return;
    const clone = tpl.content.firstElementChild.cloneNode(true);
    listEl.appendChild(clone);
    const body = clone.querySelector(":scope > .menu-item-body");
    if (body) body.hidden = false;
    const toggle = clone.querySelector('[data-act="menu-toggle"]');
    if (toggle) { toggle.textContent = "−"; toggle.setAttribute("aria-expanded", "true"); }
    clone.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  if (act === "dev-item-add") {
    const parent = btn.closest(".dev-cat");
    const listEl = parent && parent.querySelector('div[data-list="items"]');
    const tpl = parent && parent.querySelector("template.dev-item-blank");
    if (!listEl || !tpl || !tpl.content.firstElementChild) return;
    const clone = tpl.content.firstElementChild.cloneNode(true);
    listEl.appendChild(clone);
    const body = clone.querySelector(":scope > .menu-item-body");
    if (body) body.hidden = false;
    const toggle = clone.querySelector('[data-act="menu-toggle"]');
    if (toggle) { toggle.textContent = "−"; toggle.setAttribute("aria-expanded", "true"); }
    clone.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  if (act === "sup-child-add") {
    const parent = btn.closest(".list-item");
    const listEl = parent && parent.querySelector(`div[data-list="${btn.dataset.addList}"]`);
    const tpl = parent && parent.querySelector("template.sup-child-blank");
    if (!listEl || !tpl || !tpl.content.firstElementChild) return;
    const clone = tpl.content.firstElementChild.cloneNode(true);
    listEl.appendChild(clone);
    const body = clone.querySelector(":scope > .menu-item-body");
    if (body) body.hidden = false;
    const toggle = clone.querySelector('[data-act="menu-toggle"]');
    if (toggle) { toggle.textContent = "−"; toggle.setAttribute("aria-expanded", "true"); }
    clone.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  if (act === "clear-color") {
    const textInput = btn.closest(".color-row")?.querySelector("[data-field]");
    if (textInput) {
      textInput.value = "";
      textInput.dispatchEvent(new Event("input", { bubbles: true }));
    }
    return;
  }
  if (act === "restore-class-icon") {
    /* Volta o SVG ao preset escolhido no select "Ícone do card" e
       atualiza a prévia (a imagem do ícone, se houver, continua tendo
       prioridade — remova-a no ✕ para o SVG aparecer). */
    const item = btn.closest(".list-item");
    if (!item) return;
    const own = {};
    item.querySelectorAll("[data-field]").forEach(el => {
      if (el.closest(".list-item") !== item) return;
      own[el.dataset.field] = el.value;
    });
    const ta = item.querySelector('textarea[data-field="icon_svg"]');
    if (ta) { ta.value = classIconPreset(own); ta.dispatchEvent(new Event("input", { bubbles: true })); }
    updateClassIconPreview(item);
    return;
  }
  if (act === "item-add") {
    const section = btn.closest("[data-section], [data-news-form]") || $("#adminContent");
    const listName = btn.dataset.addList;
    const listEl = section.querySelector(`[data-list="${listName}"]`);
    if (!listEl) return;
    /* Copia o item em branco do template (funciona até com a lista vazia).
       Sem template, cai no comportamento antigo de clonar o último item. */
    const tpl = section.querySelector(`template.list-blank[data-for="${listName}"]`);
    let clone = null;
    if (tpl && tpl.content.firstElementChild) {
      clone = tpl.content.firstElementChild.cloneNode(true);
    } else {
      const items = listEl.querySelectorAll(":scope > .list-item");
      if (!items.length) { toast("A lista está vazia — recarregue a página para trazer os itens atuais.", true); return; }
      clone = items[items.length - 1].cloneNode(true);
      clone.querySelectorAll("input, textarea, select").forEach(el => {
        if (el.type === "checkbox") el.checked = false;
        else if (el.tagName === "SELECT") el.selectedIndex = 0;
        else el.value = "";
      });
      clone.querySelectorAll("img.admin-img-preview").forEach(img => img.remove());
    }
    listEl.appendChild(clone);
    /* Item do menu novo já abre o "+" para editar sem clique extra. */
    const menuBody = clone.querySelector(":scope > .menu-item-body");
    if (menuBody) {
      menuBody.hidden = false;
      const toggle = clone.querySelector('[data-act="menu-toggle"]');
      if (toggle) { toggle.textContent = "−"; toggle.setAttribute("aria-expanded", "true"); }
    }
    clone.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  if (act === "item-up" || act === "item-down" || act === "item-del") {
    const item = btn.closest(".list-item");
    if (!item) return;
    if (act === "item-up") { const p = item.previousElementSibling; if (p) item.parentNode.insertBefore(item, p); }
    if (act === "item-down") { const n = item.nextElementSibling; if (n) item.parentNode.insertBefore(n, item); }
    if (act === "item-del") { if (confirm("Excluir este item?")) item.remove(); }
    if (state.editingNews || state.editingEvent) updateNewsPreview();
    return;
  }
  if (act === "add-block") {
    const listEl = $("[data-list='blocks']");
    if (!listEl) return;
    const tmp = document.createElement("div");
    tmp.innerHTML = blockItemHTML({ type: btn.dataset.type || "text", content: "" }, listEl.children.length);
    const blockEl = tmp.firstElementChild;
    listEl.appendChild(blockEl);
    const blockBody = blockEl.querySelector(":scope > .menu-item-body");
    if (blockBody) {
      blockBody.hidden = false;
      const toggle = blockEl.querySelector('[data-act="menu-toggle"]');
      if (toggle) { toggle.textContent = "−"; toggle.setAttribute("aria-expanded", "true"); }
    }
    blockEl.scrollIntoView({ behavior: "smooth", block: "center" });
    updateNewsPreview();
    return;
  }
  if (act === "new-news") {
    if (!canEdit("novidades")) { toast("Seu acesso não pode criar notícias.", true); return; }
    state.editingNews = { id: null, title: "", slug: "", excerpt: "", cover_image_url: "", status: "draft", published_at: new Date().toISOString().slice(0, 10), blocks: [{ type: "text", content: "" }] };
    renderTab();
    return;
  }
  if (act === "edit-news") {
    if (!canEdit("novidades")) { toast("Seu acesso não pode editar notícias.", true); return; }
    const n = state.news.find(x => String(x.id) === String(btn.dataset.id));
    if (!n) return;
    state.editingNews = { ...n, blocks: parseNewsBlocks(n.content) };
    renderTab();
    return;
  }
  if (act === "del-news") {
    if (!canEdit("novidades")) { toast("Seu acesso não pode excluir notícias.", true); return; }
    if (!confirm("Excluir esta notícia? Ela some do site.")) return;
    try {
      await sb(`/rest/v1/news_posts?id=eq.${btn.dataset.id}`, { method: "DELETE" });
      state.news = state.news.filter(x => String(x.id) !== String(btn.dataset.id));
      renderTab();
      toast("Notícia excluída.");
    } catch (err) { toast("Erro ao excluir: " + err.message, true); }
    return;
  }
  if (act === "save-news") { await saveNews(btn.dataset.status); return; }
  if (act === "cancel-news") { state.editingNews = null; renderTab(); return; }
  /* ---------- eventos ---------- */
  if (act === "add-poll") {
    const listEl = $("[data-list='poll_options']");
    if (!listEl) return;
    const tmp = document.createElement("div");
    tmp.innerHTML = pollOptionItemHTML({ label: "", media_url: "", description: "", author: "" }, listEl.children.length);
    const optEl = tmp.firstElementChild;
    listEl.appendChild(optEl);
    const optBody = optEl.querySelector(":scope > .menu-item-body");
    if (optBody) {
      optBody.hidden = false;
      const toggle = optEl.querySelector('[data-act="menu-toggle"]');
      if (toggle) { toggle.textContent = "−"; toggle.setAttribute("aria-expanded", "true"); }
    }
    return;
  }

  if (act === "view-votes") {
    if (!canEdit("eventos")) { toast("Seu acesso não pode ver Eventos.", true); return; }
    const ev = state.events.find(x => String(x.id) === String(btn.dataset.id)) || state.editingEvent;
    if (!ev || !ev.slug) { toast("Salve o evento antes de ver os votos.", true); return; }
    openEventVotes(ev); return;
  }
  if (act === "votes-back") { closeEventVotes(); return; }
  if (act === "votes-refresh") { await fetchEventVotes(false); return; }
  if (act === "votes-save-snapshot") {
    if (!state.votesData) { toast("Aguarde a contagem carregar.", true); return; }
    const report = voteReportOf(state.votesData);
    const list = loadVoteSnapshots(state.votesEvent);
    list.unshift(report); storeVoteSnapshots(state.votesEvent, list);
    refreshVotesPanel(); toast("Snapshot dos votos salvo neste navegador."); return;
  }
  if (act === "votes-export") {
    if (!state.votesData) { toast("Aguarde a contagem carregar.", true); return; }
    downloadVoteCSV(voteReportOf(state.votesData)); return;
  }
  if (act === "votes-copy") {
    if (!state.votesData) { toast("Aguarde a contagem carregar.", true); return; }
    const r = voteReportOf(state.votesData);
    const text = [`Votos — ${r.event.title}`, `Total: ${r.total_votos}`, "",
      ...[...r.options].sort((a,b)=>b.votos-a.votos).map((o,i)=>`${i+1}. ${o.label}${o.author ? " (Autor: "+o.author+")" : ""} — ${o.votos} voto(s) (${o.pct}%)`)].join("\n");
    try { await navigator.clipboard.writeText(text); toast("Relatório de votos copiado."); }
    catch (e) { toast("Não foi possível copiar automaticamente.", true); }
    return;
  }
  if (act === "votes-snapshot-export") {
    const r = loadVoteSnapshots(state.votesEvent)[Number(btn.dataset.idx)];
    if (r) downloadVoteCSV(r); return;
  }
  if (act === "votes-snapshot-del") {
    if (!confirm("Excluir este snapshot salvo? Os votos do evento não mudam.")) return;
    const list = loadVoteSnapshots(state.votesEvent);
    list.splice(Number(btn.dataset.idx), 1); storeVoteSnapshots(state.votesEvent, list);
    refreshVotesPanel(); return;
  }
  if (act === "new-event") {
    if (!canEdit("eventos")) { toast("Seu acesso não pode criar eventos.", true); return; }
    state.editingEvent = { id: null, title: "", slug: "", subtitle: "", excerpt: "", banner_image_url: "", status: "upcoming", starts_at: "", ends_at: "", poll_question: "", poll_enabled: false, poll_options: [{ label: "", media_url: "", description: "", author: "" }], blocks: [{ type: "text", content: "" }] };
    renderTab();
    return;
  }
  if (act === "edit-event") {
    if (!canEdit("eventos")) { toast("Seu acesso não pode editar eventos.", true); return; }
    const ev = state.events.find(x => String(x.id) === String(btn.dataset.id));
    if (!ev) return;
    state.editingEvent = { ...ev, blocks: parseBlocks(ev.content), poll_options: Array.isArray(ev.poll_options) ? ev.poll_options : [] };
    renderTab();
    return;
  }
  if (act === "del-event") {
    if (!canEdit("eventos")) { toast("Seu acesso não pode excluir eventos.", true); return; }
    if (!confirm("Excluir este evento? Ele some do site.")) return;
    try {
      await sb(`/rest/v1/events?id=eq.${btn.dataset.id}`, { method: "DELETE" });
      state.events = state.events.filter(x => String(x.id) !== String(btn.dataset.id));
      renderTab();
      toast("Evento excluído.");
    } catch (err) { toast("Erro ao excluir: " + err.message, true); }
    return;
  }
  if (act === "save-event") { await saveEvent(); return; }
  if (act === "cancel-event") { state.editingEvent = null; renderTab(); return; }
  /* ---------- youtubers ---------- */
  if (act === "new-youtuber") {
    if (!canEdit("youtubers")) { toast("Seu acesso não pode criar youtubers.", true); return; }
    state.editingYoutuber = { id: null, name: "", slug: "", channel_url: "", banner_image_url: "", avatar_image_url: "", description: "", sort: 0 };
    renderTab();
    return;
  }
  if (act === "edit-youtuber") {
    if (!canEdit("youtubers")) { toast("Seu acesso não pode editar youtubers.", true); return; }
    const y = state.youtubers.find(x => String(x.id) === String(btn.dataset.id));
    if (!y) return;
    state.editingYoutuber = { ...y };
    renderTab();
    return;
  }
  if (act === "del-youtuber") {
    if (!canEdit("youtubers")) { toast("Seu acesso não pode excluir youtubers.", true); return; }
    if (!confirm("Excluir este youtuber e todos os posts dele?")) return;
    try {
      await sb(`/rest/v1/youtubers?id=eq.${btn.dataset.id}`, { method: "DELETE" });
      state.youtubers = state.youtubers.filter(x => String(x.id) !== String(btn.dataset.id));
      state.youtuberPosts = state.youtuberPosts.filter(p => String(p.youtuber_id) !== String(btn.dataset.id));
      renderTab();
      toast("Youtuber excluído.");
    } catch (err) { toast("Erro ao excluir: " + err.message, true); }
    return;
  }
  if (act === "save-youtuber") { await saveYoutuber(); return; }
  if (act === "cancel-youtuber") { state.editingYoutuber = null; renderTab(); return; }
  if (act === "yt-posts") {
    if (isLinkedYoutuberMod() && String(btn.dataset.id) !== String(state.myYoutuberId)) {
      toast("Seu acesso só pode editar os posts do seu canal.", true); return;
    }
    state.ytPostsFor = btn.dataset.id; renderTab(); return;
  }
  if (act === "yt-back") { state.ytPostsFor = null; renderTab(); return; }
  if (act === "new-yt-post") {
    if (!canEdit("youtubers")) { toast("Seu acesso não pode criar posts.", true); return; }
    if (isLinkedYoutuberMod()) state.ytPostsFor = state.myYoutuberId;
    state.editingYtPost = { id: null, title: "", slug: "", excerpt: "", cover_image_url: "", video_url: "", status: "draft", published_at: new Date().toISOString().slice(0, 10), blocks: [{ type: "text", content: "" }] };
    renderTab();
    return;
  }
  if (act === "edit-yt-post") {
    if (!canEdit("youtubers")) { toast("Seu acesso não pode editar posts.", true); return; }
    const p = state.youtuberPosts.find(x => String(x.id) === String(btn.dataset.id));
    if (!p) return;
    if (isLinkedYoutuberMod() && String(p.youtuber_id) !== String(state.myYoutuberId)) {
      toast("Seu acesso só pode editar os posts do seu canal.", true); return;
    }
    state.editingYtPost = { ...p, blocks: parseBlocks(p.content) };
    renderTab();
    return;
  }
  if (act === "del-yt-post") {
    if (!canEdit("youtubers")) { toast("Seu acesso não pode excluir posts.", true); return; }
    const p = state.youtuberPosts.find(x => String(x.id) === String(btn.dataset.id));
    if (isLinkedYoutuberMod() && (!p || String(p.youtuber_id) !== String(state.myYoutuberId))) {
      toast("Seu acesso só pode excluir os posts do seu canal.", true); return;
    }
    if (!confirm("Excluir este post?")) return;
    try {
      await sb(`/rest/v1/youtuber_posts?id=eq.${btn.dataset.id}`, { method: "DELETE" });
      state.youtuberPosts = state.youtuberPosts.filter(x => String(x.id) !== String(btn.dataset.id));
      renderTab();
      toast("Post excluído.");
    } catch (err) { toast("Erro ao excluir: " + err.message, true); }
    return;
  }
  if (act === "save-yt-post") { await saveYtPost(btn.dataset.status); return; }
  if (act === "cancel-yt-post") { state.editingYtPost = null; renderTab(); return; }
  /* ---------- apoiadores ---------- */
  if (act === "new-supporter") {
    if (!canEdit("apoiadores")) { toast("Seu acesso não pode criar apoiadores.", true); return; }
    state.editingSupporter = { id: null, name: "", role: "", img: "", link: "", sort: 0 };
    renderTab();
    return;
  }
  if (act === "edit-supporter") {
    if (!canEdit("apoiadores")) { toast("Seu acesso não pode editar apoiadores.", true); return; }
    const s = state.supporters.find(x => String(x.id) === String(btn.dataset.id));
    if (!s) return;
    state.editingSupporter = { ...s };
    renderTab();
    return;
  }
  if (act === "del-supporter") {
    if (!canEdit("apoiadores")) { toast("Seu acesso não pode excluir apoiadores.", true); return; }
    if (!confirm("Excluir este apoiador?")) return;
    try {
      await sb(`/rest/v1/supporters?id=eq.${btn.dataset.id}`, { method: "DELETE" });
      /* Limpa o texto do verso deste apoiador do mapa da config. */
      const current = { ...(contentOf("apoiadores") || {}) };
      if (current.supporter_back_texts && current.supporter_back_texts[btn.dataset.id]) {
        const backTexts = { ...current.supporter_back_texts };
        delete backTexts[btn.dataset.id];
        current.supporter_back_texts = backTexts;
        try { await saveSection("apoiadores", current); } catch (e) { /* apoiador já excluído */ }
      }
      state.supporters = state.supporters.filter(x => String(x.id) !== String(btn.dataset.id));
      renderTab();
      toast("Apoiador excluído.");
    } catch (err) { toast("Erro ao excluir: " + err.message, true); }
    return;
  }
  if (act === "save-supporter") { await saveSupporter(); return; }
  if (act === "cancel-supporter") { state.editingSupporter = null; renderTab(); return; }
  if (act === "save-maintenance") {
    if (!canEdit("manutencao")) { toast("Só o admin total pode mudar a manutenção.", true); return; }
    if (!state.contentReady) { toast("Os dados desta página ainda não carregaram — aguarde um pouco e tente de novo.", true); return; }
    const card = btn.closest("[data-section]");
    const data = collectForm(card);
    const sel = document.querySelector("#maintOptions .status-opt.active");
    data.enabled = sel ? sel.dataset.maint === "on" : false;
    data.title = String(data.title || "").trim() || MAINT_DEFAULTS.title;
    data.message = String(data.message || "").trim();
    data.image_url = String(data.image_url || "").trim();
    btn.disabled = true; btn.textContent = "Salvando…";
    try {
      await saveSection("manutencao", data);
      toast(data.enabled ? "Manutenção ATIVADA — o site está travado para visitantes." : "Manutenção DESATIVADA — o site voltou ao normal para todos.");
    } catch (err) { toast("Erro ao salvar: " + err.message, true); }
    finally { btn.disabled = false; btn.textContent = "Salvar manutenção"; }
    return;
  }
  if (act === "save-server") {
    if (!canEdit("servidor")) { toast("Seu acesso não pode mudar o status do servidor.", true); return; }
    const sel = $("#statusOptions .status-opt.active");
    const status = sel ? sel.dataset.status : "online";
    const labelInput = $('[data-field="game_status_label"]');
    const label = labelInput ? labelInput.value.trim() : "";
    const finalLabel = label || (status === "online" ? "Server On" : status === "offline" ? "Server Off" : "Manutenção");
    btn.disabled = true; btn.textContent = "Salvando…";
    try {
      await sb("/rest/v1/site_settings?id=eq.main", {
        method: "PATCH", body: { game_status: status, game_status_label: finalLabel },
        prefer: "return=representation",
      });
      state.settings = { ...(state.settings || {}), game_status: status, game_status_label: finalLabel };
      toast("Status do servidor atualizado — a bolinha do menu muda no site.");
    } catch (err) { toast("Erro ao salvar o status: " + err.message, true); }
    finally { btn.disabled = false; btn.textContent = "Salvar status"; }
    return;
  }
  if (act === "copy-asset") {
    const path = btn.dataset.asset;
    try { await navigator.clipboard.writeText(path); toast("Caminho copiado: " + path); }
    catch (err) { toast("Caminho: " + path); }
    return;
  }
  if (act === "copy-media") {
    /* Clique no player de áudio/vídeo da galeria só usa o player. */
    if (e.target.closest("audio,video")) return;
    const url = btn.dataset.url;
    try { await navigator.clipboard.writeText(url); toast("URL copiada: " + url); }
    catch (err) { toast("URL: " + url); }
    return;
  }
  if (act === "fmt-bold" || act === "fmt-italic" || act === "fmt-link" ||
      act === "fmt-h1" || act === "fmt-h2" || act === "fmt-h3" || act === "fmt-list") {
    /* Botões de formatação dos campos de texto: B/I envolvem o trecho
       selecionado com ** ou *; Link vira [texto](https://...); Título/
       Subtítulo/Título menor e Lista põem a marcação (#, ##, ###, -)
       no começo de cada linha selecionada (ou da linha do cursor),
       trocando a marcação que já houver. O site formata ao exibir. */
    const fieldEl = btn.closest(".admin-field")?.querySelector("textarea[data-field], input[data-field]");
    if (!fieldEl) return;
    const start = fieldEl.selectionStart ?? fieldEl.value.length;
    const end = fieldEl.selectionEnd ?? fieldEl.value.length;
    if (act === "fmt-bold" || act === "fmt-italic") {
      const marker = act === "fmt-bold" ? "**" : "*";
      const sel = fieldEl.value.slice(start, end) || "texto";
      fieldEl.value = fieldEl.value.slice(0, start) + marker + sel + marker + fieldEl.value.slice(end);
      fieldEl.focus();
      fieldEl.setSelectionRange(start + marker.length, start + marker.length + sel.length);
    } else if (act === "fmt-link") {
      const sel = fieldEl.value.slice(start, end) || "palavra";
      const url = "https://exemplo.com";
      fieldEl.value = fieldEl.value.slice(0, start) + `[${sel}](${url})` + fieldEl.value.slice(end);
      fieldEl.focus();
      const urlStart = start + sel.length + 3;
      fieldEl.setSelectionRange(urlStart, urlStart + url.length);
    } else {
      const prefix = { "fmt-h1": "# ", "fmt-h2": "## ", "fmt-h3": "### ", "fmt-list": "- " }[act];
      const lineStart = fieldEl.value.lastIndexOf("\n", start - 1) + 1;
      let lineEnd = fieldEl.value.indexOf("\n", Math.max(end - 1, start));
      if (lineEnd === -1) lineEnd = fieldEl.value.length;
      const block = fieldEl.value.slice(lineStart, lineEnd);
      const marked = block.split("\n").map(line => {
        if (!line.trim()) return line;
        const bare = line.replace(/^\s*(#{1,3}|[-•])\s+/, "");
        /* Clicar de novo na mesma marcação remove (volta a parágrafo). */
        return line.startsWith(prefix) ? bare : prefix + bare;
      }).join("\n");
      fieldEl.value = fieldEl.value.slice(0, lineStart) + marked + fieldEl.value.slice(lineEnd);
      fieldEl.focus();
      fieldEl.setSelectionRange(lineStart, lineStart + marked.length);
    }
    fieldEl.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }
  if (act === "clear-section-style") {
    /* "Remover estilo": limpa cor de fundo, cor do texto e imagem de
       fundo do bloco de estilo. Salve a página para valer no site. */
    const box = btn.closest(".section-style");
    if (!box) return;
    box.querySelectorAll('[data-field^="section_style_"]').forEach(el => {
      if (el.type === "checkbox") el.checked = false;
      else if (el.tagName === "SELECT") el.selectedIndex = 0;
      else el.value = "";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    box.querySelectorAll(".admin-img-preview").forEach(el => el.remove());
    const sel = box.querySelector("select[data-asset-select]");
    if (sel) sel.selectedIndex = 0;
    toast("Estilo da seção removido — salve a página para valer no site.");
    return;
  }
  if (act === "clear-ticker") {
    /* "Remover" da barra: limpa os campos (o logotipo volta a aparecer,
       que é o padrão) e zera a imagem. Salve a barra para valer no site. */
    const box = btn.closest("[data-ticker-card]");
    if (!box) return;
    box.querySelectorAll('[data-field^="ticker_"]').forEach(el => {
      if (el.type === "checkbox") el.checked = (el.dataset.field === "ticker_show_logo");
      else if (el.tagName === "SELECT") el.selectedIndex = 0;
      else el.value = "";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    box.querySelectorAll(".admin-img-preview").forEach(el => el.remove());
    const sel = box.querySelector("select[data-asset-select]");
    if (sel) sel.selectedIndex = 0;
    toast("Configuração da barra removida — salve a barra para valer no site.");
    return;
  }
  if (act === "clear-field") {
    /* ✕ Remover mídia: limpa o campo, a prévia e o seletor de assets.
       Salve a página para valer no site — o campo fica vazio e o site
       mostra o lugar sem imagem, sem ícone quebrado. */
    const target = btn.dataset.target;
    const scope = btn.closest(".admin-field") || btn.closest(".list-item") || btn.closest(".admin-card") || document;
    const input = scope.querySelector(`[data-field="${target}"]`);
    if (input) { input.value = ""; input.dispatchEvent(new Event("input", { bubbles: true })); }
    const sel = scope.querySelector(`select[data-asset-select="${target}"]`);
    if (sel) sel.selectedIndex = 0;
    scope.querySelectorAll(".admin-img-preview").forEach(el => el.remove());
    return;
  }
  if (act === "del-asset") {
    if (!canEdit("midia")) { toast("Seu acesso não pode remover mídia da galeria.", true); return; }
    const path = btn.dataset.asset;
    if (!confirm(`Remover "${path}" da galeria de mídia?\n\nEle sai da galeria do painel, mas o arquivo continua no repositório/servidor e o site não muda — apagar o arquivo de verdade só por commit no GitHub.${mediaRefWarning(path)}`)) return;
    try {
      await saveHiddenGalleryAssets([...new Set([...hiddenGalleryAssets(), path])]);
      renderTab();
      toast("Asset removido da galeria. O arquivo continua no site.");
    } catch (err) { toast("Erro ao remover da galeria: " + err.message, true); }
    return;
  }
  if (act === "restore-assets") {
    if (!canEdit("midia")) { toast("Seu acesso não pode mexer na galeria.", true); return; }
    try {
      await saveHiddenGalleryAssets([]);
      renderTab();
      toast("Assets de volta na galeria.");
    } catch (err) { toast("Erro ao restaurar: " + err.message, true); }
    return;
  }
  if (act === "add-media") {
    if (!canEdit("midia")) { toast("Seu acesso não pode adicionar mídia.", true); return; }
    const name = ($('[data-field="media_name"]')?.value || "").trim();
    const url = ($('[data-field="media_url"]')?.value || "").trim();
    const kind = ($('[data-field="media_kind"]')?.value || "image");
    if (!url) { toast("Informe a URL da mídia.", true); return; }
    try {
      await sb("/rest/v1/site_media", { method: "POST", body: { name: name || url, url, kind, uploaded_by: state.userId || null }, prefer: "return=representation" });
      state.media = await sb("/rest/v1/site_media?select=*&order=created_at.desc");
      renderTab();
      toast("Mídia adicionada.");
    } catch (err) { toast("Erro ao adicionar: " + err.message, true); }
    return;
  }
  if (act === "del-media") {
    if (!canEdit("midia")) { toast("Seu acesso não pode excluir mídia.", true); return; }
    const row = state.media.find(x => String(x.id) === String(btn.dataset.id));
    const kind = mediaStorageKind(row?.url);
    const what = kind === "blob" ? "O registro sai da galeria e o arquivo é apagado do Vercel Blob de verdade."
      : kind === "supabase" ? "O registro sai da galeria e o arquivo é apagado do Storage do Supabase de verdade."
      : kind === "assets" ? "O registro sai da galeria, mas o arquivo continua no repositório/servidor (assets/) e o site não muda — apagar o arquivo de verdade só por commit no GitHub."
      : "Só o registro sai da galeria; o arquivo externo continua onde está.";
    if (!confirm(`Remover "${row?.name || row?.url || "esta mídia"}" da galeria?\n\n${what}${mediaRefWarning(row?.url)}`)) return;
    try {
      await sb(`/rest/v1/site_media?id=eq.${btn.dataset.id}`, { method: "DELETE" });
      /* Se o arquivo está no Storage do AOL, apaga o arquivo também. */
      const m = String(row?.url || "").match(/\/storage\/v1\/object\/public\/site-media\/(.+)$/);
      if (m) {
        try {
          await fetch(`${SUPABASE_URL}/storage/v1/object/${STORAGE_BUCKET}/${m[1]}`, {
            method: "DELETE",
            headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${await getValidToken()}` },
          });
        } catch (e) { /* o registro já foi excluído; o arquivo pode ser removido depois */ }
      }
      /* Mídia nova no Vercel Blob: apaga via api/upload.js (validado lá).
         Arquivos de /assets/media/ são do repositório: só sai o registro. */
      if (/\.public\.blob\.vercel-storage\.com\//.test(String(row?.url || ""))) {
        try {
          await fetch("/api/upload", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: row.url, token: await getValidToken() }),
          });
        } catch (e) { /* idem acima */ }
      }
      state.media = state.media.filter(x => String(x.id) !== String(btn.dataset.id));
      renderTab();
      toast(kind === "assets" || kind === "externo"
        ? "Removido da galeria. O arquivo continua no servidor."
        : "Mídia excluída (registro e arquivo).");
    } catch (err) { toast("Erro ao excluir: " + err.message, true); }
    return;
  }
  if (act === "preset-access") {
    const boxes = $$('[data-scope="new"]');
    const presetScope = { dashboard: "dashboard", novidades: "novidades", "yt-posts": "youtubers" }[btn.dataset.preset];
    boxes.forEach(c => { c.checked = btn.dataset.preset === "all" ? true : c.value === presetScope; });
    return;
  }
  if (act === "create-access") { await createAccess(); return; }
  if (act === "edit-access") {
    const item = btn.closest("[data-access]");
    const editor = item?.querySelector(".access-editor");
    if (editor) editor.hidden = !editor.hidden;
    return;
  }
  if (act === "cancel-access") {
    const editor = btn.closest(".access-editor");
    if (editor) editor.hidden = true;
    return;
  }
  if (act === "save-access") {
    const item = btn.closest("[data-access]");
    const row = state.accesses.find(a => a.user_id === btn.dataset.id);
    /* Trava de segurança: o acesso admin nunca é editado por aqui. */
    if (!row || row.role === "admin") { toast("O acesso admin não pode ser editado.", true); return; }
    const scope = $$('[data-scope="edit"]:checked', item).map(c => c.value);
    const channelId = $('[data-field="edit_yt_channel"]', item)?.value || "";
    if (channelId && !scope.includes("*") && !scope.includes("youtubers")) scope.push("youtubers");
    if (!scope.length) { toast("Marque ao menos uma seção.", true); return; }
    const login = ($('[data-field="edit_login"]', item)?.value || "").trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(login)) { toast("Login inválido: use 3 a 30 letras, números, ponto, _ ou -.", true); return; }
    btn.disabled = true;
    try {
      await sb(`/rest/v1/admin_permissions?user_id=eq.${btn.dataset.id}`, {
        method: "PATCH", body: { role: scopeToRole(scope), login }, prefer: "return=representation",
      });
      row.role = scopeToRole(scope);
      row.login = login;
      /* Vínculo com o canal conforme o seletor: canal grava, "Nenhum"
         remove a chave. Falha aqui não desfaz o escopo já salvo. */
      let linkError = null;
      try {
        const links = { ...ytAccessLinks() };
        if (channelId) links[btn.dataset.id] = channelId; else delete links[btn.dataset.id];
        await saveYtAccessLinks(links);
      } catch (e) { linkError = e; }
      renderTab();
      if (linkError) toast("Acesso atualizado, mas o vínculo com o canal falhou (" + linkError.message + "). Tente salvar de novo.", true);
      else toast("Acesso atualizado — escopo e rótulo valem a partir do próximo login desse acesso.");
    } catch (err) { toast("Erro ao salvar o acesso: " + err.message, true); }
    finally { btn.disabled = false; }
    return;
  }
  if (act === "del-access") {
    const item = btn.closest("[data-access]");
    const row = state.accesses.find(a => a.user_id === btn.dataset.id);
    /* Trava de segurança: o acesso admin nunca é excluído por aqui. */
    if (!row || row.role === "admin") { toast("O acesso admin não pode ser excluído.", true); return; }
    const login = item?.querySelector(".access-login")?.textContent || row.login || "este acesso";
    if (!confirm(`Excluir o acesso "${login}"? Ele não entra mais no painel. O usuário do Auth continua existindo e pode ser apagado no Supabase > Authentication > Users.`)) return;
    try {
      await sb(`/rest/v1/admin_permissions?user_id=eq.${btn.dataset.id}`, { method: "DELETE" });
      state.accesses = state.accesses.filter(a => a.user_id !== btn.dataset.id);
      state.revokedAccesses.unshift({ login, when: new Date().toLocaleString("pt-BR") });
      /* Remove também o vínculo com o canal, se houver. */
      let linkError = null;
      if (ytAccessLinks()[btn.dataset.id]) {
        try {
          const links = { ...ytAccessLinks() };
          delete links[btn.dataset.id];
          await saveYtAccessLinks(links);
        } catch (e) { linkError = e; }
      }
      renderTab();
      if (linkError) toast(`Acesso "${login}" revogado, mas remover o vínculo com o canal falhou (${linkError.message}).`, true);
      else toast(`Acesso "${login}" revogado.`);
    } catch (err) { toast("Erro ao remover: " + err.message, true); }
    return;
  }
});
/* seleção de imagem existente / status do servidor / prévia da notícia */
document.addEventListener("change", async e => {
  /* Prévia do Download: checkbox dispara "change" em todo navegador
     (o "input" nem sempre vem em checkbox) — sem isto, desligar o
     fundo dos cards não refletia na prévia. */
  if (e.target.closest && e.target.closest('[data-section="download"]')) updateDownloadPreview();
  /* Editor de menu: fonte/negrito também atualizam a prévia. */
  const classItemCh = e.target.closest && e.target.closest(".list-item");
  if (classItemCh && e.target.closest('[data-section="classes"]')) updateClassIconPreview(classItemCh);
  const menuItemCh = e.target.closest && e.target.closest(".menu-item");
  if (menuItemCh && e.target.closest('[data-section="menu"]')) updateMenuPreview(menuItemCh);
  /* Escolher a seção no editor de menu preenche o link do item/subitem
     (só o campo href dele mesmo, não o do pai nem o de um subitem). */
  const secSel = e.target.closest('[data-field="section_select"]');
  if (secSel) {
    const item = secSel.closest(".list-item");
    const hrefInput = item && [...item.querySelectorAll('input[data-field="href"]')]
      .find(el => el.closest(".list-item") === item);
    if (hrefInput && secSel.value) hrefInput.value = secSel.value;
    return;
  }
  /* Upload direto de mídia: o arquivo vai para o Storage e a URL pública
     preenche o campo de destino (ou registra na Mídia, no caso da aba). */
  const up = e.target.closest("[data-upload-target]");
  if (up && up.files && up.files.length) {
    const file = up.files[0];
    const status = up.closest(".upload-row")?.querySelector(".upload-status") || up.closest(".admin-field")?.querySelector(".upload-status");
    const setStatus = t => { if (status) status.textContent = t; };
    try {
      setStatus("Enviando…");
      const url = await uploadMediaFile(file);
      const kind = mediaKindForFile(file);
      const target = up.dataset.uploadTarget;
      if (target === "midia") {
        const nameInput = document.querySelector('[data-field="media_name"]');
        const urlInput = document.querySelector('[data-field="media_url"]');
        const kindSel = document.querySelector('[data-field="media_kind"]');
        if (nameInput && !nameInput.value) nameInput.value = file.name;
        if (urlInput) urlInput.value = url;
        if (kindSel) kindSel.value = kind;
      } else {
        let fieldEl = up.closest(".admin-field")?.querySelector("input[data-field], textarea[data-field]");
        if (!fieldEl && target !== "block") fieldEl = document.querySelector(`[data-field="${target}"]`);
        if (target === "block") fieldEl = up.closest(".list-item")?.querySelector('[data-field="content"]');
        /* "Incluir Arquivos" do Download: a URL pública do arquivo vira o
           link do botão DO MESMO card (o seletor global pegaria o 1º). */
        if (target === "download_file") fieldEl = up.closest("[data-dl-btn-block]")?.querySelector('[data-field$="_btn_link"]')
          || up.closest(".list-item")?.querySelector('[data-field="btn_link"]');
        if (fieldEl) { fieldEl.value = url; fieldEl.dispatchEvent(new Event("input", { bubbles: true })); }
        const wrap = up.closest(".admin-field");
        if (wrap) {
          /* Prévia conforme o tipo do arquivo (imagem, gif, vídeo ou áudio):
             tira a prévia antiga e mostra a nova no formato certo. */
          wrap.querySelectorAll(".admin-img-preview").forEach(el => el.remove());
          const tmp = document.createElement("div");
          tmp.innerHTML = mediaPreviewHTML(url, "admin-img-preview");
          if (tmp.firstElementChild) wrap.appendChild(tmp.firstElementChild);
        }
      }
      /* O envio já deu certo; o registro na Mídia é um passo separado e
         avisa a verdade se falhar, em vez de prometer o que não aconteceu. */
      try {
        await registerMedia(lastOptimizedUpload ? lastOptimizedUpload.name : file.name, url, kind);
        setStatus("Enviado ✓");
        toast(target === "midia" ? "Arquivo enviado e registrado na Mídia." : "Arquivo enviado.");
      } catch (regErr) {
        setStatus("Enviado, mas não registrado na Mídia: " + regErr.message);
        toast("Arquivo enviado, mas não foi registrado na Mídia: " + regErr.message, true);
      }
      if (target === "midia") renderTab();
    } catch (err) {
      setStatus("Falha no envio: " + err.message);
      toast("Falha no envio: " + err.message, true);
    }
    up.value = "";
    return;
  }
  const sel = e.target.closest("[data-asset-select]");
  if (sel) {
    const input = sel.closest(".admin-field")?.querySelector("input[data-field]");
    if (input && sel.value) {
      input.value = sel.value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      let img = sel.parentElement.querySelector("img.admin-img-preview");
      if (!img) { img = document.createElement("img"); img.className = "admin-img-preview"; sel.after(img); }
      img.src = assetUrl(sel.value);
    }
    return;
  }
  if (e.target.matches("[data-scope='new'][value='*']") && e.target.checked) {
    $$("[data-scope='new']").forEach(c => { if (c.value !== "*") c.checked = false; });
  }
});
document.addEventListener("click", e => {
  const opt = e.target.closest(".status-opt");
  if (opt) {
    $$(".status-opt").forEach(o => o.classList.remove("active"));
    opt.classList.add("active");
    const labelInput = $('[data-field="game_status_label"]');
    if (labelInput) {
      const s = opt.dataset.status;
      labelInput.value = s === "online" ? "Server On" : s === "offline" ? "Server Off" : "Manutenção";
    }
  }
});
document.addEventListener("input", e => {
  /* Campo de cor: digitar o # (ou limpar) atualiza a amostra ao lado e,
     se o seletor estiver aberto neste campo, move o ponto/barras. */
  const colorText = e.target.closest && e.target.closest(".color-row [data-field]");
  if (colorText) {
    syncColorSwatch(colorText.closest(".color-row"));
    if (cpState && cpState.input === colorText && !cpState.applying) {
      const parsed = cpParseAny(colorText.value);
      if (parsed) {
        const hsv = cpRgbToHsv(parsed.r, parsed.g, parsed.b);
        if (hsv.s > 0) cpState.h = hsv.h;
        cpState.s = hsv.s; cpState.v = hsv.v; cpState.a = parsed.a;
        cpRender(false);
      }
    }
  }
  /* Editor de gradiente da seção: prévia topo/miolo/base ao vivo. */
  const gradBox = e.target.closest && e.target.closest("[data-grad-editor]");
  if (gradBox) updateGradPreview(gradBox);
  if (e.target.closest && e.target.closest('[data-section="download"]')) updateDownloadPreview();
  /* Editor de classes: prévia do ícone acompanha imagem/SVG/preset. */
  if (e.target.closest && e.target.closest('[data-section="classes"]')) {
    const classItem = e.target.closest(".list-item");
    if (classItem) updateClassIconPreview(classItem);
  }
  /* Editor de menu: nome e prévia do item/subitem acompanham a edição. */
  const menuItem = e.target.closest && e.target.closest(".menu-item");
  if (menuItem && e.target.closest('[data-section="menu"]')) updateMenuPreview(menuItem);
  /* Editor de progresso: slider e número da % andam juntos, a barrinha
     de prévia acompanha e nome/% do item e da categoria atualizam. */
  if (e.target.closest && e.target.closest('[data-section="progresso"]')) {
    const range = e.target.closest("[data-percent-range]");
    const num = e.target.closest('[data-field="percent"]');
    const row = e.target.closest(".percent-row");
    if (row && (range || num)) {
      const p = clampPercent(e.target.value);
      const rangeEl = row.querySelector("[data-percent-range]");
      const numEl = row.querySelector('[data-field="percent"]');
      if (rangeEl && rangeEl !== e.target) rangeEl.value = p;
      if (numEl && numEl !== e.target) numEl.value = p;
      const bar = row.parentElement.querySelector(".dev-admin-bar i");
      if (bar) bar.style.width = p + "%";
    }
    const devItem = e.target.closest(".dev-item, .dev-cat");
    if (devItem) updateProgressoPreview(devItem);
  }
  /* Texto livre (DEV e Suporte): a prévia acompanha a digitação. */
  if (e.target.matches && e.target.matches("[data-dev-text]")) {
    const preview = e.target.closest(".admin-field")?.querySelector("[data-dev-text-preview]");
    if (preview) preview.innerHTML = devMarkdownHTML(e.target.value);
  }
  if ((state.editingNews || state.editingEvent) && e.target.closest("[data-news-form]")) updateNewsPreview();
});
function updateNewsPreview() {
  if (state.editingEvent) {
    const pv = $("#eventPreview");
    if (!pv) return;
    try { pv.innerHTML = eventPreviewHTML({ ...state.editingEvent, ...collectEventForm() }); } catch (err) { /* formulário incompleto */ }
    return;
  }
  const pv = $("#newsPreview");
  if (!pv) return;
  try { pv.innerHTML = newsPreviewHTML(collectNewsForm()); } catch (err) { /* formulário incompleto */ }
}

/* ---------- shell do painel (topo com menu, login, modal de senha) ----------
   O shell já vem pronto no HTML de cada página admin/* (primeira pintura
   imediata, sem tela branca). Esta função só injeta o shell como fallback,
   caso o HTML não o traga, e nunca apaga o conteúdo da página. */
function renderShell() {
  document.body.classList.add("admin-body");
  if (document.getElementById("adminMenuBar")) return;
  /* Menu copiado do site público (mesma estrutura e classes do menu do
     site: .nav flutuante em vidro, .nav-inner, .nav-links, .hamburger e
     .mobile-panel). No desktop, as páginas aparecem no .nav-links; no
     celular, o hambúrguer abre o .mobile-panel. Antes do login, o menu
     inteiro fica escondido (hidden) e só aparece a caixa de login. */
  document.body.innerHTML = `
  <header class="nav" id="adminMenuBar" hidden>
    <div class="nav-inner">
      <a class="nav-logo" href="/admin" aria-label="Painel Administrativo AOL"><img src="/assets/logo-aol-2026.webp" alt="AOL"></a>
      <nav class="nav-links" id="adminNav" aria-label="Páginas do painel"></nav>
      <span class="admin-user" id="adminUser" hidden></span>
      <a class="btn btn-ghost admin-view-site" id="viewSiteBtn" href="/" target="_blank" rel="noopener">Ver site</a>
      <button class="hamburger" id="adminBurger" type="button" aria-label="Abrir menu" aria-expanded="false">☰</button>
    </div>
  </header>
  <nav class="mobile-panel" id="adminMobilePanel" aria-label="Menu mobile do painel" hidden></nav>
  <aside class="admin-sidenav" id="adminSideNav" aria-label="Menu lateral do painel" hidden></aside>

  <main class="admin-main">
    <div class="admin-setup" id="setupWarning" hidden>
      <h2>Falta um passo para editar as seções</h2>
      <p>A tabela <code>site_content</code> ainda não existe no Supabase. As <strong>Novidades</strong> e o <strong>Status do servidor</strong> já funcionam, mas para editar Hero, Classes, Mapas, Dungeons, Equipe, Atualizações, Download, FAQ, Menu, Links, Rodapé e Legal é preciso rodar o arquivo <code>supabase-setup.sql</code> (que está no repositório) no <strong>SQL Editor</strong> do projeto aolonline no painel do Supabase, e depois recarregar esta página.</p>
    </div>

    <section class="admin-login" id="loginView" hidden>
      <div class="login-card">
        <div class="login-forest"><img src="/assets/red-forest.webp" alt="Red Forest"></div>
        <img class="login-logo" src="/assets/logo-aol-2026.webp" alt="AOL — Adventure of Liberty">
        <h2>Área do administrador</h2>
        <p>Entre com as credenciais de administrador do AOL.</p>
        <form id="loginForm" autocomplete="off">
          <label for="loginInput">Login</label>
          <input id="loginInput" name="login" type="text" autocomplete="username" placeholder="Digite seu login" value="">
          <label for="passwordInput">Senha</label>
          <input id="passwordInput" name="password" type="password" autocomplete="current-password" placeholder="Digite sua senha" value="">
          <p class="login-error" id="loginError" hidden></p>
          <button class="btn btn-gold" type="submit" id="loginBtn">Entrar</button>
        </form>
      </div>
    </section>

    <section class="admin-app" id="appView" hidden>
      <div class="admin-content" id="adminContent">
        <p class="admin-loading">Carregando conteúdo do site…</p>
      </div>
    </section>
  </main>

  <div class="admin-toast" id="adminToast" role="status" aria-live="polite"></div>

  <div class="admin-modal" id="passModal" hidden>
    <div class="admin-modal-card" role="dialog" aria-modal="true" aria-labelledby="passModalTitle">
      <h2 id="passModalTitle">Alterar senha</h2>
      <p>Digite a senha atual e a nova senha. Nenhuma senha é mostrada em lugar nenhum.</p>
      <form id="passForm" autocomplete="off">
        <div class="admin-field"><label for="currentPass">Senha atual</label>
          <input id="currentPass" type="password" autocomplete="current-password" value=""></div>
        <div class="admin-field"><label for="newPass">Nova senha</label>
          <input id="newPass" type="password" autocomplete="new-password" value=""></div>
        <div class="admin-field"><label for="newPass2">Confirmar nova senha</label>
          <input id="newPass2" type="password" autocomplete="new-password" value=""></div>
        <p class="login-error" id="passError" hidden></p>
        <div class="admin-actions">
          <button class="btn btn-gold" type="submit" id="passSaveBtn">Salvar nova senha</button>
          <button class="btn btn-ghost" type="button" id="passCancelBtn">Cancelar</button>
        </div>
      </form>
    </div>
  </div>`;
}
function wireShellEvents() {
  /* O shell agora é estático no HTML: ligar os eventos uma única vez
     (o boot pode rodar de novo no "Tentar novamente" sem duplicar). */
  if (wireShellEvents.done) return;
  wireShellEvents.done = true;
  $("#loginForm").addEventListener("submit", async e => {
    e.preventDefault();
    const err = $("#loginError");
    err.hidden = true;
    const login = $("#loginInput").value;
    const password = $("#passwordInput").value;
    const btn = $("#loginBtn");
    btn.disabled = true; btn.textContent = "Entrando…";
    try {
      await doLogin(login, password);
      await loadData();
      enterApp();
    } catch (err2) {
      err.textContent = err2.message;
      err.hidden = false;
    } finally { btn.disabled = false; btn.textContent = "Entrar"; }
  });
  $("#passCancelBtn").addEventListener("click", closePassModal);
  $("#passModal").addEventListener("click", e => { if (e.target === e.currentTarget) closePassModal(); });
  $("#passForm").addEventListener("submit", async e => { e.preventDefault(); await changePassword(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closePassModal(); });
  $("#adminBurger").addEventListener("click", () => {
    const panel = $("#adminMobilePanel");
    const open = panel.classList.toggle("open");
    $("#adminBurger").setAttribute("aria-expanded", open);
  });
  /* Menu em grupos: no desktop o botão do grupo abre/fecha o dropdown;
     no celular o botão da seção abre/fecha a lista dentro do painel. */
  $("#adminNav").addEventListener("click", e => {
    const btn = e.target.closest(".nav-drop-btn");
    if (!btn) return;
    e.stopPropagation();
    const drop = btn.parentElement;
    const wasOpen = drop.classList.contains("open");
    closeAdminDrops();
    if (!wasOpen) { drop.classList.add("open"); btn.setAttribute("aria-expanded", "true"); }
  });
  $("#adminMobilePanel").addEventListener("click", e => {
    const btn = e.target.closest(".mobile-drop-btn");
    if (btn) toggleNavGroup(btn);
  });
  /* Sidebar desktop: título do grupo abre/fecha o dropdown dele. */
  $("#adminSideNav")?.addEventListener("click", e => {
    const btn = e.target.closest(".sidenav-group-title");
    if (btn) toggleNavGroup(btn);
  });
  document.addEventListener("click", e => {
    if (!e.target.closest("#adminNav .nav-drop")) closeAdminDrops();
  });
  /* Clicar num link do painel mobile fecha o painel (igual ao site). */
  $("#adminMobilePanel").addEventListener("click", e => {
    if (e.target.closest("a")) {
      $("#adminMobilePanel").classList.remove("open");
      $("#adminBurger").setAttribute("aria-expanded", "false");
    }
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") { $("#adminMobilePanel").classList.remove("open"); closeAdminDrops(); }
  });
}
/* Entra no painel já logado: sem página definida (admin.html) cai direto
   na 1ª página liberada para o acesso; numa página admin/* fica nela.
   A URL é ajustada sem recarregar a página (nada de tela branca 2x). */
function enterApp() {
  showApp();
  const isAdminRoot = !PAGE_ID || /^\/?admin\/?$/.test(location.pathname) || location.pathname.endsWith("/admin.html");
  if (isAdminRoot) {
    /* Abre no Dashboard quem tem a permissão dele (desktop e celular);
       quem não tem cai na primeira área permitida (Posts do youtuber
       vinculado ou a 1ª aba do escopo). */
    const first = firstAllowedTab();
    if (first) {
      /* Aba de página própria (Loja/Personagem/Conquistas, sem renderer
         aqui): quem só tem esse escopo vai direto para a página dela,
         em vez de cair numa seção vazia do painel genérico. */
      if (!RENDERERS[first.id]) { location.assign(`/admin/${first.id}`); return; }
      try { history.replaceState(null, "", `/admin/${first.id}`); } catch (e) {}
      state.tab = first.id;
      renderTab();
      return;
    }
  }
  /* Página direta por URL: se o acesso não tem permissão nela, o
     renderTab mostra a página premium "Acesso não permitido". */
  state.tab = PAGE_ID || firstAllowedTab()?.id || "dashboard";
  renderTab();
}

/* ---------- boot: restaura a sessão permanente ----------
   Carrega uma única vez: mostra o painel na hora (com "Carregando…") e só
   depois busca os dados. Erro de rede NÃO desloga ninguém — mostra um
   botão "Tentar novamente". Só sessão inválida ou sem permissão volta
   para o login. */
async function boot() {
  renderShell();
  wireShellEvents();
  const stored = loadStoredSession();
  if (!stored) { showLogin(); return; }
  state.token = stored.access_token || "";
  state.refreshToken = stored.refresh_token || "";
  state.tokenExpiresAt = stored.expires_at || 0;
  if (stored.user) {
    state.userEmail = stored.user.email || "";
    state.userId = stored.user.id || "";
  }
  /* Mostra o painel imediatamente, antes da rede: nada de tela branca. */
  showApp();
  try {
    await getValidToken();
    let res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${state.token}` },
    });
    if (res.status === 401) {
      await refreshSession();
      res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${state.token}` },
      });
    }
    if (!res.ok) throw new Error("sessão inválida");
    const user = await res.json();
    state.userEmail = user.email || "";
    state.userId = user.id || "";
    await discoverScope(user);
    if (!state.scope.length) throw new Error("sem permissão");
    await loadData();
    enterApp();
  } catch (e) {
    if (e.message === "sessão inválida" || e.message === "sem permissão") {
      doLogout(true);
      showLogin();
      return;
    }
    showApp();
    $("#adminContent").innerHTML = `<div class="admin-card"><h2>Não consegui carregar o painel</h2>
      <p>A conexão com o servidor falhou. Sua sessão continua válida — tente novamente.</p>
      <div class="admin-actions"><button class="btn btn-gold" type="button" data-act="retry-boot">Tentar novamente</button></div></div>`;
  }
}

/* Arrastar para ordenar na aba "Ordem Site" (as setas ↑ ↓ continuam
   valendo e são o caminho no celular, onde arrastar não funciona). */
let orderDragItem = null;
document.addEventListener("dragstart", e => {
  const item = e.target.closest && e.target.closest(".order-item");
  if (!item) return;
  orderDragItem = item;
  item.classList.add("dragging");
  if (e.dataTransfer) { e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", item.dataset.orderId || ""); } catch (err) {} }
});
document.addEventListener("dragover", e => {
  if (!orderDragItem) return;
  const over = e.target.closest && e.target.closest(".order-item");
  if (!over || over === orderDragItem) return;
  if (over.closest("[data-order-page]") !== orderDragItem.closest("[data-order-page]")) return;
  e.preventDefault();
  const r = over.getBoundingClientRect();
  const after = (e.clientY - r.top) > r.height / 2;
  over.parentNode.insertBefore(orderDragItem, after ? over.nextSibling : over);
});
document.addEventListener("dragend", () => {
  if (orderDragItem) orderDragItem.classList.remove("dragging");
  orderDragItem = null;
});

boot();

/* Arrastar na prévia do Download: wallpaper (foco), textos e área de
   downloads. Pointer Events cobrem mouse e toque; o arrasto só mexe
   nos campos ocultos e na prévia — salvar continua sendo o botão
   "Salvar e publicar" da aba. */
let dlDragState = null;
document.addEventListener("pointerdown", e => {
  const handle = e.target.closest && e.target.closest("[data-dl-drag]");
  if (!handle) return;
  const card = handle.closest('[data-section="download"]');
  const prev = handle.closest("[data-dl-preview]");
  if (!card || !prev) return;
  const kind = handle.dataset.dlDrag;
  const btnIdx = kind === "button" ? parseInt(handle.dataset.dlBtn, 10) || 0 : null;
  const get = name => { const el = card.querySelector(`[data-field="${name}"]`); return el ? parseFloat(el.value) : NaN; };
  const start = kind === "wallpaper"
    ? { x: dlNum(get("wallpaper_pos_x"), 50), y: dlNum(get("wallpaper_pos_y"), 50) }
    : kind === "button"
      ? { x: dlNum(get(`layout_btn${btnIdx}_x`), 0), y: dlNum(get(`layout_btn${btnIdx}_y`), 0) }
      : { x: dlNum(get(`layout_${kind}_x`), 0), y: dlNum(get(`layout_${kind}_y`), 0) };
  const rect = prev.getBoundingClientRect();
  dlDragState = { kind, btnIdx, card, start, x0: e.clientX, y0: e.clientY, w: rect.width, h: rect.height };
  handle.classList.add("dlp-dragging");
  e.preventDefault();
});
document.addEventListener("pointermove", e => {
  if (!dlDragState) return;
  const { kind, btnIdx, card, start, x0, y0, w, h } = dlDragState;
  const next = kind === "wallpaper"
    ? dlWallpaperDrag(start, e.clientX - x0, e.clientY - y0, w, h)
    : dlBlockDrag(start, e.clientX - x0, e.clientY - y0, w, h);
  const set = (name, v) => { const el = card.querySelector(`[data-field="${name}"]`); if (el) el.value = v; };
  if (kind === "wallpaper") { set("wallpaper_pos_x", next.x); set("wallpaper_pos_y", next.y); }
  else if (kind === "button") { set(`layout_btn${btnIdx}_x`, next.x); set(`layout_btn${btnIdx}_y`, next.y); }
  else { set(`layout_${kind}_x`, next.x); set(`layout_${kind}_y`, next.y); }
  updateDownloadPreview();
});
const dlDragEnd = () => {
  if (!dlDragState) return;
  dlDragState = null;
  document.querySelectorAll(".dlp-dragging").forEach(el => el.classList.remove("dlp-dragging"));
};
document.addEventListener("pointerup", dlDragEnd);
document.addEventListener("pointercancel", dlDragEnd);
