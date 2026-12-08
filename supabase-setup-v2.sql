-- AOL — Adventure of Liberty | supabase-setup-v2.sql (Eventos, Youtubers, Apoiadores)
-- COMO RODAR: abra o projeto aolonline no painel do Supabase, vá em
-- SQL Editor, cole este arquivo inteiro e clique em Run.
-- O que ele faz:
--   1. Cria as tabelas public.events (eventos do jogo, com votação),
--      public.event_votes (um voto por visitante por evento),
--      public.youtubers, public.youtuber_posts e public.supporters.
--   2. Liga o RLS: leitura pública em todas; escrita só para quem tem o
--      escopo da seção no painel admin (eventos, youtubers, apoiadores).
--      Votos: qualquer visitante pode inserir o próprio voto (1 por evento).
--   3. Cria os textos das páginas novas em site_content (eventos,
--      youtubers, apoiadores). Rodar de novo NÃO apaga edições do admin.
-- Não contém nenhuma senha nem chave.

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null default '',
  subtitle text not null default '',
  excerpt text not null default '',
  banner_image_url text,
  content jsonb not null default '{"blocks":[]}'::jsonb,
  status text not null default 'upcoming' check (status in ('active', 'upcoming', 'ended')),
  starts_at timestamptz,
  ends_at timestamptz,
  poll_question text not null default '',
  poll_options jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.event_votes (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  option_index int not null,
  voter_id text not null,
  created_at timestamptz not null default now(),
  unique (event_id, voter_id)
);

create table if not exists public.youtubers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null default '',
  channel_url text not null default '',
  banner_image_url text,
  avatar_image_url text,
  description text not null default '',
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.youtuber_posts (
  id uuid primary key default gen_random_uuid(),
  youtuber_id uuid not null references public.youtubers(id) on delete cascade,
  slug text not null,
  title text not null default '',
  excerpt text not null default '',
  cover_image_url text,
  video_url text,
  content jsonb not null default '{"blocks":[]}'::jsonb,
  status text not null default 'draft' check (status in ('published', 'draft')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (youtuber_id, slug)
);

create table if not exists public.supporters (
  id uuid primary key default gen_random_uuid(),
  name text not null default '',
  role text not null default '',
  img text,
  link text,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.events enable row level security;
alter table public.event_votes enable row level security;
alter table public.youtubers enable row level security;
alter table public.youtuber_posts enable row level security;
alter table public.supporters enable row level security;

do $$
begin
  -- events: leitura pública; escrita com escopo 'eventos'
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'events' and policyname = 'events public read') then
    create policy "events public read" on public.events for select using (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'events' and policyname = 'events scoped write') then
    create policy "events scoped write" on public.events for all using (public.aol_has_scope('eventos')) with check (public.aol_has_scope('eventos'));
  end if;
  -- event_votes: leitura pública (contagem); qualquer visitante insere 1 voto por evento
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'event_votes' and policyname = 'event_votes public read') then
    create policy "event_votes public read" on public.event_votes for select using (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'event_votes' and policyname = 'event_votes public insert') then
    create policy "event_votes public insert" on public.event_votes for insert with check (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'event_votes' and policyname = 'event_votes scoped write') then
    create policy "event_votes scoped write" on public.event_votes for all using (public.aol_has_scope('eventos')) with check (public.aol_has_scope('eventos'));
  end if;
  -- youtubers: leitura pública; escrita com escopo 'youtubers'
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'youtubers' and policyname = 'youtubers public read') then
    create policy "youtubers public read" on public.youtubers for select using (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'youtubers' and policyname = 'youtubers scoped write') then
    create policy "youtubers scoped write" on public.youtubers for all using (public.aol_has_scope('youtubers')) with check (public.aol_has_scope('youtubers'));
  end if;
  -- youtuber_posts: leitura pública; escrita com escopo 'youtubers'
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'youtuber_posts' and policyname = 'youtuber_posts public read') then
    create policy "youtuber_posts public read" on public.youtuber_posts for select using (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'youtuber_posts' and policyname = 'youtuber_posts scoped write') then
    create policy "youtuber_posts scoped write" on public.youtuber_posts for all using (public.aol_has_scope('youtubers')) with check (public.aol_has_scope('youtubers'));
  end if;
  -- supporters: leitura pública; escrita com escopo 'apoiadores'
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'supporters' and policyname = 'supporters public read') then
    create policy "supporters public read" on public.supporters for select using (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'supporters' and policyname = 'supporters scoped write') then
    create policy "supporters scoped write" on public.supporters for all using (public.aol_has_scope('apoiadores')) with check (public.aol_has_scope('apoiadores'));
  end if;
end $$;

-- Textos das páginas novas (não sobrescreve edições do admin)
insert into public.site_content (key, data) values ('eventos', $aol${"eyebrow":"Eventos do AOL","heading":"Eventos","intro":"Eventos especiais de Adventure of Liberty: participe, vote e acompanhe tudo o que está acontecendo no jogo.","empty_text":"Nenhum evento ativo no momento"}$aol$::jsonb) on conflict (key) do nothing;
insert into public.site_content (key, data) values ('youtubers', $aol${"eyebrow":"Comunidade","heading":"Youtubers","intro":"Os criadores que mostram o AOL para o mundo: conheça os canais, assista aos vídeos e acompanhe as novidades de cada um."}$aol$::jsonb) on conflict (key) do nothing;
insert into public.site_content (key, data) values ('apoiadores', $aol${"eyebrow":"Comunidade","heading":"Apoiadores oficiais do Jogo AOL","intro":"Quem acredita no AOL e ajuda o jogo a crescer: conheça os apoiadores oficiais de Adventure of Liberty.","banner_image_url":"assets/hero-cta.webp"}$aol$::jsonb) on conflict (key) do nothing;

-- Fim. Confira com: select table_name from information_schema.tables where table_schema='public' and table_name in ('events','event_votes','youtubers','youtuber_posts','supporters');
