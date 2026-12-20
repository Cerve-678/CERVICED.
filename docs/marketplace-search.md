# Marketplace search

Apply the reviewed marketplace_discovery_index migration before releasing the app. The index uses the existing pg_trgm extension in extensions. Build the six indexes during a quiet window since the initial builds take write locks. The app falls back to the existing menu and provider searches when the RPC is unavailable. Pasted booking links, historical names, imported descriptions and shared ranking signals need the migration. Rebuild both native apps for speech recognition. Older builds can type or use keyboard dictation.

## Data and matching

Search reads public, active businesses using the caller's database permissions. The SQL lookup uses indexes on the source tables so edits are visible immediately. The app merges up to 150 indexed businesses with existing ranked search and directory results. Directory cards remain view-only. A public name change saves the previous name as an alias. Earlier names must be supplied from verified public records. Use public.discovery_aliases to add or remove verified alternative names. Do not store personal details or private addresses there.

“Pink salon” searches public descriptions and tags. There is no image analysis. Named station searches use the device geocoder with a one-mile radius. The map rounds pin coordinates to approximately neighbourhood precision. Results without coordinates cannot pass a map filter. Today and tomorrow check available slots for ranked services. An unclaimed listing cannot confirm availability. A slot must still be validated at booking time.

## Learning and reporting

A search settles after 650 ms. History is local to the account on this device and can be cleared beside the suggestions. Guests have session history only. Shared ranking uses 60 days of signed-in opens, requires five distinct accounts per term and business, and only breaks relevance ties. No one client's search or history is shown as a suggestion to someone else. Clearing local history does not delete analytics.

Use a restricted operations connection for the following report. Do not publish raw terms or expose the private schema in the Data API.

```sql
select term, searches, misses, rewords, opens, bookings
from discovery_private.discovery_report
where searches >= 5
order by misses desc, searches desc
limit 50;
```

The report covers 30 days. A miss means no visible results after filters and can indicate a business to investigate. Rewords exclude continued typing and backspacing. Bookings are associated with the same user and provider within 24 hours of opening a result. This is an attribution estimate. The same booking can appear under more than one search term.

## Release checks

1. In staging, search for a renamed live business and an unclaimed listing with a treatment present only in its menu description. Check the visible price and the View action.
2. Hide the listing. Refresh search and confirm neither the listing nor its aliases return. Check the search as a guest and as a signed-in client.
3. Compare a date search with the booking picker. Try a fully booked day and a request-only slot.
4. On iOS and Android test microphone access granted and denied, keyboard fallback, moving the map, clearing the area and changing account.
5. Check the report after a zero-result query, a reword, an open and a confirmed test booking.

## Repeat the isolated SQL smoke test

These commands use a disposable local PostgreSQL runtime and synthetic rows. No project keys or network database are used.

```sh
testdir=$(mktemp -d)
npm install --prefix "$testdir" --ignore-scripts @electric-sql/pglite@0.6.3
cp scripts/test-discovery-index.mjs "$testdir/"
node "$testdir/test-discovery-index.mjs" supabase/migrations/*marketplace_discovery_index.sql
```
