-- Record of the listings added or filled from the owner's links on the evening of 22 December 2026.
-- Already APPLIED on live, one transaction each, each after a forced-rollback trial. Kept here as a record;
-- every statement is guarded, so running it again changes nothing.
--  1. The Sleek Lounge (Brixton SW9, hours, menu), Glo Lounge London (SW11, hours, slot rule),
--     makeupbycryztalamor (back on, own link), Decardi Beauty (Croydon CR0), dollysglamhaus (back on, SE15, 15th 19:00)
--  2. Oceanes Hair: "London / Abidjan" -> South Wimbledon SW19, from its booking page
--  3. By Son Tan: Peckham SE15, from the contact picture on its booking page (district only)
--  4. La Jefa Lounge: new, 12 hair services; its page gives no area, so it has no place or map point
-- Listed after: 2,194.

-- ===== round27x =====
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '90s';

-- The Sleek Lounge: "South West, Brixton", 5 minutes from Brixton station; hours from the pictures on their booking page
UPDATE public.providers SET location_text='Brixton, South London', latitude=51.469354, longitude=-0.113889 WHERE id='dd2cc377-0b46-5c20-870d-aac0fac8941f' AND is_claimed=false AND source='scraped' AND location_text IS NULL AND latitude IS NULL;
INSERT INTO public.listing_details (provider_id, opening_hours, slot_release, hair_types, postcode_district)
SELECT p.id, ARRAY['Mon–Sat 11am–5pm','Sun 9am–1pm (two Sundays a month)'], NULL, NULL, 'SW9' FROM public.providers p WHERE p.id='dd2cc377-0b46-5c20-870d-aac0fac8941f' AND p.is_claimed=false AND p.is_active ON CONFLICT (provider_id) DO NOTHING;

-- Glo Lounge London: 170 Battersea Park Road (SW11), "MON-SAT 10-17:30", "schedule up to 6 weeks in advance", from the picture on their booking page
INSERT INTO public.listing_details (provider_id, opening_hours, slot_release, hair_types, postcode_district)
SELECT p.id, ARRAY['Mon–Sat 10am–5:30pm','Sun closed'], 'Rolling, 6 weeks ahead', NULL, 'SW11' FROM public.providers p WHERE p.id='f5370c58-11ca-52d6-8b2e-b89735976775' AND p.is_claimed=false AND p.is_active ON CONFLICT (provider_id) DO NOTHING;

-- makeupbycryztalamor: back on (off since 8 Dec only for having no booking link), with their Acuity page; not the 1-1 makeup class
UPDATE public.providers SET website='https://app.acuityscheduling.com/schedule/fd0e5177', external_booking_url='https://app.acuityscheduling.com/schedule/fd0e5177', booking_mode='external', is_active=TRUE WHERE id='af211509-7a68-4d55-8380-8b70f02228aa' AND is_claimed=false AND source='scraped' AND is_active=FALSE;
INSERT INTO public.listing_menus (provider_id, source_system, source_url, read_at, about, opening_hours, add_ons, currency, service_count, price_min, price_max)
SELECT m.* FROM jsonb_to_recordset('[{"provider_id": "af211509-7a68-4d55-8380-8b70f02228aa", "source_system": "acuity", "source_url": "https://app.acuityscheduling.com/schedule/fd0e5177", "read_at": "2026-12-22T19:04:20Z", "about": null, "opening_hours": [], "add_ons": [], "currency": "GBP", "service_count": 2, "price_min": 95.0, "price_max": 145.0}]'::jsonb) AS m(provider_id uuid, source_system text, source_url text, read_at timestamptz, about text, opening_hours text[], add_ons jsonb, currency text, service_count int, price_min numeric, price_max numeric)
JOIN public.providers p ON p.id=m.provider_id AND p.is_claimed=false AND p.is_active ON CONFLICT (provider_id) DO NOTHING;
INSERT INTO public.listing_services (provider_id, position, section, name, description, price, price_from, price_text, deposit, duration_min)
SELECT s.* FROM jsonb_to_recordset('[{"provider_id": "af211509-7a68-4d55-8380-8b70f02228aa", "position": 0, "section": null, "name": "Soft Glam", "description": "consists of soft eyeshadow and mink lashes", "price": 95.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 95}, {"provider_id": "af211509-7a68-4d55-8380-8b70f02228aa", "position": 1, "section": null, "name": "Full Glam", "description": "A detailed eyeshadow of your choice with mink lashes, eyeliner and creative looks", "price": 145.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 120}]'::jsonb) AS s(provider_id uuid, position int, section text, name text, description text, price numeric, price_from boolean, price_text text, deposit numeric, duration_min int)
WHERE EXISTS (SELECT 1 FROM public.listing_menus lm WHERE lm.provider_id=s.provider_id) ON CONFLICT (provider_id, position) DO NOTHING;

