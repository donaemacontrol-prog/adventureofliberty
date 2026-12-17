/* Página SUPORTE: /suporte — FAQ + abertura de ticket.
   Os dados vêm de site_content, chave "suporte" (editados na aba
   "Suporte" do painel admin): textos, FAQ por categoria, tipos de
   suporte com tópicos, questionário (campos configuráveis), textos do
   formulário e limites de mídia. Se a leitura falhar, vale o conteúdo
   local abaixo (igual à semente inicial do banco).
   O ticket vai para a função serverless /api/ticket, que valida tudo
   de novo no servidor e envia por e-mail — o destino nunca aparece
   aqui. As mídias sobem direto do navegador para o bucket privado
   "tickets" com URLs assinadas emitidas pela função. */
(function () {
  const SUPABASE_URL = "https://sporhpuwzllpdwtrashb.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_7RIBj4HudMmXGLStK8rlgg_JX8gaK1j";
  const $ = (s, c = document) => c.querySelector(s);
  const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const aolImg = u => { const s = String(u || ""); return s.startsWith("assets/") ? "/" + s : s; };
  const linkifyHtml = s => escapeHtml(s)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a class="inline-link" href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
  /* Markdown simples igual ao da página DEV: # Título, ## Subtítulo,
     ### Título menor, **negrito**, *itálico*, [palavra](https://...)
     link, "- item" lista, parágrafos por linha em branco. HTML cru é
     sempre escapado. */
  function markdownHTML(text) {
    const lines = String(text ?? "").replace(/\r\n?/g, "\n").split("\n");
    const out = [];
    let para = [];
    let list = null;
    const flushPara = () => {
      if (para.length) out.push(`<p>${para.map(linkifyHtml).join("<br>")}</p>`);
      para = [];
    };
    const flushList = () => {
      if (list) out.push(`<ul>${list.map(item => `<li>${linkifyHtml(item)}</li>`).join("")}</ul>`);
      list = null;
    };
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) { flushPara(); flushList(); continue; }
      const head = line.match(/^(#{1,3})\s+(.+)$/);
      if (head) {
        flushPara(); flushList();
        const level = head[1].length;
        out.push(`<h${level + 1} class="dev-text-h${level}">${linkifyHtml(head[2].trim())}</h${level + 1}>`);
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

  const FALLBACK = {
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

  const str = v => (v === undefined || v === null ? "" : String(v));
  function formTexts(data) { return (data && data.form_texts) || {}; }
  function mediaLimits(data) {
    const m = (data && data.media) || {};
    return {
      maxFiles: Math.min(10, Math.max(0, Math.round(Number(m.max_files)) || 5)),
      maxMb: Math.min(50, Math.max(1, Number(m.max_mb) || 50)),
    };
  }
  const MEDIA_EXTS = ["jpg", "jpeg", "png", "gif", "webp", "bmp", "mp4"];
  function validateMediaClient(data, files) {
    const { maxFiles, maxMb } = mediaLimits(data);
    if (files.length > maxFiles) return false;
    return files.every(f => {
      const ext = (str(f.name).split(".").pop() || "").toLowerCase();
      return MEDIA_EXTS.includes(ext) && f.size > 0 && f.size <= maxMb * 1024 * 1024;
    });
  }

  function faqHTML(data, openState) {
    const cats = data && Array.isArray(data.faq_categories) ? data.faq_categories : [];
    return cats.map((cat, ci) => {
      const questions = Array.isArray(cat.questions) ? cat.questions : [];
      return `<div class="sup-faq-cat">
        <h3 class="sup-faq-cat-name">${escapeHtml(cat.name || "")}</h3>
        ${questions.map((item, qi) => {
          const open = !!(openState && openState[`${ci}:${qi}`]);
          return `<div class="sup-faq-item${open ? " open" : ""}" data-sup-faq="${ci}:${qi}">
            <button type="button" class="sup-faq-q" data-sup-faq-toggle aria-expanded="${open ? "true" : "false"}">
              <span>${escapeHtml(item.q || "")}</span>
              <span class="dev-cat-caret" aria-hidden="true"><img src="/assets/seta-esquerda.webp" alt=""></span>
            </button>
            <div class="sup-faq-a dev-text"${open ? "" : " hidden"}>${markdownHTML(item.a || "")}</div>
          </div>`;
        }).join("")}
      </div>`;
    }).join("");
  }

  function fieldHTML(field) {
    const key = escapeHtml(str(field.key).trim());
    const label = escapeHtml(field.label || key);
    const required = field.required ? ` <span class="sup-required" aria-hidden="true">*</span>` : "";
    const max = Math.round(Number(field.max)) || 0;
    const maxAttr = max > 0 ? ` maxlength="${max}"` : "";
    const placeholder = field.placeholder ? ` placeholder="${escapeHtml(field.placeholder)}"` : "";
    const help = field.help ? `<p class="sup-help">${escapeHtml(field.help)}</p>` : "";
    const counter = max > 0 ? `<span class="sup-counter" data-sup-counter="${key}">0/${max}</span>` : "";
    let control = "";
    if (field.type === "textarea") {
      control = `<textarea id="sup-field-${key}" data-sup-field="${key}" rows="4"${maxAttr}${placeholder}></textarea>`;
    } else if (field.type === "select") {
      const options = str(field.options).split("\n").map(s => s.trim()).filter(Boolean);
      control = `<select id="sup-field-${key}" data-sup-field="${key}">
        <option value="">${escapeHtml(field.placeholder || "")}</option>
        ${options.map(o => `<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`).join("")}
      </select>`;
    } else {
      const type = ["email", "tel"].includes(field.type) ? field.type : "text";
      control = `<input id="sup-field-${key}" data-sup-field="${key}" type="${type}"${maxAttr}${placeholder} autocomplete="${field.key === "email" ? "email" : field.key === "telefone" ? "tel" : field.key === "nome" ? "name" : "off"}">`;
    }
    return `<div class="sup-field">
      <label for="sup-field-${key}">${label}${required}</label>
      ${control}
      <div class="sup-field-foot">${help}${counter}</div>
    </div>`;
  }

  function formHTML(data) {
    const t = formTexts(data);
    const types = data && Array.isArray(data.types) ? data.types : [];
    const fields = data && Array.isArray(data.fields) ? data.fields : [];
    const { maxFiles, maxMb } = mediaLimits(data);
    return `<form id="supForm" novalidate>
      <div class="sup-grid">
        <div class="sup-field">
          <label for="supType">${escapeHtml(t.type_label || "Tipo de suporte")} <span class="sup-required" aria-hidden="true">*</span></label>
          <select id="supType" required>
            <option value="">${escapeHtml(t.type_placeholder || "")}</option>
            ${types.map(type => `<option value="${escapeHtml(type.name || "")}">${escapeHtml(type.name || "")}</option>`).join("")}
          </select>
          <p class="sup-help" id="supTypeDesc"></p>
        </div>
        <div class="sup-field">
          <label for="supTopic">${escapeHtml(t.topic_label || "Tópico")} <span class="sup-required" aria-hidden="true">*</span></label>
          <select id="supTopic" required disabled>
            <option value="">${escapeHtml(t.topic_placeholder || "")}</option>
          </select>
        </div>
        ${fields.map(fieldHTML).join("")}
      </div>
      <div class="sup-field sup-media-field">
        <label>${escapeHtml(t.media_label || "Mídias")}</label>
        <p class="sup-help">${escapeHtml(t.media_help || "")}</p>
        <label class="btn btn-ghost sup-media-add">${escapeHtml(t.media_add || "Adicionar mídias")}
          <input type="file" id="supMedia" accept=".jpg,.jpeg,.png,.gif,.webp,.bmp,.mp4,image/jpeg,image/png,image/gif,image/webp,image/bmp,video/mp4" multiple hidden>
        </label>
        <ul class="sup-media-list" id="supMediaList"></ul>
        <p class="sup-help" data-sup-media-count>0/${maxFiles}</p>
      </div>
      <label class="sup-consent">
        <input type="checkbox" id="supConsent">
        <span>${escapeHtml(t.consent || "")}</span>
      </label>
      <div class="sup-honeypot" aria-hidden="true">
        <label>Website<input type="text" id="supWebsite" tabindex="-1" autocomplete="off"></label>
      </div>
      <div class="sup-feedback" id="supFeedback" role="status" aria-live="polite" hidden></div>
      <button class="btn btn-gold sup-submit" type="submit" id="supSubmit">${escapeHtml(t.submit || "Enviar ticket")}</button>
    </form>`;
  }

  const api = { FALLBACK, markdownHTML, faqHTML, formHTML, fieldHTML, validateMediaClient, mediaLimits };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof document === "undefined") return;

  async function sbGet(path) {
    const res = await fetch(`${SUPABASE_URL}${path}`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }, cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return res.json();
  }
  function setHeroMedia(url) {
    const imgEl = $("#supHeroImg");
    if (!imgEl) return;
    if (!url) { imgEl.style.display = "none"; return; }
    if (window.aolMediaHTML) {
      const tmp = document.createElement("div");
      tmp.innerHTML = window.aolMediaHTML(url, "", imgEl.alt || "", true);
      const el = tmp.firstElementChild;
      if (!el || el.tagName === "AUDIO") { imgEl.style.display = "none"; return; }
      el.id = imgEl.id;
      el.style.display = "";
      imgEl.replaceWith(el);
      return;
    }
    imgEl.src = aolImg(url);
    imgEl.style.display = "";
  }

  let current = FALLBACK;
  let lastHash = "";
  let openState = {};
  let formDirty = false;
  let selectedFiles = [];

  function renderStatic(data) {
    if ("eyebrow" in data) { const eb = $("#supEyebrow"); eb.textContent = String(data.eyebrow || "").trim(); eb.hidden = !eb.textContent; }
    if ("title" in data) { const el = $("#supTitle"); el.textContent = String(data.title || "").trim(); el.hidden = !el.textContent; }
    if ("subtitle" in data) { const el = $("#supSubtitle"); el.textContent = String(data.subtitle || "").trim(); el.hidden = !el.textContent; }
    $("#supText").innerHTML = markdownHTML(data.text || "");
    $("#supText").hidden = !str(data.text).trim();
    setHeroMedia(data.hero_image || "");
    if (window.aolApplySectionStyle) window.aolApplySectionStyle(document.querySelector(".sup-section"), data);
    if ("faq_title" in data) { const el = $("#supFaqTitle"); el.textContent = String(data.faq_title || "").trim(); el.hidden = !el.textContent; }
    $("#supFaqIntro").textContent = data.faq_intro || "";
    $("#supFaqIntro").hidden = !str(data.faq_intro).trim();
    $("#supFaq").innerHTML = faqHTML(data, openState);
    if ("ticket_title" in data) { const el = $("#supTicketTitle"); el.textContent = String(data.ticket_title || "").trim(); el.hidden = !el.textContent; }
    $("#supTicketText").innerHTML = markdownHTML(data.ticket_text || "");
    $("#supTicketText").hidden = !str(data.ticket_text).trim();
  }
  function render(data) {
    current = data;
    renderStatic(data);
    /* O formulário só é remontado se a pessoa ainda não começou a
       preencher — atualização em tempo real nunca apaga o ticket. */
    if (!formDirty) {
      selectedFiles = [];
      $("#supFormWrap").innerHTML = formHTML(data);
      bindForm();
    }
  }
  async function load() {
    let data = null;
    try {
      const rows = await sbGet("/rest/v1/site_content?select=data&key=eq.suporte");
      if (rows && rows[0] && rows[0].data) data = rows[0].data;
    } catch (e) { /* banco fora do ar: vale o fallback local */ }
    if (!data || !Object.keys(data).length) data = FALLBACK;
    const hash = JSON.stringify(data);
    if (hash === lastHash) return;
    lastHash = hash;
    render(data);
  }

  function feedback(message, kind, protocol) {
    const box = $("#supFeedback");
    if (!box) return;
    const t = formTexts(current);
    box.hidden = false;
    box.className = `sup-feedback sup-feedback-${kind}`;
    box.innerHTML = protocol
      ? `${escapeHtml(message)} <strong class="sup-protocol">${escapeHtml(protocol)}</strong>${t.success_note ? `<br>${escapeHtml(t.success_note)}` : ""}`
      : escapeHtml(message);
    box.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function bindForm() {
    const form = $("#supForm");
    if (!form) return;
    const typeSel = $("#supType");
    const topicSel = $("#supTopic");
    const types = Array.isArray(current.types) ? current.types : [];
    typeSel.addEventListener("change", () => {
      formDirty = true;
      const type = types.find(t => str(t.name) === typeSel.value);
      const topics = type && Array.isArray(type.topics) ? type.topics : [];
      topicSel.innerHTML = `<option value="">${escapeHtml(formTexts(current).topic_placeholder || "")}</option>` +
        topics.map(tp => `<option value="${escapeHtml(tp.name || "")}">${escapeHtml(tp.name || "")}</option>`).join("");
      topicSel.disabled = !topics.length;
      $("#supTypeDesc").textContent = type ? str(type.description) : "";
    });
    form.addEventListener("input", e => {
      formDirty = true;
      const el = e.target.closest("[data-sup-field]");
      if (el) {
        const counter = form.querySelector(`[data-sup-counter="${el.dataset.supField}"]`);
        if (counter) counter.textContent = `${el.value.length}/${el.maxLength > 0 ? el.maxLength : ""}`;
      }
    });
    const mediaInput = $("#supMedia");
    mediaInput.addEventListener("change", () => {
      formDirty = true;
      const incoming = [...mediaInput.files];
      const merged = selectedFiles.concat(incoming);
      if (!validateMediaClient(current, merged)) {
        feedback(formTexts(current).media_error || "", "error");
        mediaInput.value = "";
        return;
      }
      selectedFiles = merged;
      mediaInput.value = "";
      renderMediaList();
    });
    form.addEventListener("submit", onSubmit);
  }
  function renderMediaList() {
    const list = $("#supMediaList");
    if (!list) return;
    list.innerHTML = selectedFiles.map((f, i) =>
      `<li><span>${escapeHtml(f.name)} (${(f.size / 1024 / 1024).toFixed(2)} MB)</span>
       <button type="button" class="sup-media-remove" data-sup-media-remove="${i}" aria-label="Remover">✕</button></li>`).join("");
    const count = document.querySelector("[data-sup-media-count]");
    if (count) count.textContent = `${selectedFiles.length}/${mediaLimits(current).maxFiles}`;
    list.querySelectorAll("[data-sup-media-remove]").forEach(btn => {
      btn.addEventListener("click", () => {
        selectedFiles.splice(Number(btn.dataset.supMediaRemove), 1);
        renderMediaList();
      });
    });
  }

  async function apiTicket(payload) {
    const res = await fetch("/api/ticket", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  }

  async function onSubmit(e) {
    e.preventDefault();
    const t = formTexts(current);
    const fields = Array.isArray(current.fields) ? current.fields : [];
    const values = {};
    let invalid = false;
    for (const field of fields) {
      const key = str(field.key).trim();
      const el = document.querySelector(`[data-sup-field="${key}"]`);
      const value = el ? el.value.trim() : "";
      values[key] = value;
      const max = Math.round(Number(field.max)) || 0;
      if ((field.required && !value) || (max > 0 && value.length > max)) invalid = true;
      if (value && field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) invalid = true;
      if (el) el.classList.toggle("sup-invalid", !!((field.required && !value) || (max > 0 && value.length > max)));
    }
    const type = $("#supType").value;
    const topic = $("#supTopic").value;
    if (!type || !topic) invalid = true;
    if (!$("#supConsent").checked) invalid = true;
    if (invalid) { feedback(t.required_error || t.error || "", "error"); return; }
    if (!validateMediaClient(current, selectedFiles)) { feedback(t.media_error || t.error || "", "error"); return; }

    const submitBtn = $("#supSubmit");
    submitBtn.disabled = true;
    submitBtn.textContent = t.sending || "Enviando…";
    try {
      let media = [];
      if (selectedFiles.length) {
        const sign = await apiTicket({
          action: "sign-upload",
          files: selectedFiles.map(f => ({ name: f.name, type: f.type, size: f.size })),
        });
        if (sign.status === 503) { feedback(t.error_config || t.error || "", "error"); return; }
        if (!sign.data.ok || !Array.isArray(sign.data.uploads)) { feedback(t.error || "", "error"); return; }
        for (const [i, up] of sign.data.uploads.entries()) {
          const file = selectedFiles[i];
          const put = await fetch(up.uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": file.type || "application/octet-stream", "x-upsert": "true" },
            body: file,
          });
          if (!put.ok) { feedback(t.error || "", "error"); return; }
          media.push({ name: file.name, type: file.type, size: file.size, path: up.path });
        }
      }
      const sent = await apiTicket({
        action: "submit",
        type, topic, fields: values, media,
        consent: true,
        website: $("#supWebsite").value,
      });
      if (sent.status === 503) { feedback(t.error_config || t.error || "", "error"); return; }
      if (!sent.data.ok) { feedback(t.error || "", "error"); return; }
      feedback(t.success || "", "success", sent.data.protocol);
      formDirty = false;
      selectedFiles = [];
      $("#supFormWrap").innerHTML = formHTML(current);
      bindForm();
    } catch (err) {
      feedback(t.error || "", "error");
    } finally {
      const btn = $("#supSubmit");
      if (btn) { btn.disabled = false; btn.textContent = t.submit || "Enviar ticket"; }
    }
  }

  document.addEventListener("click", e => {
    const btn = e.target.closest("[data-sup-faq-toggle]");
    if (!btn) return;
    const item = btn.closest(".sup-faq-item");
    const body = item && item.querySelector(".sup-faq-a");
    if (!body) return;
    const open = body.hidden;
    body.hidden = !open;
    item.classList.toggle("open", open);
    btn.setAttribute("aria-expanded", String(open));
    openState[item.dataset.supFaq] = open;
  });

  render(FALLBACK);
  lastHash = "";
  load();
  setInterval(load, 5000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
  window.addEventListener("focus", load);
  if ("BroadcastChannel" in window) {
    try { new BroadcastChannel("aol-site").onmessage = () => load(); } catch (e) { /* vale a checagem de 5s */ }
  }
})();
