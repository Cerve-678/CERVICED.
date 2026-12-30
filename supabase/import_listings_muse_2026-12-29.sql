-- Muse's packet of 2026-12-29 (sheet 3,993 rows), applied live 2026-12-29 on Glo's yes (relayed by Muse).
-- 1. 34 new listings + 2 back on (Nhanced Hair, Mochas Lounge), built by scripts/listing-import/build_import.py.
--    Brows Beauty Bar: sheet said "London / Atlanta"; page is GB / Europe/London / GBP, listed as London.
--    UK Male Braider: not men-only (page has a Ladies Knotless Braids section), so in scope.
-- 2. 75 logos from listings' own Acuity pages, looked at by eye (26 held: faces, photos, white-on-transparent, wrong name).
-- Menus (36 listings, 919 services, training/class lines left out) were loaded from page reads kept outside the repo.

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '90s';

-- 1. back on, with the booking link the sheet now has
UPDATE public.providers p
SET website = v.link, external_booking_url = v.link, booking_mode = 'external',
    logo_url = COALESCE(p.logo_url, v.logo_url), is_active = TRUE
FROM (VALUES
('d8c8e06c-0daf-42f9-9c70-ed1b6cb236ca','https://nhancedhair.as.me/',NULL),
('91acc7f5-8468-4645-ab22-725acc0ac465','https://mochasloungeuk.as.me/',NULL)
) AS v(id, link, logo_url)
WHERE p.id = v.id::uuid AND p.is_claimed = FALSE AND p.is_active = FALSE;

-- 3. new listings; skips any whose id, slug, Instagram or link is already here
INSERT INTO public.providers
  (id, slug, display_name, service_category, service_categories, custom_service_type, location_text, business_type,
   instagram, website, external_booking_url, booking_mode, source_url, source, source_site, logo_url,
   is_active, is_claimed, scraped_at, scraped_fields)
SELECT v.id::uuid, v.slug, v.name, v.category, v.categories, v.label, v.location, v.business_type,
       v.instagram, v.link, v.link, 'external', v.link, 'scraped', 'beautyproviderssheet', v.logo_url,
       TRUE, FALSE, NOW(), v.scraped_fields