-- Decardi Beauty: "Decardi Beauty, Croydon, CR0", Waddon station 5 minutes' walk (the app had "London")
UPDATE public.providers SET location_text='Croydon, South London', latitude=51.373258, longitude=-0.077971 WHERE id='dd0fc48a-51d6-5ae3-ba71-ea899ca093e9' AND is_claimed=false AND source='scraped' AND location_text='London' AND latitude IS NULL;
INSERT INTO public.listing_details (provider_id, opening_hours, slot_release, hair_types, postcode_district)
SELECT p.id, ARRAY[]::text[], NULL, NULL, 'CR0' FROM public.providers p WHERE p.id='dd0fc48a-51d6-5ae3-ba71-ea899ca093e9' AND p.is_claimed=false AND p.is_active ON CONFLICT (provider_id) DO NOTHING;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.providers p JOIN public.listing_details d ON d.provider_id=p.id WHERE p.id='dd2cc377-0b46-5c20-870d-aac0fac8941f' AND p.is_active AND p.location_text='Brixton, South London' AND p.latitude IS NOT NULL AND d.postcode_district='SW9')
  OR NOT EXISTS (SELECT 1 FROM public.listing_details WHERE provider_id='f5370c58-11ca-52d6-8b2e-b89735976775' AND postcode_district='SW11' AND slot_release='Rolling, 6 weeks ahead')
  OR NOT EXISTS (SELECT 1 FROM public.providers WHERE id='af211509-7a68-4d55-8380-8b70f02228aa' AND is_active AND external_booking_url='https://app.acuityscheduling.com/schedule/fd0e5177')
  OR (SELECT count(*) FROM public.listing_services WHERE provider_id='af211509-7a68-4d55-8380-8b70f02228aa')<>2
  OR NOT EXISTS (SELECT 1 FROM public.providers p JOIN public.listing_details d ON d.provider_id=p.id WHERE p.id='dd0fc48a-51d6-5ae3-ba71-ea899ca093e9' AND p.location_text='Croydon, South London' AND p.latitude IS NOT NULL AND d.postcode_district='CR0')
  THEN RAISE EXCEPTION 'GUARD'; END IF;
END $$;

