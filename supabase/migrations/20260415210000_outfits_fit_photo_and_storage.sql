-- OOTD fit photo (single image) + storage bucket/policies (PRD v3.2)

alter table public.outfits
  add column if not exists fit_photo_url text;

-- Storage bucket for OOTD fit photos
insert into storage.buckets (id, name, public)
values ('ootd-photos', 'ootd-photos', true)
on conflict (id) do nothing;

-- Storage policies: users can only manage files under their user id prefix
drop policy if exists "ootd_photos_storage_select_own" on storage.objects;
create policy "ootd_photos_storage_select_own"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'ootd-photos'
  and name like (auth.uid()::text || '/%')
);

drop policy if exists "ootd_photos_storage_insert_own" on storage.objects;
create policy "ootd_photos_storage_insert_own"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'ootd-photos'
  and name like (auth.uid()::text || '/%')
);

drop policy if exists "ootd_photos_storage_update_own" on storage.objects;
create policy "ootd_photos_storage_update_own"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'ootd-photos'
  and name like (auth.uid()::text || '/%')
)
with check (
  bucket_id = 'ootd-photos'
  and name like (auth.uid()::text || '/%')
);

drop policy if exists "ootd_photos_storage_delete_own" on storage.objects;
create policy "ootd_photos_storage_delete_own"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'ootd-photos'
  and name like (auth.uid()::text || '/%')
);
