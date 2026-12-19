# Listing import planner

Compares a package of providers with what's already in the app, and says what
importing it would do. **It only reads.** It can't write to the database or to
storage; applying a plan is a separate, reviewed step.

1. **Export** the live providers (switched-off and claimed ones included):
   `supabase db query --linked -o json -f scripts/listing-import/export.sql > live.json`
2. **Plan**: `python3 scripts/listing-import/plan.py <package> live.json <out>`
   writes `plan.csv` (to read) and `plan.json`. Keep the package and the output
   outside the repo, and don't run it from inside the package folder.
   Needs Pillow.
3. **Test**: `python3 scripts/listing-import/test_plan.py`

The package is a folder with `providers.json` (a list, one object per
provider, using the sheet's column names plus `row` and `Logo File`) and the
logo files it names.

| Action | Meaning |
|---|---|
| `unchanged` | Already in the app, nothing to add |
| `fill` | Already in the app; only its blank fields or missing logo would be filled |
| `new` | Not in the app, and has a booking page |
| `no_booking_link` | No page on a booking system, so it isn't listed (2026-12-08) |
| `off` | Switched off in the app. Never switched back on by this |
| `left_out` | Decided against before: `left_out.csv`. Remove its line to reconsider it |
| `claimed` | The provider runs the page themselves. Never touched |
| `review` | A person has to decide; the reason says why |

Matching goes by booking page first, then Instagram. A name alone is never
enough. An existing value is never replaced: a different Instagram handle goes
to `review`. Business Type is copied only when it is one of the app's own
types. Hair Types, Opening Days & Hours, Postcode, Slot Release and Treatments
aren't planned here: the first four have no matching place on a listing as
written, and menus are read from booking pages (`../listing-menus`).
