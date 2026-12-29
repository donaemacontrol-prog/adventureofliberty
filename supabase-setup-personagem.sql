-- AOL — Adventure of Liberty | supabase-setup-personagem.sql
-- COMO RODAR: abra o projeto aolonline no painel do Supabase, vá em
-- SQL Editor, cole este arquivo inteiro e clique em Run.
-- (NÃO rodado automaticamente: aplicar é passo manual. A página
-- /personagem já funciona sem ele — mostra a Equipe AOL como
-- "aguardando sincronização" — e passa a ler daqui quando as tabelas
-- existirem e forem alimentadas.)
--
-- O que ele faz:
--   1. Cria public.character_profiles: um perfil público por personagem
--      (nome único sem diferenciar maiúsculas, level, classe, guilda,
--      imagem do personagem e equipamentos em JSONB). Sem Faction.
--   2. Cria public.character_achievements: conquistas desbloqueadas
--      (achievement_id igual aos ids de js/gerenciar-conquistas.js,
--      ex.: 'alpha', 'redfungos', 'pvp'), com data e link opcional.
--   3. Cria public.character_inventory: itens do inventário por
--      categoria (Classe, Armadura, Capacete, Capa, Arma/Espada/Adaga/
--      Maça/Cajado, Pet, Misc, Colar...). House/Wall/Floor NÃO entram:
--      quem sincroniza simplesmente não grava essas categorias, e a
--      API/página também as filtram por segurança.
--   3b. Selos de destaque: colunas equipe/apoiador em
--      character_profiles (Desenvolvedor do AOL / Apoiador do AOL;
--      apoiador também vem da conquista 'apoiador' desbloqueada).
--   4. Cria public.achievement_links: link da Wiki por conquista
--      (clique no emblema). Alternativa editável no painel:
--      site_content key='personagem', data.achievement_links
--      { "<id>": "<url>" } — a API mescla os dois, site_content vence.
--   5. RLS: leitura pública SOMENTE de perfil public=true (e das
--      conquistas/inventário dele); escrita só service_role (servidor
--      do jogo / função serverless) e, se a função is_aol_admin()
--      existir no projeto, admins autenticados do painel.
-- Rodar de novo é seguro: não apaga perfis, conquistas nem itens.
-- REAPLICAR corrige banco criado por versão antiga deste arquivo
-- (ex.: sem as colunas de selo apoiador/equipe — erro 42703
-- "column character_profiles.apoiador does not exist"): a seção 4b
-- acrescenta toda coluna que faltar e o fim pede reload do cache
-- de schema do PostgREST (notify pgrst).
-- Não contém nenhuma senha nem chave.

