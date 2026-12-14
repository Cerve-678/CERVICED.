-- ============================================================
-- CERVICED: import round 8 of the beauty-providers sheet as claimable listings
-- APPLIED to the live database on 2026-12-14. Kept as the record of what
-- was imported; re-running it changes nothing.
-- Built 2026-12-14 from ~/Downloads/beauty-providers 4.xlsx (3531 rows),
-- matched against the live providers table (slug, Instagram, booking link,
-- Acuity schedule id, *.as.me host), so only what the app doesn't already
-- have goes in. Follows the booking-link-only rule of 2026-12-08 (#1103):
-- every link is the provider's own booking-system page (Acuity, book.app,
-- Square), and each one was opened on 2026-12-14 and loads.
--
-- 1. 5 listings switched off on 2026-12-08 only because they had no booking
--    link (directory_listings_booking_link_only.sql) get the booking link the
--    sheet now has for them, and are switched back on.
-- 2. 9 new listings: HAIR 4, LASHES 2, MUA 1, BROWS 1, AESTHETICS 1.
-- 3. 3 more the product owner sent the same day, whose own websites take
--    bookings: The Loc Pod, DBP Hair, Beauty by Rayz.
--
-- Left out, as in earlier rounds: massage, spa, waxing, teeth whitening and
-- general "beauty" rows (incl. Dimple Amani Selfridges Birmingham); providers
-- outside the UK and Ireland (Stylez By Jordy, Toronto; Beats By Han, Maryland);
-- NaileddbyDanni, which matches a listing switched off for another reason.
-- The sheet's new Slot Release column is not imported.
--
-- Takedown: is_active = false. Undo section 1 with is_active = false on the
-- ids below. Idempotent: sections 2 and 3 skip any slug, Instagram handle or
-- website already present, active or not.
-- ============================================================
BEGIN;

-- 1. switch back on, with the sheet's booking link
UPDATE public.providers p
SET website = v.link, external_booking_url = v.link, booking_mode = 'external',
    location_text = COALESCE(p.location_text, v.loc), is_active = TRUE
FROM (VALUES
('070b0247-ad27-4b7e-9410-828d196916a4'::uuid,'https://touchbytem.as.me/schedule/59d940dd','Tottenham Hale, London (N17)'),
('2c6aabe2-0858-4f0d-900f-a27732e07765'::uuid,'https://ellisetresses.as.me/schedule/90447f29','Clapton, Hackney, London'),
('2b35d03d-dc6a-4feb-a5cf-3c22f9a3c3d8'::uuid,'https://thelashssurgeon.as.me/schedule/95f34fb8','Ilford'),
('61fd27b2-47b9-44d3-94e9-70913c610943'::uuid,'https://scalpish.as.me/schedule/58531ed3','London'),
('bc3e8e70-535d-4871-aa8f-92645fa8f166'::uuid,'https://minkdhubbooking.as.me/schedule/9bf95c9b','Ilford, East London')
) AS v(id, link, loc)
WHERE p.id = v.id AND p.is_claimed = FALSE AND p.is_active = FALSE;

-- 2. new listings
INSERT INTO public.providers
  (slug, display_name, service_category, service_categories, custom_service_type, location_text, business_type,
   instagram, website, external_booking_url, booking_mode, source_url, source, source_site,
   is_active, is_claimed, scraped_at, scraped_fields)
SELECT v.slug, v.display_name, v.service_category, v.service_categories, v.custom_service_type, v.location_text, v.business_type,
       v.instagram, v.website, v.external_booking_url, 'external', v.source_url, 'scraped', 'beautyproviderssheet',
       TRUE, FALSE, NOW(), v.scraped_fields
