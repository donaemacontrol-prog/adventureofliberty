-- AOL — Adventure of Liberty | supabase-setup-evento-votacao.sql
-- COMO RODAR: abra o projeto aolonline no painel do Supabase, vá em
-- SQL Editor, cole este arquivo inteiro e clique em Run.
-- (NÃO rodado automaticamente: aplicar é passo manual. Sem ele, a
-- página do evento mostra as opções salvas no painel, mas votar
-- responde erro claro pedindo este setup — nenhum voto é inventado.)
--
-- O que ele faz (idempotente — rodar de novo não apaga nada):
--   1. events.poll_enabled: o admin escolhe se o evento terá votação.
--      Evento que já tinha pergunta+opções nasce ligado; o Concurso
--      AOL atual (slug 'concurso-aol', se existir) é ligado aqui.
--   2. public.event_poll_options: opções da votação com mídia
--      (imagem/vídeo/gif), migradas das poll_options (JSONB) que já
--      existirem no evento — nenhum participante é inventado; sem
--      opções reais, a votação fica ligada aguardando o admin
--      adicionar as opções na aba Eventos do painel.
--   3. public.event_votes expandida: option_id + usuário da conta
--      (user_key = login em minúsculas), unique (event_id, user_key)
--      = 1 voto por conta; votar em outra opção MOVE o voto
--      (upsert na função event_vote_cast, transação no servidor).
--   4. RLS: opções com leitura pública e escrita escopo 'eventos';
--      votos SEM leitura/inserção pública (a contagem e o voto passam
--      por api/votacao.js com service_role) — acaba o voto anônimo
--      por voter_id do navegador. Votos antigos anônimos ficam
--      guardados (user_key nulo) e não entram na contagem nova.
-- Não contém nenhuma senha nem chave.

-- ---------------------------------------------------------------------
-- 1. events.poll_enabled
-- ---------------------------------------------------------------------
alter table public.events
  add column if not exists poll_enabled boolean;
-- Setup antigo pode não ter nem pergunta/opções (42703 no REST):
alter table public.events
  add column if not exists poll_question text;
alter table public.events
  add column if not exists poll_options jsonb not null default '[]'::jsonb;

-- Quem já tinha votação montada (pergunta + opções) continua ligado.
update public.events
set poll_enabled = (
  coalesce(btrim(poll_question), '') <> ''
  and jsonb_typeof(poll_options) = 'array'
  and jsonb_array_length(poll_options) > 0
)
where poll_enabled is null;

-- Concurso AOL atual: votação válida/ligada (só se o evento existir;
-- as opções são as que já estiverem cadastradas nele — ver item 2).
update public.events
set poll_enabled = true
where slug = 'concurso-aol';

alter table public.events
  alter column poll_enabled set default false;
update public.events set poll_enabled = false where poll_enabled is null;
alter table public.events
  alter column poll_enabled set not null;

-- ---------------------------------------------------------------------
-- 2. Opções da votação (com mídia)
-- ---------------------------------------------------------------------
create table if not exists public.event_poll_options (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 160),
  -- Mídia da opção: imagem, gif ou vídeo (URL pública do upload do
  -- painel — Storage/Blob — ou link direto). Vazio = card só texto.
  media_url text,
  media_type text check (media_type is null or media_type in ('image', 'video', 'gif')),
  description text,
  author text,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists event_poll_options_event_idx
  on public.event_poll_options (event_id, sort, created_at);

