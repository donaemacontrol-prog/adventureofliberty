/* Página CONTA: /conta — criar conta e recuperar a senha do jogo.
   As contas ficam SÓ no servidor do jogo: esta página não guarda nada e
   não usa o Supabase. Os pedidos vão por HTTPS direto do navegador para
   a API abaixo, que confere tudo de novo e devolve o erro já traduzido.
   #senha no endereço abre direto em "Esqueci a senha". */
(function () {
  "use strict";
  const LOCAL = location.hostname === "localhost"; /* teste no PC, com o servidor aberto no Unity */
  const API = LOCAL ? "http://127.0.0.1:7781" : "https://contas.adventureofliberty.com";
  const LANG = { en: "en", es: "es", fil: "fil" }[window.aolLang ? window.aolLang() : ""] || "pt";

  const TEXTS = {
    kicker: ["MINHA CONTA", "MY ACCOUNT", "MI CUENTA", "ANG AKING ACCOUNT"],
    titulo: ["Sua conta de Liberty", "Your Liberty account", "Tu cuenta de Liberty", "Ang iyong Liberty account"],
    subtitulo: ["A mesma conta vale no site e no jogo", "The same account works on the website and in the game", "La misma cuenta sirve en la web y en el juego", "Iisang account para sa website at sa laro"],
    criar: ["Criar conta", "Create account", "Crear cuenta", "Gumawa ng account"],
    esqueci: ["Esqueci a senha", "Forgot password", "Olvidé la contraseña", "Nakalimutan ang password"],
    login: ["Login", "Username", "Usuario", "Username"],
    loginAjuda: ["3 a 16 letras, números ou _ (sem espaços). É com ele que você entra no jogo.", "3 to 16 letters, numbers or _ (no spaces). You use it to log in to the game.", "De 3 a 16 letras, números o _ (sin espacios). Con él entras en el juego.", "3 hanggang 16 na letra, numero o _ (walang espasyo). Ito ang gagamitin mo sa pag-login sa laro."],
    email: ["E-mail", "Email", "Correo electrónico", "Email"],
    emailAjuda: ["Confira bem: é nele que chega o código se você esquecer a senha.", "Check it carefully: this is where the code goes if you forget your password.", "Revísalo bien: ahí llegará el código si olvidas la contraseña.", "Suriing mabuti: dito ipapadala ang code kapag nakalimutan mo ang password."],
    nascimento: ["Data de nascimento", "Date of birth", "Fecha de nacimiento", "Petsa ng kapanganakan"],
    senha: ["Senha", "Password", "Contraseña", "Password"],
    senhaNova: ["Senha nova", "New password", "Contraseña nueva", "Bagong password"],
    senhaAjuda: ["Pelo menos 8 caracteres.", "At least 8 characters.", "Al menos 8 caracteres.", "Hindi bababa sa 8 character."],
    repetir: ["Repita a senha", "Repeat the password", "Repite la contraseña", "Ulitin ang password"],
    aceito1: ["Li e aceito os", "I have read and accept the", "He leído y acepto los", "Nabasa ko at tinatanggap ang"],
    termos: ["Termos de Serviço", "Terms of Service", "Términos de Servicio", "Mga Tuntunin ng Serbisyo"],
    aceito2: ["e a", "and the", "y la", "at ang"],
    privacidade: ["Política de Privacidade", "Privacy Policy", "Política de Privacidad", "Patakaran sa Privacy"],
    enviando: ["Enviando...", "Sending...", "Enviando...", "Ipinapadala..."],
    criada: ["Conta criada! Abra o jogo e entre com o login {0}.", "Account created! Open the game and log in as {0}.", "¡Cuenta creada! Abre el juego y entra con el usuario {0}.", "Nagawa na ang account! Buksan ang laro at mag-login bilang {0}."],
    pedirTexto: ["Digite o e-mail da sua conta. Vamos mandar um código de 6 números para ele.", "Enter your account email. We will send a 6-digit code to it.", "Escribe el correo de tu cuenta. Te enviaremos un código de 6 números.", "Ilagay ang email ng iyong account. Magpapadala kami ng 6-digit na code."],
    pedir: ["Enviar código", "Send code", "Enviar código", "Ipadala ang code"],
    naoLembro: ["Não lembro o e-mail", "I don't remember the email", "No recuerdo el correo", "Hindi ko maalala ang email"],
    lembro: ["Lembro o e-mail", "I remember the email", "Recuerdo el correo", "Naaalala ko ang email"],
    dicaTexto: ["Informe seu login e sua data de nascimento para ver um pedaço do e-mail da conta.", "Enter your username and date of birth to see part of the account email.", "Escribe tu usuario y tu fecha de nacimiento para ver una parte del correo de la cuenta.", "Ilagay ang iyong username at petsa ng kapanganakan para makita ang bahagi ng email ng account."],
    dica: ["Ver o e-mail", "Show the email", "Ver el correo", "Ipakita ang email"],
    dicaAchou: ["O e-mail desta conta é {0}. Quer receber o código nele?", "This account's email is {0}. Send the code to it?", "El correo de esta cuenta es {0}. ¿Quieres recibir el código ahí?", "Ang email ng account na ito ay {0}. Ipadala ba rito ang code?"],
    semAcesso: ["Perdi o acesso a esse e-mail", "I lost access to that email", "Perdí el acceso a ese correo", "Wala na akong access sa email na iyon"],
    codigoTexto: ["Se existir uma conta com esse e-mail, o código chega em alguns minutos. Olhe também o spam. Ele vale por 15 minutos.", "If an account uses that email, the code will arrive in a few minutes. Check your spam folder too. It is valid for 15 minutes.", "Si existe una cuenta con ese correo, el código llegará en unos minutos. Mira también el spam. Vale por 15 minutos.", "Kung may account sa email na iyon, darating ang code sa loob ng ilang minuto. Tingnan din ang spam. Valid ito nang 15 minuto."],
    codigo: ["Código de 6 números", "6-digit code", "Código de 6 números", "6-digit na code"],
    recuperar: ["Recuperar minha conta", "Recover my account", "Recuperar mi cuenta", "I-recover ang account ko"],
    trocar: ["Trocar a senha", "Change password", "Cambiar la contraseña", "Palitan ang password"],
    outro: ["Enviar outro código", "Send another code", "Enviar otro código", "Magpadala ng bagong code"],
    outroOk: ["Enviamos outro código. Use só o mais novo.", "We sent another code. Use only the newest one.", "Enviamos otro código. Usa solo el más nuevo.", "Nagpadala kami ng bagong code. Gamitin lang ang pinakabago."],
    trocada: ["Senha trocada! Entre no jogo com a senha nova. Conta: {0}", "Password changed! Log in to the game with the new password. Account: {0}", "¡Contraseña cambiada! Entra en el juego con la contraseña nueva. Cuenta: {0}", "Napalitan na ang password! Mag-login sa laro gamit ang bagong password. Account: {0}"],
    eLogin: ["O login precisa ter de 3 a 16 letras, números ou _ (sem espaços).", "The username must have 3 to 16 letters, numbers or _ (no spaces).", "El usuario debe tener de 3 a 16 letras, números o _ (sin espacios).", "Dapat may 3 hanggang 16 na letra, numero o _ ang username (walang espasyo)."],
    eEmail: ["E-mail inválido.", "Invalid email.", "Correo no válido.", "Hindi wastong email."],
    eData: ["Escolha a data de nascimento.", "Choose the date of birth.", "Elige la fecha de nacimiento.", "Piliin ang petsa ng kapanganakan."],
    eSenha: ["A senha deve possuir pelo menos 8 caracteres.", "The password must have at least 8 characters.", "La contraseña debe tener al menos 8 caracteres.", "Dapat may hindi bababa sa 8 character ang password."],
    eRepetir: ["As senhas não coincidem.", "The passwords do not match.", "Las contraseñas no coinciden.", "Hindi magkatugma ang mga password."],
    eTermos: ["Você precisa aceitar os termos.", "You need to accept the terms.", "Tienes que aceptar los términos.", "Kailangan mong tanggapin ang mga tuntunin."],
    eCodigo: ["Digite os 6 números do código.", "Enter the 6 digits of the code.", "Escribe los 6 números del código.", "Ilagay ang 6 na numero ng code."],
    eMuitos: ["Muitas tentativas. Espere alguns minutos.", "Too many attempts. Wait a few minutes.", "Demasiados intentos. Espera unos minutos.", "Masyadong maraming subok. Maghintay ng ilang minuto."],
    eFora: ["Não foi possível falar com o servidor. Tente de novo daqui a pouco.", "Could not reach the server. Try again in a little while.", "No se pudo contactar con el servidor. Inténtalo de nuevo en un rato.", "Hindi makakonekta sa server. Subukan muli mamaya."]
  };
  const col = { pt: 0, en: 1, es: 2, fil: 3 }[LANG];
  const T = (key, value) => TEXTS[key][col].replace("{0}", () => value);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const app = document.getElementById("contaApp");
  if (!app) return;
  document.querySelectorAll("[data-t]").forEach(el => { el.textContent = T(el.dataset.t); });

  let busy = false, first = true;
  let view = location.hash === "#senha" ? "email" : "criar";
  let ask = null;    /* como o código foi pedido (para reenviar) */
  let ticket = "";   /* número do pedido aberto no servidor */
  let masked = "";

  /* ---------- pedidos ---------- */
  async function send(action, body) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 15000);
    try {
      const res = await fetch(`${API}/conta/${action}`, {
        method: "POST", credentials: "omit", cache: "no-store", referrerPolicy: "origin", signal: stop.signal,
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, idioma: LANG })
      });
      if (res.status === 429) return { ok: false, erro: T("eMuitos") };
      if (!res.ok) return { ok: false, erro: T("eFora") };
      return await res.json();
    } catch (e) {
      return { ok: false, erro: T("eFora") };
    } finally { clearTimeout(timer); }
  }

  /* ---------- telas ---------- */
  function field(id, label, attrs, help) {
    return `<div class="sup-field"><label for="${id}">${esc(T(label))}</label>
      <input id="${id}" name="${id}" ${attrs} required${help ? ` aria-describedby="${id}Ajuda"` : ""}>
      ${help ? `<p class="sup-help" id="${id}Ajuda">${esc(T(help))}</p>` : ""}</div>`;
  }
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const F = {
    login: help => field("login", "login", 'type="text" maxlength="16" autocomplete="username" autocapitalize="none" spellcheck="false"', help),
    email: help => field("email", "email", 'type="email" maxlength="120" autocomplete="email" autocapitalize="none" spellcheck="false"', help),
    birth: () => field("nascimento", "nascimento", `type="date" min="1920-01-01" max="${today()}" autocomplete="bday"`),
    pass: label => field("senha", label, 'type="password" maxlength="128" autocomplete="new-password"', "senhaAjuda") +
      field("repetir", "repetir", 'type="password" maxlength="128" autocomplete="new-password"')
  };
  const text = html => `<p class="conta-texto">${html}</p>`;
  const link = (action, label) => `<button type="button" class="conta-link" data-act="${action}">${esc(T(label))}</button>`;
  const form = (inner, button, extra) => `<form novalidate>${inner}
      <div class="sup-feedback" role="status" aria-live="polite" hidden></div>
      <button class="btn btn-gold sup-submit" type="submit">${esc(T(button))}</button>${extra || ""}</form>`;

  const VIEWS = {
    criar: () => form(F.login("loginAjuda") + F.email("emailAjuda") + F.birth() + F.pass("senha") +
      `<label class="sup-consent"><input type="checkbox" id="aceito"><span>${esc(T("aceito1"))}
        <a class="inline-link" href="/termos" target="_blank" rel="noopener">${esc(T("termos"))}</a> ${esc(T("aceito2"))}
        <a class="inline-link" href="/privacidade" target="_blank" rel="noopener">${esc(T("privacidade"))}</a>.</span></label>`, "criar"),
    email: () => form(text(esc(T("pedirTexto"))) + F.email(), "pedir", link("dica", "naoLembro")),
    dica: () => form(text(esc(T("dicaTexto"))) + F.login() + F.birth(), "dica", link("email", "lembro")),
    achou: () => form(text(esc(T("dicaAchou", masked))), "pedir", `<a class="conta-link" href="/suporte">${esc(T("semAcesso"))}</a>`),
    codigo: () => form(text(esc(T("codigoTexto"))) +
      field("codigo", "codigo", 'class="conta-codigo" type="text" inputmode="numeric" maxlength="6" autocomplete="one-time-code"') +
      F.pass("senhaNova"), "trocar", link("outro", "outro"))
  };

  function show(next) {
    view = next;
    const creating = view === "criar";
    app.innerHTML = `<div class="conta-tabs" role="tablist">
        <button type="button" role="tab" data-act="criar" aria-selected="${creating}">${esc(T("criar"))}</button>
        <button type="button" role="tab" data-act="email" aria-selected="${!creating}">${esc(T("esqueci"))}</button>
      </div>${VIEWS[view]()}`;
    /* o formulário novo pode ser menor: volta para o começo dele */
    if (!first) app.scrollIntoView({ block: "start", behavior: "smooth" });
    first = false;
  }

  function feedback(message, good) {
    const box = app.querySelector(".sup-feedback");
    if (!box) return;
    box.className = `sup-feedback sup-feedback-${good ? "success" : "error"}`;
    box.textContent = message;
    box.hidden = !message;
  }

  /* tudo pronto: some o formulário (e a senha digitada) e fica só o aviso */
  function finish(message) {
    ask = null; ticket = ""; masked = "";
    app.querySelector("form").innerHTML = `<div class="sup-feedback sup-feedback-success" role="status">${esc(message)}</div>
      <a class="btn btn-gold sup-submit" href="/download">Download</a>`;
  }

  /* ---------- conferência (o servidor confere tudo de novo) ---------- */
  const val = id => (document.getElementById(id) || { value: "" }).value;
  function invalid(id, key) {
    app.querySelectorAll(".sup-invalid").forEach(el => el.classList.remove("sup-invalid"));
    const el = document.getElementById(id);
    el.classList.add("sup-invalid");
    el.focus();
    feedback(T(key), false);
    return true;
  }
  const badLogin = () => !/^[A-Za-z0-9_]{3,16}$/.test(val("login").trim()) && invalid("login", "eLogin");
  const badEmail = () => !/^[^\s@<>,;:"\\]+@[^\s@<>,;:"\\]+\.[^\s@<>,;:"\\]+$/.test(val("email").trim()) && invalid("email", "eEmail");
  const badBirth = () => (!/^\d{4}-\d\d-\d\d$/.test(val("nascimento")) || val("nascimento") < "1920-01-01" || val("nascimento") > today()) && invalid("nascimento", "eData");
  const badPass = () => (val("senha").length < 8 && invalid("senha", "eSenha")) || (val("senha") !== val("repetir") && invalid("repetir", "eRepetir"));
  const birth = () => val("nascimento").split("-").reverse().join(""); /* DDMMAAAA */

  const SUBMIT = {
    async criar() {
      if (badLogin() || badEmail() || badBirth() || badPass()) return;
      if (!document.getElementById("aceito").checked) { invalid("aceito", "eTermos"); return; }
      const login = val("login").trim();
      const r = await send("criar", { login, email: val("email").trim(), nascimento: birth(), senha: val("senha") });
      if (r.ok) { finish(T("criada", login)); return; }
      feedback(r.erro, false);
      if (r.jaExiste) app.querySelector(".sup-feedback").insertAdjacentHTML("beforeend", "<br>" + link("recuperar", "recuperar"));
    },
    async email() {
      if (badEmail()) return;
      await code({ email: val("email").trim() });
    },
    async dica() {
      if (badLogin() || badBirth()) return;
      const who = { login: val("login").trim(), nascimento: birth() };
      const r = await send("dica", who);
      if (!r.ok) { feedback(r.erro, false); return; }
      ask = who; masked = r.email;
      show("achou");
    },
    async achou() { await code(ask); },
    async codigo() {
      const digits = val("codigo").replace(/\D/g, "");
      if (digits.length !== 6) { invalid("codigo", "eCodigo"); return; }
      if (badPass()) return;
      const r = await send("senha", { pedido: ticket, codigo: digits, senha: val("senha") });
      if (r.ok) finish(T("trocada", (r.contas || []).join(", "))); else feedback(r.erro, false);
    }
  };
  async function code(who, again) {
    const r = await send("codigo", who);
    if (!r.ok) { feedback(r.erro, false); return; }
    ask = who; ticket = r.pedido;
    if (again) feedback(T("outroOk"), true); else show("codigo");
  }

  /* um pedido por vez; o botão mostra que está trabalhando */
  async function run(job) {
    if (busy) return;
    busy = true;
    const button = app.querySelector(".sup-submit"), label = button.textContent;
    button.disabled = true; button.textContent = T("enviando");
    try { await job(); }
    finally {
      busy = false;
      if (button.isConnected) { button.disabled = false; button.textContent = label; }
    }
  }

  app.addEventListener("submit", e => { e.preventDefault(); feedback("", false); run(SUBMIT[view]); });
  app.addEventListener("click", e => {
    const button = e.target.closest("[data-act]");
    if (!button || busy) return;
    if (button.dataset.act === "outro") run(() => code(ask, true));
    else if (button.dataset.act === "recuperar") { /* o e-mail já vai preenchido: falta só pedir o código */
      const mail = val("email").trim();
      show("email");
      document.getElementById("email").value = mail;
    }
    else show(button.dataset.act);
  });
  window.addEventListener("hashchange", () => { if (!busy) show(location.hash === "#senha" ? "email" : "criar"); });
  show(view);
})();