FROM (VALUES
('kinkytresses-hair','Kinkytresses','HAIR',ARRAY['HAIR','MUA'],'Hair, Wigs & Makeup: frontal/closure wig installs, wig install + construction, reinstalls, frontal/sleek ponytails, sew-ins, soft glam makeup','Southend-on-Sea',NULL,'kinkytresses_','https://kinkytresses.as.me/schedule/7eaf0ab9','https://kinkytresses.as.me/schedule/7eaf0ab9','https://kinkytresses.as.me/schedule/7eaf0ab9',ARRAY['display_name','service_category','location_text','instagram','website']),
('sylvilash-lashes','SylviLASH','LASHES',ARRAY['LASHES','BROWS','AESTHETICS'],'Lashes, Brows & Aesthetics: lash extensions (classics, hybrids, Russians, mega Russians, angel/wet look), lash lifts incl. Korean lash lift, infills, brow wax & tint, hybrid brow tint, brow lamination, REVOLAX filler, lip dissolve','Cefn Mawr, Wrexham, Wales','salon','sylvilash_','https://sylvilash.book.app/book-now','https://sylvilash.book.app/book-now','https://sylvilash.book.app/book-now',ARRAY['display_name','service_category','location_text','business_type','instagram','website']),
('itsmbeauty-mua','ITSMBEAUTY','MUA',ARRAY['MUA'],'Makeup: soft glam, full glam, occasion glam, bridal trial','Moss Side, Manchester',NULL,'itsmbeauty__','https://itsmbeauty.as.me/schedule/a0efab16','https://itsmbeauty.as.me/schedule/a0efab16','https://itsmbeauty.as.me/schedule/a0efab16',ARRAY['display_name','service_category','location_text','instagram','website']),
('tz-beauty-bar-brows','TZ Beauty Bar','BROWS',ARRAY['BROWS'],'Brows: brow lamination, brow wax & tint, hybrid (henna) tint','Rochester, Kent',NULL,'tzbeautybar','https://tzbeautybar.as.me/schedule/a515db41','https://tzbeautybar.as.me/schedule/a515db41','https://tzbeautybar.as.me/schedule/a515db41',ARRAY['display_name','service_category','location_text','instagram','website']),
('ma-hair-hair','MA.Hair','HAIR',ARRAY['HAIR'],'Hair & Wigs: wig installs, re-installs, wig + install deals, wig colouring, cornrows, revamp, frontal reconstruction, customisation, styling','Good Girls Beauty, 3 Northampton St, Leicester',NULL,NULL,'https://mahairuk.square.site','https://mahairuk.square.site','https://mahairuk.square.site',ARRAY['display_name','service_category','location_text','website']),
('cno-hair-hair','CNO Hair','HAIR',ARRAY['HAIR'],'Hair: leave-out sew-ins, closure sew-ins, versatile/flip-over sew-ins, half wig installation, curling, bundle colouring','Unit 28, Containerville, 1 Emma Street, London',NULL,'cnohair','https://cnohair.as.me/schedule/92dcb819','https://cnohair.as.me/schedule/92dcb819','https://cnohair.as.me/schedule/92dcb819',ARRAY['display_name','service_category','location_text','instagram','website']),
('the-lace-lab-hair','The Lace Lab','HAIR',ARRAY['HAIR'],'Hair & Wigs: wig installs (same-day, pre-made, custom-made), reinstalls, frontal replacement, colouring, frontal/natural ponytails, quickweave, wig construction/customisation','Wembley, NW London',NULL,'thelacelabldn','https://thelacelabldn.as.me/schedule/6756b9de','https://thelacelabldn.as.me/schedule/6756b9de','https://thelacelabldn.as.me/schedule/6756b9de',ARRAY['display_name','service_category','location_text','instagram','website']),
('aesthetics-by-anora-aesthetics','Aesthetics by Anora','AESTHETICS',ARRAY['AESTHETICS'],'Aesthetics: anti-wrinkle injections, dermal fillers (lips, cheeks, chin, jawline, tear trough, nose, hip dips), facial balancing, combo packages','South Wimbledon, London',NULL,'aestheticsbyanora','https://aestheticsbyanora.as.me/schedule/71ebede5','https://aestheticsbyanora.as.me/schedule/71ebede5','https://aestheticsbyanora.as.me/schedule/71ebede5',ARRAY['display_name','service_category','location_text','instagram','website']),
('ashthetics-uk-lashes','Ashthetics UK','LASHES',ARRAY['LASHES'],'Lashes: classic, hybrid, volume and signature sets, infills, bottom lashes, lash removal, Korean lash lifts','Central Liverpool (L3)','studio','ashthetics.uk','https://ashtheticsuk.as.me/schedule/608f032b','https://ashtheticsuk.as.me/schedule/608f032b','https://ashtheticsuk.as.me/schedule/608f032b',ARRAY['display_name','service_category','location_text','business_type','instagram','website'])
) AS v(slug, display_name, service_category, service_categories, custom_service_type, location_text, business_type,
          instagram, website, external_booking_url, source_url, scraped_fields)
