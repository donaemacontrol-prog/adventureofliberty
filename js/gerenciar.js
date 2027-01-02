/* Página GERENCIAR CONTA: /gerenciar-conta.
   Os dados ficam SÓ no servidor do jogo (o mesmo da página /conta). A sessão é
   um cookie HttpOnly do endereço abaixo: esta página não lê nem guarda senha
   ou sessão. O servidor decide de quem são os dados e confere tudo de novo.
   Dados pessoais levam data-no-i18n: não podem ir para a tradução automática. */
(function () {
  "use strict";
  const LOCAL = location.hostname === "localhost"; /* teste no PC, com o servidor aberto no Unity */
  const API = LOCAL ? "http://localhost:7781" : "https://contas.adventureofliberty.com";
  const LANG = { en: "en", es: "es", fil: "fil" }[window.aolLang ? window.aolLang() : ""] || "pt";
  const LOCALE = window.aolLocale ? window.aolLocale() : "pt-BR";
  const TIPOS = { 1: "Arma", 2: "Capacete", 3: "Armadura", 4: "Cinto", 5: "Botas", 6: "Luvas", 7: "Montaria", 8: "Pet", 9: "Item", 10: "Moeda de troca", 11: "Ombreiras", 12: "Consumível" };
  const PAGE = 50;
  const LIVE = 30000; /* de quanto em quanto tempo a página aberta busca novidades */
  /* conquistas: os mesmos ids do jogo (Emblems.cs); imagem em /assets/emblemas/<id>.webp */
  const EQUIPE = true;
  const EMBLEMAS = {
    "Lendários e Testers": [
      ["alpha", "ALPHA Tester", "Jogue durante a fase Alpha do AOL."],
      ["tester", "Tester", "Ajude a equipe a testar o jogo.", EQUIPE],
      ["tiger", "Tiger", "Um emblema lendário e raro.", EQUIPE],
      ["apoiador", "Apoiador", "Apoie o desenvolvimento do jogo."]],
    "Monstros e Caçadas": [
      ["redfungos", "Matador de Redfungos", "Derrote 100 Red Fungos."],
      ["mogrown", "Amigo do Mogrown", "Termine a história do Mogrown."],
      ["raid_aranha", "Raid Aranha", "Vença a Raid do Ninho da Aranha."],
      ["hard_drop", "Hard Drop", "Consiga um drop raro de chefe."]],
    "PTR / Servidor de Testes": [
      ["ptr_friend", "PTR Friend", "Participe do servidor de testes (PTR).", EQUIPE],
      ["ptr_classes", "PTR Classes", "Teste as classes no PTR.", EQUIPE],
      ["ptr_habilidades", "PTR Habilidades", "Teste as habilidades no PTR.", EQUIPE],
      ["ptr_lag", "PTR Lag", "Ajude a encontrar travamentos no PTR.", EQUIPE],
      ["ptr_mount", "PTR Mount", "Teste as montarias no PTR.", EQUIPE]],
    "Comunidade e PvP": [
      ["curtidas_100", "100 Curtidas", "Receba 100 curtidas no seu perfil."],
      ["curtidas_1000", "1000 Curtidas", "Receba 1000 curtidas no seu perfil."],
      ["arte_1", "Concurso Arte 1º", "Fique em 1º lugar no concurso de arte.", EQUIPE],
      ["pvp", "Aprendiz de PVP", "Vença um duelo contra outro jogador."]]
  };

  const root = document.querySelector(".ger");
  const $ = id => document.getElementById(id);
  const all = (sel, el) => Array.from((el || root).querySelectorAll(sel));
  let data = null, busy = false, shown = PAGE, order = { by: "nome", up: true };

  /* ---------- pedidos ---------- */
  async function send(action, body) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 20000);
    try {
      const res = await fetch(`${API}/conta/${action}`, {
        method: "POST", credentials: "include", cache: "no-store", referrerPolicy: "origin", signal: stop.signal,
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, idioma: LANG })
      });
      if (res.status === 401) return { ok: false, fora: true, erro: "Sua sessão terminou. Entre de novo." };
      if (res.status === 429) return { ok: false, erro: "Muitas tentativas. Espere alguns minutos." };
      if (!res.ok) return { ok: false, rede: true, erro: "Não foi possível falar com o servidor. Tente de novo daqui a pouco." };
      return await res.json();
    } catch (e) {
      return { ok: false, rede: true, erro: "Não foi possível falar com o servidor. Tente de novo daqui a pouco." };
    } finally { clearTimeout(timer); }
  }

  /* ---------- textos e datas ---------- */
  const number = n => Number(n || 0).toLocaleString(LOCALE);
  const day = s => new Date(s * 1000).toLocaleDateString(LOCALE);
  const moment = s => new Date(s * 1000).toLocaleString(LOCALE, { dateStyle: "short", timeStyle: "short" });
  /* "1 ano e 2 meses", já no idioma escolhido */
  function age(s) {
    const from = new Date(s * 1000), now = new Date();
    let months = (now.getFullYear() - from.getFullYear()) * 12 + now.getMonth() - from.getMonth();
    if (now.getDate() < from.getDate()) months--;
    const n = (v, unit) => new Intl.NumberFormat(LOCALE, { style: "unit", unit, unitDisplay: "long" }).format(v);
    if (months < 1) {
      const days = Math.floor((now - from) / 86400000);
      return days < 1 ? new Intl.RelativeTimeFormat(LOCALE, { numeric: "auto" }).format(0, "day") : n(days, "day");
    }
    const parts = [];
    if (months >= 12) parts.push(n(Math.floor(months / 12), "year"));
    if (months % 12) parts.push(n(months % 12, "month"));
    return new Intl.ListFormat(LOCALE).format(parts);
  }
  const played = (s, online) => online ? "No jogo agora" : s ? { privado: moment(s) } : "Ainda não entrou no jogo";
  function device(agent) {
    const os = /iPhone|iPad/.test(agent) ? "iPhone/iPad" : /Android/.test(agent) ? "Android" : /Windows/.test(agent) ? "Windows" : /Mac OS/.test(agent) ? "Mac" : /Linux/.test(agent) ? "Linux" : "";
    const app = /Edg/.test(agent) ? "Edge" : /OPR|Opera/.test(agent) ? "Opera" : /SamsungBrowser/.test(agent) ? "Samsung Internet" : /Firefox|FxiOS/.test(agent) ? "Firefox" : /Chrome|CriOS/.test(agent) ? "Chrome" : /Safari/.test(agent) ? "Safari" : "";
    return [app || "Navegador", os].filter(Boolean).join(" — ");
  }

  /* ---------- montar a página ---------- */
  function row(cells) {
    const tr = document.createElement("tr");
    cells.forEach(c => {
      const td = document.createElement("td");
      if (c instanceof Node) td.append(c);
      else if (c && c.privado !== undefined) { td.textContent = c.privado; td.dataset.noI18n = ""; }
      else td.textContent = c;
      tr.append(td);
    });
    return tr;
  }
  /* data-v="campo": texto do dado; o HTML já marca os pessoais com data-no-i18n */
  function put(values) {
    all("[data-v]").forEach(el => { 
      let v = values[el.dataset.v];
      if (v && v.privado !== undefined) { v = v.privado; el.dataset.noI18n = ""; }
      el.textContent = v === undefined || v === "" ? "—" : v;
    });
  }
  function state(name) {
    root.dataset.state = name; /* entrando | fora | dentro | erro */
    all("[data-show]").forEach(el => { el.hidden = !el.dataset.show.split(" ").includes(name); });
  }

  function render() {
    const d = data, has = !!d.personagem;
    const lista = d.emblemas || [], ganhos = lista.filter(e => e.quando).length;
    const emUso = Object.values(EMBLEMAS).flat().find(e => e[0] === d.titulo);
    put({
      login: d.login, email: d.email,
      emailStatus: d.emailConfirmado ? "Confirmado" : "Pendente",
      criada: d.criada ? day(d.criada) : "", tempo: d.criada ? age(d.criada) : "",
      acesso: played(d.jogou, d.online), nascimento: d.nascimento, tipo: "Gratuita",
      personagem: d.personagem, resumo: has ? `Level ${d.level}${d.classe ? " · " + d.classe : ""}` : "",
      classe: d.classe, rank: has ? d.rank : "", level: has ? d.level : "",
      xp: !has ? "" : d.xpProximo ? `${number(d.xp)} / ${number(d.xpProximo)}` : "Level máximo",
      gold: has ? number(d.gold) : "", lc: has ? number(d.lc) : "",
      titulos: number(ganhos), titulosNota: ganhos ? (emUso ? emUso[1] : "Nenhum título em uso") : "Você ainda não tem títulos",
      titulo: ganhos ? (emUso ? emUso[1] : "Nenhum título em uso") : "Você ainda não tem títulos.",
      conquistas: `(${ganhos}/${Object.values(EMBLEMAS).flat().length})`
    });
    $("gerMailCheck").hidden = $("gerCfgMailCheck").hidden = d.emailConfirmado;
    all("[data-personagem]").forEach(el => { el.hidden = (el.dataset.personagem === "sim") !== has; });
    emblems(lista, d.titulo);
    bag();
    friends();
    devices();
    redeemed(d.resgates || []);
    purchases(d.compras || []);
  }

  /* os 17 aparecem sempre: coloridos os ganhos, apagados os que faltam. Quem decide é o servidor */
  function emblems(list, title) {
    const when = new Map(list.map(e => [e.id, e.quando]));
    const make = (tag, cls, text) => { const el = document.createElement(tag); el.className = cls; if (text) el.textContent = text; return el; };
    const blocks = [];
    Object.entries(EMBLEMAS).forEach(([section, items]) => {
      const grid = make("ul", "ger-emblems");
      items.forEach(([id, name, how, staff]) => {
        const won = when.get(id);
        const card = make("li", "ger-emblem" + (won ? "" : " locked") + (id === title ? " using" : ""));
        card.dataset.emblema = id; // gerenciar-conquistas.js acha pelo id: o nome muda com o idioma
        const img = make("img", "");
        img.src = `/assets/emblemas/${id}.webp`; img.alt = ""; img.width = 286; img.height = 258; img.loading = "lazy";
        card.append(img, make("strong", "", name));
        if (id === title) card.append(make("em", "", "Título em uso"));
        card.append(make("small", "", how));
        if (staff) card.append(make("small", "", "Entregue pela equipe do AOL."));
        const date = make("small", "ger-emblem-date", won ? day(won) : "Ainda não conquistado");
        if (won) date.dataset.noI18n = "";
        card.append(date);
        grid.append(card);
      });
      blocks.push(make("h3", "", section), grid);
    });
    $("gerEmblems").replaceChildren(...blocks);
  }

  function bag() {
    const q = $("gerInvSearch").value.trim().toLocaleLowerCase(LOCALE);
    const list = data.itens.map(i => ({ ...i, tipoNome: TIPOS[i.tipo] || "Item" }))
      .filter(i => !q || (i.nome + " " + i.tipoNome).toLocaleLowerCase(LOCALE).includes(q))
      .sort((a, b) => (order.by === "qtd" ? a.qtd - b.qtd || b.nome.localeCompare(a.nome, LOCALE) : a.nome.localeCompare(b.nome, LOCALE)) * (order.up ? 1 : -1));
    $("gerInvBody").replaceChildren(...list.slice(0, shown).map(i =>
      row([{ privado: i.nome }, { privado: number(i.qtd) }, i.tipoNome, i.equipado ? "Equipado" : "Mochila"])));
    $("gerInvTable").hidden = !list.length;
    $("gerInvMore").hidden = list.length <= shown;
    $("gerInvSearch").hidden = !data.itens.length;
    $("gerInvEmpty").hidden = !!list.length;
    $("gerInvEmpty").textContent = data.itens.length ? "Nenhum item encontrado." : "Sua mochila está vazia.";
    all("[data-order]").forEach(b => b.parentElement.setAttribute("aria-sort", b.dataset.order !== order.by ? "none" : order.up ? "ascending" : "descending"));
  }

  function friends() {
    const list = data.amigos.slice().sort((a, b) => b.online - a.online || b.jogou - a.jogou || a.nome.localeCompare(b.nome, LOCALE));
    $("gerFriendsTable").hidden = !list.length;
    $("gerFriendsEmpty").hidden = !!list.length;
    $("gerFriendsBody").replaceChildren(...list.map(f => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "ger-mini"; b.textContent = "Remover";
      b.addEventListener("click", () => {
        if (!b.dataset.sure) { /* o segundo clique confirma */
          b.dataset.sure = "1"; b.textContent = "Confirmar";
          setTimeout(() => { delete b.dataset.sure; b.textContent = "Remover"; }, 5000);
          return;
        }
        run(b, $("gerFriendsMsg"), async say => {
          const r = await send("remover-amigo", { amigo: f.nome });
          if (!done(r, say)) return;
          data.amigos = data.amigos.filter(x => x !== f);
          friends();
          say("Amigo removido.");
        });
      });
      return row([{ privado: f.nome }, f.jogou ? { privado: moment(f.jogou) } : "—", f.online ? "Online" : "Offline", b]);
    }));
  }

  /* códigos já resgatados, no site ou no jogo: o servidor manda só o prêmio e a data */
  function redeemed(list) {
    $("gerResgatesBody").replaceChildren(...list.map(r => row([{ privado: r.nome }, { privado: moment(r.quando) }])));
    $("gerResgatesTable").hidden = !list.length;
    $("gerResgatesEmpty").hidden = !!list.length;
  }

  /* compras do site e do jogo: o servidor manda item, onde, data e valor */
  function purchases(list) {
    const money = c => c == null ? "—" : (Number(c) / 100).toLocaleString(LOCALE, { style: "currency", currency: "BRL" });
    $("gerComprasBody").replaceChildren(...list.map(c => row([
      { privado: c.nome || c.item || "Item" },
      c.status === "reembolsado" ? "Reembolsada" : c.status === "pendente" ? "Entrega em andamento" : c.onde === "jogo" ? "No jogo" : "Site",
      { privado: c.quando ? moment(c.quando) : "—" },
      { privado: money(c.valor_cents != null ? c.valor_cents : c.valor) }
    ])));
    $("gerComprasTable").hidden = !list.length;
    $("gerComprasEmpty").hidden = !!list.length;
  }

  function devices() {
    const list = data.sessoes.slice().sort((a, b) => b.esta - a.esta || b.ultimo - a.ultimo);
    $("gerSessBody").replaceChildren(...list.map(s => row([{ privado: device(s.aparelho) }, { privado: moment(s.desde) }, s.esta ? "Este aparelho" : { privado: moment(s.ultimo) }])));
    $("gerSessEnd").hidden = list.length < 2;
  }

  /* ---------- entrar, sair e atualizar ---------- */
  function signedOut(message) {
    data = null;
    all("form").forEach(f => f.reset());
    all(".ger-msg").forEach(m => { m.textContent = ""; });
    all(".ger-form").forEach(f => { f.hidden = true; });
    all("[data-v]").forEach(el => { el.textContent = ""; });
    all("tbody").forEach(b => b.replaceChildren());
    $("gerEmblems").replaceChildren();
    state("fora");
    if (message) $("gerLoginMsg").textContent = message;
  }
  async function load() {
    const r = await send("dados");
    if (r.ok) { data = r; shown = PAGE; state("dentro"); render(); }
    else if (r.rede && !data) state("erro");
    else if (r.fora) signedOut(data ? r.erro : "");
    return r;
  }
  /* título, item ou resgate novo aparece sozinho, sem recarregar a página. Só com a aba na tela,
     e só redesenha se algo mudou (a lista de aparelhos muda a cada pedido, não conta) */
  const same = (a, b) => JSON.stringify({ ...a, sessoes: 0 }) === JSON.stringify({ ...b, sessoes: 0 });
  let pausaAte = 0;
  async function refresh() {
    if (!data || busy || document.hidden || Date.now() < pausaAte) return;
    const before = data, r = await send("dados");
    if (data !== before || busy) return;
    if (r.fora) signedOut(r.erro);
    else if (r.ok && !same(r, data)) { data = r; render(); }
    else if (r.erro && /Muitas tentativas/.test(r.erro)) pausaAte = Date.now() + 300000;
  }
  setInterval(refresh, LIVE);
  document.addEventListener("visibilitychange", refresh);
  /* erro do servidor aparece; sessão vencida volta para o login */
  function done(r, say) {
    if (r.ok) return true;
    if (r.fora) signedOut(r.erro); else say(r.erro);
    return false;
  }
  /* um pedido por vez; o botão mostra que está trabalhando */
  async function run(button, box, job) {
    if (busy) return;
    busy = true;
    const label = button.textContent;
    button.disabled = true; button.textContent = "Enviando…"; box.textContent = "";
    try { await job(text => { box.textContent = text; }); }
    finally { busy = false; button.disabled = false; button.textContent = label; }
  }
  function onSubmit(id, job) {
    const form = $(id);
    form.addEventListener("submit", e => {
      e.preventDefault();
      run(form.querySelector("[type=submit]"), form.querySelector(".ger-msg"), say => job(form.elements, say, form));
    });
  }

  onSubmit("gerLoginForm", async (f, say) => {
    if (!f.login.value.trim() || !f.senha.value) { say("Digite o login e a senha."); return; }
    const r = await send("entrar", { login: f.login.value.trim(), senha: f.senha.value });
    f.senha.value = "";
    if (!done(r, say)) return;
    try { localStorage.removeItem("aol2-conta-saiu"); } catch (e) {}
    const got = await load();
    if (got.fora) say("O navegador bloqueou a sessão. Libere os cookies deste site e entre de novo.");
  });
  $("gerLogout").addEventListener("click", () => run($("gerLogout"), $("gerLogoutMsg"), async () => {
    /* Sair sempre funciona: uma chamada ao servidor, e mesmo com 429/erro
       de rede a conta desloga localmente, sem "muitas tentativas". A marca
       impede o menu (js/aol2.js) de restaurar a sessão sozinho. */
    await send("sair");
    try {
      localStorage.setItem("aol2-conta-saiu", "1");
      localStorage.removeItem("aol2-conta-nick");
    } catch (e) {}
    signedOut();
  }));
  $("gerRetry").addEventListener("click", () => { state("entrando"); load(); });

  /* ---------- abas e formulários ---------- */
  function tab(name) {
    all(".ger-tab").forEach(x => x.classList.toggle("active", x.dataset.tab === name));
    all(".ger-panel").forEach(p => p.classList.toggle("active", p.dataset.panel === name));
  }
  all(".ger-tab").forEach(b => b.addEventListener("click", () => {
    tab(b.dataset.tab);
    const main = root.querySelector(".ger-main"); /* no celular a aba abre embaixo do menu */
    if (main.offsetTop > b.offsetTop + b.offsetHeight) main.scrollIntoView({ block: "start", behavior: "smooth" });
  }));
  /* data-open="aba:formulário" abre o formulário na aba dele; só um aberto por vez */
  function open(form) {
    all(".ger-form").forEach(f => { if (f !== form) f.hidden = true; });
    form.hidden = !form.hidden;
    if (form.hidden) return;
    tab(form.closest(".ger-panel").dataset.panel);
    const first = form.querySelector("input");
    if (first) first.focus();
  }
  all("[data-open]").forEach(b => b.addEventListener("click", () => open($(b.dataset.open))));
  all("[data-goto]").forEach(b => b.addEventListener("click", () => tab(b.dataset.goto)));

  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  $("gerBirthForm").elements.nascimento.max = today();

  onSubmit("gerPassForm", async (f, say, form) => {
    if (f.senha.value.length < 8) { say("A senha deve possuir pelo menos 8 caracteres."); return; }
    if (f.senha.value !== f.repetir.value) { say("As senhas não coincidem."); return; }
    const r = await send("nova-senha", { atual: f.atual.value, senha: f.senha.value });
    if (!done(r, say)) return;
    form.reset();
    say("Senha trocada! As outras sessões foram encerradas.");
    load();
  });

  onSubmit("gerBirthForm", async (f, say, form) => {
    if (!/^\d{4}-\d\d-\d\d$/.test(f.nascimento.value) || f.nascimento.value < "1920-01-01" || f.nascimento.value > today()) { say("Escolha a data de nascimento."); return; }
    const r = await send("nascimento", { atual: f.atual.value, nascimento: f.nascimento.value.split("-").reverse().join("") });
    if (!done(r, say)) return;
    form.reset();
    say("Data de nascimento trocada!");
    load();
  });

  /* e-mail: pede o código; só muda quando o código volta certo */
  let ticket = "";
  function askCode(text) {
    const form = $("gerCodeForm");
    form.reset();
    form.hidden = true;
    open(form);
    form.querySelector(".ger-msg").textContent = "";
    $("gerCodeText").textContent = text;
  }
  const SENT = "Enviamos um código de 6 números. Olhe também o spam. Ele vale por 15 minutos.";
  onSubmit("gerEmailForm", async (f, say, form) => {
    const mail = f.novoEmail.value.trim();
    if (!/^[^\s@<>,;:"\\]+@[^\s@<>,;:"\\]+\.[^\s@<>,;:"\\]+$/.test(mail)) { say("E-mail inválido."); return; }
    if (mail.toLowerCase() !== f.confirmarEmail.value.trim().toLowerCase()) { say("Os e-mails não conferem."); return; }
    const r = await send("email", { email: mail, atual: f.senhaAtual.value });
    f.senhaAtual.value = "";
    if (!done(r, say)) return;
    ticket = r.pedido;
    form.reset();
    askCode(SENT + " Seu e-mail só muda depois que você confirmar.");
  });
  [$("gerMailCheck"), $("gerCfgMailCheck")].forEach(b => b.addEventListener("click", () =>
    run(b, $(b.dataset.msg), async say => {
      const r = await send("confirmar-email");
      if (!done(r, say)) return;
      ticket = r.pedido;
      askCode(SENT);
    })));
  onSubmit("gerCodeForm", async (f, say, form) => {
    const digits = f.codigo.value.replace(/\D/g, "");
    if (digits.length !== 6) { say("Digite os 6 números do código."); return; }
    const r = await send("codigo-email", { pedido: ticket, codigo: digits });
    if (!done(r, say)) return;
    ticket = "";
    form.reset();
    form.hidden = true;
    $("gerSecMsg").textContent = "E-mail confirmado!";
    load();
  });

  onSubmit("gerDeleteForm", async (f, say) => {
    if (f.login.value.trim().toLowerCase() !== data.login.toLowerCase()) { say("Digite o seu login para confirmar."); return; }
    const r = await send("excluir", { atual: f.atual.value, login: f.login.value.trim() });
    f.atual.value = "";
    if (done(r, say)) signedOut("Sua conta foi excluída.");
  });

  /* ---------- resgatar código ---------- */
  const codeField = $("gerResgatarForm").elements.codigo;
  /* os tracinhos entram sozinhos (4-7-5-4), como no jogo */
  codeField.addEventListener("input", e => {
    if (e.inputType && e.inputType.startsWith("delete")) return;
    const c = codeField.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
    codeField.value = [c.slice(0, 4), c.slice(4, 11), c.slice(11, 16), c.slice(16)].filter(Boolean).join("-");
  });
  onSubmit("gerResgatarForm", async (f, say, form) => {
    const code = f.codigo.value.replace(/[^A-Za-z0-9]/g, "");
    if (!code) { say("Digite o código que você recebeu."); return; }
    if (code.length !== 20) { say("O código está incompleto. Confira e tente de novo."); return; }
    if (!data.resgates) { /* servidor ainda na versão antiga: nada é enviado */
      say("O resgate pelo site ainda não foi ativado no servidor do jogo. Guarde o seu código: ele continua valendo.");
      return;
    }
    const r = await send("resgatar-codigo", { codigo: code });
    if (!done(r, say)) return;
    form.reset();
    await load(); /* histórico e inventário já com o prêmio */
    const box = form.querySelector(".ger-msg"), prize = document.createElement("strong");
    prize.dataset.noI18n = ""; prize.textContent = r.premio;
    const text = document.createElement("span");
    text.textContent = "Código resgatado! O prêmio já está no seu inventário:";
    box.replaceChildren(text, " ", prize);
  });

  $("gerSessEnd").addEventListener("click", () => run($("gerSessEnd"), $("gerSessMsg"), async say => {
    const r = await send("encerrar-outras");
    if (!done(r, say)) return;
    data.sessoes = data.sessoes.filter(s => s.esta);
    devices();
    say("As outras sessões foram encerradas.");
  }));

  /* ---------- inventário ---------- */
  $("gerInvSearch").addEventListener("input", () => { shown = PAGE; if (data) bag(); });
  $("gerInvMore").addEventListener("click", () => { shown += PAGE; bag(); });
  all("[data-order]").forEach(b => b.addEventListener("click", () => {
    order = { by: b.dataset.order, up: order.by === b.dataset.order ? !order.up : b.dataset.order === "nome" };
    bag();
  }));

  /* ---------- convidar ----------
     compartilhar nativo (WhatsApp/Discord/Facebook…) no celular; sem suporte, copia o link. */
  $("gerShareBtn").addEventListener("click", async () => {
    const msg = $("gerShareMsg");
    const invite = {
      title: "Adventure of Liberty — crie sua conta",
      text: "Vem jogar Adventure of Liberty comigo! Crie sua conta gratuita e entre em Liberty:",
      url: "https://www.adventureofliberty.com/conta"
    };
    if (navigator.share && (!navigator.canShare || navigator.canShare(invite))) {
      try { await navigator.share(invite); msg.textContent = ""; return; }
      catch (e) { if (e && e.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(invite.url); msg.textContent = "Link copiado — cole onde quiser convidar."; }
    catch (e) { msg.textContent = "Copie o link: " + invite.url; }
  });

  load();
})();