-- dollysglamhaus: back on (off since 8 Dec, its only link was a Linktree), with their Acuity page; Peckham SE15,
-- hours and "slots are released on the 15th of each month at 7pm" from the pictures on it; not the 1-1 makeup lesson
UPDATE public.providers SET website='https://app.acuityscheduling.com/schedule/58c835cd', external_booking_url='https://app.acuityscheduling.com/schedule/58c835cd', booking_mode='external', is_active=TRUE WHERE id='339f7627-5f92-4333-aa67-2f792fbe0b54' AND is_claimed=false AND source='scraped' AND is_active=FALSE;
INSERT INTO public.listing_menus (provider_id, source_system, source_url, read_at, about, opening_hours, add_ons, currency, service_count, price_min, price_max)
SELECT m.* FROM jsonb_to_recordset('[{"provider_id": "339f7627-5f92-4333-aa67-2f792fbe0b54", "source_system": "acuity", "source_url": "https://app.acuityscheduling.com/schedule/58c835cd", "read_at": "2026-12-22T19:05:17Z", "about": null, "opening_hours": [], "add_ons": [{"name": "6-6:30am appointment", "price": 35.0, "duration_min": null}, {"name": "7-9:30am or 6pm onwards appointment", "price": 20.0, "duration_min": null}, {"name": "Silent appointment", "price": 0.0, "duration_min": null}, {"name": "Sunday / bank holiday appointment", "price": 15.0, "duration_min": null}], "currency": "GBP", "service_count": 4, "price_min": 75.0, "price_max": 100.0}]'::jsonb) AS m(provider_id uuid, source_system text, source_url text, read_at timestamptz, about text, opening_hours text[], add_ons jsonb, currency text, service_count int, price_min numeric, price_max numeric)
JOIN public.providers p ON p.id=m.provider_id AND p.is_claimed=false AND p.is_active ON CONFLICT (provider_id) DO NOTHING;
INSERT INTO public.listing_services (provider_id, position, section, name, description, price, price_from, price_text, deposit, duration_min)
SELECT s.* FROM jsonb_to_recordset('[{"provider_id": "339f7627-5f92-4333-aa67-2f792fbe0b54", "position": 0, "section": "Bridal", "name": "Bridal Trial", "description": "All bridal trials take place at our studio in South East London.\nThe appointment consists of a detailed consultation to identify your skin type, note any allergies, and discuss your desired bridal look using photo references. \nThis is followed by the makeup application, giving you a true feel for how your makeup will look on your big day and to familiarise yourself with your makeup artist, ensuring you feel comfortable, confident and happy with the final look.\nSoft mink strip lashes are included.", "price": 100.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 120}, {"provider_id": "339f7627-5f92-4333-aa67-2f792fbe0b54", "position": 1, "section": "Makeup", "name": "Skin like beat", "description": "Enhance your natural beauty with our skin like beat.\nA super light glam that gives you that effortless, fresh glow. This look enhances your features with a natural, radiant finish and no eyeshadow is applied. This glam is perfect for anyone who loves a clean, polished, no - makeup makeup look.\nIncludes mink strip lashes for the perfect finishing touch.", "price": 75.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 60}, {"provider_id": "339f7627-5f92-4333-aa67-2f792fbe0b54", "position": 2, "section": "Makeup", "name": "Dolly’s Signature Soft Glam", "description": "Achieve a soft yet enhanced look with our signature soft glam.\nIt has a flawless base, soft contouring and blush and the eyes are defined with neutral eye shadow tones paired with soft mink strip eyelashes. \nThis glam is perfect for special occasions.", "price": 80.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 80}, {"provider_id": "339f7627-5f92-4333-aa67-2f792fbe0b54", "position": 3, "section": "Makeup", "name": "Dolly’s Full Glam", "description": "Our full glam is heavier than our soft glam and includes your choice of eye shadow. \nWhether you''re attending a special occasion or just want to elevate your look, this service is perfect !\nSoft mink strip lashes are included.", "price": 85.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 95}]'::jsonb) AS s(provider_id uuid, position int, section text, name text, description text, price numeric, price_from boolean, price_text text, deposit numeric, duration_min int)
WHERE EXISTS (SELECT 1 FROM public.listing_menus lm WHERE lm.provider_id=s.provider_id) ON CONFLICT (provider_id, position) DO NOTHING;
INSERT INTO public.listing_details (provider_id, opening_hours, slot_release, hair_types, postcode_district)
SELECT p.id, ARRAY['Mon–Sat 10am–5:30pm','Sun 12pm–5pm'], '15th monthly 19:00', NULL, 'SE15' FROM public.providers p WHERE p.id='339f7627-5f92-4333-aa67-2f792fbe0b54' AND p.is_claimed=false AND p.is_active ON CONFLICT (provider_id) DO NOTHING;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.listing_services WHERE provider_id='339f7627-5f92-4333-aa67-2f792fbe0b54')<>4
  OR NOT EXISTS (SELECT 1 FROM public.providers p JOIN public.listing_details d ON d.provider_id=p.id WHERE p.id='339f7627-5f92-4333-aa67-2f792fbe0b54' AND p.is_active AND p.external_booking_url='https://app.acuityscheduling.com/schedule/58c835cd' AND d.postcode_district='SE15')
  THEN RAISE EXCEPTION 'GUARD'; END IF;
