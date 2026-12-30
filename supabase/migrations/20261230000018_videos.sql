-- Videos cortos que sube el equipo desde el panel (reels de la portada). Públicos, solo mp4, hasta 40 MB.
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types) values ('videos','videos',true,41943040,array['video/mp4']) on conflict do nothing;
    if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'equipo_sube_videos') then
      create policy equipo_sube_videos on storage.objects for insert to authenticated with check (bucket_id = 'videos' and (select public.es_equipo())); end if;
  end if; end $$;
