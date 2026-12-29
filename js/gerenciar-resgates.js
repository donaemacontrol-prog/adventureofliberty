/* Abas Histórico de Compra, Histórico de Resgates e Resgatar Códigos.
   Camada aditiva: NÃO fala com o servidor do jogo e não altera a conexão,
   os formulários nem o JS originais da página (js/gerenciar.js).
   O servidor ainda não expõe consulta de compras/resgates nem resgate de
   código; até lá as abas mostram o estado vazio honesto e o campo valida
   o formato sem enviar, guardar ou fingir resgate. Quando o servidor
   liberar os endpoints, ligar aqui: POST /conta/compras, /conta/resgates
   e /conta/resgatar-codigo (sessão do próprio usuário; o histórico de
   resgates devolve só nome da recompensa e data, nunca o código). */
(function () {
  "use strict";
  const form = document.getElementById("gerResgatarForm");
  if (!form) return;
  const msg = document.getElementById("gerResgatarMsg");
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    const codigo = form.elements.codigo.value.trim();
    if (!codigo) { msg.textContent = "Digite o código que você recebeu."; return; }
    if (codigo.length < 4 || !/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(codigo)) {
      msg.textContent = "Esse código não parece válido: confira se digitou só letras, números e hífens, sem espaços.";
      return;
    }
    /* Sem endpoint no servidor ainda: nada é enviado nem resgatado. */
    msg.textContent = "O resgate pelo site ainda não foi ativado no servidor do jogo, então nada foi resgatado agora. Guarde o seu código: assim que ativar, é só voltar aqui e resgatar.";
  });
})();
