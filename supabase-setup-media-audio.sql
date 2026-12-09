-- AOL — liberar o tipo "audio" no registro de mídia (site_media).
-- O painel agora aceita enviar e registrar áudios (.mp3/.wav/.ogg) além de
-- imagem, vídeo e gif. Rode no Supabase SQL Editor do projeto aolonline.
alter table public.site_media drop constraint if exists site_media_kind_check;
alter table public.site_media add constraint site_media_kind_check
  check (kind = any (array['image'::text, 'video'::text, 'gif'::text, 'audio'::text, 'logo'::text, 'background'::text, 'gallery'::text]));