FROM (VALUES
('0ac27484-6bdd-5b41-92b8-d29d8bf887ee','cm-touch-hair','CM Touch','HAIR',ARRAY['HAIR'],'Hair','North West London',NULL,'cmtouch','https://cmtouch22.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('d5a511b0-abe1-537a-a95c-e4ed492d3bba','uk-male-braider-hair','UK Male Braider','HAIR',ARRAY['HAIR'],'Hair: braids','North London N22',NULL,'ukmalebraider','https://theukmalebraider.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('94bcfb02-74f9-5ed0-abfa-46e75d5be0d3','k-luxe-hair-hair','K Luxe Hair','HAIR',ARRAY['HAIR'],'Hair: extensions','Farringdon, London',NULL,'_kluxehair','https://kluxehair.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('76e90f1a-fb04-5386-a320-33c7ef82fd62','glow-cntrl-aesthetics','Glow Cntrl','AESTHETICS',ARRAY['AESTHETICS'],'Aesthetics','North London',NULL,'glowcntrl','https://glowcntrl.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('d026f0ff-f10c-59c0-b0ac-9d6b5a6bbc60','house-of-le-belle-lashes','House of Le Belle','LASHES',ARRAY['LASHES'],'Lashes, lip blush','North London',NULL,'houseoflebelle.uk','https://houseoflebelleuk.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('be9d1516-05a4-5cd1-88ca-efc7117041ff','the-nail-nest-nails','The Nail Nest','NAILS',ARRAY['NAILS'],'Nails','North Wembley HA9 / Birmingham B4',NULL,'theenailnest','https://theenailnest.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('79599835-72c1-5131-bf79-cf5ccc270810','the-nail-inc-nails','The Nail Inc','NAILS',ARRAY['NAILS','HAIR'],'Nails, hair','Birmingham',NULL,'thenailincandbeauty','https://thenailinc.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('b59034bf-46b1-5feb-8c65-1e5f474dd609','e-lash-mcr-lashes','E Lash MCR','LASHES',ARRAY['LASHES','BROWS'],'Lashes, brows','Manchester M8',NULL,'elashmcr','https://elashmcr.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('33482da1-8044-5f1f-a890-c1eb059f0ac0','brows-beauty-bar-brows','Brows Beauty Bar','BROWS',ARRAY['BROWS'],'Brows','London',NULL,'browsbeautyybar','https://browsbeautybar.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('878c45ea-bdd2-5415-bd75-3d679bd6f7f0','akash-ldn-hair','Akash LDN','HAIR',ARRAY['HAIR','LASHES'],'Hair, lashes','Park Royal, London NW10',NULL,'akashldn','https://akashldn.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('f5f6f2ca-d442-5b2e-b489-8b0cfce54cf1','ct-lashed-it-lashes','CT Lashed It','LASHES',ARRAY['LASHES','MUA','BROWS'],'Lashes, makeup, brows','Erith, London',NULL,'ctlashedit','https://ctlasheditt.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('18d15377-22c9-54a1-a855-b54dbe1a28e6','nisa-nailed-it-nails','Nisa Nailed It','NAILS',ARRAY['NAILS'],'Nails','Hackney, East London',NULL,'nisanailedit','https://nisaanailedit.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('bdf8ca0d-b98a-5d29-8d4d-d76699174d23','haus-of-jl-hair','Haus of JL','HAIR',ARRAY['HAIR'],'Hair: wigs',NULL,NULL,'hausofjl','https://hausofjl.as.me/',NULL,ARRAY['display_name','service_category','instagram','website']),
('acd7a84d-9b60-5c81-86ba-ce557a41fd66','by-cartier-ldn-hair','By Cartier LDN','HAIR',ARRAY['HAIR'],'Hair: wig installs, customisation & colouring','Hackney, London N1',NULL,'bycartierldn','https://bycartierldn.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('58a2c5cd-c48d-5438-8b93-aca8cdfe4942','lis-aesthetics-lashes','Lis Aesthetics','LASHES',ARRAY['LASHES'],'Lashes','SE London',NULL,'lisaestheticss_','https://lisaestheticss.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('4a81ea6b-bd2e-504c-9409-b67bf7f2c0a0','allure-aesthetics-aesthetics','Allure Aesthetics','AESTHETICS',ARRAY['AESTHETICS'],'Aesthetics','East London',NULL,'allureaaesthetics','https://allureaaesthetics.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('5412dd6c-2502-50b8-b45a-c5c3339156e1','by-princess-angel-lashes','By Princess Angel','LASHES',ARRAY['LASHES','BROWS'],'Lashes, brows','SE London',NULL,'byprincessangel','https://byprincessangel.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('410c927b-5f62-54a1-94de-fe111108de07','sb-nail-parlour-nails','SB Nail Parlour','NAILS',ARRAY['NAILS'],'Nails',NULL,NULL,'sbnailparlour','https://sbnp.as.me/',NULL,ARRAY['display_name','service_category','instagram','website']),
('e8922a55-3ffe-50ae-bf82-0698c3b183ed','mares-minks-lashes','Mares Minks','LASHES',ARRAY['LASHES'],'Lashes','Croydon, London',NULL,'maresminks','https://maresminks.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('3f9944ab-cc82-5b84-b6c2-5aa9393a0a5b','nailz-clinic-nails','Nailz Clinic','NAILS',ARRAY['NAILS'],'Nails','Camberwell, London SE5',NULL,'nailzclinic','https://nailzclinic.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('e9ef8218-cfbf-586b-9642-49bf6d96384a','dollhouse-ldn-lashes','Dollhouse LDN','LASHES',ARRAY['LASHES'],'Lashes','South East London',NULL,'dollhouseldn_','https://dollhouseldn.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('2ea46d20-39a0-5f60-9fab-649667d2cff5','by-niy-hair','By Niy','HAIR',ARRAY['HAIR'],'Hair: extensions','Wembley Park, London / mobile',NULL,'byniy_','https://byniyy.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('b239d1a3-1561-552c-b5b3-cba80c5e9e02','k-lux-hair-hair','K Lux Hair','HAIR',ARRAY['HAIR'],'Hair: braids','South London CR0',NULL,'kluxhair','https://kluxehairr.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('4a3c7d39-11d6-5299-9443-b0b22d220a27','kreated-by-kiela-mua','Kreated by Kiela','MUA',ARRAY['MUA'],'Makeup','London',NULL,'kreatedbykiela','https://bookwithkreatedbykiela.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('55e493f3-d65d-50ed-9aaa-e6988bc1c1bc','eyeconic-signature-lashes','Eyeconic Signature','LASHES',ARRAY['LASHES'],'Lashes: full sets, infills & removals','Croydon, London',NULL,'eyeconicsignature','https://eyeconicsignature.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('8829f5ca-14d7-593f-a121-cf286457cba1','rico-aesthetics-aesthetics','Rico Aesthetics','AESTHETICS',ARRAY['AESTHETICS'],'Aesthetics','East London IG6',NULL,'ricoaesthetics','https://ricoaesthetics.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('f61a7a10-913c-5533-ba95-06d8e60bd7d9','the-nail-studio-uk-nails','The Nail Studio UK','NAILS',ARRAY['NAILS'],'Nails','East London',NULL,'thenailstudiouk','https://thenailstudiouk.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('ae32463f-cfc8-5f4b-b675-4bc25ff8093a','ellai-man-hair-hair','Ellai Man Hair','HAIR',ARRAY['HAIR'],'Hair','London',NULL,'ellaimanhair','https://ellaimanhair.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('435945a9-1727-58e6-bf3d-c5331ea85660','amore-beauty-aesthetics','Amore Beauty','AESTHETICS',ARRAY['AESTHETICS'],'Aesthetics','Croydon / West Sussex',NULL,'amorebeautyuk','https://amorebeauty.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('ba197bb1-22e1-515f-8418-077c4e737527','just-ash-lxng-nails','Just Ash Lxng','NAILS',ARRAY['NAILS'],'Nails: acrylics, BIAB, gel & toes',NULL,NULL,'justashlxng','https://justashlxng.as.me/',NULL,ARRAY['display_name','service_category','instagram','website']),
('21ebcc75-26ea-597d-ab04-7306f19404a5','leema-hairstylist-hair','Leema Hairstylist','HAIR',ARRAY['HAIR'],'Hair','London',NULL,'leemahairstylist','https://leemahairstylist.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('f1922d9b-1e75-5a26-95a2-5ee16d82f014','blinx-ldn-lashes','Blinx LDN','LASHES',ARRAY['LASHES'],'Lashes','London SE6',NULL,'blinxldn','https://blinx.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('c05c28b9-031c-503c-95b6-2501674cca19','love-lei-lashes-lashes','Love Lei Lashes','LASHES',ARRAY['LASHES'],'Lashes','Croydon, London',NULL,'loveleilashes','https://loveleilashes.as.me/',NULL,ARRAY['display_name','service_category','location_text','instagram','website']),
('239a83bd-2881-5101-9a7f-2a4993f3f18b','j-stylez-ldn-hair','J Stylez LDN','HAIR',ARRAY['HAIR'],'Hair','West London',NULL,'jstylezldn','https://app.squarespacescheduling.com/schedule.php?owner=24590327',NULL,ARRAY['display_name','service_category','location_text','instagram','website'])
) AS v(id, slug, name, category, categories, label, location, business_type, instagram, link, logo_url, scraped_fields)
WHERE NOT EXISTS (
  SELECT 1 FROM public.providers p
  WHERE p.id = v.id::uuid OR p.slug = v.slug OR p.website = v.link OR p.external_booking_url = v.link
     OR lower(p.instagram) = v.instagram);

-- 4. stop, and undo all of it, if any logo hasn't been uploaded
DO $$
DECLARE missing int;
BEGIN
  SELECT count(*) INTO missing FROM public.providers p
  WHERE p.logo_url LIKE 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/%/directory/20261229-%'
    AND NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'provider-logos' AND o.name = substr(p.logo_url, 82));
  IF missing > 0 THEN RAISE EXCEPTION '% logos are not uploaded yet', missing; END IF;
END $$;

COMMIT;

-- 2026-12-29: logos read from each listing's own Acuity page (BUSINESS.logoUrl),
-- looked at by eye, copied into provider-logos. Fills blanks only; claimed listings untouched.
DO $$
DECLARE n int;
BEGIN
  WITH v(id, url) AS (VALUES
  ('02af3929-1ec0-4180-8394-499cf9db92f9'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/02af3929-1ec0-4180-8394-499cf9db92f9/directory/20261229-1c8510aaaf26.png'),
  ('04292ada-207e-49ad-babc-7357262572d3'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/04292ada-207e-49ad-babc-7357262572d3/directory/20261229-e689854b6570.png'),
  ('07377858-b7e5-4bb4-ab6c-7b36fa910f35'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/07377858-b7e5-4bb4-ab6c-7b36fa910f35/directory/20261229-77d03dd082c3.png'),
  ('0afce5d6-0068-4ba6-afa7-2c6cf4a5d7c2'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/0afce5d6-0068-4ba6-afa7-2c6cf4a5d7c2/directory/20261229-a5bd96315f52.png'),
  ('162633c0-ad91-4f9c-9672-6b1ffcd114a0'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/162633c0-ad91-4f9c-9672-6b1ffcd114a0/directory/20261229-743303c0df5c.jpeg'),
  ('1c6e79f5-e80b-4e80-a17c-934a04642773'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/1c6e79f5-e80b-4e80-a17c-934a04642773/directory/20261229-7e45cd14b145.png'),
  ('1d40f782-84a4-4b56-82a8-de7095a668ff'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/1d40f782-84a4-4b56-82a8-de7095a668ff/directory/20261229-ee91a5a86ec3.jpeg'),
  ('1f30adf7-4e8f-5d47-8649-52331a5e9513'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/1f30adf7-4e8f-5d47-8649-52331a5e9513/directory/20261229-704a9f0f87be.png'),
  ('1f71bdd8-1b8f-45a8-a297-f0a77300f7df'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/1f71bdd8-1b8f-45a8-a297-f0a77300f7df/directory/20261229-6015b8b13b9f.jpeg'),
  ('206c557a-07f8-4c34-8a83-657e99d0f980'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/206c557a-07f8-4c34-8a83-657e99d0f980/directory/20261229-2d59c7df04a2.png'),
  ('20746c12-3e2c-45a3-bac9-6eec852b6058'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/20746c12-3e2c-45a3-bac9-6eec852b6058/directory/20261229-50deba7ec56b.png'),
  ('253929ea-5269-45c4-aaad-9b46568cb6d9'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/253929ea-5269-45c4-aaad-9b46568cb6d9/directory/20261229-8ced3ae5b8d7.jpeg'),
  ('27969845-f675-474e-8400-b40d6f6d8829'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/27969845-f675-474e-8400-b40d6f6d8829/directory/20261229-3f64e5249143.png'),
  ('2862ab1f-a2b6-4aeb-9a64-b6e5c664cb45'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/2862ab1f-a2b6-4aeb-9a64-b6e5c664cb45/directory/20261229-a83290d9a3be.png'),
  ('31dfb528-c817-4ba1-86c7-4c2dde3bdd45'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/31dfb528-c817-4ba1-86c7-4c2dde3bdd45/directory/20261229-5b0dcfd1d024.png'),
  ('33787330-9f6f-4d1c-9d4c-95f4ce9823b9'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/33787330-9f6f-4d1c-9d4c-95f4ce9823b9/directory/20261229-bb1c4c8fa3ee.png'),
  ('358e0849-a72c-40e6-9973-c567b99de8bf'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/358e0849-a72c-40e6-9973-c567b99de8bf/directory/20261229-4b481fb0f475.png'),
  ('39852d24-5edf-4696-8401-90871eaa2440'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/39852d24-5edf-4696-8401-90871eaa2440/directory/20261229-587ba587f83d.png'),
  ('3f33a41a-0fd6-567c-9957-fde33700ff2f'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/3f33a41a-0fd6-567c-9957-fde33700ff2f/directory/20261229-3e62992dcd3d.jpeg'),
  ('401432b0-4033-4186-9742-426ad9eb3484'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/401432b0-4033-4186-9742-426ad9eb3484/directory/20261229-1caaf732cb71.png'),
  ('40589a9f-a383-4497-90e8-1b45e3e2e008'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/40589a9f-a383-4497-90e8-1b45e3e2e008/directory/20261229-efc1ed732eb6.jpeg'),
  ('41b21f2a-e89d-48b8-a4df-f651c6540921'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/41b21f2a-e89d-48b8-a4df-f651c6540921/directory/20261229-64652f5f7c36.jpeg'),
  ('47fafd88-9eed-5a4d-baec-5dc132af1a87'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/47fafd88-9eed-5a4d-baec-5dc132af1a87/directory/20261229-7f01a3d2c2ca.png'),
  ('4e1072d5-a308-408e-bcb6-03299ef1c0b2'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/4e1072d5-a308-408e-bcb6-03299ef1c0b2/directory/20261229-c28dad949cb6.png'),
  ('4f4045d9-466f-4964-a406-8f963621f693'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/4f4045d9-466f-4964-a406-8f963621f693/directory/20261229-4567c276bcdc.jpeg'),
  ('5260bccf-22d3-4965-9448-04183c10b31e'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/5260bccf-22d3-4965-9448-04183c10b31e/directory/20261229-b5b451fa1531.png'),
  ('561e5f5a-54e1-420f-be10-631d65267a1b'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/561e5f5a-54e1-420f-be10-631d65267a1b/directory/20261229-16ead502375b.jpeg'),
  ('5b822999-e934-418d-ba94-3a4edcb633d7'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/5b822999-e934-418d-ba94-3a4edcb633d7/directory/20261229-0ff9fe084e48.jpeg'),
  ('5cd57bbf-9bee-5c2f-885c-5e5a2f9a0ce4'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/5cd57bbf-9bee-5c2f-885c-5e5a2f9a0ce4/directory/20261229-2f3505ec7ffb.png'),
  ('670880a5-09fa-4de0-9b3b-7ab49a53627c'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/670880a5-09fa-4de0-9b3b-7ab49a53627c/directory/20261229-7574a1d22019.jpeg'),
  ('673a8e6e-33c7-4584-9fe8-5b2d27f5f037'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/673a8e6e-33c7-4584-9fe8-5b2d27f5f037/directory/20261229-34929fb2c842.png'),
  ('68159f25-2cd2-42f7-b830-6357acc0a4d5'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/68159f25-2cd2-42f7-b830-6357acc0a4d5/directory/20261229-7e90d89503bc.png'),
  ('692c8c76-aa41-44fe-a39b-75c937d0d5c2'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/692c8c76-aa41-44fe-a39b-75c937d0d5c2/directory/20261229-20b4bf7a112f.jpeg'),
  ('69ab83a2-6aba-4fc0-823a-d72adabfca83'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/69ab83a2-6aba-4fc0-823a-d72adabfca83/directory/20261229-577381570521.png'),
  ('6ab773e1-4549-424b-9877-f7c06fd3f153'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/6ab773e1-4549-424b-9877-f7c06fd3f153/directory/20261229-c21bfc1d3fab.png'),
  ('6b4a2723-bb23-4d7e-a6e0-734bb540ad4b'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/6b4a2723-bb23-4d7e-a6e0-734bb540ad4b/directory/20261229-d6e3c5ec692a.jpeg'),
  ('71ca32e4-9e92-4186-ac2a-ebbe16dc20e0'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/71ca32e4-9e92-4186-ac2a-ebbe16dc20e0/directory/20261229-3734872a695f.png'),
  ('7988140c-635c-4502-b5a0-f4f33a6d9c58'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/7988140c-635c-4502-b5a0-f4f33a6d9c58/directory/20261229-60d32f06e5b7.png'),
  ('818dde68-9380-4a2e-8bff-bdc70285afe5'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/818dde68-9380-4a2e-8bff-bdc70285afe5/directory/20261229-060cea75ae36.png'),
  ('824477d2-c772-4934-82e6-4caba3abb582'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/824477d2-c772-4934-82e6-4caba3abb582/directory/20261229-088ff55063b8.png'),
  ('850aa16f-8f9a-4e2c-ad7c-c9ea0affc8dd'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/850aa16f-8f9a-4e2c-ad7c-c9ea0affc8dd/directory/20261229-00ab9e74e191.png'),
  ('8872491c-e013-44d0-bd3e-d4e3b819ae34'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/8872491c-e013-44d0-bd3e-d4e3b819ae34/directory/20261229-ab1e6ea40ad9.jpeg'),
  ('887289f7-4741-4223-9108-e390749fb9a1'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/887289f7-4741-4223-9108-e390749fb9a1/directory/20261229-d0a82fe87608.jpeg'),
  ('8ea7f66b-a4df-43ef-a8e7-16dcda0a35cd'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/8ea7f66b-a4df-43ef-a8e7-16dcda0a35cd/directory/20261229-e02b402064cc.jpeg'),
  ('952e428e-066c-4350-8472-affe6a2d1700'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/952e428e-066c-4350-8472-affe6a2d1700/directory/20261229-d14374bfa104.png'),
  ('992cd4fd-f967-4c33-8ea2-3239033d5fd5'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/992cd4fd-f967-4c33-8ea2-3239033d5fd5/directory/20261229-9df251d7d2ef.png'),
  ('a2f0cfd0-3a94-4c51-bfa7-69269b6e946b'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/a2f0cfd0-3a94-4c51-bfa7-69269b6e946b/directory/20261229-5f4f58f6bb08.png'),
  ('a8459e6e-07e3-4aad-8c01-9a95c6a90ea6'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/a8459e6e-07e3-4aad-8c01-9a95c6a90ea6/directory/20261229-2868b5842a5d.png'),
  ('a9be8705-9cb0-4f83-9c85-4ee3ea843457'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/a9be8705-9cb0-4f83-9c85-4ee3ea843457/directory/20261229-74b4e14928ca.jpeg'),
  ('aa910885-7a94-4f8d-870c-b2c54e6516ce'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/aa910885-7a94-4f8d-870c-b2c54e6516ce/directory/20261229-86e6a8036ca0.png'),
  ('ab034f2a-e80b-4c67-b70a-9ffdbc4916a7'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/ab034f2a-e80b-4c67-b70a-9ffdbc4916a7/directory/20261229-ad02a65983ed.png'),
  ('ac64d0b5-9bbb-4ff6-9efb-596e03a9d5f1'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/ac64d0b5-9bbb-4ff6-9efb-596e03a9d5f1/directory/20261229-2b19eb98c397.jpeg'),
  ('ac957ac1-0a40-47ca-b707-29dcca0cad7d'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/ac957ac1-0a40-47ca-b707-29dcca0cad7d/directory/20261229-93dd1bdc7fd9.jpeg'),
  ('ae90f508-f8e0-4b25-a00f-e02bece0a6ef'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/ae90f508-f8e0-4b25-a00f-e02bece0a6ef/directory/20261229-07ba9c3e9fca.png'),
  ('b1320319-14e9-4564-9923-4b7c711cc823'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/b1320319-14e9-4564-9923-4b7c711cc823/directory/20261229-0f38ee77c91a.png'),
  ('bb87a391-3ce1-43ba-8812-9d7d828856e5'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/bb87a391-3ce1-43ba-8812-9d7d828856e5/directory/20261229-ff03ee6247b4.jpeg'),
  ('c27ef004-80dc-4958-a2cd-c0ecf73e2127'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/c27ef004-80dc-4958-a2cd-c0ecf73e2127/directory/20261229-932c9a6f9cf7.png'),
  ('c29acfbb-ce20-425d-b143-73ca286a30ae'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/c29acfbb-ce20-425d-b143-73ca286a30ae/directory/20261229-5386a61196bc.png'),
  ('d62779f2-1b14-4470-8def-54df404ef225'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/d62779f2-1b14-4470-8def-54df404ef225/directory/20261229-79ace0f4e32e.png'),
  ('d6c5f743-aac2-4a85-a627-e280e7a91d27'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/d6c5f743-aac2-4a85-a627-e280e7a91d27/directory/20261229-c05628d7ddee.png'),
  ('da23fd8b-7845-4209-aecb-4ad4ccca9af3'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/da23fd8b-7845-4209-aecb-4ad4ccca9af3/directory/20261229-269b8c8fa0f4.jpeg'),
  ('db4fb77b-6e5b-4562-bf01-aa6003899ab0'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/db4fb77b-6e5b-4562-bf01-aa6003899ab0/directory/20261229-70df95f12be2.png'),
  ('dbf10d14-c1cd-4757-9e1e-e3b0425cfe91'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/dbf10d14-c1cd-4757-9e1e-e3b0425cfe91/directory/20261229-c14b00c6126b.png'),
  ('dd0fc48a-51d6-5ae3-ba71-ea899ca093e9'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/dd0fc48a-51d6-5ae3-ba71-ea899ca093e9/directory/20261229-b73e97958a22.jpeg'),
  ('e17d523d-036b-447b-ad07-1cb19835c5d1'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/e17d523d-036b-447b-ad07-1cb19835c5d1/directory/20261229-bf09266ea0e3.jpeg'),
  ('edd4b987-d4fe-4572-a2db-33a51fd0f184'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/edd4b987-d4fe-4572-a2db-33a51fd0f184/directory/20261229-9256a6d40d3f.jpeg'),
  ('f42f1cd1-4014-4769-8c17-c4a02d10892b'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/f42f1cd1-4014-4769-8c17-c4a02d10892b/directory/20261229-292a3966fec8.jpeg'),
  ('f53cd177-6bba-4615-8f6c-c01f0cb13cd9'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/f53cd177-6bba-4615-8f6c-c01f0cb13cd9/directory/20261229-2bba26a159b4.jpeg'),
  ('f9fbf6fc-ddae-4567-a8a7-22695d8dbaa9'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/f9fbf6fc-ddae-4567-a8a7-22695d8dbaa9/directory/20261229-a5f205dd5745.jpeg'),
  ('fc6633ca-f7a4-405e-9f0f-816220395c25'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/fc6633ca-f7a4-405e-9f0f-816220395c25/directory/20261229-da690d6c9008.jpeg'),
  ('fe1e2eb6-e8c8-4319-9854-dd0396cbefd1'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/fe1e2eb6-e8c8-4319-9854-dd0396cbefd1/directory/20261229-2eab1055b57a.png'),
  ('acd7a84d-9b60-5c81-86ba-ce557a41fd66'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/acd7a84d-9b60-5c81-86ba-ce557a41fd66/directory/20261229-c55e279a998a.jpeg'),
  ('e9ef8218-cfbf-586b-9642-49bf6d96384a'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/e9ef8218-cfbf-586b-9642-49bf6d96384a/directory/20261229-f917a057428e.png'),
  ('b239d1a3-1561-552c-b5b3-cba80c5e9e02'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/b239d1a3-1561-552c-b5b3-cba80c5e9e02/directory/20261229-f88d38d5f5a7.png'),
  ('435945a9-1727-58e6-bf3d-c5331ea85660'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/435945a9-1727-58e6-bf3d-c5331ea85660/directory/20261229-749acdc3e975.png')
  )
  UPDATE public.providers p SET logo_url = v.url
  FROM v WHERE p.id = v.id AND p.is_claimed = false AND (p.logo_url IS NULL OR p.logo_url = '');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 75 THEN RAISE EXCEPTION 'expected 75 logos filled, got %', n; END IF;
END $$;

-- 3. Muse's Instagram logo batch 1 (2026-12-29): 15 sent, 14 applied, Pink Perfection held (Hello Kitty character).
-- 2026-12-29: Instagram logos from Muse's batch 1, checked by eye. Fills blanks only; claimed untouched.
DO $$
DECLARE n int;
BEGIN
  WITH v(id, url) AS (VALUES
  ('cd0daadd-f1ab-4707-a1d2-5d6cc1e8ead7'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/cd0daadd-f1ab-4707-a1d2-5d6cc1e8ead7/directory/20261229-7a938ab75255.jpeg'),
  ('bba6acf1-4892-4fb9-9cdb-dd49ed876364'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/bba6acf1-4892-4fb9-9cdb-dd49ed876364/directory/20261229-f02ec0981c9b.jpeg'),
  ('bdf8ca0d-b98a-5d29-8d4d-d76699174d23'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/bdf8ca0d-b98a-5d29-8d4d-d76699174d23/directory/20261229-0ed6cc05bf8e.jpeg'),
  ('76b3040b-462f-4727-98d6-c28f8f343467'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/76b3040b-462f-4727-98d6-c28f8f343467/directory/20261229-10b9d6ca03b7.jpeg'),
  ('ac3dfc28-c510-4d2b-97d4-29610483f09e'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/ac3dfc28-c510-4d2b-97d4-29610483f09e/directory/20261229-478e9c76ab6c.jpeg'),
  ('f1452957-a2af-44d4-8d74-d5a76e079a16'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/f1452957-a2af-44d4-8d74-d5a76e079a16/directory/20261229-370d2f8a6751.jpeg'),
  ('613a92bb-c1ad-47d1-8c44-927614a0c952'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/613a92bb-c1ad-47d1-8c44-927614a0c952/directory/20261229-884de852dc98.jpeg'),
  ('3ea452c8-6038-402c-9a17-a5f560ff589e'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/3ea452c8-6038-402c-9a17-a5f560ff589e/directory/20261229-e6e114087a73.jpeg'),
  ('708af84b-5e1f-4d5a-a808-f5316f323064'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/708af84b-5e1f-4d5a-a808-f5316f323064/directory/20261229-1aa094ef06d4.jpeg'),
  ('91acc7f5-8468-4645-ab22-725acc0ac465'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/91acc7f5-8468-4645-ab22-725acc0ac465/directory/20261229-d9efcd2cbf1f.jpeg'),
  ('5afec81d-78cb-4d82-9e5e-265934c93594'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/5afec81d-78cb-4d82-9e5e-265934c93594/directory/20261229-5a87df3b313d.jpeg'),
  ('dfb8257b-8e26-4bb2-9870-dd007707d42f'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/dfb8257b-8e26-4bb2-9870-dd007707d42f/directory/20261229-87829ef95504.jpeg'),
  ('65c81b74-137b-4292-9a4f-490f94c33b3f'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/65c81b74-137b-4292-9a4f-490f94c33b3f/directory/20261229-16f20782aab4.jpeg'),
  ('d9d9024c-cb50-49c0-a4a1-013fc1bfb146'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/d9d9024c-cb50-49c0-a4a1-013fc1bfb146/directory/20261229-70d610ab4ca4.jpeg')
  )
  UPDATE public.providers p SET logo_url = v.url
  FROM v WHERE p.id = v.id AND p.is_claimed = false AND (p.logo_url IS NULL OR p.logo_url = '');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 14 THEN RAISE EXCEPTION 'expected 14 logos filled, got %', n; END IF;
END $$;

-- 4. Muse's Instagram logo batch, orders 51-100 (2026-12-29): 30 sent at 150px, 30 applied.
-- 2026-12-29: Instagram logos from Muse's batch 51-100 (150px), checked by eye. Fills blanks only; claimed untouched.
DO $$
DECLARE n int;
BEGIN
  WITH v(id, url) AS (VALUES
  ('9e1b643b-6bda-42f1-b881-a21b91a8f635'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/9e1b643b-6bda-42f1-b881-a21b91a8f635/directory/20261229-8142349db0c0.jpeg'),
  ('a6a6f846-324c-4239-b079-87db46ef3b83'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/a6a6f846-324c-4239-b079-87db46ef3b83/directory/20261229-98aca5688286.jpeg'),
  ('4a11f29e-7993-46d5-9db6-23cc6d7860e1'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/4a11f29e-7993-46d5-9db6-23cc6d7860e1/directory/20261229-00c79724d635.jpeg'),
  ('6ca0448f-d8b0-4fea-a7b6-c003acf3590f'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/6ca0448f-d8b0-4fea-a7b6-c003acf3590f/directory/20261229-5e20244e06f8.jpeg'),
  ('3258fd0b-a4ec-4d94-8e6f-19dee4087f72'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/3258fd0b-a4ec-4d94-8e6f-19dee4087f72/directory/20261229-530f1c9821cf.jpeg'),
  ('e72b5c08-c0db-529c-a79d-e1ee17642945'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/e72b5c08-c0db-529c-a79d-e1ee17642945/directory/20261229-0a46f0d924f4.jpeg'),
  ('d1bbaa15-1d9a-4ce7-8b5e-aa7d37a25307'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/d1bbaa15-1d9a-4ce7-8b5e-aa7d37a25307/directory/20261229-421f91f27c3a.jpeg'),
  ('9cbc29d2-2e1a-49b3-89b4-f42389422d6b'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/9cbc29d2-2e1a-49b3-89b4-f42389422d6b/directory/20261229-a292f928f102.jpeg'),
  ('ebbac889-e850-4463-b2ce-419b83ce9e57'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/ebbac889-e850-4463-b2ce-419b83ce9e57/directory/20261229-2696a1498964.jpeg'),
  ('e4cacf24-2ff5-47b6-b440-9440772dfb3e'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/e4cacf24-2ff5-47b6-b440-9440772dfb3e/directory/20261229-69b87e075138.jpeg'),
  ('d7481c26-b4ce-4060-8a50-d67efb7e39e1'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/d7481c26-b4ce-4060-8a50-d67efb7e39e1/directory/20261229-0c7834bac57d.jpeg'),
  ('3f9944ab-cc82-5b84-b6c2-5aa9393a0a5b'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/3f9944ab-cc82-5b84-b6c2-5aa9393a0a5b/directory/20261229-f64605868d26.jpeg'),
  ('5d448fd6-5c4a-49f7-8a50-a52357f1a07c'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/5d448fd6-5c4a-49f7-8a50-a52357f1a07c/directory/20261229-41d9aea0e369.jpeg'),
  ('79599835-72c1-5131-bf79-cf5ccc270810'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/79599835-72c1-5131-bf79-cf5ccc270810/directory/20261229-2ae0eac51963.jpeg'),
  ('f55d9d0c-e8a7-4615-bfdf-000e710a0b5f'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/f55d9d0c-e8a7-4615-bfdf-000e710a0b5f/directory/20261229-aa24b50f593c.jpeg'),
  ('bdd327db-adb5-4ee5-898d-46521c316a97'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/bdd327db-adb5-4ee5-898d-46521c316a97/directory/20261229-8f8cdf27c3b6.jpeg'),
  ('b7542004-7b84-4e38-b7e7-8781eee798f7'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/b7542004-7b84-4e38-b7e7-8781eee798f7/directory/20261229-27aba221745c.jpeg'),
  ('57f82ad6-61c9-4015-ab77-9b11e03bcdc1'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/57f82ad6-61c9-4015-ab77-9b11e03bcdc1/directory/20261229-20d835359ec2.jpeg'),
  ('699a1591-2b79-4df2-9f02-20728c2a3b38'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/699a1591-2b79-4df2-9f02-20728c2a3b38/directory/20261229-28277f205ce1.jpeg'),
  ('b59034bf-46b1-5feb-8c65-1e5f474dd609'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/b59034bf-46b1-5feb-8c65-1e5f474dd609/directory/20261229-5ed33c748eb1.jpeg'),
  ('63676f96-d36a-43e5-9fa7-0feebc8b4880'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/63676f96-d36a-43e5-9fa7-0feebc8b4880/directory/20261229-a1c9ed3f288c.jpeg'),
  ('41454643-e44d-4dee-b6ad-2f98c21ad8e4'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/41454643-e44d-4dee-b6ad-2f98c21ad8e4/directory/20261229-e5814f1adee6.jpeg'),
  ('2df5690d-cb67-409b-9686-1ebd49b7f790'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/2df5690d-cb67-409b-9686-1ebd49b7f790/directory/20261229-bfacc92705de.jpeg'),
  ('cc79473a-5e0b-4ce0-b998-c23ca6b934a6'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/cc79473a-5e0b-4ce0-b998-c23ca6b934a6/directory/20261229-931896ff3509.jpeg'),
  ('4f681936-2a75-474f-9d0b-e8aac0e7d5e6'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/4f681936-2a75-474f-9d0b-e8aac0e7d5e6/directory/20261229-07333028e8b0.jpeg'),
  ('c860f3a9-7714-401a-b3f1-6bf52283fcf1'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/c860f3a9-7714-401a-b3f1-6bf52283fcf1/directory/20261229-e0bbd5968ee4.jpeg'),
  ('e2460772-d09c-4f42-a1f8-ee6d443c1d3d'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/e2460772-d09c-4f42-a1f8-ee6d443c1d3d/directory/20261229-3bd6f2f47b4d.jpeg'),
  ('410c927b-5f62-54a1-94de-fe111108de07'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/410c927b-5f62-54a1-94de-fe111108de07/directory/20261229-7f391b5ba11c.jpeg'),
  ('11208f10-458a-4d09-b228-1c9cacef449e'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/11208f10-458a-4d09-b228-1c9cacef449e/directory/20261229-93cf4e29cd5f.jpeg'),
  ('db1362fa-8570-4053-b74e-4a259a801b0c'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/db1362fa-8570-4053-b74e-4a259a801b0c/directory/20261229-751c4df0facd.jpeg')
  )
  UPDATE public.providers p SET logo_url = v.url
  FROM v WHERE p.id = v.id AND p.is_claimed = false AND (p.logo_url IS NULL OR p.logo_url = '');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 30 THEN RAISE EXCEPTION 'expected 30 logos filled, got %', n; END IF;
END $$;

-- 5. Muse's Instagram logo batch, orders 101-150 (2026-12-29): 41 sent at 150px, 40 applied, HHC Babe held (too faint).
-- 2026-12-29: Instagram logos from Muse's batch 101-150 (150px), checked by eye. Fills blanks only; claimed untouched.
DO $$
DECLARE n int;
BEGIN
  WITH v(id, url) AS (VALUES
  ('e9fd429d-c6e7-4b02-ae51-a76a0c224e1f'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/e9fd429d-c6e7-4b02-ae51-a76a0c224e1f/directory/20261229-d0829d4ffe80.jpeg'),
  ('8bc4e951-4c1d-4836-beb4-2ea0b6d69c61'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/8bc4e951-4c1d-4836-beb4-2ea0b6d69c61/directory/20261229-b65b2b7d9710.jpeg'),
  ('b5d3fef5-6d7e-43a8-b15a-0912eb3ff29b'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/b5d3fef5-6d7e-43a8-b15a-0912eb3ff29b/directory/20261229-4dc1febcb63c.jpeg'),
  ('f5f6f2ca-d442-5b2e-b489-8b0cfce54cf1'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/f5f6f2ca-d442-5b2e-b489-8b0cfce54cf1/directory/20261229-5465103a8ab8.jpeg'),
  ('b4759a71-3e90-44e4-a9a3-ffd2703be2e5'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/b4759a71-3e90-44e4-a9a3-ffd2703be2e5/directory/20261229-b81739b56158.jpeg'),
  ('c05c28b9-031c-503c-95b6-2501674cca19'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/c05c28b9-031c-503c-95b6-2501674cca19/directory/20261229-ab8bdff89403.jpeg'),
  ('5fb6d923-68e7-45cf-b261-50ee4a7b7b82'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/5fb6d923-68e7-45cf-b261-50ee4a7b7b82/directory/20261229-43a5071cc82f.jpeg'),
  ('97d013be-8789-470d-9dc7-8b5b6ce8f956'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/97d013be-8789-470d-9dc7-8b5b6ce8f956/directory/20261229-0f1014cc6405.jpeg'),
  ('44136d8d-cf79-4079-a3f0-e04acb7bfff9'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/44136d8d-cf79-4079-a3f0-e04acb7bfff9/directory/20261229-792f0712811b.jpeg'),
  ('53ab333b-a7e1-48ff-91cc-b0e032e25f64'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/53ab333b-a7e1-48ff-91cc-b0e032e25f64/directory/20261229-4757af7e3665.jpeg'),
  ('4a1f91e6-1d5d-4144-bc1e-82a23c5bf54b'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/4a1f91e6-1d5d-4144-bc1e-82a23c5bf54b/directory/20261229-2ff46473ef67.jpeg'),
  ('1f979f88-3e48-47cd-b368-c4f4e21e3064'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/1f979f88-3e48-47cd-b368-c4f4e21e3064/directory/20261229-19f2fd21b019.jpeg'),
  ('051606fb-63af-4aa5-af2f-0d22cb71a3d7'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/051606fb-63af-4aa5-af2f-0d22cb71a3d7/directory/20261229-d617b0b22244.jpeg'),
  ('f6f67ebe-3866-40ba-84c5-29a6cb0f361d'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/f6f67ebe-3866-40ba-84c5-29a6cb0f361d/directory/20261229-883288e0de85.jpeg'),
  ('e1d398d6-6ee9-4b5e-b053-b21ede005c82'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/e1d398d6-6ee9-4b5e-b053-b21ede005c82/directory/20261229-507645d7f500.jpeg'),
  ('36d49bc8-201a-46eb-bc2a-38865222b7a6'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/36d49bc8-201a-46eb-bc2a-38865222b7a6/directory/20261229-27c68df6afc7.jpeg'),
  ('0a365d81-28ec-4362-bd03-eb0c7da0a9e0'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/0a365d81-28ec-4362-bd03-eb0c7da0a9e0/directory/20261229-02713c855e89.jpeg'),
  ('a9007db0-94b3-4a28-bc40-bce221f4469d'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/a9007db0-94b3-4a28-bc40-bce221f4469d/directory/20261229-a938a3f23905.jpeg'),
  ('c5b16654-7277-4c8b-98ed-5522160e9d18'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/c5b16654-7277-4c8b-98ed-5522160e9d18/directory/20261229-dc983fa48e51.jpeg'),
  ('47ffd47d-74bf-4be5-9755-374b12e4c195'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/47ffd47d-74bf-4be5-9755-374b12e4c195/directory/20261229-bf59ee72c752.jpeg'),
  ('94a41eee-e68a-4aca-947d-05694536cd80'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/94a41eee-e68a-4aca-947d-05694536cd80/directory/20261229-2c8b6cd27449.jpeg'),
  ('5857e971-37f4-4c04-b45c-8d68c8b0aa6d'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/5857e971-37f4-4c04-b45c-8d68c8b0aa6d/directory/20261229-8a7d39739362.jpeg'),
  ('0ac27484-6bdd-5b41-92b8-d29d8bf887ee'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/0ac27484-6bdd-5b41-92b8-d29d8bf887ee/directory/20261229-a220e06dd6d4.jpeg'),
  ('22d0506f-afcb-421f-8d20-98ba0eea927d'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/22d0506f-afcb-421f-8d20-98ba0eea927d/directory/20261229-0b70158cc9ad.jpeg'),
  ('ae2fb942-1e54-4c79-9f49-1f7dca3a86e1'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/ae2fb942-1e54-4c79-9f49-1f7dca3a86e1/directory/20261229-2e2660b92c7e.jpeg'),
  ('315ae3ee-ce24-406f-b4c1-812b7226801e'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/315ae3ee-ce24-406f-b4c1-812b7226801e/directory/20261229-d424b77c61f0.jpeg'),
  ('92e48e37-45fc-4e82-9241-2607e8e09bdc'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/92e48e37-45fc-4e82-9241-2607e8e09bdc/directory/20261229-d24fafa04283.jpeg'),
  ('40e57c9a-d5bd-4a0c-8ea7-5e8de9aaad29'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/40e57c9a-d5bd-4a0c-8ea7-5e8de9aaad29/directory/20261229-cadb4e5b648b.jpeg'),
  ('1200c81a-fa1f-4779-adc7-d73ffb052ce1'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/1200c81a-fa1f-4779-adc7-d73ffb052ce1/directory/20261229-082f2fa638ce.jpeg'),
  ('b6c46b8d-67ba-4d61-abe2-5f86b443b89e'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/b6c46b8d-67ba-4d61-abe2-5f86b443b89e/directory/20261229-e75849edb150.jpeg'),
  ('198c80b7-1608-4496-888d-31cd9a4b3d4a'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/198c80b7-1608-4496-888d-31cd9a4b3d4a/directory/20261229-0d89e129cdd7.jpeg'),
  ('8875ba5a-1410-4a47-a82b-ba8e3c6ee441'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/8875ba5a-1410-4a47-a82b-ba8e3c6ee441/directory/20261229-79f7358566d8.jpeg'),
  ('ba566e02-6c8b-41a5-b50a-3962647b85fe'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/ba566e02-6c8b-41a5-b50a-3962647b85fe/directory/20261229-934f4011e8c7.jpeg'),
  ('d661635e-bf5f-4163-bee2-5cb7e16a4524'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/d661635e-bf5f-4163-bee2-5cb7e16a4524/directory/20261229-a99e1697c18b.jpeg'),
  ('f1922d9b-1e75-5a26-95a2-5ee16d82f014'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/f1922d9b-1e75-5a26-95a2-5ee16d82f014/directory/20261229-454c99fc93a5.jpeg'),
  ('d4195203-5c39-41ff-8626-8e4fb497a837'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/d4195203-5c39-41ff-8626-8e4fb497a837/directory/20261229-b895f5745d92.jpeg'),
  ('33482da1-8044-5f1f-a890-c1eb059f0ac0'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/33482da1-8044-5f1f-a890-c1eb059f0ac0/directory/20261229-a8d7960668e1.jpeg'),
  ('be153314-5f56-4eb9-817e-2f536b1fa35a'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/be153314-5f56-4eb9-817e-2f536b1fa35a/directory/20261229-c1470d4f7b29.jpeg'),
  ('52d7236a-7b10-4cfc-967c-06b1ce190386'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/52d7236a-7b10-4cfc-967c-06b1ce190386/directory/20261229-d32c5adbd470.jpeg'),
  ('9dbe41b2-782d-4d37-b928-919d2a7ba59b'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/9dbe41b2-782d-4d37-b928-919d2a7ba59b/directory/20261229-260cb186c04d.jpeg')
  )
  UPDATE public.providers p SET logo_url = v.url
  FROM v WHERE p.id = v.id AND p.is_claimed = false AND (p.logo_url IS NULL OR p.logo_url = '');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 40 THEN RAISE EXCEPTION 'expected 40 logos filled, got %', n; END IF;
END $$;

-- 6. Muse's Instagram logo batch, orders 151-200 (2026-12-29): 42 sent at 150px, 38 applied; held: hzsnailbarr + ilashdoll (too faint), Lash Bar Cheltenham + styledbybritsuk (Christmas versions).
-- 2026-12-29: Instagram logos from Muse's batch 151-200 (150px), checked by eye. Fills blanks only; claimed untouched.
DO $$
DECLARE n int;
BEGIN
  WITH v(id, url) AS (VALUES
  ('925e71f3-869f-4085-a58d-649821ee3fa5'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/925e71f3-869f-4085-a58d-649821ee3fa5/directory/20261229-60e6e03cd401.jpeg'),
  ('81457042-e2c6-49e4-ae77-43ea64678900'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/81457042-e2c6-49e4-ae77-43ea64678900/directory/20261229-a34534e109bb.jpeg'),
  ('ae4a43ae-aa06-47ec-9635-4db2b12ea6e6'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/ae4a43ae-aa06-47ec-9635-4db2b12ea6e6/directory/20261229-eb8495c9f7fe.jpeg'),
  ('a553c6b8-3ada-52d5-baf0-4a880e5a1d89'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/a553c6b8-3ada-52d5-baf0-4a880e5a1d89/directory/20261229-d6c445757f82.jpeg'),
  ('47621273-1d58-4ffc-acc1-4852188f0970'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/47621273-1d58-4ffc-acc1-4852188f0970/directory/20261229-30477c459cd3.jpeg'),
  ('6952c20c-1cb5-4eaa-9ab4-3a81ec3fb546'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/6952c20c-1cb5-4eaa-9ab4-3a81ec3fb546/directory/20261229-6443f055c708.jpeg'),
  ('d8c8e06c-0daf-42f9-9c70-ed1b6cb236ca'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/d8c8e06c-0daf-42f9-9c70-ed1b6cb236ca/directory/20261229-513a46c9d9c4.jpeg'),
  ('d3619846-8b50-465a-846c-6054eda1f670'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/d3619846-8b50-465a-846c-6054eda1f670/directory/20261229-a78a1d03c414.jpeg'),
  ('464b9d0f-1ab8-449a-ae22-9512991ff4fa'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/464b9d0f-1ab8-449a-ae22-9512991ff4fa/directory/20261229-a9a52d7aa71f.jpeg'),
  ('28af536a-9f59-452c-9d40-f9c49f532d73'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/28af536a-9f59-452c-9d40-f9c49f532d73/directory/20261229-492817f47204.jpeg'),
  ('6f87a38c-46db-400c-ba7b-e87f8efe427e'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/6f87a38c-46db-400c-ba7b-e87f8efe427e/directory/20261229-1cef30f57e60.jpeg'),
  ('5da76288-3588-42ed-b973-1bd9fe286fd9'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/5da76288-3588-42ed-b973-1bd9fe286fd9/directory/20261229-591fd70f90cb.jpeg'),
  ('d7374abd-d139-413e-84b7-0314d9e7327f'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/d7374abd-d139-413e-84b7-0314d9e7327f/directory/20261229-85e58d276708.jpeg'),
  ('f61a7a10-913c-5533-ba95-06d8e60bd7d9'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/f61a7a10-913c-5533-ba95-06d8e60bd7d9/directory/20261229-129a3a586a10.jpeg'),
  ('397e11c7-e2e6-41f3-90e4-14eb6b1d7881'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/397e11c7-e2e6-41f3-90e4-14eb6b1d7881/directory/20261229-4b120ff68b10.jpeg'),
  ('f4afeb4f-bbc0-4834-b3da-f46e92adb4e4'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/f4afeb4f-bbc0-4834-b3da-f46e92adb4e4/directory/20261229-9bf35d432bd2.jpeg'),
  ('25ae32d8-a54d-4e3c-a469-72b00d9c046e'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/25ae32d8-a54d-4e3c-a469-72b00d9c046e/directory/20261229-60c811574279.jpeg'),
  ('a9416249-6e9a-4d16-828c-a1f009fd17a0'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/a9416249-6e9a-4d16-828c-a1f009fd17a0/directory/20261229-f008c38ed25d.jpeg'),
  ('eeb990c0-6282-47b7-bbc7-b04e182731a0'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/eeb990c0-6282-47b7-bbc7-b04e182731a0/directory/20261229-18f949d2fffa.jpeg'),
  ('e21384d7-7d77-43d2-b13b-d07f085a1615'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/e21384d7-7d77-43d2-b13b-d07f085a1615/directory/20261229-c5fda326c3e5.jpeg'),
  ('55e493f3-d65d-50ed-9aaa-e6988bc1c1bc'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/55e493f3-d65d-50ed-9aaa-e6988bc1c1bc/directory/20261229-ab2ca2ebfc44.jpeg'),
  ('ea55e42f-364e-4cff-a90c-b6f9dfc1e424'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/ea55e42f-364e-4cff-a90c-b6f9dfc1e424/directory/20261229-5b854201dae8.jpeg'),
  ('b5bb7dbf-5a6c-4230-b527-1f4921618a2b'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/b5bb7dbf-5a6c-4230-b527-1f4921618a2b/directory/20261229-0ede586e9f3a.jpeg'),
  ('4905e8a6-2101-434f-b70a-67ce33c3ea16'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/4905e8a6-2101-434f-b70a-67ce33c3ea16/directory/20261229-d18dff1418ab.jpeg'),
  ('e8922a55-3ffe-50ae-bf82-0698c3b183ed'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/e8922a55-3ffe-50ae-bf82-0698c3b183ed/directory/20261229-be1215ee6d6c.jpeg'),
  ('3d39f9e4-d131-41ba-ae43-83775118bbe8'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/3d39f9e4-d131-41ba-ae43-83775118bbe8/directory/20261229-efa7d0137204.jpeg'),
  ('eb517a3f-3eea-4067-aed1-59df905ee82f'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/eb517a3f-3eea-4067-aed1-59df905ee82f/directory/20261229-4ce2c2aa1a5c.jpeg'),
  ('1c90dbe1-dd01-446b-8dc6-64491a52ab2b'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/1c90dbe1-dd01-446b-8dc6-64491a52ab2b/directory/20261229-dc6ab2a1e189.jpeg'),
  ('05b99de0-9910-473a-b7c9-80193c8bb8a9'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/05b99de0-9910-473a-b7c9-80193c8bb8a9/directory/20261229-5dcca2469b1c.jpeg'),
  ('4a3c7d39-11d6-5299-9443-b0b22d220a27'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/4a3c7d39-11d6-5299-9443-b0b22d220a27/directory/20261229-5c6a19ffd82f.jpeg'),
  ('8448a1a6-6dd6-489f-bbf0-e27808990f79'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/8448a1a6-6dd6-489f-bbf0-e27808990f79/directory/20261229-ea48c89d4ea4.jpeg'),
  ('ac04f409-7c37-4e40-b9f5-eba5adc34309'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/ac04f409-7c37-4e40-b9f5-eba5adc34309/directory/20261229-f6b6341e2c92.jpeg'),
  ('1cec9333-38f6-4d9d-9067-4627dac24e4f'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/1cec9333-38f6-4d9d-9067-4627dac24e4f/directory/20261229-aa501167cb47.jpeg'),
  ('f8974aa3-2fca-462c-9238-bb1ff25d8ac1'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/f8974aa3-2fca-462c-9238-bb1ff25d8ac1/directory/20261229-6c6fd036963a.jpeg'),
  ('dfd41a40-74e9-4425-9ca5-52da26d9718e'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/dfd41a40-74e9-4425-9ca5-52da26d9718e/directory/20261229-0c2794819033.jpeg'),
  ('70c5c978-4c55-4bf4-a82c-21fbe4b5493b'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/70c5c978-4c55-4bf4-a82c-21fbe4b5493b/directory/20261229-855540a24dfd.jpeg'),
  ('9d788e19-71d3-4f69-8a75-ec3ba43744f4'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/9d788e19-71d3-4f69-8a75-ec3ba43744f4/directory/20261229-f64d2bd27551.jpeg'),
  ('8fc0356a-78ba-486b-b894-ab7a4737dee9'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/8fc0356a-78ba-486b-b894-ab7a4737dee9/directory/20261229-39a1c06cde00.jpeg')
  )
  UPDATE public.providers p SET logo_url = v.url
  FROM v WHERE p.id = v.id AND p.is_claimed = false AND (p.logo_url IS NULL OR p.logo_url = '');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 38 THEN RAISE EXCEPTION 'expected 38 logos filled, got %', n; END IF;
END $$;

-- 7. Muse's Instagram logo batch, orders 201-256 (2026-12-29), finishing batch 1: 30 sent at 150px, 27 applied (dollysglamhaus: grey corner mark painted white); held: melaxnails (photo of a person), fjfacess (Santa hat), lacedbyprize (too faint on black).
-- 2026-12-29: Instagram logos from Muse's batch 201-256 (150px), checked by eye. Fills blanks only; claimed untouched.
DO $$
DECLARE n int;
BEGIN
  WITH v(id, url) AS (VALUES
  ('47013b8a-1ed8-4cf8-bcbd-4946fe6c19fa'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/47013b8a-1ed8-4cf8-bcbd-4946fe6c19fa/directory/20261229-5cbc92dcadd3.jpeg'),
  ('e69b2656-5036-464b-a998-6e0f5f1346be'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/e69b2656-5036-464b-a998-6e0f5f1346be/directory/20261229-5188718e6d35.jpeg'),
  ('57dd937b-9572-4327-ac99-af482efd38b4'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/57dd937b-9572-4327-ac99-af482efd38b4/directory/20261229-6fdf620b2e51.jpeg'),
  ('2c5f8d1f-de29-43a0-adf5-65f8eaa50f7f'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/2c5f8d1f-de29-43a0-adf5-65f8eaa50f7f/directory/20261229-14401f0bda30.jpeg'),
  ('71854ab4-382b-49bd-880c-735e453a70f4'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/71854ab4-382b-49bd-880c-735e453a70f4/directory/20261229-ea5f29981100.jpeg'),
  ('84924ca7-3278-4901-82a8-feb93e647548'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/84924ca7-3278-4901-82a8-feb93e647548/directory/20261229-405ab7168125.jpeg'),
  ('5412dd6c-2502-50b8-b45a-c5c3339156e1'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/5412dd6c-2502-50b8-b45a-c5c3339156e1/directory/20261229-c25b26c13c06.jpeg'),
  ('96ae9e90-cefb-4b7a-9d4c-e06ae92a1661'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/96ae9e90-cefb-4b7a-9d4c-e06ae92a1661/directory/20261229-6f5f99d4022a.jpeg'),
  ('d3982319-2642-49bb-8697-c96810dfc9b5'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/d3982319-2642-49bb-8697-c96810dfc9b5/directory/20261229-2dede8771c87.jpeg'),
  ('05e1738e-5ae7-4e39-b7a4-ea35ca2a7b91'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/05e1738e-5ae7-4e39-b7a4-ea35ca2a7b91/directory/20261229-c5df3afcce34.jpeg'),
  ('b4383c3b-22fe-4529-a279-8d353d82cd32'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/b4383c3b-22fe-4529-a279-8d353d82cd32/directory/20261229-78c6e48179ba.jpeg'),
  ('d4da32a1-b84b-4d00-b925-5bc985488bf1'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/d4da32a1-b84b-4d00-b925-5bc985488bf1/directory/20261229-c6a1f8d91131.jpeg'),
  ('f63bde57-0514-4a6a-97b7-e638764ed735'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/f63bde57-0514-4a6a-97b7-e638764ed735/directory/20261229-7a967d89d209.jpeg'),
  ('339f7627-5f92-4333-aa67-2f792fbe0b54'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/339f7627-5f92-4333-aa67-2f792fbe0b54/directory/20261229-d5d572e3909a.jpeg'),
  ('50feb103-b83d-598a-9f78-4ced16787b9e'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/50feb103-b83d-598a-9f78-4ced16787b9e/directory/20261229-6ca24830d5bf.jpeg'),
  ('c987a3c4-f404-4fae-b740-89db78c61062'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/c987a3c4-f404-4fae-b740-89db78c61062/directory/20261229-d725482618e0.jpeg'),
  ('7f638be6-7157-4cff-9c8f-0d4e15a610f9'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/7f638be6-7157-4cff-9c8f-0d4e15a610f9/directory/20261229-aa2fa7d00739.jpeg'),
  ('d1e15124-b6bd-4b0d-9553-14f25ab5eacd'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/d1e15124-b6bd-4b0d-9553-14f25ab5eacd/directory/20261229-c572bd04f622.jpeg'),
  ('6a39cf0a-e542-41e9-b109-06a40a4f4475'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/6a39cf0a-e542-41e9-b109-06a40a4f4475/directory/20261229-5d20be6ed76f.jpeg'),
  ('3180cff9-6ace-47b3-9c5b-60f2224c06ae'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/3180cff9-6ace-47b3-9c5b-60f2224c06ae/directory/20261229-5d20be6ed76f.jpeg'),
  ('503ad0fe-5262-4ad2-b53a-54e98326975b'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/503ad0fe-5262-4ad2-b53a-54e98326975b/directory/20261229-b2668411ba1a.jpeg'),
  ('ad87e8f5-8084-46b8-bea3-123d0927676a'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/ad87e8f5-8084-46b8-bea3-123d0927676a/directory/20261229-5ff29cbd07e8.jpeg'),
  ('5fee2e35-e8eb-4cdb-a53d-9ee9d42a798c'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/5fee2e35-e8eb-4cdb-a53d-9ee9d42a798c/directory/20261229-3b660dc9a10a.jpeg'),
  ('d54ead29-b110-420e-81bb-23ed04633ce9'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/d54ead29-b110-420e-81bb-23ed04633ce9/directory/20261229-b8b244d752b1.jpeg'),
  ('51914da9-1a47-4d7c-92ad-f5a492aaa935'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/51914da9-1a47-4d7c-92ad-f5a492aaa935/directory/20261229-eae786849ce5.jpeg'),
  ('b70c806a-146e-429c-85cc-95d90f41ee7f'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/b70c806a-146e-429c-85cc-95d90f41ee7f/directory/20261229-f570b1677c28.jpeg'),
  ('e69db7a7-56e6-4de4-b5d7-3a11467fe91b'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/e69db7a7-56e6-4de4-b5d7-3a11467fe91b/directory/20261229-ef97bec8f43c.jpeg')
  )
  UPDATE public.providers p SET logo_url = v.url
  FROM v WHERE p.id = v.id AND p.is_claimed = false AND p.is_active = true AND (p.logo_url IS NULL OR p.logo_url = '');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 27 THEN RAISE EXCEPTION 'expected 27 logos filled, got %', n; END IF;
END $$;

-- 8. Instagram logo batch 2 (200 requested, 2026-12-29): 1 clean logo came back, Wigs by Shariat (order 184, @wigsbyshariat); the other 199 produced no clean logo and stay blank.
-- 2026-12-29: Instagram logo batch 2 (200 requested): 1 clean logo came back, Wigs by Shariat (order 184). The other 199 produced no clean logo and stay blank. Fills blanks only; claimed untouched.
DO $$
DECLARE n int;
BEGIN
  UPDATE public.providers p SET logo_url = 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/a47bdff8-cfaf-50e3-b9af-e10f978aecd2/directory/20261229-09d283c5344e.jpeg'
  WHERE p.id = 'a47bdff8-cfaf-50e3-b9af-e10f978aecd2'::uuid AND p.is_claimed = false AND p.is_active = true AND (p.logo_url IS NULL OR p.logo_url = '');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN RAISE EXCEPTION 'expected 1 logo filled, got %', n; END IF;
END $$;

-- 9. Instagram logo batch 3 (200 requested, 2026-12-29): 7 clean logos came back and were filled; the other 193 produced no clean logo and stay blank. Linas Lashbar's and Rina's Luxe Aesthetics' files were swapped in the zip: each logo went to the business its artwork names. Wavi London's phone status bar was painted white.
-- 2026-12-29: Instagram logo batch 3 (200 requested): 7 clean logos came back; the other 193 produced no clean logo and stay blank. Fills blanks only; claimed untouched.
DO $$
DECLARE n int;
BEGIN
  WITH v(id, url) AS (VALUES
  ('7909a653-2ca6-483b-a17d-fe2de69f81d4'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/7909a653-2ca6-483b-a17d-fe2de69f81d4/directory/20261229-421f1c3f7312.jpeg'),
  ('da491b71-40f4-4165-a188-26ee4a43979b'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/da491b71-40f4-4165-a188-26ee4a43979b/directory/20261229-673ae32a86a9.jpeg'),
  ('73588b6f-ca04-4166-ae8c-96a7e5fe0a21'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/73588b6f-ca04-4166-ae8c-96a7e5fe0a21/directory/20261229-68b7bfbc1bd0.jpeg'),
  ('a5bab4be-b94a-4c6f-bbf6-927d026a5f1c'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/a5bab4be-b94a-4c6f-bbf6-927d026a5f1c/directory/20261229-667a2735f2b8.jpeg'),
  ('245a1bde-d603-402a-85a7-772dcca38abb'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/245a1bde-d603-402a-85a7-772dcca38abb/directory/20261229-9be132fee38b.jpeg'),
  ('8b0b9d4b-010c-4d42-852c-4dd584e6f2eb'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/8b0b9d4b-010c-4d42-852c-4dd584e6f2eb/directory/20261229-5a6cfb04c64b.jpeg'),
  ('5f7f7faa-591a-4ed8-a7ec-70adcba83a1b'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/5f7f7faa-591a-4ed8-a7ec-70adcba83a1b/directory/20261229-cc7f14dd1a09.jpeg')
  )
  UPDATE public.providers p SET logo_url = v.url
  FROM v WHERE p.id = v.id AND p.is_claimed = false AND p.is_active = true AND (p.logo_url IS NULL OR p.logo_url = '');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 7 THEN RAISE EXCEPTION 'expected 7 logos filled, got %', n; END IF;
END $$;

-- 10. New listing BySHAN UK (2026-12-29, owner's request): booking page byshanuk.as.me read (live, GB, GBP, 14 services); not already listed. Planner trial clean, then this import:
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '90s';

-- 3. new listings; skips any whose id, slug, Instagram or link is already here
INSERT INTO public.providers
  (id, slug, display_name, service_category, service_categories, custom_service_type, location_text, business_type,
   instagram, website, external_booking_url, booking_mode, source_url, source, source_site, logo_url,
   is_active, is_claimed, scraped_at, scraped_fields)
SELECT v.id::uuid, v.slug, v.name, v.category, v.categories, v.label, v.location, v.business_type,
       v.instagram, v.link, v.link, 'external', v.link, 'scraped', 'beautyproviderssheet', v.logo_url,
       TRUE, FALSE, NOW(), v.scraped_fields
FROM (VALUES
('61b5120a-bd31-538a-b0ff-237cf57f4e6a','byshan-uk-hair','BySHAN UK','HAIR',ARRAY['HAIR'],'Hair: wig installs & customisation (frontal and closure units), sew-ins, wig maintenance & styling','East London, RM8',NULL,'byshanuk','https://byshanuk.as.me/schedule/f845314d',NULL,ARRAY['display_name','service_category','location_text','instagram','website'])
) AS v(id, slug, name, category, categories, label, location, business_type, instagram, link, logo_url, scraped_fields)
WHERE NOT EXISTS (
  SELECT 1 FROM public.providers p
  WHERE p.id = v.id::uuid OR p.slug = v.slug OR p.website = v.link OR p.external_booking_url = v.link
     OR lower(p.instagram) = v.instagram);

-- 4. stop, and undo all of it, if any logo hasn't been uploaded
DO $$
DECLARE missing int;
BEGIN
  SELECT count(*) INTO missing FROM public.providers p
  WHERE p.logo_url LIKE 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/%/directory/20261229-%'
    AND NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'provider-logos' AND o.name = substr(p.logo_url, 82));
  IF missing > 0 THEN RAISE EXCEPTION '% logos are not uploaded yet', missing; END IF;
END $$;

COMMIT;

-- 2026-12-29: menu for BySHAN UK, read from its Acuity page (14 services, 21 add-ons); no training/class lines.
BEGIN;
INSERT INTO public.listing_menus (provider_id, source_system, source_url, read_at, about, opening_hours, add_ons, currency, service_count, price_min, price_max)
SELECT m.provider_id, m.source_system, m.source_url, m.read_at, m.about, m.opening_hours, m.add_ons, m.currency, m.service_count, m.price_min, m.price_max
FROM jsonb_to_recordset('[{"provider_id": "61b5120a-bd31-538a-b0ff-237cf57f4e6a", "source_system": "acuity", "source_url": "https://byshanuk.as.me/schedule/f845314d", "read_at": "2026-12-29T19:46:00Z", "about": null, "opening_hours": [], "add_ons": [{"name": "Beach Waves", "price": 15.0, "duration_min": 35}, {"name": "Bob Cut", "price": 10.0, "duration_min": 15}, {"name": "Crimps", "price": 25.0, "duration_min": 45}, {"name": "Curling", "price": 15.0, "duration_min": 30}, {"name": "Curling (KEEPING THE PINS IN HAIR)", "price": 20.0, "duration_min": 30}, {"name": "Curls + Layers", "price": 25.0, "duration_min": 40}, {"name": "Curls + Layers (KEEPING THE PINS IN HAIR)", "price": 30.0, "duration_min": 40}, {"name": "Dye to Jet Black", "price": 35.0, "duration_min": 0}, {"name": "Dye to red/burgundy", "price": 35.0, "duration_min": 0}, {"name": "Emergency Appointment", "price": 20.0, "duration_min": 0}, {"name": "Extra Bundle", "price": 15.0, "duration_min": 25}, {"name": "Half up half down", "price": 10.0, "duration_min": 15}, {"name": "Holiday slot (Dec 23rd, 24th, 26th, 31st, 1st)", "price": 15.0, "duration_min": 0}, {"name": "Layers", "price": 10.0, "duration_min": 15}, {"name": "Out of hours (before 11am / after 6pm)", "price": 15.0, "duration_min": 0}, {"name": "Same day appointment (customisation)", "price": 35.0, "duration_min": 45}, {"name": "Silent Appointment", "price": 0.0, "duration_min": 0}, {"name": "Sunday Appointment", "price": 15.0, "duration_min": 0}, {"name": "Wig Cornrows", "price": 15.0, "duration_min": 45}, {"name": "Wig touch up within 12 days of install (not reinstall!)", "price": 10.0, "duration_min": 20}, {"name": "Wig wash", "price": 15.0, "duration_min": 0}], "currency": "GBP", "service_count": 14, "price_min": 35.0, "price_max": 90.0}]'::jsonb) AS m(provider_id uuid, source_system text, source_url text, read_at timestamptz, about text, opening_hours text[], add_ons jsonb, currency text, service_count int, price_min numeric, price_max numeric)
JOIN public.providers p ON p.id = m.provider_id AND p.is_claimed = false AND p.is_active = true
ON CONFLICT (provider_id) DO NOTHING;
INSERT INTO public.listing_services (provider_id, position, section, name, description, price, price_from, price_text, deposit, duration_min)
SELECT s.provider_id, s.position, s.section, s.name, s.description, s.price, s.price_from, s.price_text, s.deposit, s.duration_min
FROM jsonb_to_recordset('[{"provider_id": "61b5120a-bd31-538a-b0ff-237cf57f4e6a", "position": 0, "section": "Contactless Services", "name": "Frontal Customisation Unit", "description": "NOTE: Select booking for the day of collection. Drop-off must be made a minimum of 4 days before the selected pickup\nThis service includes:\n- Bleaching the knots\n- Basic Styling\n- Plucking\nNOTE: THIS DOES NOT INCLUDE THE INSTALL", "price": 50.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 60}, {"provider_id": "61b5120a-bd31-538a-b0ff-237cf57f4e6a", "position": 1, "section": "Contactless Services", "name": "Closure Customisation Unit", "description": "NOTE: Select booking for the day of collection. Drop-off must be made a minimum of 4 days before the selected pickup\nThis service includes:\n- Bleaching the knots\n- Basic Styling\n- Plucking\nNOTE: THIS DOES NOT INCLUDE THE INSTALL", "price": 50.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 60}, {"provider_id": "61b5120a-bd31-538a-b0ff-237cf57f4e6a", "position": 2, "section": "OUR COLLECTION DEAL", "name": "OUR COLLECTION DEAL", "description": "- Perfect for those who prefer a more convenient experience—no need to drop off your units. - Simply arrive at your appointment worry-free, knowing everything is taken care of.\n- This deal is strictly for units from our collection (@theebundlehaven) that have been purchased from us.\nPurchase must be made at least 7 working days before your desired appointment date. \nNOTE: If you have booked this appointment and you have not purchased hair from us, your appointment may be at risk of cancellation", "price": 50.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 180}, {"provider_id": "61b5120a-bd31-538a-b0ff-237cf57f4e6a", "position": 3, "section": "Sew-Ins", "name": "Middle part sew-in", "description": "This service includes:\n- Braid down\n- Protective net (optional)\n- Basic styling\n- 3 Bundles required", "price": 75.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 270}, {"provider_id": "61b5120a-bd31-538a-b0ff-237cf57f4e6a", "position": 4, "section": "Sew-Ins", "name": "Side part sew-in", "description": "This service includes:\n- Braid down\n- Protective net (optional)\n- Basic styling\n- 3 Bundles required", "price": 75.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 270}, {"provider_id": "61b5120a-bd31-538a-b0ff-237cf57f4e6a", "position": 5, "section": "Sew-Ins", "name": "Closure sew-in", "description": "This service includes:\n- Customisation of closure\n- Braid down\n- Protective net (optional)\n- Basic styling\n- 3 Bundles required", "price": 80.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 270}, {"provider_id": "61b5120a-bd31-538a-b0ff-237cf57f4e6a", "position": 6, "section": "Wig Installs", "name": "Custom Made Lace Frontal Unit", "description": "This service includes:\n- construction of wig\n- bleaching the knots\n- plucking\n- installation\n- Straightening", "price": 90.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 180}, {"provider_id": "61b5120a-bd31-538a-b0ff-237cf57f4e6a", "position": 7, "section": "Wig Installs", "name": "Custom Made Closure Unit", "description": "This service includes:\n- construction of wig\n- bleaching the knots\n- plucking\n- installation\n- Straightening", "price": 85.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 150}, {"provider_id": "61b5120a-bd31-538a-b0ff-237cf57f4e6a", "position": 8, "section": "Wig Installs", "name": "Premade Frontal Unit", "description": "This service includes:\n- Bleaching the knots\n- Plucking\n- Installation\n- Straightening \nNOTE: THIS ONLY APPLIES FOR FACTORY READY MADE WIGS NOT HANDMADE", "price": 75.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 180}, {"provider_id": "61b5120a-bd31-538a-b0ff-237cf57f4e6a", "position": 9, "section": "Wig Installs", "name": "Pre Made Closure Unit", "description": "(4x4) (5x5) (6x6) etc. \nThis service includes:\n- Bleaching the knots\n- Plucking\n- Installation\n- Straightening \nNOTE: THIS ONLY APPLIES FOR FACTORY READY MADE WIGS NOT HANDMADE", "price": 70.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 150}, {"provider_id": "61b5120a-bd31-538a-b0ff-237cf57f4e6a", "position": 10, "section": "Wig Maintenance", "name": "Frontal / Closure replacement + Installation", "description": "This service includes:\n- bleaching knots\n- plucking\n- installation\n- Sewing in new frontal onto wig\n- sewing loose tracks\n- Straightening", "price": 75.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 180}, {"provider_id": "61b5120a-bd31-538a-b0ff-237cf57f4e6a", "position": 11, "section": "Wig Maintenance", "name": "Reinstall (not initially done by me)", "description": "This service includes:\n- Frontal being glued down\n- basic styling\nNOTE: Lace must be clean from any glue and wig must be washed from previous products in order to book this service", "price": 65.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 150}, {"provider_id": "61b5120a-bd31-538a-b0ff-237cf57f4e6a", "position": 12, "section": "Wig Maintenance", "name": "Reinstall on unit customised by me", "description": "This service includes:\n- Frontal being glued down\n- basic styling\nNOTE: Lace must be clean from any glue and wig must be washed from previous products in order to book this service", "price": 60.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 150}, {"provider_id": "61b5120a-bd31-538a-b0ff-237cf57f4e6a", "position": 13, "section": "Wig Maintenance", "name": "STYLING", "description": "Looking to refresh your look? This service is specifically for clients who need styling for an already installed wig or sew in.\nIt doesn’t matter whether your unit or install was done by me or another stylist — everyone is welcome to book for a styling appointment!\nPlease ensure your wig or sew-in is already installed and ready to be styled before booking.", "price": 35.0, "price_from": false, "price_text": null, "deposit": null, "duration_min": 45}]'::jsonb) AS s(provider_id uuid, position int, section text, name text, description text, price numeric, price_from boolean, price_text text, deposit numeric, duration_min int)
WHERE EXISTS (SELECT 1 FROM public.listing_menus lm WHERE lm.provider_id = s.provider_id)
ON CONFLICT (provider_id, position) DO NOTHING;
COMMIT;

-- 11. Instagram logo batch 4 (137 requested, 2026-12-29): 2 clean logos came back and were filled, BySHAN UK (order 1) and Versari Beauty Paisley (order 38); artwork matched each business, no swap or clean-up. The other 135 produced no clean logo and stay blank (checked on live: 135 of the 137 still blank).
-- 2026-12-29: Instagram logo batch 4 (137 requested): 2 clean logos came back; the other 135 produced no clean logo and stay blank. Fills blanks only; claimed untouched.
DO $$
DECLARE n int;
BEGIN
  WITH v(id, url) AS (VALUES
  ('61b5120a-bd31-538a-b0ff-237cf57f4e6a'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/61b5120a-bd31-538a-b0ff-237cf57f4e6a/directory/20261229-c5ac43fc1ed0.jpeg'),
  ('646a1339-2fea-4775-aeaa-ea7574b1d7f5'::uuid, 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/646a1339-2fea-4775-aeaa-ea7574b1d7f5/directory/20261229-f840338b76f2.jpeg')
  )
  UPDATE public.providers p SET logo_url = v.url
  FROM v WHERE p.id = v.id AND p.is_claimed = false AND p.is_active = true AND (p.logo_url IS NULL OR p.logo_url = '');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 2 THEN RAISE EXCEPTION 'expected 2 logos filled, got %', n; END IF;
END $$;

-- 12. No-Instagram follow-up (2026-12-30): Muse checked all 100 listings in no-instagram-no-logo-2026-12-29.csv.
-- 41 verified handles filled (blank only) and 9 clean logos filled for orders 52, 53, 62, 63, 64, 66, 67, 72, 73;
-- the other 32 got the handle only. The remaining 59 had no verified handle and were left untouched; the 28 on hold were not touched.
-- Crownedbymxs.Jay's logo had an "Oola AI" app mark in the corner, painted out in the surrounding colour. Outcome per row:
-- scripts/listing-import/ig-logo-requests/no-instagram-results-2026-12-30.csv
DO $$ DECLARE n int; BEGIN
  WITH v(id, name, handle) AS (VALUES
    ('1e8381bb-5757-4811-84f0-a9a2dc021911'::uuid, 'Nail''d It Clapham', 'wenaildit'),
    ('1c34276e-3368-4c82-bbdf-3efdbc377cb6'::uuid, 'Sassy and Classy Hairbraiding', 'sassyandclassy_hairbraiding'),
    ('3f7b2fd8-fa27-4846-9aeb-09ab7cfc93a6'::uuid, 'The Nail Girl', 'thenailgirlmcr'),
    ('71aa9427-8647-4692-8091-7a4837631c8e'::uuid, 'The Beauty House', 'thebeautyhousecn'),
    ('0ea2f891-9f8f-4b30-a73e-09ea6bd3979e'::uuid, 'Reflect Beauty', 'reflect_beauty_chester'),
    ('77380a3f-b383-44c9-9225-41c27fbca7c7'::uuid, 'BeautybyEll', 'beautybyell24'),
    ('e0ae08c7-c984-4d3e-a50d-c997a6efe010'::uuid, 'Ashley Michelle', 'ashley_michelle_beauty'),
    ('268f2724-1b7f-4a70-886e-98af717bf135'::uuid, 'Lashes by Valeria', 'lashesbyvaleria22'),
    ('7e5d6cac-3f95-4a79-864c-c53c347304c5'::uuid, 'BIYU Lash Hanover Sq.', 'biyulash'),
    ('fa2251f9-9373-4590-8783-6e786c1a2107'::uuid, 'Beauty Pod', 'beautypodedinburgh'),
    ('601a647e-02bf-444c-8285-e79956fb1ccb'::uuid, 'Finesse Hair & Beauty', 'finessehairandbeauty_bycoco'),
    ('36bb73eb-f47b-4f73-897b-90804db39595'::uuid, 'Moskat Nail Studio', 'diana.moskat'),
    ('2f21af2e-cf06-44d0-a522-450eab2229d5'::uuid, 'Skin Space Skincare', 'skinspaceuk'),
    ('57c91a58-9b3c-44a6-8643-9912abd1c8d4'::uuid, 'Primalashes Mayfair', 'primalashes'),
    ('bb72f57f-e36e-46e5-956a-8e766dbcf727'::uuid, 'Prima Aesthetics', 'prima.aesthetics'),
    ('75c5abb9-20a5-4f6d-818a-c92d56548496'::uuid, 'bldstudio', 'bldstudiouk'),
    ('79880bc7-da9f-46d1-85ff-d187ef28ea0e'::uuid, 'Hair by Hannah', 'hairbyhannah34'),
    ('06f0db31-e813-4d99-9ae4-f7ca4a8e6860'::uuid, 'Lashes By Liberty', 'lashes_by_liberty'),
    ('faec871b-86f8-45cb-84df-0a998abb261d'::uuid, 'Zen - Beauty & Wellbeing', 'zen.beautyandwellbeing'),
    ('a4f8d297-9758-4ba8-a1f3-75a0ea9fccc0'::uuid, 'Bellinda', '_allinonebeauty_'),
    ('1fa6f1a7-b717-45b9-a951-0fa68063163f'::uuid, 'JA Hair UK', 'jahairruk'),
    ('3b295b36-ec0a-477c-96c2-f681f351b924'::uuid, 'S&Q Beauty Plaza', 'sqbeautyplaza'),
    ('e5ec2aeb-8ea7-4699-8676-c62e772d230f'::uuid, 'tori.styless', 'tori.styless'),
    ('1f651660-ed31-4636-9d24-497726f9048d'::uuid, 'Crownedbymxs.Jay', 'crownedbymxs.jay'),
    ('9aecdb6c-e3fc-4963-80f0-091a639433e4'::uuid, 'Haus of Cheveux', 'hausofcheveux'),
    ('f0a36bdd-ab99-48cd-82d2-91dfed989254'::uuid, 'Taimless Hair', 'taimlesshair'),
    ('6cc11505-0354-4935-9782-43e5a69efc41'::uuid, 'ByKB', 'byykb_'),
    ('861e61f1-675d-4411-83d3-d15493e1afb1'::uuid, 'NAILS BY SABI', 'officialnailsbysabi'),
    ('bb873bb9-0b42-44bc-8ca2-58bcd0e10e5a'::uuid, 'Monise Borges Nails City Center', 'naildesignmoniseborges'),
    ('a6e2b373-be95-4bb1-a6e2-6909fa014793'::uuid, 'lashvibe', 'lashviibe'),
    ('e1da92c3-c3e0-4fc0-abb8-1a822c2acc68'::uuid, 'T.lashes Eyelash and Eyebrows Extensions', 't.lashess'),
    ('bdb59e98-d2ba-4dea-abc6-9b03b5434c41'::uuid, 'Peaches Beauty Studio', 'peachesbeautystudio_'),
    ('d0e536b1-5713-46f9-8945-1bd6e3e2a5c0'::uuid, 'Ilashes Of Nottingham', 'aurora_aesthetics_nottingham'),
    ('dbf27c63-6572-4f15-9575-786547b4476e'::uuid, 'Lashes by Alexandra', 'aalexutza9003'),
    ('03deb968-3f15-4384-86e7-20b80bff6528'::uuid, 'Mur.Mur nails studio', 'the.gentle.manicurist'),
    ('62cb84fe-74d0-447c-bfbe-22fa8e7a6a9e'::uuid, 'Spider nails', 'emily_tuan_nails'),
    ('0c07ad80-843b-4d59-868f-c0350b905254'::uuid, 'MaxieAllure', 'maxieallure'),
    ('ac2e719f-5a19-414c-9741-30670a0fad09'::uuid, 'Abby Nails', 'abby_nails1998'),
    ('3bf9118e-6b32-4725-aff1-f60950e650b8'::uuid, 'Holborn Nails & Beauty', 'holbornnails'),
    ('9477cbf6-1d94-40c9-b533-b4924c93d44b'::uuid, 'The Cloud Nail Art Knightsbridge', 'thecloud.nailartstudio'),
    ('03541d7d-3ae9-4636-be1b-af9c1e9180e0'::uuid, 'Trez Hair Design', 'trezhairandbeauty'))
  UPDATE public.providers p SET instagram = v.handle
  FROM v WHERE p.id = v.id AND p.display_name = v.name
    AND p.is_claimed = false AND p.is_active = true
    AND (p.instagram IS NULL OR btrim(p.instagram) = '');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 41 THEN RAISE EXCEPTION 'expected 41 handles filled, got %', n; END IF;

  WITH v(id, name, url) AS (VALUES
    ('06f0db31-e813-4d99-9ae4-f7ca4a8e6860'::uuid, 'Lashes By Liberty', 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/06f0db31-e813-4d99-9ae4-f7ca4a8e6860/directory/20261229-6608e4ef72e0.jpeg'),
    ('faec871b-86f8-45cb-84df-0a998abb261d'::uuid, 'Zen - Beauty & Wellbeing', 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/faec871b-86f8-45cb-84df-0a998abb261d/directory/20261229-3be7b3be9e14.jpeg'),
    ('a4f8d297-9758-4ba8-a1f3-75a0ea9fccc0'::uuid, 'Bellinda', 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/a4f8d297-9758-4ba8-a1f3-75a0ea9fccc0/directory/20261229-199b63491f79.jpeg'),
    ('1fa6f1a7-b717-45b9-a951-0fa68063163f'::uuid, 'JA Hair UK', 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/1fa6f1a7-b717-45b9-a951-0fa68063163f/directory/20261229-bc3251dd2ecb.jpeg'),
    ('3b295b36-ec0a-477c-96c2-f681f351b924'::uuid, 'S&Q Beauty Plaza', 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/3b295b36-ec0a-477c-96c2-f681f351b924/directory/20261229-f60d833c25b4.jpeg'),
    ('e5ec2aeb-8ea7-4699-8676-c62e772d230f'::uuid, 'tori.styless', 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/e5ec2aeb-8ea7-4699-8676-c62e772d230f/directory/20261229-ade1ce1a1f0a.jpeg'),
    ('1f651660-ed31-4636-9d24-497726f9048d'::uuid, 'Crownedbymxs.Jay', 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/1f651660-ed31-4636-9d24-497726f9048d/directory/20261229-2f46d7a7285b.jpeg'),
    ('6cc11505-0354-4935-9782-43e5a69efc41'::uuid, 'ByKB', 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/6cc11505-0354-4935-9782-43e5a69efc41/directory/20261229-09f9202e7388.jpeg'),
    ('861e61f1-675d-4411-83d3-d15493e1afb1'::uuid, 'NAILS BY SABI', 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/861e61f1-675d-4411-83d3-d15493e1afb1/directory/20261229-52504f983de0.jpeg'))
  UPDATE public.providers p SET logo_url = v.url
  FROM v WHERE p.id = v.id AND p.display_name = v.name
    AND p.is_claimed = false AND p.is_active = true
    AND (p.logo_url IS NULL OR p.logo_url = '');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 9 THEN RAISE EXCEPTION 'expected 9 logos filled, got %', n; END IF;
END $$;

-- 13. No-Instagram follow-up, logos 2 (2026-12-30): 17 logos in Muse's zip, all for listings given a verified handle in section 12.
-- 11 filled (orders 2, 20, 25, 37, 40, 70, 78, 83, 84, 92, 98); 6 held and left blank: 5 Sassy and Classy, 9 The Beauty House,
-- 16 BeautybyEll, 90 Abby Nails, 100 Trez Hair Design (faint or illegible at display size) and 79 Ilashes Of Nottingham
-- (artwork says Aurora Aesthetics). No conflicts: all 17 were blank. Per row: ig-logo-requests/no-instagram-logos2-results-2026-12-30.csv
DO $$ DECLARE n int; BEGIN
  WITH v(id, name, url) AS (VALUES
    ('1e8381bb-5757-4811-84f0-a9a2dc021911'::uuid, 'Nail''d It Clapham', 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/1e8381bb-5757-4811-84f0-a9a2dc021911/directory/20261229-3b660dc9a10a.jpeg'),
    ('e0ae08c7-c984-4d3e-a50d-c997a6efe010'::uuid, 'Ashley Michelle', 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/e0ae08c7-c984-4d3e-a50d-c997a6efe010/directory/20261229-92c682f72203.jpeg'),
    ('7e5d6cac-3f95-4a79-864c-c53c347304c5'::uuid, 'BIYU Lash Hanover Sq.', 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/7e5d6cac-3f95-4a79-864c-c53c347304c5/directory/20261229-696fcbe49a14.jpeg'),
    ('2f21af2e-cf06-44d0-a522-450eab2229d5'::uuid, 'Skin Space Skincare', 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/2f21af2e-cf06-44d0-a522-450eab2229d5/directory/20261229-9db280eafafa.jpeg'),
    ('57c91a58-9b3c-44a6-8643-9912abd1c8d4'::uuid, 'Primalashes Mayfair', 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/57c91a58-9b3c-44a6-8643-9912abd1c8d4/directory/20261229-6a45046ce424.jpeg'),
    ('f0a36bdd-ab99-48cd-82d2-91dfed989254'::uuid, 'Taimless Hair', 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/f0a36bdd-ab99-48cd-82d2-91dfed989254/directory/20261229-5a8769a19025.jpeg'),
    ('bdb59e98-d2ba-4dea-abc6-9b03b5434c41'::uuid, 'Peaches Beauty Studio', 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/bdb59e98-d2ba-4dea-abc6-9b03b5434c41/directory/20261229-bef59552253d.jpeg'),
    ('62cb84fe-74d0-447c-bfbe-22fa8e7a6a9e'::uuid, 'Spider nails', 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/62cb84fe-74d0-447c-bfbe-22fa8e7a6a9e/directory/20261229-1e3918191798.jpeg'),
    ('0c07ad80-843b-4d59-868f-c0350b905254'::uuid, 'MaxieAllure', 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/0c07ad80-843b-4d59-868f-c0350b905254/directory/20261229-93103a97f3f3.jpeg'),
    ('3bf9118e-6b32-4725-aff1-f60950e650b8'::uuid, 'Holborn Nails & Beauty', 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/3bf9118e-6b32-4725-aff1-f60950e650b8/directory/20261229-ba81ad02adf3.jpeg'),
    ('9477cbf6-1d94-40c9-b533-b4924c93d44b'::uuid, 'The Cloud Nail Art Knightsbridge', 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/9477cbf6-1d94-40c9-b533-b4924c93d44b/directory/20261229-86f63c09b3a3.jpeg'))
  UPDATE public.providers p SET logo_url = v.url
  FROM v WHERE p.id = v.id AND p.display_name = v.name
    AND p.is_claimed = false AND p.is_active = true
    AND (p.logo_url IS NULL OR p.logo_url = '');
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 11 THEN RAISE EXCEPTION 'expected 11 logos filled, got %', n; END IF;
END $$;
