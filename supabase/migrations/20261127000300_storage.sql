-- Storage buckets and policies.
-- public-media: files intended for the public site (served via public URLs). Only the admin can write.
-- private-media: never public; the admin views files through short-lived signed URLs.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('public-media', 'public-media', true, 15728640,
   array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'application/pdf']),
  ('private-media', 'private-media', false, 15728640,
   array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admin manages media objects" on storage.objects;
create policy "admin manages media objects" on storage.objects
  for all to authenticated
  using (bucket_id in ('public-media', 'private-media') and (select public.is_admin()))
  with check (bucket_id in ('public-media', 'private-media') and (select public.is_admin()));

-- No anon SELECT policy on storage.objects: public files are served by the public bucket endpoint,
-- and listing bucket contents stays admin-only.
