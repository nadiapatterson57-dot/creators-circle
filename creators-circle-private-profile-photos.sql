-- Run once in the existing Creators Circle Supabase project.
begin;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cc-member-avatars', 'cc-member-avatars', false, 2097152, array['image/webp']::text[])
on conflict (id) do update
set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/webp']::text[];

-- Prevent any preexisting broad client policy from granting direct access to this bucket.
-- The verified server route uses the service role; it never exposes that key to clients.
drop policy if exists cc_private_member_avatar_guard on storage.objects;
create policy cc_private_member_avatar_guard on storage.objects
as restrictive for all to anon, authenticated
using (bucket_id <> 'cc-member-avatars')
with check (bucket_id <> 'cc-member-avatars');
commit;
