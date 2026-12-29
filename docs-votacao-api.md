# Votação de evento — contrato (site + servidor de contas)

Página: `/eventos/<slug>` (estática, `js/evento.js`). Cards das opções
lado a lado, botão **Votar** dentro do card (abaixo da mídia),
contagem em tempo real (polling de 10s com a aba visível + foco).
Só conta logada vota: sem login, clicar em Votar abre o modal para
entrar/criar conta. **1 voto por conta**; votar em outra opção move
o voto (o anterior é removido na mesma transação).

Admin: aba **Eventos** do painel — "Este evento terá votação?
Sim/Não", pergunta e opções com texto + imagem/vídeo (upload
existente do painel) + descrição. Salvar grava `events.poll_enabled`
/ `poll_options` e sincroniza `event_poll_options` casando pelo texto
da opção (editar mídia/reordenar mantém os votos; renomear cria opção
nova e apaga os votos da antiga).

Banco: rodar `supabase-setup-evento-votacao.sql` (idempotente) no
projeto aolonline. Ele liga a votação do **Concurso AOL** atual
(slug `concurso-aol`, se existir) e migra as opções já cadastradas
em `poll_options` — nenhum participante é inventado; sem opções
reais, a votação fica ligada aguardando o admin adicionar, e a
página mostra "votação em preparação".

## API do site (`api/votacao.js`)

- `GET /api/votacao?slug=<slug>[&login=<login>]` →
  `{ ok, evento:{id,slug,title,status,poll_enabled,poll_question},
  opcoes:[{id,label,media_url,media_type,description,votos,pct}],
  total_votos, meu_voto, logado }`
- `POST /api/votacao` `{ slug, option_id, login, personagem }` →
  mesmo estado + `{ votado:true, voto_movido }`.
  Erros: `401 auth` (sem login), `409 poll_disabled|event_ended|
  event_upcoming`, `400 option_not_found`, `503 not_configured`
  (sem `SUPABASE_SERVICE_ROLE_KEY`), `502 tables_missing` (setup não
  rodado). Anti-duplo no servidor: unique `(event_id, user_key)` +
  upsert transacional `event_vote_cast` (service_role).

## Login: limitação atual e como fechar (servidor do amigo)

O login do site é a conta de `contas.adventureofliberty.com`
(cookie HttpOnly de outro domínio): a função serverless do site não
recebe esse cookie. Hoje a página prova a sessão direto no servidor
de contas (`POST /conta/dados` com `credentials:"include"`, o mesmo
do menu) e declara o `login` para a API; o anti-duplo por conta é
garantido no banco, mas um cliente malicioso poderia declarar o
login de outra conta.

Para fechar de vez, o servidor de contas pode emitir um token
assinado para a página (endpoint novo lá, ex. `POST /conta/voto-token`
com a sessão): `base64url(JSON.stringify({login, personagem, exp}))`
+ `"."` + `base64url(HMAC-SHA256(segredo, primeira_parte))`, `exp`
em ms. A página manda esse valor em `token` no POST; com
`EVENT_VOTE_SECRET` (o mesmo segredo) definida na Vercel,
`api/votacao.js` só aceita voto com token válido (ou token do
Supabase Auth) e recusa login declarado. Sem o segredo,
`EVENT_VOTE_ALLOW_CLAIMED_LOGIN=false` também desliga o login
declarado (aí só token vota).