END $$;
COMMIT;

-- ===== round28x/oceane =====
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '90s';

-- Oceanes Hair: "Location: SW19 South Wimbledon" on their booking page (the app had "London / Abidjan", no map point)
UPDATE public.providers SET location_text='South Wimbledon, South West London', latitude=51.424167, longitude=-0.202820
WHERE id='fa7b680e-6144-5b1c-b03b-c23a774e9cab' AND is_claimed=false AND source='scraped' AND location_text='London / Abidjan' AND latitude IS NULL;
INSERT INTO public.listing_details (provider_id, opening_hours, slot_release, hair_types, postcode_district)
SELECT p.id, ARRAY[]::text[], NULL, NULL, 'SW19' FROM public.providers p WHERE p.id='fa7b680e-6144-5b1c-b03b-c23a774e9cab' AND p.is_claimed=false AND p.is_active ON CONFLICT (provider_id) DO NOTHING;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.providers p JOIN public.listing_details d ON d.provider_id=p.id WHERE p.id='fa7b680e-6144-5b1c-b03b-c23a774e9cab' AND p.is_active
    AND p.location_text='South Wimbledon, South West London' AND p.latitude IS NOT NULL AND d.postcode_district='SW19') THEN RAISE EXCEPTION 'GUARD'; END IF;
END $$;
COMMIT;

-- ===== round28x/bysontan =====
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '90s';

-- By Son Tan (@bysontan): booking page picture says "South London, SE15" (full address only after booking); the app had no place or map point
UPDATE public.providers SET location_text='Peckham, South London', latitude=51.472825, longitude=-0.065556
WHERE id='7ebb74af-a6c0-476e-9d1f-2672a1cc7f90' AND is_claimed=false AND location_text IS NULL AND latitude IS NULL;
INSERT INTO public.listing_details (provider_id, opening_hours, slot_release, hair_types, postcode_district)
SELECT p.id, ARRAY[]::text[], NULL, NULL, 'SE15' FROM public.providers p WHERE p.id='7ebb74af-a6c0-476e-9d1f-2672a1cc7f90' AND p.is_claimed=false AND p.is_active ON CONFLICT (provider_id) DO NOTHING;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.providers p JOIN public.listing_details d ON d.provider_id=p.id WHERE p.id='7ebb74af-a6c0-476e-9d1f-2672a1cc7f90' AND p.is_active
    AND p.location_text='Peckham, South London' AND p.latitude IS NOT NULL AND d.postcode_district='SE15') THEN RAISE EXCEPTION 'GUARD'; END IF;
END $$;
COMMIT;

-- ===== round28x =====
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '90s';

-- La Jefa Lounge (@lajefalounge): new; the page gives no area ("full address sent 24 hours before"), so no place or map point
INSERT INTO public.providers
  (id, slug, display_name, service_category, service_categories, custom_service_type, location_text, business_type,
   instagram, website, external_booking_url, booking_mode, source_url, source, source_site, logo_url,
   is_active, is_claimed, scraped_at, scraped_fields)
SELECT 'a553c6b8-3ada-52d5-baf0-4a880e5a1d89'::uuid, 'la-jefa-lounge-hair', 'La Jefa Lounge', 'HAIR', ARRAY['HAIR'], 'Hair: buns, ponytails, half up half down & quick weaves', NULL, NULL,
       'lajefalounge', 'https://lajefalounge.as.me/schedule/3ab5dbe2', 'https://lajefalounge.as.me/schedule/3ab5dbe2', 'external', 'https://lajefalounge.as.me/schedule/3ab5dbe2', 'scraped', 'beautyproviderssheet', NULL,
       TRUE, FALSE, NOW(), ARRAY['display_name','service_category','instagram','website']
