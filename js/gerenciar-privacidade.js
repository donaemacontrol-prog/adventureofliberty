/* Página GERENCIAR CONTA: Privacidade do personagem.
   Script separado de propósito: js/gerenciar.js (conta/sessão do
   servidor do jogo) não é alterado. Aqui só lemos a sessão atual em
   POST https://contas.adventureofliberty.com/conta/dados
   (credentials:"include", igual ao gerenciar.js) para saber se há
   personagem, e chamamos a API do próprio site
   /api/privacidade-personagem (mesma origem, credentials:"include"),
   que confere o dono no servidor antes de ler/gravar qualquer coisa.
   Nenhuma senha ou sessão é lida ou guardada nesta página. */
(function () {
  "use strict";
  var box = document.getElementById("gerPrivacidade");
  if (!box) return;
  var LOCAL = location.hostname === "localhost";
  var CONTAS = LOCAL ? "http://localhost:7781" : "https://contas.adventureofliberty.com";
  var radios = Array.prototype.slice.call(box.querySelectorAll('input[name="gerPrivacidade"]'));
  var btn = document.getElementById("gerPrivSalvar");
  var msg = document.getElementById("gerPrivMsg");
  var aviso = document.getElementById("gerPrivAviso");
  var estado = { personagem: null, privado: undefined, jogoPrivado: null, ocupado: false, carregadoPara: null };

  function dizer(texto) { if (msg) msg.textContent = texto || ""; }
  function avisar(texto) {
    if (!aviso) return;
    aviso.textContent = texto || "";
    aviso.hidden = !texto;
  }
  function travar(travado) {
    estado.ocupado = !!travado;
    radios.forEach(function (r) { r.disabled = !!travado || !estado.personagem; });
    if (btn) btn.disabled = !!travado || !estado.personagem;
  }
  function marcar(privado) {
    estado.privado = privado; /* true | false | null (sem preferência gravada) */
    radios.forEach(function (r) {
      r.checked = privado !== null && privado !== undefined &&
        ((r.value === "privado") === !!privado);
    });
  }
  function textoAtual() {
    if (estado.privado === true) {
      return "Agora: Privado. Ninguém vê seus stats, inventário, equipamentos nem conquistas na Página do Personagem — só nome, level, classe e selos.";
    }
    if (estado.privado === false) {
      return "Agora: Público no site. Stats, inventário, equipamentos e conquistas aparecem na Página do Personagem.";
    }
    return "Você ainda não escolheu aqui: vale o padrão atual (público, salvo o bloqueio de visualização marcado dentro do jogo). Escolha uma opção e salve.";
  }
  function conferirBloqueioDoJogo() {
    if (estado.jogoPrivado && estado.privado !== true) {
      avisar("Atenção: o bloqueio de visualização do perfil está ligado dentro do jogo. " +
        "Ele prevalece sobre esta escolha: mesmo Público aqui, ninguém vê seus dados até você desmarcar o bloqueio no jogo. " +
        "Sua preferência do site fica salva do jeito que você deixar.");
    } else {
      avisar("");
    }
  }

  function pedir(url, opts) {
    var stop = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = stop ? setTimeout(function () { stop.abort(); }, 15000) : null;
    var init = {
      method: (opts && opts.method) || "GET",
      credentials: "include",
      cache: "no-store",
      referrerPolicy: "origin",
      signal: stop ? stop.signal : undefined
    };
    if (opts && opts.body !== undefined) {
      init.headers = { "Content-Type": "application/json" };
      init.body = JSON.stringify(opts.body);
    }
    return fetch(url, init).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) {
        return { status: res.status, ok: res.ok, data: data };
      });
    }).finally(function () { if (timer) clearTimeout(timer); });
  }

  /* O bloqueio do jogo aparece na própria Página do Personagem
     (privado_jogo/privado da API pública): é só leitura, sem sessão. */
  function lerBloqueioDoJogo(personagem) {
    return pedir("/api/personagem?nome=" + encodeURIComponent(personagem))
      .then(function (r) {
        var p = r.data && r.data.personagem;
        if (p) {
          estado.jogoPrivado = p.privado_jogo !== undefined ? !!p.privado_jogo : !!p.privado;
          conferirBloqueioDoJogo();
        }
      })
      .catch(function () { /* sem resposta, nenhum aviso inventado */ });
  }

  function carregar() {
    if (estado.ocupado) return Promise.resolve();
    travar(true);
    return pedir(CONTAS + "/conta/dados", { method: "POST", body: { idioma: "pt" } })
      .then(function (sessao) {
        var d = sessao.data || {};
        if (!sessao.ok || d.ok === false || !d.login) {
          estado.personagem = null;
          estado.carregadoPara = null;
          marcar(undefined);
          avisar("");
          dizer("Entre na sua conta para escolher a privacidade do personagem.");
          return null;
        }
        if (!d.personagem) {
          estado.personagem = null;
          estado.carregadoPara = null;
          marcar(undefined);
          avisar("");
          dizer("Você ainda não criou seu personagem. Entre no jogo para criar; depois a privacidade aparece aqui.");
          return null;
        }
        estado.personagem = d.personagem;
        return pedir("/api/privacidade-personagem").then(function (r) {
          if (r.status === 401) {
            marcar(undefined);
            dizer("Sua sessão do jogo não chegou ao site para confirmar o dono, então nada foi lido nem alterado. " +
              "Saia e entre de novo nesta página e tente outra vez; se continuar, avise a equipe pelo Suporte.");
            return null;
          }
          if (!r.ok || !r.data || r.data.ok === false) {
            marcar(undefined);
            dizer((r.data && r.data.message) ||
              "Não foi possível carregar sua privacidade agora. Nada foi alterado; tente de novo daqui a pouco.");
            return null;
          }
          estado.carregadoPara = estado.personagem;
          marcar(r.data.privado === undefined ? null : r.data.privado);
          dizer(textoAtual());
          return lerBloqueioDoJogo(estado.personagem);
        });
      })
      .catch(function () {
        dizer("Não foi possível falar com o servidor agora. Nada foi alterado; tente de novo daqui a pouco.");
      })
      .finally(function () { travar(false); });
  }

  function salvar() {
    if (estado.ocupado || !estado.personagem) return;
    var escolhido = radios.filter(function (r) { return r.checked; })[0];
    if (!escolhido) {
      dizer("Escolha Público ou Privado antes de salvar.");
      return;
    }
    var privado = escolhido.value === "privado";
    travar(true);
    dizer("Salvando…");
    pedir("/api/privacidade-personagem", { method: "POST", body: { privado: privado } })
      .then(function (r) {
        if (r.status === 401) {
          dizer("Sua sessão do jogo não chegou ao site para confirmar o dono, então nada foi gravado. " +
            "Saia e entre de novo nesta página e tente outra vez; se continuar, avise a equipe pelo Suporte.");
          return null;
        }
        if (!r.ok || !r.data || r.data.ok === false) {
          dizer((r.data && r.data.message) ||
            "Não foi possível salvar agora. Nada foi confirmado; tente de novo daqui a pouco.");
          return null;
        }
        marcar(r.data.privado);
        dizer((r.data.message ? r.data.message + " " : "") + textoAtual());
        return lerBloqueioDoJogo(estado.personagem);
      })
      .catch(function () {
        dizer("Não foi possível falar com o servidor agora. Nada foi confirmado; tente de novo daqui a pouco.");
      })
      .finally(function () { travar(false); });
  }

  if (btn) btn.addEventListener("click", salvar);

  /* Carrega depois do login sem mexer no gerenciar.js: observa a área
     logada aparecer e confere de leve, de tempos em tempos, se a conta
     trocou (login/logout nesta mesma página). */
  var dentro = document.querySelector('[data-show="dentro"]');
  function talvezCarregar() {
    if (estado.ocupado) return;
    var visivel = dentro && !dentro.hidden;
    if (!visivel) {
      if (estado.personagem) {
        estado.personagem = null;
        estado.carregadoPara = null;
        marcar(undefined);
        avisar("");
        dizer("Entre na sua conta para escolher a privacidade do personagem.");
        travar(false);
      }
      return;
    }
    if (!estado.carregadoPara) carregar();
  }
  if (typeof MutationObserver !== "undefined" && dentro) {
    new MutationObserver(talvezCarregar).observe(dentro, { attributes: true, attributeFilter: ["hidden"] });
  }
  var abaConfig = document.querySelector('.ger-tab[data-tab="config"]');
  if (abaConfig) abaConfig.addEventListener("click", function () {
    if (!estado.carregadoPara) carregar();
    else if (estado.personagem) lerBloqueioDoJogo(estado.personagem);
  });
  setInterval(talvezCarregar, 4000);
  talvezCarregar();
})();
