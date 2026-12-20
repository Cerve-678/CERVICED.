-- ============================================================
-- Directory listings' own details: hours, release day, hair types, district
--
-- The product owner's aim for every directory listing (providers.is_claimed =
-- false, "Not on CERVICED yet", 2026-12-19) includes its opening days and
-- hours, its slot-release rule if it states one, the hair types a hair
-- provider works with, and its postcode. A listing has nowhere to keep these:
-- the providers columns that sound alike (hair_types_catered, slots_text,
-- automation_settings' release day, availability) belong to a provider who
-- runs their own page, and are set by them. These are what the business's
-- own booking page or Instagram bio says, as Muse's sheet records it, shown
-- word for word and left blank rather than guessed.
--
--   opening_hours      one line per part of their own wording
--                      ("Mon–Sat 10am–6pm", "Sun closed"). A menu read from
--                      their booking page (listing_menus.opening_hours) wins
--                      where it has hours.
--   slot_release       when new dates open, in their words ("15th monthly 7pm").
--   hair_types         what hair they work with, in their words. Hair listings only.
--   postcode_district  the outward half of their postcode only ("N18"),
--                      never the full postcode: for a home-based provider a
--                      full postcode is close to a home address.
--
-- Access: anyone can read the details of a live, unclaimed listing. Nobody
-- can write through the API; the operator loads them. A claimed listing's
-- details stop being readable (the provider's own settings take over), and a
-- deleted listing takes its details with it.
-- ============================================================

CREATE TABLE public.listing_details (
  provider_id        uuid PRIMARY KEY REFERENCES public.providers(id) ON DELETE CASCADE,
  opening_hours      text[] NOT NULL DEFAULT '{}'
                     CHECK (cardinality(opening_hours) <= 14),
  slot_release       text CHECK (slot_release IS NULL OR length(slot_release) BETWEEN 1 AND 200),
  hair_types         text CHECK (hair_types IS NULL OR length(hair_types) BETWEEN 1 AND 300),
  postcode_district  text CHECK (postcode_district IS NULL OR postcode_district ~ '^[A-Z]{1,2}[0-9][0-9A-Z]?$'),
  updated_at         timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.listing_details ENABLE ROW LEVEL SECURITY;

-- Read-only to the app: no insert/update/delete policies, and no grants for
-- them either.
REVOKE ALL ON public.listing_details FROM anon, authenticated;
GRANT SELECT ON public.listing_details TO anon, authenticated;

CREATE POLICY listing_details_read_live_listings ON public.listing_details
  FOR SELECT TO anon, authenticated
  USING (EXISTS (
    SELECT 1 FROM public.providers p
    WHERE p.id = listing_details.provider_id AND p.is_claimed = false AND p.is_active = true
  ));
