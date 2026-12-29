-- AOL — Loja (/loja + /admin/loja)
-- Rodar no SQL Editor do projeto aolonline (mesmo projeto do site).
-- Idempotente: rodar de novo NÃO apaga o que o admin já editou.
--
-- O que faz:
--   1. Semeia site_content, chave "loja", com categorias e produtos de
--      EXEMPLO em rascunho, preço null (a definir) — nada vendável.
--      A loja pública mostra essa vitrine ilustrativa até existir
--      produto publicado; o admin edita tudo em /admin/loja.
--   2. Cria a tabela public.loja_orders para registrar pedidos criados
--      por /api/loja-checkout (só grava com SUPABASE_SERVICE_ROLE_KEY;
--      leitura apenas para admin total). Sem essa tabela o checkout
--      continua funcionando, apenas sem registrar o pedido.
--
-- Permissão de edição: a RLS existente de site_content
-- (aol_has_scope(key)) já cobre a chave "loja": edita quem é admin
-- total, role "mod:*" ou tem o escopo loja (role "mod:loja" ou
-- "mod:...,loja,..."). Nenhuma política nova é necessária.
-- Não contém nenhuma senha nem chave.

insert into public.site_content (key, data) values ('loja', $aol${
  "eyebrow": "Tesouros de Liberty",
  "heading": "Loja Oficial",
  "intro": "Pacotes, itens e relíquias do reino de Liberty. Escolha seu tesouro, monte o carrinho e finalize com Pix, cartão ou PayPal.",
  "banner_image_url": "assets/banner-apoiadores.webp",
  "categories": [
    {"slug": "pacotes", "name": "Pacotes", "order": 1},
    {"slug": "itens", "name": "Itens", "order": 2},
    {"slug": "cosmeticos", "name": "Cosméticos", "order": 3}
  ],
  "products": [
    {"slug": "pacote-fundador-exemplo", "name": "Pacote do Fundador", "category": "pacotes", "rarity": "lendario", "status": "rascunho", "price_cents": null, "old_price_cents": null, "stock": null, "destaque": true, "order": 1, "media_url": "assets/hero-mundo.webp", "description": "Exemplo ilustrativo de pacote de lançamento. O conteúdo final e o preço serão definidos pela equipe do AOL."},
    {"slug": "pacote-aventureiro-exemplo", "name": "Pacote do Aventureiro", "category": "pacotes", "rarity": "epico", "status": "rascunho", "price_cents": null, "old_price_cents": null, "stock": null, "destaque": false, "order": 2, "media_url": "assets/hero-classes.webp", "description": "Exemplo ilustrativo de pacote para quem está começando a jornada em Liberty."},
    {"slug": "item-raro-exemplo", "name": "Relíquia da Red Forest", "category": "itens", "rarity": "raro", "status": "rascunho", "price_cents": null, "old_price_cents": null, "stock": null, "destaque": false, "order": 3, "media_url": "assets/red-forest.webp", "description": "Exemplo ilustrativo de item raro. Descrição final a definir pela equipe."},
    {"slug": "item-dungeon-exemplo", "name": "Tesouro do Ninho da Aranha", "category": "itens", "rarity": "epico", "status": "rascunho", "price_cents": null, "old_price_cents": null, "stock": null, "destaque": false, "order": 4, "media_url": "assets/ninho-aranha.png", "description": "Exemplo ilustrativo de recompensa ligada à dungeon Ninho da Aranha."},
    {"slug": "cosmetico-exemplo", "name": "Visual de Apoiador", "category": "cosmeticos", "rarity": "incomum", "status": "rascunho", "price_cents": null, "old_price_cents": null, "stock": null, "destaque": false, "order": 5, "media_url": "assets/banner-apoiadores.webp", "description": "Exemplo ilustrativo de cosmético exclusivo para apoiadores do reino."},
    {"slug": "pacote-evento-exemplo", "name": "Pacote de Evento", "category": "pacotes", "rarity": "mitico", "status": "rascunho", "price_cents": null, "old_price_cents": null, "stock": null, "destaque": true, "order": 6, "media_url": "assets/banner-eventos.webp", "description": "Exemplo ilustrativo de pacote limitado de evento. Preço e conteúdo a definir."}
  ]
}$aol$::jsonb) on conflict (key) do nothing;

