-- Product image storage: public to view, staff only to change.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Public URLs work without a select policy; this one lets staff list files.
create policy "product images: staff list" on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and (select private.is_staff()));
create policy "product images: staff upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (select private.is_staff()));
create policy "product images: staff update" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and (select private.is_staff()))
  with check (bucket_id = 'product-images' and (select private.is_staff()));
create policy "product images: staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select private.is_staff()));
