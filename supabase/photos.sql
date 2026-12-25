-- Run after schema.sql. A private bucket for trip photos: only listed travelers can see, add or delete files,
-- and only inside their own trip's folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('trip-photos', 'trip-photos', false, 10485760, array['image/jpeg']) on conflict (id) do nothing;
create policy "trip members see photos" on storage.objects for select to authenticated using (bucket_id = 'trip-photos' and public.is_member((storage.foldername(name))[1]));
create policy "trip members add photos" on storage.objects for insert to authenticated with check (bucket_id = 'trip-photos' and public.is_member((storage.foldername(name))[1]));
create policy "trip members delete photos" on storage.objects for delete to authenticated using (bucket_id = 'trip-photos' and public.is_member((storage.foldername(name))[1]));
