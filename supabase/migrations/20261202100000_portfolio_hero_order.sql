-- Branding → Your Photos: the hero shows the picked photos in the order the
-- provider tapped them (owner, 2026-12-02: "if a template has images in its
-- hero, when selecting the image it should be chosen in the order they want
-- it to show").
--
-- Until now a pick was only portfolio_items.is_featured (yes/no), so the hero
-- showed the picks in portfolio order. hero_order is the slot each pick fills
-- (1 to 4, HERO_PHOTO_LIMIT in features/providers/heroPhotos), set together
-- with is_featured by setHeroPortfolioPhotos; null when not picked, and for a
-- pick saved before this existed (those keep portfolio order, after any
-- ordered ones).
--
-- No new policy or grant: portfolio_owner_all already lets a provider update
-- their own rows, and the table-level grants cover a new column. Additive and
-- nullable: nothing existing changes (0 photos were picked when this was written).

BEGIN;

ALTER TABLE public.portfolio_items
  ADD COLUMN IF NOT EXISTS hero_order smallint;

ALTER TABLE public.portfolio_items
  DROP CONSTRAINT IF EXISTS portfolio_items_hero_order_range;
ALTER TABLE public.portfolio_items
  ADD CONSTRAINT portfolio_items_hero_order_range CHECK (hero_order IS NULL OR hero_order BETWEEN 1 AND 4);

COMMENT ON COLUMN public.portfolio_items.hero_order IS
  'The slot (1-4) this picked photo fills in a page style''s hero, in the order the provider tapped it (Branding → Your Photos). Null when not picked.';

COMMIT;
