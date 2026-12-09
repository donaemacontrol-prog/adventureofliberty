-- AOL — Storage para uploads do painel admin (imagens, vídeos e gifs)
-- Rodar no SQL Editor do projeto aolonline (Supabase), como os setups anteriores.
-- Cria o bucket público "site-media" e as políticas: leitura pública para o
-- site mostrar as mídias sem login; escrita/exclusão só para quem está
-- logado (admin e moderadores do painel, via JWT do Supabase Auth).

insert into storage.buckets (id, name, public, file_size_limit)
values ('site-media', 'site-media', true, 104857600)
on conflict (id) do update set public = true, file_size_limit = 104857600;

drop policy if exists "site-media leitura publica" on storage.objects;
create policy "site-media leitura publica" on storage.objects
  for select using (bucket_id = 'site-media');

drop policy if exists "site-media escrita autenticada" on storage.objects;
create policy "site-media escrita autenticada" on storage.objects
  for insert with check (bucket_id = 'site-media' and auth.uid() is not null);

drop policy if exists "site-media atualizacao autenticada" on storage.objects;
create policy "site-media atualizacao autenticada" on storage.objects
  for update using (bucket_id = 'site-media' and auth.uid() is not null)
  with check (bucket_id = 'site-media' and auth.uid() is not null);

drop policy if exists "site-media exclusao autenticada" on storage.objects;
create policy "site-media exclusao autenticada" on storage.objects
  for delete using (bucket_id = 'site-media' and auth.uid() is not null);
