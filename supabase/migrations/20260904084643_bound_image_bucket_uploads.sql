-- GENERATED FROM THE LINKED CERVICED SUPABASE PROJECT.
-- Remote version: 20260904084643
-- Remote name: bound_image_bucket_uploads
-- Recovered 2026-12-07 from supabase_migrations.schema_migrations.statements: applied live
-- (via the MCP/CLI) but never saved to the repo. Do not edit; create a new migration for changes.
-- Client uploads are resized/re-encoded before they reach Storage. Keep a
-- server-side ceiling as a final guard against an optimisation failure or an
-- older app build uploading a multi-megabyte camera original.

update storage.buckets
set
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id in (
  'avatars',
  'portfolio',
  'promotion-images',
  'provider-backgrounds',
  'provider-logos',
  'service-images'
);