-- ---------------------------------------------------------------------
-- 1. Perfil do personagem
-- ---------------------------------------------------------------------
create table if not exists public.character_profiles (
  id uuid primary key default gen_random_uuid(),
  -- Nome exibido do personagem (como no jogo), máx. 32 caracteres.
  nome text not null check (char_length(btrim(nome)) between 1 and 32),
  -- Chave de busca: nome em minúsculas, único (OZY = ozy = Ozy).
  nome_lower text generated always as (lower(btrim(nome))) stored,
  level integer check (level is null or level >= 0),
  classe text,
  guilda text,
  -- Imagem do personagem (asset do jogo quando o servidor enviar);
  -- vazio = a página usa a imagem oficial/equipe ou o aviso honesto.
  image_url text,
  -- Render do personagem JÁ composto com o equipamento atual
  -- (asset do jogo, transparente de preferência). Alternativa:
  -- render_layers = camadas transparentes empilhadas
  -- [{"slot":"base","url":"...","z":0},{"slot":"arma","url":"..."}].
  -- Sem nenhum dos dois, a página mostra a silhueta oficial
  -- aguardando o servidor (foto de usuário/equipe nunca é o perfil).
  render_url text,
  render_layers jsonb not null default '[]'::jsonb,
  -- Stats exibidos abaixo do personagem: {"hp":120,"ataque":45}
  -- ou [{"label":"HP","value":120}]. Só o que o servidor mandar.
  stats jsonb not null default '{}'::jsonb,
  -- Equipados: {"arma":{"nome":"...","wiki_slug":"...","raridade":"..."},
  -- "armadura":{...},"capacete":{...},"capa":{...},"pet":{...},"misc":{...}}
  -- Cada slot também aceita só o nome em texto: {"arma":"Espada do Alba"}.
  equipped jsonb not null default '{}'::jsonb,
  -- Só perfil público aparece na página /personagem.
  "public" boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists character_profiles_nome_lower_uidx
  on public.character_profiles (nome_lower);

-- Selos de destaque (idempotente; banco já criado ganha as colunas).
-- equipe=true -> selo "Desenvolvedor do AOL" (a API também reconhece
-- toda a Equipe pela lista do painel, mesmo sem esta coluna);
-- apoiador=true -> selo "Apoiador do AOL" (idem pela conquista
-- 'apoiador' desbloqueada em character_achievements).
alter table public.character_profiles
  add column if not exists equipe boolean not null default false;
alter table public.character_profiles
  add column if not exists apoiador boolean not null default false;

-- ---------------------------------------------------------------------
-- 2. Conquistas desbloqueadas
-- ---------------------------------------------------------------------
create table if not exists public.character_achievements (
  id uuid primary key default gen_random_uuid(),
  -- Nome do personagem (igual ao de character_profiles.nome).
  character text not null check (char_length(btrim(character)) between 1 and 32),
  character_lower text generated always as (lower(btrim(character))) stored,
  -- Id do catálogo oficial (17 ids semeados em achievement_links abaixo).
  achievement_id text not null check (char_length(btrim(achievement_id)) between 1 and 64),
  unlocked_at timestamptz,
  -- Link da Wiki específico desta conquista (opcional; sem ele vale o
  -- de achievement_links / site_content, e sem nenhum o emblema não clica).
  wiki_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists character_achievements_unica_uidx
  on public.character_achievements (character_lower, achievement_id);
create index if not exists character_achievements_character_idx
  on public.character_achievements (character_lower);

-- ---------------------------------------------------------------------
-- 3. Inventário
-- ---------------------------------------------------------------------
create table if not exists public.character_inventory (
  id uuid primary key default gen_random_uuid(),
  character text not null check (char_length(btrim(character)) between 1 and 32),
  character_lower text generated always as (lower(btrim(character))) stored,
  item_name text not null check (char_length(btrim(item_name)) between 1 and 120),
  -- Categoria de exibição: Classe, Armadura, Capacete, Capa, Arma,
  -- Espada, Adaga, Maça, Cajado, Pet, Misc, Colar, Anel etc.
  -- (Nunca House/Wall/Floor.)
  category text not null default 'Misc',
  quantity integer not null default 1 check (quantity >= 0),
  -- Slug da Wiki (https://aolwiki.vercel.app/entry/<wiki_slug>);
  -- vazio = a API gera a partir do nome do item.
  wiki_slug text,
  rarity text,
  equipped boolean not null default false,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists character_inventory_character_idx
  on public.character_inventory (character_lower, category, item_name);

-- ---------------------------------------------------------------------
-- 4. Links da Wiki por conquista (clique no emblema)
-- ---------------------------------------------------------------------
create table if not exists public.achievement_links (
  id text primary key,
  -- URL completa da Wiki; null = emblema sem clique por enquanto.
  wiki_url text,
  updated_at timestamptz not null default now()
);

-- Catálogo oficial de 17 conquistas (js/gerenciar-conquistas.js),
-- sem link ainda: preencher wiki_url quando a página da Wiki existir.
insert into public.achievement_links (id, wiki_url) values
  ('alpha', null), ('tester', null), ('tiger', null), ('apoiador', null),
  ('redfungos', null), ('mogrown', null), ('raid_aranha', null), ('hard_drop', null),
  ('ptr_friend', null), ('ptr_classes', null), ('ptr_habilidades', null),
  ('ptr_lag', null), ('ptr_mount', null),
  ('curtidas_100', null), ('curtidas_1000', null), ('arte_1', null), ('pvp', null)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 4b. Colunas garantidas em reaplicação (banco de setup antigo)
-- create table if not exists NÃO acrescenta coluna em tabela que já
-- existe; sem isto, reaplicar num banco antigo continuava sem
-- apoiador/equipe (42703 no REST) e o admin de Conquistas quebrava.
-- ---------------------------------------------------------------------
alter table public.character_profiles
  add column if not exists level integer,
  add column if not exists classe text,
  add column if not exists guilda text,
  add column if not exists image_url text,
  add column if not exists render_url text,
  add column if not exists render_layers jsonb not null default '[]'::jsonb,
  add column if not exists stats jsonb not null default '{}'::jsonb,
  add column if not exists equipped jsonb not null default '{}'::jsonb,
  add column if not exists "public" boolean not null default true,
  add column if not exists equipe boolean not null default false,
  add column if not exists apoiador boolean not null default false,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();
alter table public.character_achievements
  add column if not exists unlocked_at timestamptz,
  add column if not exists wiki_url text,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();
alter table public.character_inventory
  add column if not exists category text not null default 'Misc',
  add column if not exists quantity integer not null default 1,
  add column if not exists wiki_slug text,
  add column if not exists rarity text,
  add column if not exists equipped boolean not null default false,
  add column if not exists image_url text,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();
alter table public.achievement_links
  add column if not exists wiki_url text,
  add column if not exists updated_at timestamptz not null default now();
-- Chaves geradas (nome_lower/character_lower): só cria se faltarem.
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public'
                   and table_name = 'character_profiles'
                   and column_name = 'nome_lower') then
    alter table public.character_profiles
      add column nome_lower text generated always as (lower(btrim(nome))) stored;
  end if;
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public'
                   and table_name = 'character_achievements'
                   and column_name = 'character_lower') then
    alter table public.character_achievements
      add column character_lower text generated always as (lower(btrim(character))) stored;
  end if;
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public'
                   and table_name = 'character_inventory'
                   and column_name = 'character_lower') then
    alter table public.character_inventory
      add column character_lower text generated always as (lower(btrim(character))) stored;
  end if;
end;
$$;
create unique index if not exists character_profiles_nome_lower_uidx
  on public.character_profiles (nome_lower);
create unique index if not exists character_achievements_unica_uidx
  on public.character_achievements (character_lower, achievement_id);

-- ---------------------------------------------------------------------
-- 5. updated_at automático
-- ---------------------------------------------------------------------
create or replace function public.character_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists character_profiles_updated_at on public.character_profiles;
create trigger character_profiles_updated_at
  before update on public.character_profiles
  for each row execute function public.character_set_updated_at();

drop trigger if exists character_achievements_updated_at on public.character_achievements;
create trigger character_achievements_updated_at
  before update on public.character_achievements
  for each row execute function public.character_set_updated_at();

drop trigger if exists character_inventory_updated_at on public.character_inventory;
create trigger character_inventory_updated_at
  before update on public.character_inventory
  for each row execute function public.character_set_updated_at();

drop trigger if exists achievement_links_updated_at on public.achievement_links;
create trigger achievement_links_updated_at
  before update on public.achievement_links
  for each row execute function public.character_set_updated_at();

-- ---------------------------------------------------------------------
-- 6. RLS + grants
-- Leitura pública: só perfil public=true (+ conquistas/inventário dele)
-- e os links de conquista. Escrita: service_role sempre (ignora RLS);
-- authenticated só via política de admin criada no bloco DO abaixo,
-- e somente se is_aol_admin() existir neste projeto.
-- ---------------------------------------------------------------------
alter table public.character_profiles enable row level security;
alter table public.character_achievements enable row level security;
alter table public.character_inventory enable row level security;
alter table public.achievement_links enable row level security;

drop policy if exists "character_profiles leitura publica" on public.character_profiles;
create policy "character_profiles leitura publica"
  on public.character_profiles for select
  to anon, authenticated
  using ("public" = true);

drop policy if exists "character_achievements leitura publica" on public.character_achievements;
create policy "character_achievements leitura publica"
  on public.character_achievements for select
  to anon, authenticated
  using (exists (
    select 1 from public.character_profiles p
    where p.nome_lower = character_achievements.character_lower
      and p."public" = true
  ));

drop policy if exists "character_inventory leitura publica" on public.character_inventory;
create policy "character_inventory leitura publica"
  on public.character_inventory for select
  to anon, authenticated
  using (exists (
    select 1 from public.character_profiles p
    where p.nome_lower = character_inventory.character_lower
      and p."public" = true
  ));

drop policy if exists "achievement_links leitura publica" on public.achievement_links;
create policy "achievement_links leitura publica"
  on public.achievement_links for select
  to anon, authenticated
  using (true);

-- Escrita de admin do painel: só cria as políticas se a função
-- is_aol_admin() já existir (projeto aolonline). Sem ela, ninguém
-- escreve pelo navegador — só o service_role do servidor.
do $$
begin
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'is_aol_admin'
  ) then
    execute 'drop policy if exists "character_profiles escrita admin" on public.character_profiles';
    execute 'create policy "character_profiles escrita admin" on public.character_profiles
             for all to authenticated
             using (public.is_aol_admin()) with check (public.is_aol_admin())';
    execute 'drop policy if exists "character_achievements escrita admin" on public.character_achievements';
    execute 'create policy "character_achievements escrita admin" on public.character_achievements
             for all to authenticated
             using (public.is_aol_admin()) with check (public.is_aol_admin())';
    execute 'drop policy if exists "character_inventory escrita admin" on public.character_inventory';
    execute 'create policy "character_inventory escrita admin" on public.character_inventory
             for all to authenticated
             using (public.is_aol_admin()) with check (public.is_aol_admin())';
    execute 'drop policy if exists "achievement_links escrita admin" on public.achievement_links';
    execute 'create policy "achievement_links escrita admin" on public.achievement_links
             for all to authenticated
             using (public.is_aol_admin()) with check (public.is_aol_admin())';
  end if;
