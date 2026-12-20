-- Every provider the planner matches against, switched-off and claimed ones
-- included, so it never re-adds a listing that was taken down.
SELECT id, slug, display_name AS name, instagram, website, external_booking_url, location_text,
       business_type, hair_types_catered, logo_url, source, source_site, is_active, is_claimed
FROM public.providers
ORDER BY id;
