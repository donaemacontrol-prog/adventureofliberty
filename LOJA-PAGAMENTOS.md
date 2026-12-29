# Loja AOL — pagamentos embutidos, entrega e reembolso

Checkout **dentro da própria /loja** (sem redirect para página hospedada,
sem SDK pesado no servidor — Stripe/PayPal via `fetch`):

- **Stripe Embedded Checkout** (`ui_mode=embedded`, Stripe.js v3 montado na
  página). **Pix só com país = Brasil e moeda = BRL**; outro país = só
  cartão internacional, cobrado em BRL (preços da loja são em BRL).
- **PayPal** com botões na página; na aprovação o front chama
  `POST /api/loja-paypal-capture` e o **servidor captura e confere**
  status/valor/moeda antes de marcar pago.
- Preço nunca vem do navegador: relido de `site_content["loja"]`.
- Pedido **idempotente** por `idempotency_key` (`loja_orders.order_key`
  único): retry/duplo clique devolve a mesma sessão/ordem.
- Pagamento confirmado **só por webhook assinado ou capture verificado**
  — nunca pelo parâmetro de retorno da URL.
- Entrega no servidor do amigo pelo contrato abaixo; reembolso/chargeback
  marca o pedido e **revoga** a entrega.

As 6 rotas `/api/loja-*` são rewrites para uma função só (`api/loja.js`,
limite de 12 funções do plano Hobby); implementações em `api/_loja-*.js`.

## Variáveis de ambiente (Vercel → Settings → Environment Variables)

Só os **nomes** — valores nunca vão para código, chat ou este arquivo.
Sem as variáveis do provedor, a API responde **501** listando o que falta
e nada é cobrado.

| Variável | Para quê | Obrigatória |
|---|---|---|
| `STRIPE_SECRET_KEY` | criar sessão embutida, sincronizar produtos | Stripe |
| `STRIPE_PUBLISHABLE_KEY` | montar o Embedded Checkout no navegador | Stripe |
| `STRIPE_WEBHOOK_SECRET` | verificar assinatura do webhook Stripe | webhook Stripe |
| `PAYPAL_CLIENT_ID` | botões PayPal + API | PayPal |
| `PAYPAL_CLIENT_SECRET` | API PayPal (OAuth/capture) | PayPal |
| `PAYPAL_WEBHOOK_ID` | verificar assinatura do webhook PayPal | webhook PayPal |
| `PAYPAL_ENV` | `sandbox` ou `live` (padrão `live`) | não |
| `SUPABASE_SERVICE_ROLE_KEY` | gravar pedidos/eventos (ignora RLS) | sim, p/ cobrar |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` | projeto do site (há padrão no código) | não |
| `LOJA_ENTREGA_URL` | endpoint de entrega do servidor do amigo | p/ entregar |
| `LOJA_ENTREGA_KEY` | segredo compartilhado da entrega (Bearer) | p/ entregar |
| `SITE_URL` | base do `return_url` (padrão: host da requisição) | não |

Pré-requisitos fora do código:

1. Rodar `supabase-setup-loja.sql` no projeto aolonline (cria/atualiza
   `loja_orders` + `loja_events`; idempotente).
2. Stripe: ativar **Pix** em Settings → Payment methods (conta elegível,
   moeda BRL) e cartão. Usar chaves **test** primeiro.
3. PayPal: app com Orders v2; usar `PAYPAL_ENV=sandbox` primeiro.

## Webhooks (cadastrar nos painéis)

- Stripe → `https://www.adventureofliberty.com/api/loja-webhook-stripe`
  Eventos: `checkout.session.completed`,
  `checkout.session.async_payment_succeeded`,
  `checkout.session.async_payment_failed`, `checkout.session.expired`,
  `payment_intent.payment_failed`, `charge.refunded`,
  `charge.dispute.created`, `charge.dispute.closed`.
  Assinatura HMAC verificada sobre o corpo cru (tolerância 5 min).
- PayPal → `https://www.adventureofliberty.com/api/loja-webhook-paypal`
  Eventos: `PAYMENT.CAPTURE.COMPLETED`, `PAYMENT.CAPTURE.REFUNDED`,
  `PAYMENT.CAPTURE.REVERSED`, `CUSTOMER.DISPUTE.CREATED`.
  Verificado na API oficial `verify-webhook-signature`.