-- Pedidos da loja (registro interno; a cobrança acontece no provedor).
create table if not exists public.loja_orders (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('stripe', 'paypal')),
  provider_ref text,
  status text not null default 'aguardando_pagamento',
  total_cents integer not null check (total_cents > 0),
  currency text not null default 'BRL',
  items jsonb not null default '[]'::jsonb,
  customer jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.loja_orders enable row level security;

-- Leitura só para admin total (aol_is_admin, criada em supabase-setup.sql).
-- Escrita: nenhuma política pública — só a service role da função
-- /api/loja-checkout grava, e ela ignora RLS por definição.
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'loja_orders'
      and policyname = 'loja_orders admin read'
  ) then
    create policy "loja_orders admin read"
      on public.loja_orders for select
      using (public.aol_is_admin());
  end if;
end $$;

-- =====================================================================
-- Pagamentos embutidos (2026-12-29): pedido idempotente, entrega no
-- servidor do amigo, reembolso/chargeback. Idempotente: pode rodar de
-- novo. Ver LOJA-PAGAMENTOS.md (envs, webhooks, contrato de entrega).
-- =====================================================================
alter table public.loja_orders
  add column if not exists order_key text,
  add column if not exists country text,
  add column if not exists payment_intent_id text,
  add column if not exists charge_id text,
  add column if not exists capture_id text,
  add column if not exists delivery_status text not null default 'nao_entregue',
  add column if not exists delivery_attempts integer not null default 0,
  add column if not exists delivery_error text,
  add column if not exists paid_at timestamptz,
  add column if not exists delivered_at timestamptz,
  add column if not exists refunded_at timestamptz,
  add column if not exists revoked_at timestamptz;

-- order_key é a chave de idempotência do pedido (única).
create unique index if not exists loja_orders_order_key_uidx
  on public.loja_orders (order_key) where order_key is not null;
create index if not exists loja_orders_provider_ref_idx
  on public.loja_orders (provider, provider_ref);
create index if not exists loja_orders_payment_intent_idx
  on public.loja_orders (payment_intent_id) where payment_intent_id is not null;
create index if not exists loja_orders_capture_idx
  on public.loja_orders (capture_id) where capture_id is not null;

-- status usados: aguardando_pagamento | pago | entregue | falhou |
-- cancelado | reembolsado | reembolso_parcial | chargeback
-- delivery_status: nao_entregue | pendente | pendente_configuracao |
-- entregue | revogada | revogacao_pendente

-- Eventos de webhook já processados (duplicado = idempotente).
create table if not exists public.loja_events (
  id bigint generated always as identity primary key,
  provider text not null check (provider in ('stripe', 'paypal')),
  event_id text not null,
  type text,
  order_key text,
  created_at timestamptz not null default now(),
  unique (provider, event_id)
);
alter table public.loja_events enable row level security;
-- Sem políticas públicas: só a service role (funções /api/loja-*) acessa.

-- Receita no Dashboard Admin (2026-12-29): método real do pagamento
-- (pix/card/paypal, gravado pelos webhooks/capture) e valor reembolsado.
alter table public.loja_orders
  add column if not exists payment_method text,
  add column if not exists refunded_cents integer;


-- =====================================================================
-- Confirmação por e-mail + códigos únicos + histórico (2026-12-29)
-- Idempotente. Produto delivery_type="codigo" no catálogo gera código
-- único ao pagar: aqui fica só HASH + cópia criptografada (AES-GCM),
-- nunca o código em texto puro, nunca público (sem políticas: só a
-- service role das funções /api/loja-* acessa).
-- =====================================================================
alter table public.loja_orders
  add column if not exists email_sent_at timestamptz,
  add column if not exists email_error text;

create table if not exists public.loja_codes (
  id uuid primary key default gen_random_uuid(),
  order_key text not null,
  slug text not null,
  name text not null,
  code_hash text not null unique,
  code_enc text not null,
  status text not null default 'disponivel'
    check (status in ('disponivel','resgatado','revogado')),
  email text,
  personagem text,
  created_at timestamptz not null default now(),
  redeemed_at timestamptz,
  revoked_at timestamptz
);
create index if not exists loja_codes_order_idx on public.loja_codes (order_key);
alter table public.loja_codes enable row level security;
-- Sem políticas públicas: código nunca é lido pelo navegador.
