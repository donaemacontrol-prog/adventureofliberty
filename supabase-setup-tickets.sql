-- AOL — Adventure of Liberty | supabase-setup-tickets.sql
-- COMO RODAR: abra o projeto aolonline no painel do Supabase, vá em
-- SQL Editor, cole este arquivo inteiro e clique em Run.
-- (NÃO rodado automaticamente: aplicar é passo manual, antes de publicar
-- a aba Tickets do Gerenciar Conta e a página /admin/tickets.)
--
-- O que ele faz:
--   1. Cria public.support_tickets (um ticket por protocolo) e
--      public.support_ticket_messages (a conversa usuário <-> equipe).
--   2. Cria public.support_ticket_codes (código de 6 números enviado por
--      e-mail para o jogador provar que o e-mail é dele e ver os tickets;
--      guardado só como hash, com validade e limite de tentativas).
--   3. Liga o RLS SEM nenhuma política para anon/authenticated e revoga
--      os grants públicos: ninguém lê/escreve direto pelo navegador.
--      Só as funções serverless (api/ticket.js e api/tickets.js), com a
--      SUPABASE_SERVICE_ROLE_KEY das variáveis da Vercel, acessam.
--      A autorização (dono do e-mail / escopo "suporte" do painel) é
--      conferida no servidor, nunca no navegador.
--   4. Classificação do ticket: 'aberto' (esperando a equipe),
--      'aguardando_resposta' (equipe respondeu, esperando o jogador) e
--      'resolvido' (fechado: ninguém posta até a equipe reabrir).
-- Rodar de novo é seguro: não apaga tickets nem mensagens.
-- Não contém nenhuma senha nem chave.
-- Pré-requisito já existente: bucket PRIVADO "tickets" do Storage
-- (mídias dos tickets, URLs assinadas emitidas pela função serverless).

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  protocol text not null unique,
  email text not null,
  name text not null default '',
  game_name text not null default '',
  type text not null default '',
  topic text not null default '',
  title text not null default '',
  fields jsonb not null default '{}'::jsonb,
  status text not null default 'aberto'
    check (status in ('aberto', 'aguardando_resposta', 'resolvido')),
  user_unread boolean not null default false,
  admin_unread boolean not null default true,
  last_message_at timestamptz not null default now(),
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.support_ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets (id) on delete cascade,
  author_kind text not null check (author_kind in ('user', 'admin', 'system')),
  author_name text not null default '',
  author_photo text not null default '',
  body text not null default '',
  media jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.support_ticket_codes (
  email_norm text primary key,
  code_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists support_tickets_email_idx
  on public.support_tickets (lower(email), last_message_at desc);
create index if not exists support_tickets_status_idx
  on public.support_tickets (status, last_message_at desc);
create index if not exists support_ticket_messages_ticket_idx
  on public.support_ticket_messages (ticket_id, created_at asc);

alter table public.support_tickets enable row level security;
alter table public.support_ticket_messages enable row level security;
alter table public.support_ticket_codes enable row level security;

-- Sem políticas de propósito: RLS ligado e nenhuma policy = anon e
-- authenticated não acessam nada. Só o service_role (serverless) passa.
revoke all on public.support_tickets from anon, authenticated;
revoke all on public.support_ticket_messages from anon, authenticated;
revoke all on public.support_ticket_codes from anon, authenticated;
grant all on public.support_tickets to service_role;
grant all on public.support_ticket_messages to service_role;
grant all on public.support_ticket_codes to service_role;
