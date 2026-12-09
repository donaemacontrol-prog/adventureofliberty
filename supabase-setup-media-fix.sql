-- AOL — correção do registro de mídia (site_media)
-- Rodar no SQL Editor do projeto aolonline (Supabase).
-- A constraint antiga só aceitava 'image', 'logo', 'background' e 'gallery':
-- uploads de GIF (e de vídeo) falhavam no INSERT e o painel anunciava o
-- registro sem ele ter acontecido. A nova lista mantém os tipos antigos e
-- inclui 'video' e 'gif', que são os tipos que o painel usa.
-- (A limpeza dos arquivos de teste é feita pela interface do Storage, pois
-- o Supabase bloqueia DELETE direto na tabela storage.objects.)

alter table public.site_media drop constraint if exists site_media_kind_check;
alter table public.site_media add constraint site_media_kind_check
  check (kind in ('image', 'video', 'gif', 'logo', 'background', 'gallery'));