-- Migração das opções que já existem em events.poll_options (JSONB:
-- [{label, media_url?}] ou ["texto"]): só para evento que ainda não
-- tem nenhuma linha na tabela nova. Participante/mídia só entra se já
-- estiver cadastrado no evento — nada é inventado aqui.
insert into public.event_poll_options (event_id, label, media_url, media_type, sort)
select
  e.id,
  btrim(coalesce(o.value ->> 'label', o.value #>> '{}', '')),
  nullif(btrim(coalesce(
    o.value ->> 'media_url', o.value ->> 'image_url', o.value ->> 'video_url',
    o.value ->> 'media', o.value ->> 'image', o.value ->> 'video', '')), ''),
  case
    when coalesce(o.value ->> 'media_url', o.value ->> 'video_url', o.value ->> 'media', o.value ->> 'video', '')
         ~* '\.(mp4|webm|mov|mkv)(\?|#|$)' then 'video'
    when coalesce(o.value ->> 'media_url', o.value ->> 'image_url', o.value ->> 'media', o.value ->> 'image', '')
         ~* '\.gif(\?|#|$)' then 'gif'
    when coalesce(o.value ->> 'media_url', o.value ->> 'image_url', o.value ->> 'media', o.value ->> 'image', '') <> ''
         then 'image'
    else null
  end,
  (o.ordinality - 1)::int
from public.events e
cross join lateral jsonb_array_elements(
  case when jsonb_typeof(e.poll_options) = 'array' then e.poll_options else '[]'::jsonb end
) with ordinality as o(value, ordinality)
where btrim(coalesce(o.value ->> 'label', o.value #>> '{}', '')) <> ''
  and not exists (
    select 1 from public.event_poll_options x where x.event_id = e.id
  );

-- ---------------------------------------------------------------------
-- 3. event_votes expandida: 1 voto por conta, voto pode mudar
-- ---------------------------------------------------------------------
alter table public.event_votes
  add column if not exists option_id uuid references public.event_poll_options(id) on delete cascade;
alter table public.event_votes
  add column if not exists user_key text;
alter table public.event_votes
  add column if not exists user_login text;
alter table public.event_votes
  add column if not exists user_name text;
alter table public.event_votes
  add column if not exists updated_at timestamptz not null default now();

-- Colunas do voto anônimo antigo deixam de ser obrigatórias (os votos
-- novos são por conta/option_id; os antigos ficam como histórico).
alter table public.event_votes alter column option_index drop not null;
alter table public.event_votes alter column voter_id drop not null;

-- Anti-duplo no servidor: 1 linha por (evento, conta).
create unique index if not exists event_votes_evento_usuario_uidx
  on public.event_votes (event_id, user_key)
  where user_key is not null;
create index if not exists event_votes_option_idx
  on public.event_votes (event_id, option_id);

-- ---------------------------------------------------------------------
-- 4. Funções (só service_role executa — chamadas por api/votacao.js)
-- ---------------------------------------------------------------------
-- Votar/mover voto numa transação: valida votação ligada, evento no
-- prazo e opção do evento; upsert move o voto anterior da conta.
create or replace function public.event_vote_cast(
  p_event_id uuid,
  p_option_id uuid,
  p_user_key text,
  p_user_login text default null,
  p_user_name text default null
)
returns table (option_id uuid, moved boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event public.events%rowtype;
  v_sort int;
  v_previous uuid;
begin
  if p_user_key is null or btrim(p_user_key) = '' then
    raise exception 'auth_required' using errcode = '28000';
  end if;
  select * into v_event from public.events where id = p_event_id;
  if not found then
    raise exception 'event_not_found' using errcode = 'P0002';
  end if;
  if not v_event.poll_enabled then
    raise exception 'poll_disabled' using errcode = 'P0001';
  end if;
  if v_event.status = 'ended'
     or (v_event.ends_at is not null and v_event.ends_at < now()) then
    raise exception 'event_ended' using errcode = 'P0001';
  end if;
  if v_event.starts_at is not null and v_event.starts_at > now() then
    raise exception 'event_upcoming' using errcode = 'P0001';
  end if;
  select o.sort into v_sort
  from public.event_poll_options o
  where o.id = p_option_id and o.event_id = p_event_id;
  if not found then
    raise exception 'option_not_found' using errcode = 'P0002';
  end if;

  select v.option_id into v_previous
  from public.event_votes v
  where v.event_id = p_event_id and v.user_key = lower(btrim(p_user_key));

  insert into public.event_votes
    (event_id, option_id, option_index, user_key, user_login, user_name, updated_at)
  values
    (p_event_id, p_option_id, v_sort, lower(btrim(p_user_key)),
     nullif(btrim(coalesce(p_user_login, '')), ''),
     nullif(btrim(coalesce(p_user_name, '')), ''), now())
  on conflict (event_id, user_key) where user_key is not null
  do update set
    option_id = excluded.option_id,
    option_index = excluded.option_index,
    user_login = excluded.user_login,
    user_name = excluded.user_name,
    updated_at = now();

  return query select p_option_id, (v_previous is not null and v_previous <> p_option_id);
end;
$$;

-- Contagem por opção (só votos de conta, option_id preenchido).
create or replace function public.event_vote_counts(p_event_id uuid)
returns table (option_id uuid, votes bigint)
language sql
security definer
set search_path = public
as $$
  select o.id, count(v.id)
  from public.event_poll_options o
  left join public.event_votes v
    on v.option_id = o.id and v.user_key is not null
  where o.event_id = p_event_id
  group by o.id;
$$;

revoke all on function public.event_vote_cast(uuid, uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.event_vote_counts(uuid) from public, anon, authenticated;
grant execute on function public.event_vote_cast(uuid, uuid, text, text, text) to service_role;
grant execute on function public.event_vote_counts(uuid) to service_role;

-- ---------------------------------------------------------------------
-- 5. updated_at automático nas opções
-- ---------------------------------------------------------------------
create or replace function public.event_poll_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists event_poll_options_updated_at on public.event_poll_options;
create trigger event_poll_options_updated_at
  before update on public.event_poll_options
  for each row execute function public.event_poll_set_updated_at();

-- ---------------------------------------------------------------------
-- 6. RLS + grants
-- Opções: leitura pública; escrita só escopo 'eventos' do painel.
-- Votos: nenhuma leitura/inserção pública (contagem e voto só via
-- api/votacao.js com service_role); escopo 'eventos' pode gerenciar.
-- ---------------------------------------------------------------------
alter table public.event_poll_options enable row level security;
alter table public.event_votes enable row level security;

drop policy if exists "event_poll_options public read" on public.event_poll_options;
create policy "event_poll_options public read"
  on public.event_poll_options for select
  to anon, authenticated
  using (true);

drop policy if exists "event_votes public read" on public.event_votes;
drop policy if exists "event_votes public insert" on public.event_votes;

do $$
begin
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'aol_has_scope'
  ) then
    execute 'drop policy if exists "event_poll_options scoped write" on public.event_poll_options';
    execute 'create policy "event_poll_options scoped write" on public.event_poll_options
             for all to authenticated
             using (public.aol_has_scope(''eventos''))
             with check (public.aol_has_scope(''eventos''))';
    execute 'drop policy if exists "event_votes scoped write" on public.event_votes';
    execute 'create policy "event_votes scoped write" on public.event_votes
             for all to authenticated
             using (public.aol_has_scope(''eventos''))
             with check (public.aol_has_scope(''eventos''))';
  end if;
end;
$$;

revoke all on public.event_poll_options from anon, authenticated;
revoke all on public.event_votes from anon, authenticated;
grant select on public.event_poll_options to anon, authenticated;
-- DML para authenticated só produz efeito com a política de escopo.
grant insert, update, delete on public.event_poll_options to authenticated;
grant select, insert, update, delete on public.event_votes to authenticated;
grant all on public.event_poll_options to service_role;
grant all on public.event_votes to service_role;

-- Fim. Confira com:
-- select slug, poll_enabled from public.events;
-- select event_id, label, media_url, sort from public.event_poll_options order by event_id, sort;

-- Recarrega o cache de schema do PostgREST (REST enxerga tabelas/
-- colunas novas na hora, sem PGRST205/42703 logo após o setup).
notify pgrst, 'reload schema';
