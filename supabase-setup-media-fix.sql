-- AOL — correção do registro de mídia (site_media) + limpeza dos testes
-- Rodar no SQL Editor do projeto aolonline (Supabase).
-- 1. O check constraint site_media_kind_check só aceitava 'image' e 'video':
--    uploads de GIF falhavam no INSERT e o painel anunciava o registro sem
--    ele ter acontecido. Agora 'gif' também é aceito.
-- 2. Remove os 3 arquivos de teste enviados durante a verificação do upload.

alter table public.site_media drop constraint if exists site_media_kind_check;
alter table public.site_media add constraint site_media_kind_check
  check (kind in ('image', 'video', 'gif'));

delete from storage.objects
  where bucket_id = 'site-media' and name like '%test-upload-oz%';