Evento duplicado é idempotente (`loja_events` + estados guardados) e
ainda tenta concluir entrega pendente. Erro de processamento responde
500 para o provedor reenviar.

## Contrato de entrega (servidor do amigo)

O site chama, **só depois do pagamento confirmado**:

```
POST {LOJA_ENTREGA_URL}
Authorization: Bearer {LOJA_ENTREGA_KEY}
Content-Type: application/json

{
  "acao": "entregar" | "revogar",
  "pedido_id": "<order_key>",
  "idempotency_key": "<order_key>:entregar" | "<order_key>:revogar",
  "personagem": "<nome do personagem/conta no AOL>",
  "email": "<e-mail do comprador>",
  "itens": [{ "slug": "...", "name": "...", "qty": 1, "unit_cents": 4990 }],
  "total_cents": 4990,
  "moeda": "BRL",
  "provedor": "stripe" | "paypal",
  "provider_ref": "<sessão Stripe ou ordem PayPal>"
}
```

Resposta esperada: **2xx** com `{ "ok": true }`. Requisitos do lado do
amigo: repetir a mesma `idempotency_key` **não** entrega/revoga duas
vezes; `revogar` remove o que `entregar` deu (reembolso/chargeback);
validar o Bearer e recusar sem ele. Sem `LOJA_ENTREGA_URL/KEY` o pedido
fica `pago` com `delivery_status=pendente_configuracao` — nunca finge
entrega — e a entrega é tentada de novo no próximo webhook duplicado ou
na consulta `GET /api/loja-pedido?pedido=<order_key>` (página de retorno).

## Admin → Stripe Products/Prices

`/admin/loja` → "Salvar tudo" salva o catálogo e chama
`POST /api/loja-admin-sync` (sessão do painel validada no servidor +
role admin/mod:*/escopo loja). Com `STRIPE_SECRET_KEY`, cada produto com
preço vira Product + Price BRL no Stripe e os ids voltam para o catálogo
(`stripe_product_id`, `stripe_price_id`, `stripe_price_cents`). Preço
mudou = Price novo (Prices são imutáveis). Sem a chave: 501, admin avisa
e o checkout usa `price_data` com o preço do catálogo. O checkout só usa
o Price sincronizado se o valor gravado bate com o preço atual.

## Estados do pedido (`loja_orders`)

- `status`: `aguardando_pagamento` → `pago` → `entregue`;
  `falhou`/`cancelado`; `reembolsado`/`reembolso_parcial`/`chargeback`.
- `delivery_status`: `nao_entregue`, `pendente`,
  `pendente_configuracao`, `entregue`, `revogada`, `revogacao_pendente`.

## Testar sem cobrar de verdade

- `node --test tests/loja-pagamentos.test.js` — mocks de
  Stripe/PayPal/Supabase/entrega (nenhuma rede, nenhuma cobrança):
  501 sem env, Pix só BR/BRL, cartão internacional, idempotência,
  assinatura de webhook válida/inválida, capture PayPal, reembolso
  revogando, sync do admin.
- Ponta a ponta: chaves **test** do Stripe + Pix/cartão de teste,
  PayPal **sandbox**, `LOJA_ENTREGA_URL` apontando para um endpoint de
  teste do amigo. Só depois trocar para live.


## Receita no Dashboard Admin

Aba **💰 Receita** em `/admin` (escopo dashboard/admin total): hoje, 7 e
30 dias, pedidos, ticket médio, gráfico diário de 30 dias, por método
(Pix/cartão Stripe, PayPal — método real gravado pelo webhook/capture em
`loja_orders.payment_method`), produtos mais vendidos e
reembolsos/chargebacks fora da receita. Fonte: `GET /api/loja-receita`
(pedidos reais de `loja_orders`, dias em America/Sao_Paulo). Sem vendas:
vazio honesto, nenhum número inventado. Colunas novas no
`supabase-setup-loja.sql` (rodar de novo é idempotente); sem elas o código
continua funcionando e o método cai em "Stripe (não registrado)".
