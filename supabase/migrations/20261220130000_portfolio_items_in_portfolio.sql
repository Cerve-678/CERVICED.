-- Branding → Your Photos: a provider can add a photo from their phone just for
-- the top of their page, and choose whether it also shows in their portfolio
-- ("Also show it in my portfolio", ticked to start with; owner 2026-12-20).
-- in_portfolio = false keeps a photo at the top only: out of their portfolio
-- grid, Explore, Search and saved looks. The top's picks stay on is_featured /
-- hero_order, so a top-only photo is still a portfolio_items row and keeps its
-- crop (hero_frame) and place like any other pick.
--
-- NOT NULL DEFAULT true: every photo there is today stays in the portfolio,
-- and on Postgres 11+ a constant default is stored once, so no table rewrite.
-- Written by the provider's own update through the existing portfolio_items
-- RLS; the table's grants are table-wide, so the column takes them.
--
-- The go-live check (check_and_set_provider_live) and the other functions that
-- read portfolio_items are left as they are: a top-only photo still counts as
-- a photo of theirs.

BEGIN;

ALTER TABLE public.portfolio_items
  ADD COLUMN IF NOT EXISTS in_portfolio boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.portfolio_items.in_portfolio IS
  'false: a photo for the top of their page only, not shown in their portfolio, Explore, Search or saved looks. Set in Branding → Your Photos.';

COMMIT;