WHERE NOT EXISTS (
  SELECT 1 FROM public.providers p
  WHERE p.slug = v.slug
     OR (v.instagram IS NOT NULL AND lower(p.instagram) = lower(v.instagram))
     OR (v.website IS NOT NULL AND rtrim(lower(p.website), '/') = rtrim(lower(v.website), '/'))
);


-- 3. Sent by the product owner on 2026-12-14: three providers whose own
--    websites take bookings (checked that day), so they count as bookable:
--    The Loc Pod (LatePoint booking on thelocpod.com), DBP Hair (Acuity page
--    embedded on dbphair.com; the Acuity page itself is used) and Beauty by
--    Rayz (BookEasy deposit booking on beautybyrayz.com; not in the sheet yet).
INSERT INTO public.providers
  (slug, display_name, service_category, service_categories, custom_service_type, location_text, business_type,
   instagram, website, external_booking_url, booking_mode, source_url, source, source_site,
   is_active, is_claimed, scraped_at, scraped_fields)
SELECT v.slug, v.display_name, v.service_category, v.service_categories, v.custom_service_type, v.location_text, v.business_type,
       v.instagram, v.website, v.external_booking_url, 'external', v.source_url, 'scraped', 'beautyproviderssheet',
       TRUE, FALSE, NOW(), v.scraped_fields
FROM (VALUES
('the-loc-pod-hair','The Loc Pod','HAIR',ARRAY['HAIR'],'Locs: starter locs, instant locs, retwists, interlocking, crochet retwist, loc extensions/re-attachment, loc removal, ACV rinse, sister locs/microlocs','Unit E201, Tradestars, 415 Wick Lane, Bow, London','studio','theloc_pod','https://thelocpod.com/','https://thelocpod.com/','https://thelocpod.com/',ARRAY['display_name','service_category','location_text','business_type','instagram','website']),
('dbp-hair-hair','DBP Hair','HAIR',ARRAY['HAIR'],'Hair & Wigs: custom-made closure & frontal wig units, pre-made full lace wigs, closure/frontal replacement, reglue, revamp','Ilford',NULL,'dbphair','https://dbphair.as.me/schedule/41650ce4','https://dbphair.as.me/schedule/41650ce4','https://www.dbphair.com/dbp-hair-contact',ARRAY['display_name','service_category','location_text','instagram','website']),
('beauty-by-rayz-lashes','Beauty by Rayz','LASHES',ARRAY['LASHES','AESTHETICS'],'Lashes & Aesthetics: lash sets (Signature Rayz, Diana, Saph, Elle, Lebanese), Korean lash lift, bottom lashes, infills, lip filler, lash + lip combos','Isleworth, West London (TW7)',NULL,'beautybyrayz','https://beautybyrayz.com/pages/book-with-us','https://beautybyrayz.com/pages/book-with-us','https://beautybyrayz.com/pages/book-with-us',ARRAY['display_name','service_category','location_text','instagram','website'])
) AS v(slug, display_name, service_category, service_categories, custom_service_type, location_text, business_type,
          instagram, website, external_booking_url, source_url, scraped_fields)
WHERE NOT EXISTS (
  SELECT 1 FROM public.providers p
  WHERE p.slug = v.slug
     OR (v.instagram IS NOT NULL AND lower(p.instagram) = lower(v.instagram))
     OR (v.website IS NOT NULL AND rtrim(lower(p.website), '/') = rtrim(lower(v.website), '/'))
);

COMMIT;