end;
$$;

revoke all on public.character_profiles from anon, authenticated;
revoke all on public.character_achievements from anon, authenticated;
revoke all on public.character_inventory from anon, authenticated;
revoke all on public.achievement_links from anon, authenticated;

grant select on public.character_profiles to anon, authenticated;
grant select on public.character_achievements to anon, authenticated;
grant select on public.character_inventory to anon, authenticated;
grant select on public.achievement_links to anon, authenticated;

-- DML para authenticated só produz efeito com a política de admin acima
-- (sem política de escrita, o RLS nega tudo).
grant insert, update, delete on public.character_profiles to authenticated;
grant insert, update, delete on public.character_achievements to authenticated;
grant insert, update, delete on public.character_inventory to authenticated;
grant insert, update, delete on public.achievement_links to authenticated;

grant usage on schema public to anon, authenticated, service_role;
grant all on public.character_profiles to service_role;
grant all on public.character_achievements to service_role;
grant all on public.character_inventory to service_role;
grant all on public.achievement_links to service_role;

-- ---------------------------------------------------------------------
-- 7. site_content 'personagem' (links editáveis no painel, opcional)
-- Só cria se a tabela site_content existir e a chave ainda não existir;
-- nunca sobrescreve o que já foi editado.
-- Formato: {"achievement_links": {"alpha": "https://aolwiki.vercel.app/entry/..."}}
-- ---------------------------------------------------------------------
do $$
begin
  if to_regclass('public.site_content') is not null then
    insert into public.site_content (key, data)
    values ('personagem', '{"achievement_links": {}}'::jsonb)
    on conflict (key) do nothing;
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- 8. Recarrega o cache de schema do PostgREST (REST enxerga as
-- tabelas/colunas novas na hora, sem esperar o cache vencer — sem
-- isto o REST pode responder PGRST205/42703 logo após o setup).
-- ---------------------------------------------------------------------
notify pgrst, 'reload schema';
