# Listing import planner

Compares a package of providers with what's already in the app, and says what
importing it would do. **It only reads.** It can't write to the database or to
storage; applying a plan is a separate, reviewed step (below).

1. **Export** the live providers (switched-off and claimed ones included):
   `supabase db query --linked -o json -f scripts/listing-import/export.sql > live.json`
2. **Plan**: `python3 scripts/listing-import/plan.py <package> live.json <out>`
   writes `plan.csv` (to read) and `plan.json`. Keep the package and the output
   outside the repo, and don't run it from inside the package folder.
   Needs Pillow.
   Add `--without-link-rule` to count what dropping the booking-link rule
   would do.
3. **Read the new ones' booking pages**:
   `python3 -I scripts/listing-import/check_pages.py <out>/plan.json pages.jsonl`
   (Acuity only, three at a time, carries on where it stopped). Then plan again
   with `--pages=pages.jsonl`: expired accounts, pages with nothing to book and
   businesses outside the UK and Ireland drop out of `new`.
4. **Test**: `python3 scripts/listing-import/test_plan.py` and
   `python3 scripts/listing-import/test_build_import.py`

The package is a folder with `providers.json` (a list, one object per
provider, using the sheet's column names plus `row` and `Logo File`) and the
logo files it names.

| Action | Meaning |
|---|---|
| `unchanged` | Already in the app, nothing to add |
| `fill` | Already in the app; only its blank fields or missing logo would be filled |
| `new` | Not in the app, and has a booking page |
| `no_booking_link` | No page on a booking system, so it isn't listed (2026-12-08) |
| `nothing_to_open` | Only without the link rule: no booking page, website or Instagram either |
| `could_go_back_on` | Switched off on 2026-12-08 only for having no booking link, and now has one (or the rule is dropped). Needs a yes |
| `off` | Switched off for any other reason, or still has no booking link. Stays off |
| `outside_uk` | Outside the UK and Ireland, by the sheet's location or by the page's own time zone and currency |
| `cannot_book` | The booking account has expired, or the page has nothing to book |
| `left_out` | Decided against before: `left_out.csv`. Remove its line to reconsider it |
| `claimed` | The provider runs the page themselves. Never touched |
| `review` | A person has to decide; the reason says why |

Matching goes by booking page first, then Instagram, then the same name at the
same place. A name alone is never enough, and two rows that match one listing
both go to `review`. An existing value is never replaced: a different Instagram handle goes
to `review`. Business Type is copied only when it is one of the app's own
types. Hair Types, Opening Days & Hours, Postcode, Slot Release and Treatments
aren't planned here: the first four have no matching place on a listing as
written, and menus are read from booking pages (`../listing-menus`).

## Building an import from an approved plan

1. **Look at every logo** the plan wants and add it to `logo_review.csv` as
   `use` or `hold`. The rule (product owner, 2026-12-19): a photo showing a
   person's face is held and the listing keeps its initial. The build stops at
   a logo nobody has looked at.
2. **Settle vague trades**: where the sheet says only "beauty", put what the
   booking page offers in `specialities.csv`. The build stops if a new listing
   has no trade.
3. **Build**: `python3 scripts/listing-import/build_import.py <package> <plan.json> live.json <new folder> <stamp>`
   writes `import.sql`, `trial.sql`, `made.json` and `logos/`. It writes files
   only.
4. **Trial**: `supabase db query --linked -f <folder>/trial.sql`. It runs the
   real statements twice and always ends in an error that undoes them;
   the error text is the report. `replaced`, `switched_off`,
   `other_fields_changed`, `links_changed_on_live`, `claimed_touched`,
   `unclaimed_gone_live`, `notifications_sent` and `second_run_changed` must
   all be 0.
5. **Apply, only with the product owner's yes**: upload `logos/` to the
   `provider-logos` bucket first, then run `import.sql`. It undoes itself if
   any logo is missing. It only fills blanks, so run it soon after the trial
   and take a fresh `live.json` if listings have changed since.
