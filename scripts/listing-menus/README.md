# Directory listings' service menus

Reads the service menu from each directory listing's own booking page and
loads it into `listing_menus` / `listing_services`
(migration `20261217100000_listing_service_menus.sql`). First run 2026-12-17:
1,043 listings, 31,504 services.

Run everything from one working folder outside the repo (the outputs hold
third-party page data and are not committed). Python runs with `-I`.

1. **Export** the live listings to `listings.json`:
   `supabase db query --linked -o json -f export.sql`, where export.sql is
   `select id, display_name as name, instagram, service_category, custom_service_type, website from providers where is_claimed = false and is_active and website is not null and website !~* 'fresha\.com|booksy\.com';`
2. **Read** pages that carry their menu in the HTML (Acuity, Setmore,
   Booksolo, HeyGoldie, SumUp): `caffeinate -i python3 -I scrape.py listings.json menus.jsonl`.
   About 1.2 s a page; resumable. `caffeinate` matters: a sleeping Mac stalls it.
3. **Render** pages that build their menu in the browser with Playwright
   (`render.js` for VDIT; `harvest_tail.js`, `harvest_sq2.js`, `tail_http.py`,
   `tail_parse.py`, `tail_assemble.py` for Lovie, book.app, Timely,
   SimplyBook, Phorest and Square → `menus_vdit.jsonl`, `menus_tail.jsonl`).
   `render.js` takes the Playwright package from `PW` and a browser binary
   from `EXE`.
4. **Merge**: `python3 -I merge.py` → `menus_all.json`, `review.json`.
   Fixes SimplyBook prices that are really deposits.
5. **Load**: `python3 -I build_load.py` writes `load/batch_*.sql`; run each
   with `supabase db query --linked -f`. Inserts skip listings that are no
   longer live and unclaimed, and anything already loaded.

## Rules

- **Not read:** Fresha, Booksy, Treatwell and Vagaro. Fresha and Booksy are
  the product owner's call (2026-12-16), because their terms forbid automated
  collection. Treatwell blocks it, and Vagaro is a marketplace too.
- **Right provider:** a menu is attached only when the business name on the
  page (or the page's own subdomain/path) matches the listing's name or
  Instagram handle (`identity()` in scrape.py). Unclear ones go on a review
  list. On the first run the owner chose to also attach pages that show no
  name (38) and 12 near-certain renames, and to leave off 18 whose link opens
  a different business.
- **Currency:** only GBP and EUR. Pages priced in dollars are businesses
  outside the UK (about 20 on the first run) and are left out.
- **Hidden values:** if a business hides prices or durations on its Acuity
  page, they are not stored.
