-- ============================================================
-- Directory listings' service menus
--
-- A directory listing (providers.is_claimed = false, "Not on CERVICED yet")
-- has only a one-line service summary (custom_service_type), so Search can't
-- filter it by treatment or price. These two tables hold the menu read from
-- the listing's own booking page (Acuity, Setmore, Lovie, VDIT, book.app,
-- Timely, SimplyBook, Phorest, HeyGoldie, Booksolo, Square, SumUp), keyed by
-- the listing's provider id:
--
--   listing_menus     one row per listing: where the menu came from, when it
--                     was read, the business's own blurb, opening hours,
--                     add-ons, and a summary Search can use (count, price
--                     range) without downloading every service.
--   listing_services  the services themselves, in the page's own order and
--                     sections, with price, minutes and description as the
--                     page shows them.
--
-- Fresha, Booksy, Treatwell and Vagaro pages are not read (product owner,
-- 2026-12-16: their terms forbid automated collection). A menu is attached
-- only when the business name on the page matches the listing.
--
-- Prices are the business's own, as read on read_at; they can change on
-- their page without us knowing. Never shown as a CERVICED price.
--
-- Access: anyone can read the menu of a live, unclaimed listing. Nobody can
-- write through the API; the menus are loaded by the operator. A claimed
-- listing's menu stops being readable (the provider's own services take
-- over), and a deleted listing takes its menu with it.
-- ============================================================

CREATE TABLE public.listing_menus (
  provider_id    uuid PRIMARY KEY REFERENCES public.providers(id) ON DELETE CASCADE,
  source_system  text NOT NULL,
  source_url     text NOT NULL,
  read_at        timestamptz NOT NULL,
  about          text,
  opening_hours  text[] NOT NULL DEFAULT '{}',
  add_ons        jsonb NOT NULL DEFAULT '[]'::jsonb,
  currency       text NOT NULL DEFAULT 'GBP' CHECK (currency IN ('GBP', 'EUR')),
  service_count  integer NOT NULL CHECK (service_count >= 0),
  -- Price range over services with a real price (free consultations and
  -- patch tests left out), for Search's Price filter.
  price_min      numeric(10,2),
  price_max      numeric(10,2),
  CHECK (price_min IS NULL OR price_max IS NULL OR price_min <= price_max)
);

CREATE TABLE public.listing_services (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  provider_id   uuid NOT NULL REFERENCES public.listing_menus(provider_id) ON DELETE CASCADE,
  position      integer NOT NULL CHECK (position >= 0),
  section       text,
  name          text NOT NULL CHECK (length(name) > 0),
  description   text,
  price         numeric(10,2) CHECK (price IS NULL OR price >= 0),
  price_from    boolean NOT NULL DEFAULT false,
  price_text    text,
  deposit       numeric(10,2) CHECK (deposit IS NULL OR deposit >= 0),
  duration_min  integer CHECK (duration_min IS NULL OR duration_min > 0),
  UNIQUE (provider_id, position)
);

ALTER TABLE public.listing_menus ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_services ENABLE ROW LEVEL SECURITY;

-- Read-only to the app: no insert/update/delete policies, and no grants for
-- them either.
REVOKE ALL ON public.listing_menus, public.listing_services FROM anon, authenticated;
GRANT SELECT ON public.listing_menus, public.listing_services TO anon, authenticated;

CREATE POLICY listing_menus_read_live_listings ON public.listing_menus
  FOR SELECT TO anon, authenticated
  USING (EXISTS (
    SELECT 1 FROM public.providers p
    WHERE p.id = listing_menus.provider_id AND p.is_claimed = false AND p.is_active = true
  ));

CREATE POLICY listing_services_read_live_listings ON public.listing_services
  FOR SELECT TO anon, authenticated
  USING (EXISTS (
    SELECT 1 FROM public.providers p
    WHERE p.id = listing_services.provider_id AND p.is_claimed = false AND p.is_active = true
  ));