WHERE NOT EXISTS (SELECT 1 FROM public.providers p WHERE p.id='a553c6b8-3ada-52d5-baf0-4a880e5a1d89'::uuid OR p.slug='la-jefa-lounge-hair' OR p.website ILIKE 'https://lajefalounge.as.me%'
   OR p.external_booking_url ILIKE 'https://lajefalounge.as.me%' OR lower(p.instagram)='lajefalounge');
INSERT INTO public.listing_menus (provider_id, source_system, source_url, read_at, about, opening_hours, add_ons, currency, service_count, price_min, price_max)
SELECT m.* FROM jsonb_to_recordset('[{"provider_id": "a553c6b8-3ada-52d5-baf0-4a880e5a1d89", "source_system": "acuity", "source_url": "https://lajefalounge.as.me/schedule/3ab5dbe2", "read_at": "2026-12-22T19:08:56Z", "about": null, "opening_hours": [], "add_ons": [{"name": "Synthetic Hair included", "price": 20.0, "duration_min": null}, {"name": "Emergency Appointment (24–48hrs)", "price": 15.0, "duration_min": null}, {"name": "Long/Thick Hair", "price": 0.0, "duration_min": 30}, {"name": "Same-Day Appointment", "price": 20.0, "duration_min": null}, {"name": "Sunday Appointment", "price": 10.0, "duration_min": null}], "currency": "GBP", "service_count": 12, "price_min": 70.0, "price_max": 85.0}]'::jsonb) AS m(provider_id uuid, source_system text, source_url text, read_at timestamptz, about text, opening_hours text[], add_ons jsonb, currency text, service_count int, price_min numeric, price_max numeric)
JOIN public.providers p ON p.id=m.provider_id AND p.is_claimed=false AND p.is_active ON CONFLICT (provider_id) DO NOTHING;
INSERT INTO public.listing_services (provider_id, position, section, name, description, price, price_from, price_text, deposit, duration_min)
SELECT s.* FROM jsonb_to_recordset('[{"provider_id": "a553c6b8-3ada-52d5-baf0-4a880e5a1d89", "position": 0, "section": "BUNS & COMBO STYLES", "name": "TWO/THREE BUN & BANG", "description": "Hair must be washed, blow-dried and product-free before your appointment. Hair is required to create the bun and bang. You may provide your own hair or select the Hair Included add-on when booking.", "price": 75.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 150}, {"provider_id": "a553c6b8-3ada-52d5-baf0-4a880e5a1d89", "position": 1, "section": "BUNS & COMBO STYLES", "name": "HALF UP HALF DOWN BUN & BANG", "description": "Hair must be washed, blow dried and product-free before your appointment. 2–3 bundles are required depending on your desired fullness and length. Scrap/previously used bundles are welcome, however they must be freshly washed, clean and free from glue or product build-up. You may provide your own hair or select the Hair Included add-on when booking.", "price": 75.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 180}, {"provider_id": "a553c6b8-3ada-52d5-baf0-4a880e5a1d89", "position": 2, "section": "BUNS & COMBO STYLES", "name": "BUN & PONYTAIL", "description": "Hair must be washed, blow dried and product-free before your appointment. Hair is required to create both the bun and ponytail. You may provide your own hair or select the Hair Included add-on when booking.", "price": 70.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 180}, {"provider_id": "a553c6b8-3ada-52d5-baf0-4a880e5a1d89", "position": 3, "section": "BUNS & COMBO STYLES", "name": "BUN & PONYTAIL WITH BANG", "description": "Hair must be washed, blow-dried and product-free before your appointment. Hair is required to create the bun, ponytail and bang. You may provide your own hair.", "price": 85.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 195}, {"provider_id": "a553c6b8-3ada-52d5-baf0-4a880e5a1d89", "position": 4, "section": "BUNS & COMBO STYLES", "name": "BUN & BANG", "description": "Hair must be washed, blow-dried and product-free before your appointment. Hair is required to create the bun and bang. You may provide your own hair or select the Hair Included add-on when booking.", "price": 70.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 190}, {"provider_id": "a553c6b8-3ada-52d5-baf0-4a880e5a1d89", "position": 5, "section": "HALF UP HALF DOWN", "name": "CLASSIC HALF UP HALF DOWN", "description": "Hair must be washed, blow dried & product-free. 2–3 bundles are required. Hair glue is used for this install. Clean, glue-free scrap/used bundles are welcome. Bring your own hair or select the Hair Included add-on.", "price": 85.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 180}, {"provider_id": "a553c6b8-3ada-52d5-baf0-4a880e5a1d89", "position": 6, "section": "PONYTAILS", "name": "SLEEK BACK PONY", "description": "Hair must be washed, blow dried and produtfree before your appointment. 1 bundle is required. 2 bundles are recommended for a fuller look. Hair can be included by selecting the Hair Included add-on.", "price": 70.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 130}, {"provider_id": "a553c6b8-3ada-52d5-baf0-4a880e5a1d89", "position": 7, "section": "PONYTAILS", "name": "HIGH PONY", "description": "Hair must be washed, blow dried and product-free before your appointment. 1 bundle is required; 2 bundles can be used for a fuller look. Bundle length is up to you. Hair can also be provided by selecting the Hair Included add-on.", "price": 70.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 130}, {"provider_id": "a553c6b8-3ada-52d5-baf0-4a880e5a1d89", "position": 8, "section": "PONYTAILS", "name": "BARIBE PONY", "description": "Hair must be washed, blow dried and product-free before your appointment. 1 bundle is required to achieve the Barbie Pony finish. Bundle length is up to you. You may provide your own hair", "price": 70.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 130}, {"provider_id": "a553c6b8-3ada-52d5-baf0-4a880e5a1d89", "position": 9, "section": "QUICK WEAVES", "name": "MIDDLE PART", "description": "Hair must be washed, blow-dried and product-free before your appointment. 2–3 bundles are required depending on your desired fullness and length. Scrap/previously used bundles are welcome, however they must be freshly washed, clean and free from glue or product build-up. You may provide your own hair or select the Hair Included add-on when booking.", "price": 85.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 180}, {"provider_id": "a553c6b8-3ada-52d5-baf0-4a880e5a1d89", "position": 10, "section": "QUICK WEAVES", "name": "SIDE PART", "description": "Hair must be washed, blow-dried and product-free before your appointment. 2–3 bundles are required depending on your desired fullness and length. Scrap/previously used bundles are welcome, however they must be freshly washed, clean and free from glue or product build-up. You may provide your own hair or select the Hair Included add-on when booking.", "price": 85.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 180}, {"provider_id": "a553c6b8-3ada-52d5-baf0-4a880e5a1d89", "position": 11, "section": "QUICK WEAVES", "name": "CURLY FLIP OVER", "description": "Hair must be washed, blow dried and product-free before your appointment. 2–3 bundles of curly hair are required depending on your desired fullness. Scrap/previously used bundles are welcome, however they must be freshly washed, clean and free from glue or product build-up. You may provide your own hair or select the Hair Included add-on when booking.", "price": 85.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 180}]'::jsonb) AS s(provider_id uuid, position int, section text, name text, description text, price numeric, price_from boolean, price_text text, deposit numeric, duration_min int)
WHERE EXISTS (SELECT 1 FROM public.listing_menus lm WHERE lm.provider_id=s.provider_id) ON CONFLICT (provider_id, position) DO NOTHING;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.listing_services WHERE provider_id='a553c6b8-3ada-52d5-baf0-4a880e5a1d89')<>12
  OR NOT EXISTS (SELECT 1 FROM public.providers WHERE id='a553c6b8-3ada-52d5-baf0-4a880e5a1d89' AND is_active AND NOT is_claimed) THEN RAISE EXCEPTION 'GUARD'; END IF;
END $$;
COMMIT;

