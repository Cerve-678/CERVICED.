-- Record of the listings added to Home's ARTISTS TO KNOW on 22 December 2026 (owner's pick).
-- Already APPLIED on live. Kept here as a record; running it again changes nothing.
-- The owner picked the London listings with a logo from those added or filled in on 21-22 December,
-- and kept the 11 already featured: 18 featured after.
-- Left out: GlambyT (Birmingham), and La Jefa Lounge, The Sleek Lounge, Decardi Beauty,
-- makeupbycryztalamor and dollysglamhaus (no logo, so the round row would draw them blank).
BEGIN;
UPDATE providers
   SET is_featured = TRUE
 WHERE is_claimed = FALSE
   AND source = 'scraped'
   AND is_active = TRUE
   AND logo_url IS NOT NULL
   AND is_featured = FALSE
   AND display_name IN ('Renstouch', 'GGalore', 'House Of MB', 'PRESSED&LINKS', 'Jaiistyledit', 'By Son Tan', 'Oceanes Hair');
COMMIT;
