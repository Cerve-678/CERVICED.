-- ============================================================
-- CERVICED: corrections to live directory listings, 2026-12-20
-- APPLIED to the live database on 2026-12-20, on the owner's yes, after a
-- forced-rollback trial. 5 wrong map points put right; 4 listings taken down
-- (is_active = false, nothing deleted). Listed 2,192 -> 2,188. Unclaimed
-- listings only; no notification sent, no real provider touched.
-- The four are also in scripts/listing-import/left_out.csv, so a later import
-- doesn't bring them back.
-- Undo: the old points are in the VALUES below; is_active = true on the four.
-- ============================================================
DO $$
DECLARE v_points int; v_hidden int;
BEGIN
  -- Five map points that sat in the wrong place (Gravesend in Wiltshire,
  -- Bromley at Bromley-by-Bow).
  UPDATE public.providers p SET latitude = v.lat, longitude = v.lng
  FROM (VALUES
    ('918444c4', 'Piel Hermosa By Liz', 50.8926920, -1.8031710, 51.442515, 0.369366),
    ('e69b2656', 'ilacedit',            51.5250590, -0.0198470, 51.403754, 0.015081),
    ('f9cbe7da', 'liyahslashhub',       51.5250590, -0.0198470, 51.403754, 0.015081),
    ('e04c740f', 'sbad uk',             51.5250590, -0.0198470, 51.403754, 0.015081),
    ('01a6ee88', 'galorebeauti',        51.5250590, -0.0198470, 51.403754, 0.015081)
  ) AS v(id8, name, old_lat, old_lng, lat, lng)
  WHERE left(p.id::text, 8) = v.id8 AND p.display_name = v.name
    AND p.source = 'scraped' AND p.is_claimed = false
    AND p.latitude = v.old_lat AND p.longitude = v.old_lng;
  GET DIAGNOSTICS v_points = ROW_COUNT;

  -- One business in Dallas, Texas, and three whose book.app booking account
  -- no longer exists. Taken down, not deleted.
  UPDATE public.providers p SET is_active = false
  FROM (VALUES
    ('57387d5c', 'Mia Nguyen Beauty'),
    ('16c7e1d6', 'Nails By Sharna'),
    ('347bdd28', 'Nails by Aims'),
    ('aaf0bfaa', 'Heartbreaker Beauty')
  ) AS v(id8, name)
  WHERE left(p.id::text, 8) = v.id8 AND p.display_name = v.name
    AND p.source = 'scraped' AND p.is_claimed = false AND p.is_active = true;
  GET DIAGNOSTICS v_hidden = ROW_COUNT;

  IF v_points <> 5 OR v_hidden <> 4 THEN
    RAISE EXCEPTION 'expected 5 points and 4 taken down, got % and %', v_points, v_hidden;
  END IF;
END $$;

-- ------------------------------------------------------------
-- Later the same day, on the owner's yes, after its own forced-rollback
-- trial: 13 more listings taken down because the businesses are in the US,
-- Canada or Jamaica. Listed 2,188 -> 2,175. Same undo: is_active = true.
-- ------------------------------------------------------------
DO $$
DECLARE v_hidden int;
BEGIN
  UPDATE public.providers p SET is_active = false
  FROM (VALUES
    ('0023072c', 'lilys.artistry'),
    ('00bc4155', 'NM Pure Beauty'),
    ('630febb0', 'Cupcake Nail & Beauty Bar'),
    ('4996006a', 'Glammed By Cece Artistry'),
    ('33bafa94', 'Beauty & Bloom Aesthetics Inc'),
    ('94982866', 'Glamxstyles'),
    ('7c387672', 'Emily''s Beauty Touch'),
    ('918bb54e', 'Royalty Glamour'),
    ('dbd04e4f', 'BEAUTY STUDIO BY DINO LLC'),
    ('f5b103e9', 'Casey Diehl Beauty'),
    ('13d87365', 'Haute Hair Affair'),
    ('bd6f8bb2', 'demetriasdollhousee'),
    ('715e991a', 'gettothepointt')
  ) AS v(id8, name)
  WHERE left(p.id::text, 8) = v.id8 AND p.display_name = v.name
    AND p.source = 'scraped' AND p.is_claimed = false AND p.is_active = true;
  GET DIAGNOSTICS v_hidden = ROW_COUNT;
  IF v_hidden <> 13 THEN
    RAISE EXCEPTION 'expected 13 taken down, got %', v_hidden;
  END IF;
END $$;
