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
