-- Every image bucket the app uploads to refuses a file over 5 MB
-- (20260904084643_bound_image_bucket_uploads). The app re-saves anything
-- bigger as a JPEG before it uploads (MAX_UPLOAD_BYTES in
-- src/services/providerRegistrationService.ts), so the two numbers must
-- match: raise one and the other must follow. Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

DO $$
DECLARE
  v_bucket text;
BEGIN
  FOREACH v_bucket IN ARRAY ARRAY['avatars', 'portfolio', 'promotion-images', 'provider-backgrounds', 'provider-logos', 'service-images'] LOOP
    PERFORM tests.is(
      (SELECT file_size_limit::bigint FROM storage.buckets WHERE id = v_bucket),
      (5 * 1024 * 1024)::bigint,
      format('%s refuses files over 5 MB, the MAX_UPLOAD_BYTES the app saves under', v_bucket));
    PERFORM tests.ok(
      (SELECT allowed_mime_types @> ARRAY['image/jpeg', 'image/png'] FROM storage.buckets WHERE id = v_bucket),
      format('%s takes the JPEGs and PNGs the app uploads', v_bucket));
  END LOOP;
END $$;

ROLLBACK;
