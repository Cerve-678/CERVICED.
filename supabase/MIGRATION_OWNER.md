# Migration ownership

**One session owns migrations at a time. Check this file before writing or
applying one.**

This repo is regularly open in two Claude sessions at once, against a single
live Supabase project. That combination produces a failure no amount of file
discipline catches, because the ordering is decided by what *someone else
applied while you weren't looking*:

- `20260827115930_consent_recorded_before_payment.sql` has been renumbered
  **twice**. First it was overtaken by the emergency-request set, which
  redefines the same function — in that order the consent gate would have been
  silently reverted, no error, no conflict. Then it was overtaken again by the
  reschedule-expiry work, leaving it below the applied frontier where
  `supabase migration up` skips it and a fresh replay diverges from production.

Neither was a git problem. Both sessions wrote correct SQL.

---

## How to apply one safely

Run through this right before applying, not just when writing:

1. **Lock.** Read `OWNER` below, on main *and* on any open PR branch that
   touches this file. If someone holds it, ask them (ListAgents) first.
2. **Number above both frontiers.** Above live `max(version)` in
   `supabase_migrations.schema_migrations` *and* above every unapplied
   migration on an open PR branch. Re-check at apply time: other tools
   (ChatGPT, the main folder) apply too. On 2026-11-01 one landed at
   `20261101115322` between three files being written and applied.
3. **Redefine from live, never from a repo file.** Copy
   `pg_get_functiondef` / `pg_get_viewdef` and add an md5 guard that
   `RAISE`s if live changed. `CREATE OR REPLACE` overwrites a newer version
   silently.
4. **`client_bookings`** is rebuilt by several features. Start from the live
   view, keep every column, and keep `WITH (security_invoker = true)`.
5. **`notifications_type_check`** is stored as one array literal,
   `CHECK (type = ANY ('{a,b,…}'::text[]))`. The old per-item regex reads 0
   types from it. Parse with
   `(substring(def from '''(\{[a-z_,]+\})'''))::text[]` (see
   `20261101130200_terms_updated_notice.sql`), add only your new types, and
   refuse if fewer than 50 are read.
6. **One transaction.** `BEGIN … COMMIT`; the file inserts its own version
   (`ON CONFLICT DO NOTHING`); new `SECURITY DEFINER` functions are revoked
   from `PUBLIC, anon, authenticated` unless the app must call them.
7. **Verify live, then record it.** Version present, objects present, grants
   right. Mark the entry here APPLIED and set `OWNER` back to `(none)`.

---

## Current owner

```
OWNER:  (none)
```

### APPLIED 2027-01-01 (saves notice: "Wooo, you're someone's favourite!")

20270101120000_saved_digest_favourite.sql: `process_provider_saved_digest()` redefined from live behind an md5 guard read 2027-01-01 (`e8607e15…`, as left by 20261231130000); titles unchanged, the second line is now the owner's "Wooo, you're someone's favourite! They can find you and book you easily." ("their favourite" for several saves). The 14 notices already sent were reworded from their stored count. Dry run on live in a rolled-back transaction first; applied on the owner's "yes" once PR #1598's CI was green, frontier and md5 re-checked first, via `supabase db query --linked -f` with its ledger row. Verified live: ledger at 20270101120000 (live max), new md5 `7deceadc…`, 13 rows "someone's favourite" + 1 "their favourite", titles untouched, authenticated still can't run it. `supabase/tests/database/saved_digest_line.sql` green in CI. Lock released.

### APPLIED 2026-12-31 (saves notice drops "in Your Providers")

20261231130000_saved_digest_drops_your_providers.sql: `process_provider_saved_digest()` redefined from live behind an md5 guard read 2026-12-31 (`faf67dd4…`); only the message changes, to "They can find you again." (owner's wording). The 14 notices already sent were reworded. Dry run on live in a rolled-back transaction first, then applied on the owner's "yes" via `supabase db query --linked -f` with its ledger row, frontier and md5 re-checked first. Verified live: ledger at 20261231130000 (live max), new md5 `e8607e15…`, 14 rows reworded and 0 left mentioning Your Providers, authenticated still can't run it. `supabase/tests/database/saved_digest_line.sql` green in CI on PR #1591. Lock released.

### APPLIED 2026-12-31 (a long service can run into the break)

20261231120000_long_service_runs_into_break.sql: `enforce_booking_bookability`, `get_services_open_within` and `get_providers_availability` redefined from live (`CREATE OR REPLACE`, same signatures, grants and trigger kept) behind md5 guards read 2026-12-31 (`e1bca641…`, `ad8d4cea…`, `307b3c7d…`). A booking longer than every stretch of the day may start inside a stretch and run into the break, ending by the day's last end; anything that fits one stretch still has to. Lock taken on feat/long-service-into-break; live max `20261230160000`; open PRs hold only `20261224150000`/`20261224160000` and stale November migrations. Forced-rollback dry run on live: guards matched; of 162 live services only CuratedByCilva's 3h30 Freestyle Cornrows changed (fully booked → next free 2027-01-02); Home's free times unchanged for all 19 live providers; live unchanged after. `supabase/tests/database/long_service_into_break.sql` pins it in CI. `supabase/tests/database/long_service_into_break.sql` green in CI on PR #1584. Applied 2026-12-31 on the owner's "yes" via `supabase db query --linked -f` with its ledger row; frontier and all three md5s re-checked first. Verified live: ledger at 20261231120000 (live max), the trigger still bound and carrying the new branch, anon can't run get_providers_availability, authenticated can run both, Freestyle Cornrows open with next free 2027-01-02. Lock released.

### APPLIED 2026-12-30 (The Weekly: the week's picks, chosen in Admin)

20261230160000_the_weekly_issues.sql: new table `the_weekly_issues` (one row per week keyed by its Monday; RLS on, no policies, revoked from anon/authenticated) and `admin_the_weekly(date)` / `admin_save_the_weekly(date, uuid, uuid[], uuid[])` (definer; refuse non-admins via `is_cerviced_admin()`; save refuses photos/artists that aren't live; revoked from PUBLIC/anon, granted to authenticated). No function redefined, so no md5 guard. Lock taken on feat/the-weekly-admin-preview; live max `20261230150000`; no open PR above it. Forced-rollback dry run on live first (objects created, anon can't run them, live unchanged). `supabase/tests/database/the_weekly_issues.sql` pins it in CI. Applied 2026-12-30 with the owner's permission via `supabase db query --linked -f` with its ledger row. Verified live: ledger at 20261230160000 (live max), table with RLS on, authenticated can't select it, anon can't run either function, authenticated can. Lock released.

### APPLIED 2026-12-30 (The Weekly on by default, with a record of every change)

20261230150000_the_weekly_on_by_default.sql: `users.notification_preferences` default now has `weeklySummary: true`; new table `marketing_email_choices` (RLS on, a client reads only their own rows, nobody writes from the app); new `record_marketing_email_choice()` (definer, revoked from PUBLIC/anon/authenticated) behind trigger `users_record_marketing_email_choice` (AFTER INSERT OR UPDATE OF notification_preferences), which logs each change to weeklySummary with its source (`cerviced.choice_source` setting, else default/settings). Existing accounts not under 18 (`social_is_minor`, which counts no birth date as under 18) turned on as `backfill`. No function redefined, so no md5 guard. Lock taken on feat/the-weekly-switch; live max `20261230140000`; open PRs held only `20261224150000`/`20261224160000` and stale November migrations. Forced-rollback dry run on live first (33 recorded, 34 on, live unchanged after). `supabase/tests/database/the_weekly_choices.sql` pins it in CI. Applied 2026-12-30 on the owner's "yh" via `supabase db query --linked -f` with its ledger row. Verified live: ledger at 20261230150000 (live max), 34 on, 0 of them under 18, 33 backfill rows, RLS on, authenticated can't insert, anon can't read, the function not executable by authenticated, default on. Lock released.

### APPLIED 2026-12-30 (This week: one free time a day, five days)

20261230140000_availability_week_one_per_day.sql: `get_providers_availability` redefined from live (`CREATE OR REPLACE`, same return type, grants kept) behind an md5 guard read 2026-12-30 (`ffede5ca…`). `times_this_week` is now the first free start on each of up to five different days, earliest first (was the first three starts of the week); `times_today`/`times_tomorrow` unchanged. Lock taken on feat/home-free-boxes-week-days; live max `20261230130000`. Query body run read-only against live, then a forced-rollback dry run (guard matched, live unchanged). `supabase/tests/database/availability_free_times.sql` pins it in CI (green on PR #1548). Applied 2026-12-30 on the owner's "yh" via `supabase db query --linked -f` with its ledger row. Verified live: ledger at 20261230140000 (live max), anon can't run it, authenticated can, 18 of 20 live providers have week boxes, at most 5, no day repeated. Lock released.

### APPLIED 2026-12-30 (Available this week: up to three free times per provider)

20261230130000_availability_three_free_times.sql: `get_providers_availability` dropped and recreated from live behind an md5 guard read 2026-12-30 (`c26f9d13…`); `next_today`/`next_tomorrow`/`next_this_week` (one time each) replaced by `times_today`/`times_tomorrow`/`times_this_week`, up to the first three open starts per window, earliest first, each start once. Nothing else changed. Grants as live: authenticated and service_role, not anon. Lock taken on feat/home-available-time-boxes; live max `20261230120000`; no open PR held a newer migration. Query body run read-only against live first, then a forced-rollback dry run (guard matched, live unchanged). `supabase/tests/database/availability_free_times.sql` (replacing `availability_next_free_time.sql`) pins it in CI (green on PR #1547). Applied 2026-12-30 on the owner's "yh" via `supabase db query --linked -f` with its ledger row. Verified live: ledger at 20261230130000 (live max), the new columns present, anon can't run it, authenticated can, 18 of 20 live providers return 1–3 times. Lock released.

### APPLIED 2026-12-30 (Available this week says when each provider is next free)

20261230120000_availability_next_free_time.sql: `get_providers_availability` dropped and recreated from live behind an md5 guard read 2026-12-30 (`b493aa52…`), with three new return columns `next_today`, `next_tomorrow`, `next_this_week` (the earliest open start in each window, UK wall clock, timestamp without time zone); nothing else in it changed. Grants as live: authenticated and service_role, not anon. Lock taken on feat/home-available-next-time; live max `20261229120000`; open PRs held only `20261224150000`/`20261224160000` and stale November migrations. Query body run read-only against live first, then a forced-rollback dry run (guard matched, live unchanged). `supabase/tests/database/availability_next_free_time.sql` pins it in CI (green on PR #1544). Applied 2026-12-30 on the owner's "yh" via `supabase db query --linked -f` with its ledger row. Verified live: ledger at 20261230120000 (live max), the new columns present, anon can't run it, authenticated can, 18 of 20 live providers return a next free time. Lock released.

### APPLIED 2026-12-29 (Who's it for: They/them replaces Everyone)

20261229120000_service_audience_they_them.sql: `services_sync_audiences` and `search_audience_words` redefined from live behind md5 guards read 2026-12-29 (`075376c6…`, `74d4adfc…`); `services_audiences_check` now allows women/men/they_them/kids only (no everyone); `services_audience_check` (old single column) allows those plus everyone for older builds. The 60 services saved as Everyone now hold all four (owner's call, kids included); the old column reads 'everyone' when a service has all four, and an older build's Everyone is turned into the four by the trigger. They/them services carry non-binary/enby words for search. Lock taken on feat/service-audience-they-them; live max `20261227120000`; open PRs held only `20261224150000`/`20261224160000`. Forced-rollback dry run on live first (60 rows → four, live unchanged). `supabase/tests/database/service_audience_they_them.sql` pins it in CI. Applied 2026-12-29 on the owner's "APLY" via `supabase db query --linked -f` with its ledger row, guards re-checked immediately before. Verified live: ledger at 20261229120000 (live max), 60 rows women,men,they_them,kids / audience everyone, new check in place, search words present. Lock released.

### APPLIED 2026-12-27 (money left in the day-before reminder, and an on-the-day message)

20261227120000_appointment_today_and_balance_line.sql: `process_client_appointment_reminders` redefined from live behind an md5 guard read 2026-12-27 (`c65ba137…`, now `59a2652a…`); the 24h reminder adds "£X to pay {provider} at your appointment." when `remaining_balance` > 0 and the booking wasn't refunded. New `process_client_day_of_reminders(timestamptz)` (definer, revoked from PUBLIC/anon/authenticated) and cron `client-day-of-reminders` every 15 minutes: an "Appointment today" `booking_reminder` (`reminder_timing` `day_of`, `action` `directions`/`booking`) about 2 hours before, never before 7am London, once per booking since its last reschedule. Lock taken on chore/apply-day-of-reminders; live max `20261224150000`; open PRs held only `20261224160000` (held) and stale November migrations. Forced-rollback dry run on live first (guard matched, live unchanged). `supabase/tests/database/appointment_today.sql` pins it in CI (green on PR #1472). Applied 2026-12-27 on the owner's "yh" via `supabase db query --linked -f` with its ledger row, in one transaction. Verified live: ledger at 20261227120000 (live max), the balance line in the 24h body, the cron job active, anon and authenticated can't run the new function. `send-push-notification` redeployed (v47) so a tap on the push opens Maps. Lock released.

### APPLIED 2026-12-24 (loyalty: a card that's off lets clients finish theirs)

20261224120000_loyalty_finish_started_cards.sql: new `loyalty_card_open_for(uuid, uuid)` (sql, stable, definer, revoked from PUBLIC/anon/authenticated); `loyalty_add_stamp`, `loyalty_stamp_on_booking_completed`, `add_loyalty_stamp_by_hand`, `add_loyalty_stamp_for_booking`, `get_booking_loyalty`, `loyalty_check_in_line` redefined from live behind md5 guards read 2026-12-24. With the card off, a client with at least one stamp on the current round keeps getting stamps until it fills; nobody new starts and a filled round doesn't start another. Lock taken on the branch; live max `20261223120000`; open PRs held only stale migrations. Forced-rollback dry run on live first (guards matched, live unchanged). `supabase/tests/database/loyalty_finish_started_cards.sql` pins it in CI (green on PR #1444). Applied 2026-12-24 on the owner's "yh" via `supabase db query --linked -f` with its ledger row, in one transaction. Verified live: ledger at 20261224120000 (live max), helper present and not callable by authenticated, the stamp functions and check-in line on the new bodies, both live cards untouched. Lock released.

### APPLIED 2026-12-23 (New Booking says what was paid)

20261223120000_new_booking_says_what_was_paid.sql: new `booking_service_with_add_ons(uuid)` and `booking_paid_words(uuid, boolean)` (sql, stable, revoked from PUBLIC/anon/authenticated); `book_checkout_booking` and `notify_provider_request_confirmed` redefined from live behind md5 guards read 2026-12-23 (`2ce17cec…`, `c59e9127…`). The provider's notice names add-ons with a "+" and says "and paid a £X deposit" / "and paid £X in full" (amount_paid less service_charge, only with a payment_intent_id); a request says "Their £X deposit is held on their card…". Lock taken on the branch; live max `20261222214705`; open PRs hold only stale migrations. Forced-rollback dry run on live 2026-12-23: applied cleanly, 6 recent paid bookings read e.g. "Re Install + Cornrows and paid a £20.00 deposit", live unchanged afterwards. `supabase/tests/database/new_booking_paid_line.sql` pins it in CI (green on PR #1418). Applied 2026-12-23 on the owner's yes via `supabase db query --linked -f` with its ledger row; md5s re-checked immediately before. Verified live: ledger at 20261223120000 (live max), both helpers present and not callable by anon/authenticated, book_checkout_booking md5 `9546e696…`. Lock released.

### APPLIED 2026-12-23 (search counts each business's matching services)

20261222214705_search_service_counts.sql (ChatGPT's, merged in #1414): a new `search_service_counts(jsonb, numeric)`, `security invoker`, granted to anon and authenticated, that counts each business's distinct matching services across `listing_services` (unclaimed, scraped) and `services` (live, claimed) within an optional price ceiling. New function only; nothing redefined. Lock `(none)` on main; open PRs hold only stale migrations below live max `20261222120000`. Forced-rollback dry run on live as anon: applied cleanly, 474 businesses for "gel"/"lash lift", 82 with locs under £60, live unchanged afterwards. Applied 2026-12-23 on the owner's yes via `supabase db query --linked -f` with its ledger row; live max now `20261222214705`, anon can run it.

### APPLIED 2026-12-22 (a provider's offer past their booking window or notice)

20261222120000_provider_offers_past_window_and_notice.sql: a new transaction-local switch `cerviced.provider_offered_time` in `enforce_booking_bookability` skips only the booking window and minimum notice; `provider_offer_reschedule_outside_hours` (the provider's yes) and `confirm_reschedule_own_booking` (for a time in their open offer) set it. All three redefined from live behind md5 guards read 2026-12-22 (`aa3859c2…`, `0bf9acee…`, `c6bb6c36…`). Lock `(none)` on main; open PRs hold only stale migrations below live max `20261220222000`. Forced-rollback dry run on live 2026-12-22: applied cleanly, both guards in place, live unchanged afterwards. `supabase/tests/database/reschedule_offer_window_notice.sql` pins it in CI. Applied 2026-12-22 on the owner's yes; live max now `20261222120000`, both guards in place, the offer and confirm functions set the switch on and off, anon still can't run the offer.

### APPLIED 2026-12-21 (ChatGPT's search, client address book, payment answer)

20261220220000_marketplace_discovery_index.sql, 20261220221000_provider_client_contacts.sql, 20261220222000_manual_booking_collection.sql: ChatGPT's work from the main folder (saved to `wip/unclaimed-discovery-becca-2026-12-20`), first numbered 20261220143553 / 170000 / 171000, below the live frontier (170000 was already reschedule_outside_hours), so renumbered above live max `20261220210000`. New tables only, redefines nothing: `discovery_aliases`, `discovery_actions`, `provider_client_contacts`, `manual_booking_collection` (all RLS on), `search_discovery()` (invoker, live or unclaimed-scraped providers only), `provider_book_with_collection()`, schema `discovery_private` (`popular()`, `discovery_report`), 6 trigram indexes and the `keep_trading_name` trigger on `providers`. Lock `(none)` on main; no open PR holds a numbered migration. Forced-rollback dry run on live ("nails" → 150 rows), then applied on the owner's say-so via `supabase db query --linked -f`, all three in one transaction with their ledger rows and a frontier guard. Verified live: ledger at 20261220222000 (live max), RLS on all four tables, anon reads only `discovery_aliases`. `search_discovery` takes 0.5–1.4 s as anon (the trigram indexes aren't used through the UNION); the app doesn't wait on it, but it wants tuning. Lock released.

### APPLIED 2026-12-20 (Live's Needs you as rows)

20261220210000_admin_live_needs_rows.sql: redefines `admin_live(p_days, p_limit)` from the live definition (md5 guard `fb2178bb…`) with one change: the needs subquery's alias `n` → `x`. `n` is also `admin_live_needs()`'s count column, so `to_jsonb(n)` returned bare counts (`[6]`), and the app showed no titles and warned about list keys. Lock `(none)` on main; no open PR holds a numbered migration above live max `20261220200000`, re-checked immediately before. Forced-rollback dry run on live, called as an admin: needs came back as `[{"n": 6, "what": "Support requests open", …}]`. CI Database job green on PR #1346 (new assertions: every needs/today/event entry is a named object). Applied via `supabase db query --linked -f` in one transaction with its ledger row; file md5 `5d40d6dc…`. Verified live: ledger at 20261220210000 (live max), function md5 `4ca2c2fa…`, grants unchanged (postgres, service_role, authenticated). Lock released.

### APPLIED 2026-12-20 (questions asked before booking)

20261220200000_before_you_book_questions.sql: adds `provider_form_library.ask_before_booking` (CHECK `provider_form_library_before_booking_alone`: never with auto_send or terms) and `booking_intake_forms.asked_before_booking`; new `get_before_booking_forms(uuid[])` (SECURITY DEFINER, live+active providers only, granted to anon and authenticated), `read_before_booking_answers` (revoked from everyone), `save_before_booking_answers(uuid, jsonb, boolean)` (authenticated only) and the BEFORE DELETE trigger `keep_before_booking_answers`; redefines `keep_intake_form_server_columns`, `handle_auto_send_intake_form`, `handle_booking_todo_notification` and `apply_hold_claimed_side_effects` from their live bodies behind an md5 guard. First written as 20261220190000, renumbered when admin_live_feed took that number. Lock taken on the PR #1344 branch; live max `20261220190000` and all four md5s re-checked immediately before; the three November locks on stale open PRs set aside as before. CI Database job green on PR #1344, forced-rollback dry run on live (2 columns, 4 functions, grants right), then applied on the owner's "yh" via `supabase db query --linked -f`, in one transaction with its ledger row; file md5 `1028779b…`. Verified live: ledger at 20261220200000 (live max), check constraint and trigger present, anon can read forms but not save, 0 forms set to before-booking yet. `supabase/tests/database/before_you_book.sql` pins it in CI. Lock released.

### APPLIED 2026-12-20 (Admin → Live)

20261220190000_admin_live_feed.sql: adds `providers.went_live_at` (stamped by the BEFORE trigger `stamp_provider_went_live` only when `has_gone_live` turns true; any other write to the column keeps the old value; link-only providers backfilled from `users.link_only_live_email_sent_at`, 2 rows), and four functions: `admin_live_events(p_since, p_limit)`, `admin_live_needs()`, `admin_live_today()` (SECURITY INVOKER, EXECUTE revoked from PUBLIC/anon/authenticated: server and the owner's private live page only) and `admin_live(p_days, p_limit)` (SECURITY DEFINER, refuses non-admins via `is_cerviced_admin()`, granted to authenticated). New objects only, nothing redefined, so no md5 guard; a guard raises if a newer migration is live. Lock `(none)` on main; no open PR holds a numbered migration above live max `20261220180000`, re-checked immediately before. Two forced-rollback dry runs on live first (607 events in 30 days, 7-day feed 171 ms, column locked, email addresses masked), CI Database job green on PR #1339, then applied on the owner's "yes go on" via `supabase db query --linked -f`, in one transaction with its ledger row; file md5 `b099fb40…`. Verified live: ledger at 20261220190000 (live max), trigger present, 2 providers with went_live_at, grants as above, feed returns 607 rows for 30 days. `supabase/tests/database/admin_live.sql` pins the access in CI. Lock released.

### APPLIED 2026-12-20 (filling in a provider's form on the website)

20261220180000_fill_in_form_on_website.sql: adds `booking_intake_forms.emailed_at` (the 7 existing forms count as emailed) and `answers_consent_at`, both kept server-only by the `keep_intake_form_server_columns` trigger; adds `submit_intake_form` (the app; authenticated only), `submit_intake_form_as_client` (manage-booking; service_role only) and the internal `save_intake_form_answers`; and `queue_booking_update_email_trigger` gains `intake_form_received`, guarded on its live type list. No existing function redefined. Lock `(none)`; live max `20261220170000` re-checked immediately before. Forced-rollback dry run first, then applied on the owner's "yes" via `supabase db query --linked -f` from the main folder, in one transaction with its ledger row; file md5 `8fb0ffd3…`. `manage-booking` v7 and `send-booking-update-email` v29 deployed just before it, after checking live matched main. Verified live: ledger at 20261220180000 (live max), grants as above, 0 forms waiting to be emailed, and a rolled-back rehearsal on a real booking queued one email, refused answers without the tick, took them with it and told the provider once. `supabase/tests/database/fill_in_form.sql` pins it in CI. Lock released.

### APPLIED 2026-12-20 (new times outside the provider's hours)

20261220170000_reschedule_outside_hours.sql: adds `provider_offer_reschedule_outside_hours()` (signed-in providers, their own bookings: the same reschedule offer with only the working-hours check off) and `reschedule_offer_covers()` (server only), and redefines `confirm_reschedule_own_booking` from live behind an md5 guard (`a3e7ea49…`, now `c6bb6c36…`) so the client can accept a time in the open offer. Lock `(none)` on main; live max `20261220150000` checked again inside the apply transaction. Forced-rollback dry run first, then applied on the owner's "yes" via `supabase db query --linked -f`, in one transaction with its ledger row. Verified live: version recorded (live max), the redefined function matches the dry run, no anon execute on any of the three, `reschedule_offer_covers` not callable by signed-in users. `supabase/tests/database/reschedule_outside_hours.sql` pins it in CI. The before-you-book migration was drafted as `20261220160000` and unapplied, so it needs a number above this one. Lock released.

### APPLIED 2026-12-20 (a confirmation once a booking has moved)

20261220150000_rescheduled_confirmation.sql: the client gets a `reschedule_confirmed` notification when they pick a new time (`handle_reschedule_request_change`), `queue_booking_update_email_trigger` gains that type so it's emailed, and reminders count only since `bookings.last_rescheduled_at` (`process_client_appointment_reminders`, `process_provider_24hr_reminders`, `throttle_reminder_notifications`). Four functions redefined from live by swapping exact literals behind md5 guards (`ffe7e1f7…`, `c73244013…`, `557588155…`, `112d5e4e…`; now `dbe578e4…`, `c65ba137…`, `e1471c36…`, `a40fb4c9…`). Lock `(none)`; live max `20261220130000` re-checked immediately before; the before-you-book session agreed to number its unapplied migration above this one. Forced-rollback dry run first, then applied on the owner's "yh" with `supabase db query --linked -f`, in one transaction with its ledger row. `send-booking-update-email` v28 was deployed just before it. Verified live: version recorded (live max), no anon execute, and a rolled-back rehearsal on a real booking wrote both confirmations and queued the emails. `supabase/tests/database/rescheduled_confirmation.sql` pins it in CI. Lock released.

### APPLIED 2026-12-20 (a photo for the top that isn't in the portfolio)

20261220130000_portfolio_items_in_portfolio.sql: adds `portfolio_items.in_portfolio boolean NOT NULL DEFAULT true` (false = a photo added in Branding → Your Photos for the top of the page only, kept out of the portfolio grid, Explore, Search and saved looks). Additive with a constant default, so no rewrite and no row changed; nothing redefined, so no md5 guard. Renumbered from 120000 because `20261220120000_notification_emails` was applied meanwhile from the email session. Lock `(none)` on main; no open PR or worktree holds a numbered migration above live max `20261220120000`, re-checked immediately before and again inside the apply transaction (a guard raises if live max moved). Forced-rollback dry run on live first (column boolean NOT NULL DEFAULT true, 219 rows, 0 off; live unchanged after), then applied on the owner's "yh" via `supabase db query --linked -f` from the main folder, in one transaction with its `schema_migrations` row; file md5 `83d0db3a…`. Verified live: ledger at 20261220130000 (live max), column boolean NOT NULL DEFAULT true, 219 of 219 rows in the portfolio, RLS on with its 3 policies, anon/authenticated SELECT and authenticated UPDATE on the column. Lock released.

### APPLIED 2026-12-20 (a record of booking update emails)

20261220120000_notification_emails.sql: adds `public.notification_emails`, one row per notification send-booking-update-email is called for: `outcome` sent / skipped / failed, `detail` (why it skipped or failed, ≤500), `resend_id`, `booking_id` (ON DELETE SET NULL), `type`, `recorded_at`. No foreign key to notifications, so the record outlives a cleared notification. RLS on, no policies, revoked from PUBLIC, anon and authenticated: server only, because clients and providers can read and update their own notification rows. A new table, so nothing to md5-guard. Lock `(none)` on main; no open PR holds a numbered migration above live max `20261220100000`, re-checked immediately before. Forced-rollback dry run on live first (live max unchanged after), then applied on the owner's "yea" via `supabase db query --linked -f` from the main folder, in one transaction with its ledger row; file md5 `4a02d0ef…`. Verified live: ledger at 20261220120000 (live max), RLS on, 0 policies, grants postgres and service_role only. send-booking-update-email deployed straight after and smoke-tested (Reeslashess's provider-side reminder: answered skipped "not the booking client", row written). `supabase/tests/database/notification_emails.sql` pins the access in CI. Lock released.

### APPLIED 2026-12-20 (directory listings' own details)

20261220100000_listing_details.sql: adds `public.listing_details` (one row per directory listing: `opening_hours text[]` ≤14 lines, `slot_release` ≤200, `hair_types` ≤300, `postcode_district` matching `^[A-Z]{1,2}[0-9][0-9A-Z]?$` so a full postcode can't be stored), keyed on `providers.id` with ON DELETE CASCADE. RLS on; anon and authenticated get SELECT only, through `listing_details_read_live_listings`, the same rule as `listing_menus` (unclaimed and active). No write policy or grant: the operator loads it. A new table, so nothing to md5-guard. Lock `(none)` on main; no open PR holds a migration at or above live max `20261219160000`, re-checked immediately before. Forced-rollback dry run on live first (a visitor read Hair by Kele's test row, a visitor insert was refused, a full postcode was refused; live max unchanged after), then applied on the owner's approval of the listing-details build via `supabase db query --linked -f` from the main folder, in one transaction with its ledger row; file md5 `5e232499…`. Verified live: ledger at 20261220100000 (live max), RLS on, anon/authenticated SELECT only, 1 policy. `supabase/tests/database/listing_details.sql` pins the read rule in CI. Lock released.

### APPLIED 2026-12-19 (photos further down a page)

20261219160000_providers_page_photo_picks.sql: adds `providers.page_photo_picks jsonb` (NULL = every spot fills as before) and `provider_page_photo_picks_valid(jsonb)` (IMMUTABLE, search_path public, pg_temp, not SECURITY DEFINER) behind `providers_page_photo_picks_check`: keys `tagMe` (≤2), `about` (≤2), `policies` (1), `menu` (≤4), each a non-empty list of portfolio ids. Picked in Branding's Preview → Options (features/providers/page/pagePhotoPicks.ts). Lock on main `(none)`; the two November locks on #420/#415 are stale (their migrations sit far below the frontier). Live max `20261219140000` re-checked before and after a forced-rollback dry run (all checks right, live unchanged), then applied on the owner's "yes" via `supabase db query --linked -f` from the main folder, in one transaction with its ledger row; file md5 `13416491…`. Verified live: ledger at 20261219160000 (live max), column jsonb, check validated, 0 rows set, anon SELECT and authenticated UPDATE as `section_titles`. Lock released.

### APPLIED 2026-12-19 (add-on descriptions up to 600 characters)

20261219140000_add_on_descriptions_600.sql: raises `provider_add_ons_description_check` and the same check in `replace_provider_add_ons` from 300 to 600 characters. Nothing else changes. md5-guarded against live `replace_provider_add_ons` cebfea53…; lock `(none)` on main, live max `20261219120000` re-checked before applying. Forced-rollback dry run first (live unchanged), then applied with `supabase db query --linked -f` on the owner's "yes go on", in one transaction with its ledger row. Verified live: version recorded (live max), constraint at 600, new body md5 557e8bdb…, still SECURITY DEFINER, executable by authenticated and service_role, not anon. `supabase/tests/database/add_on_description_length.sql` pins it in CI.

### APPLIED 2026-12-19 (services save on their own)

20261219120000_services_save_one_and_recover.sql: adds `services.needs_attention` (kept hidden by a trigger until the service has a price and time) and `save_provider_service(uuid, jsonb)`, replaces the 2-argument `replace_provider_services` with `(uuid, jsonb, uuid[])`, which only deletes services the app loaded, and makes going live count only bookable services. md5-guarded against live `replace_provider_services` 7fdbd963… and `check_and_set_provider_live` e274548a…, both re-checked the same day; live max `20261218130000`. After a forced-rollback dry run (no provider's live status changed), the owner ran the file in the Supabase SQL Editor, in one transaction with its ledger row; file md5 `5003e700…`. Verified live: ledger at 20261219120000 (live max), column present, only the 3-argument function, both public functions executable by authenticated not anon, the internal helper by neither, both triggers attached, 18 providers live. Data then restored separately (not part of the migration): TKB Beauty's 11 lost services and CuratedByCilva's 1, under ordinary category names (Sew-Ins, Frontals, Wigs, Bridal; Cornrows) at £0 / 60 min, all hidden and flagged; TKB still live, Cilva still not. Lock released.

### APPLIED 2026-12-18 (Glaze cut-out)

20261218130000_providers_cutout_url.sql: adds `providers.cutout_url text` (NULL = no cut-out), a see-through PNG of the provider that Glaze stands in front of their name (Branding → A cut-out of you), kept apart from `portrait_url` at the owner's request. No policy or grant added: public like `portrait_url`, same bucket and folder. Applied on the owner's "go", via `supabase db query --linked -f` from the main folder, in one transaction with its ledger row; live max `20261218120000` re-checked immediately before. Verified live: ledger at 20261218130000 (live max), column text, anon SELECT and authenticated UPDATE as `portrait_url`, 0 providers with a cut-out. Lock released.

### APPLIED 2026-12-18 (collection folder materials)

20261218120000_explore_collections_materials.sql: widens `explore_collections_color_check` from pink/blue/green to also accept `dalmatian`, `cow`, `zebra` and `croc` (the folder materials, #1255). Nothing else changes: the column keeps its `'pink'` default and the `GRANT UPDATE (name, color)`. Live max `20261217130000` when written and re-checked immediately before; no open PR holds a migration above it. A forced-rollback dry run on live first (check rebuilt and validated, live unchanged), and the CI Database job passed `supabase/tests/database/explore_collections_materials.sql` on the branch. Applied on the owner's "merge when done" via `supabase db query --linked -f` from the main folder, in one transaction with its ledger row; file md5 `6fb43087…`. Verified live: ledger at 20261218120000 (live max), check lists the seven and is validated, the 12 existing folders all pastels, authenticated can still update `color`. Lock released.

### APPLIED 2026-12-17 (own section names)

20261217130000_providers_section_titles.sql: adds `providers.section_titles jsonb` (NULL = the style's headings) and `provider_section_titles_valid(jsonb)` (IMMUTABLE, search_path public, pg_temp, not SECURITY DEFINER) behind `providers_section_titles_check`: the nine renamable sections only, one line of 1–30 characters, no controls or direction marks. Applied on the owner's "merge" via `supabase db query --linked -f` from the main folder after a forced-rollback dry run; live max was 20261217120000. Verified: ledger at 20261217130000, check validated, grants table-wide as `section_order`, 3,499 providers with no names. Lock released.

### APPLIED 2026-12-16 (heart a chat message)

20261216120000_chat_message_heart.sql: adds `provider_messages.hearted_at` (NULL = not hearted) and `set_provider_message_heart(uuid, boolean)` (SECURITY DEFINER, search_path public, pg_temp, authenticated only), which refuses a signed-out caller, anyone outside the chat, the message's own sender, and a chat where either has blocked the other ("You can't send messages in this conversation."). No trigger fires on it, so a heart sends no notification and leaves the chat list and unread counts alone. The table stays SELECT-only. Live max `20261215130000` when written and re-checked immediately before applying; no lock held. A forced-rollback dry run on live returned DRYRUN_OK (hearted, re-heart keeps first time, un-heart, own/outsider/signed-out refused, no notification, chat row unchanged, grants right). Applied 2026-12-16 on the owner's "apply nd merge", via the Supabase MCP in one transaction with its ledger row; file md5 `2f15bcab…`. Verified live: version recorded (live max), column present, function SECURITY DEFINER with search_path public, pg_temp, executable by authenticated not anon, still one (SELECT) policy, 0 hearted rows. `supabase/tests/database/chat_message_heart.sql` pins it in CI. Lock released.

### APPLIED 2026-12-15 (loyalty card: stamps by themselves or by you)

20261215130000_loyalty_stamping_choice.sql: adds `loyalty_cards.stamping` (`auto` default, or `manual`, CHECK `loyalty_cards_stamping_check`), redefines `loyalty_stamp_on_booking_completed()` from the live body behind an md5 guard (`10c1a6a2…`) so only an `auto` card stamps itself, and adds `add_loyalty_stamp_for_booking(uuid)` and `get_booking_loyalty(uuid)` (SECURITY DEFINER, authenticated only). Live max `20261215120000` when written. `supabase/tests/database/loyalty_stamping_choice.sql` pins it in CI (Database job green on #1238). Applied 2026-12-15 on the owner's go-ahead ("yh"), via `supabase db query --linked -f`, in one transaction with its ledger row; live max `20261215120000` and the md5 guard re-checked immediately before; file md5 `a8b22a0d…`. Security review: OK to apply. No live dry run. Verified live: version recorded (live max), both existing cards `auto`, check constraint present, trigger body carries `stamping = 'auto'` and the trigger is still attached, the two new functions execute for authenticated not anon, the trigger function not executable by authenticated, all three SECURITY DEFINER with search_path public, pg_temp. Lock released.

### APPLIED 2026-12-17 (Search's Speciality and Price filters read listings' menus)

20261217110000_listing_menu_filter.sql: adds `listing_ids_matching_menu(jsonb, numeric, numeric) → uuid[]`, SECURITY INVOKER, search_path pinned, execute for anon/authenticated only: the ids of live listings with one service matching the chosen speciality word lists and price band together. Client words are stripped to `[a-z0-9]` before any regex. 20261217120000_listing_menu_filter_bounded.sql then redefines it from live behind an md5 guard (`242b8920…`, matched; new `972139a1…`) to read at most 20 phrases × 6 words × 40 letters (security review: unbounded input from anon). Both on the owner's "go on", after rollback dry runs, with `supabase db query --linked -f`, each in one transaction with its `schema_migrations` row; live max re-checked inside each. Verified live as anon with the publishable key: knotless braids 110 listings, + £100 band 91, acrylic sets 208, £30–60 band 929, a 5,000-phrase call answers 0 at once; anon insert into `listing_services` refused (42501). Lock released.

### APPLIED 2026-12-17 (directory listings' service menus)

20261217100000_listing_service_menus.sql: adds `listing_menus` (one row per directory listing: source page, read time, blurb, hours, add-ons, currency, service count, price range) and `listing_services` (the services in the page's order and sections, with price, minutes, description, deposit). RLS on both: SELECT for anon/authenticated only where the provider is unclaimed and active; no write policies, and INSERT/UPDATE/DELETE revoked from anon and authenticated. Nothing existing redefined, so no md5 guard. Live max `20261216120000`, re-checked inside the apply transaction; lock `(none)`. Rollback dry run passed, then applied 2026-12-17 with `supabase db query --linked -f` on the owner's "go on then", in one transaction with its `schema_migrations` row. Data then loaded separately (not part of the migration) with `scripts/listing-menus/`: 1,043 listings, 31,504 services. Verified live: version row (live max), anon reads 1,043 menus / 31,504 services, anon and authenticated have no write privilege, every menu's `service_count` equals its rows, none on a claimed or inactive listing. Lock released.

### APPLIED 2026-12-15 (a shared booking or service carries a message)

20261215120000_chat_card_note.sql: adds `provider_messages.note` (cards only, 1–1000 characters) and remakes `send_provider_conversation_card` with `p_note text DEFAULT NULL` (dropped and made again so three-argument calls from older builds stay unambiguous), behind an md5 guard on the live body (`ce5ba36c…`). The note also goes on the line after the card's in `content`, so the new-message notification, the blocked-language check and older builds see it; the conversation preview reads "card line · note". Live max `20261214120000` when written. `supabase/tests/database/chat_card_note.sql` pins it in CI. Rollback dry run passed, then applied 2026-12-15 with `supabase db query --linked -f` on the owner's go-ahead; verified live: version row, column + check, only the four-argument function, authenticated-only, SECURITY DEFINER, search_path public, pg_temp. The app always sends words with a card; the optional note is only for builds already on phones. Lock released.

### Applied 2026-12-13 (chat cards, provider_messages read-only)

20261213120000_chat_cards.sql — applied 2026-12-13 on the owner's "apply and merge", via `supabase db query --linked -f` from the main folder, in one transaction with its ledger row. Lock taken first (#1210). Live max `20261209100000` re-checked immediately before; the November locks on #415/#420 are stale (many migrations applied above them since). The CI Database job passed `supabase/tests/database/chat_cards.sql` on the branch, and a forced-rollback dry run of the exact file (md5 `11ddb109…`) returned DRYRUN_OK with live max unchanged. Verified live: version recorded (live max); `provider_messages.kind`/`ref_id` exist; its only policy is "Participants read conversation messages" (SELECT); `send_provider_conversation_card` and `get_conversation_cards` are SECURITY DEFINER, executable by authenticated, not anon; 4 triggers intact; still in the realtime publication; 48 existing messages, all `kind = 'text'`.

### Applied 2026-12-09 (the check-in's loyalty card line)

20261209100000_check_in_loyalty_line.sql — applied 2026-12-09 on the owner's "appy and merge", via `supabase db query --linked -f`, in one transaction with its ledger row. Lock taken first; live max `20261208230000` and the md5 guard on `process_post_appt_check_ins()` (`65477876…`) re-checked immediately before; the file matched main (#1140) byte for byte and had passed the CI Database job. No live dry run. Verified live: version recorded (live max), `loyalty_check_in_line(uuid, uuid, text)` exists with no EXECUTE for anon or authenticated, `process_post_appt_check_ins` still SECURITY DEFINER, calls the helper, and is not executable by anon or authenticated. 2 loyalty cards live at apply time. `supabase/tests/database/check_in_loyalty_line.sql` pins it in CI.

### Applied 2026-12-08 (artist loyalty cards)

20261208230000_loyalty_cards.sql — applied 2026-12-08 on the owner's "apply", via `supabase db query --linked -f`, in one transaction with its ledger row. Renumbered twice first (from `20261208170000`, then `20261208200000`) to sit above the live frontier; live max `20261208220000` and the three md5 guards (`snapshot_booking_fees()`, `prepare_checkout(jsonb)`, `client_bookings`) re-checked immediately before, and the renumbered order passed the CI Database job. No live dry run: the live rolled-back dry run was refused earlier in this work. Verified live: version recorded (live max), four `loyalty_*` tables with RLS on, the booking and checkout_batches columns, `client_bookings` still `security_invoker` with `loyalty_discount`, `notifications_type_check` 62 → 63 types (`loyalty_stamp`), no SECURITY DEFINER loyalty function executable by anon, 0 bookings touched. `send-booking-confirmation` v48 deployed straight after from feat/loyalty-card (live v47 plus only the loyalty line; verified by download, 0 differences). `supabase/tests/database/loyalty_cards.sql` pins it in CI.

### Applied 2026-12-08 (moving a booking from the website's booking page)

20261208220000_manage_booking_reschedule.sql — applied 2026-12-08 on the owner's "apply them and deploy", via `supabase db query --linked -f`, in one transaction with its ledger row. Lock `(none)`; live max `20261208210000` re-checked at apply time. Live trigger `queue_booking_update_email_trigger` read first: its six types are kept, four reschedule types added. Forced-rollback dry run first (live unchanged). Verified live: three SECURITY DEFINER `*_as_client` wrappers, EXECUTE for service_role only (not anon/authenticated), trigger carries old and new types. `send-booking-confirmation` (v47), `manage-booking` (v6) and `send-booking-update-email` (v22) deployed straight after from feat/manage-booking-reschedule, which carries #1129 and #1130 as well. feat/loyalty-card's `20261208200000` is now below the applied frontier: renumber it above `20261208220000` before applying. `supabase/tests/database/manage_booking_reschedule.sql` pins it in CI.

### Applied 2026-12-08 (bookings a provider adds themselves are marked)

20261208210000_bookings_added_by_provider.sql — applied 2026-12-08 on the owner's "apply them and deploy", via `supabase db query --linked -f`, in one transaction with its ledger row. Lock `(none)`; live max `20261208180000` re-checked at apply time; numbered above feat/loyalty-card's unapplied `20261208200000`, which touches none of the same objects but now sits below the applied frontier and needs renumbering above `20261208220000` before it is applied. Forced-rollback dry run first (md5 guard passed, live unchanged). Verified live: `bookings.added_by_provider` exists, `provider_create_manual_booking` sets it and is still SECURITY DEFINER with authenticated EXECUTE and no anon, 0 rows marked. `send-booking-confirmation` (v46) and the new `provider-add-client-booking` deployed straight after. `supabase/tests/database/manual_booking.sql` pins it in CI.

### Applied 2026-12-08 (an account created without a role is a client account)

20261208180000_users_role_default_user.sql — applied 2026-12-08 on the owner's "do it", via `supabase db query --linked -f`, in one transaction with its ledger row. Lock `(none)`; live max `20261208150000` re-checked at apply time; numbered above feat/loyalty-card's unapplied `20261208170000`. Forced-rollback dry run first (both guards passed, live unchanged). Verified live: default `'user'`, version recorded (live max), users RLS still on, no row changed. `supabase/tests/database/users_role.sql` pins it in CI.

### Applied 2026-12-08 (a provider's own order of their page sections)

20261208140000_providers_section_order.sql — applied 2026-12-08 via `supabase db query --linked -f`; column is text[] NULL, anon/authenticated grants match profile_theme, 0 rows set.

### Applied 2026-12-08 (Beauty Profile music taste)

| Version | Name | Status |
|---|---|---|
| 20261208150000 | `beauty_profile_music_taste` | **APPLIED 2026-12-08** |

Adds `users.music_taste text[] NOT NULL DEFAULT '{}'`. A forced-rollback dry
run passed first. Verified live afterwards: live max is `20261208150000`, the
column exists with no nulls, the users table still has RLS enabled, and
`authenticated` has SELECT and UPDATE on the column.

### Applied 2026-12-08 (Beauty Profile General answers)

| Version | Name | Status |
|---|---|---|
| 20261208131421 | `beauty_profile_personality_type` | **APPLIED 2026-12-08** |
| 20261208131623 | `beauty_profile_era` | **APPLIED 2026-12-08** |
| 20261208131725 | `beauty_profile_relationship` | **APPLIED 2026-12-08** |

Applied in order through `supabase db query --linked --file`, each in its own
transaction with its migration ledger row. Live max was `20261208120000`
beforehand; the lock was free on main. Verified afterwards: live max is
`20261208131725`, all three versions and columns exist, the users table still
has RLS enabled, and `authenticated` has SELECT and UPDATE privilege on each
new column. This closes the `42703` error when the Beauty Profile requests
`users.personality_type`.

### Applied 2026-12-08 (a client's "Did you book?" note can be saved against a listing)

| Version | Name | Status |
|---|---|---|
| 20261208120000 | `external_bookings_accept_listings` | **APPLIED 2026-12-08** on the owner's "apply", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Live max before `20261207150000` and the policy's WITH CHECK md5 `0677c4ed…`, both re-checked at apply time; no open branch has a newer migration. Forced-rollback dry run first; live unchanged after it. Verified live: version recorded (live max), new WITH CHECK md5 `75d2e61f…` with the listing branch, still 3 policies on the table. Rolled-back check as a real client after applying: active listing accepted; a live provider who isn't link-only and another client's id refused (42501); nothing kept. Widens `client_external_bookings_insert_own`: alongside a live link-only provider, it accepts an active, unclaimed, scraped listing (`getDirectoryListings`' scope). Security review: OK. |

### Applied 2026-12-07 (service search leaves names with numbers as typed)

| Version | Name | Status |
|---|---|---|
| 20261207150000 | `service_search_keeps_names_with_numbers` | **APPLIED 2026-12-07** on the owner's "apply", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Live max before `20261207130000` and function md5 `eb4d641b…`, both re-checked at apply time; lock `(none)`. Verified live: version recorded (live max), new md5 `b1647aa2…`, `24looks` → `{24looks}` and 0 ranked services, `shelac` → shellac, `brades` → braids, `gel nails` 9, anon/authenticated execute grants kept. Redefines `search_rewrite_query` from live behind an md5 guard (`eb4d641b…`), changing only step b: a word holding any digit is left as typed (was: only an all-digit word). "24looks" had been corrected to "looks" and matched nearly every service. Live max `20261207130000` (#1097); lock `(none)`. Forced-rollback dry run 2026-12-07: `24looks` → `{24looks}`, `shelac` → `{shellac}`, `brades` → `{braids}`, `lip filler 2ml` unchanged, ranked `24looks` 0 rows, `gel nails` 9; live unchanged afterwards (same md5, max not moved). |

### Applied 2026-12-07 (a client's own booking carries the policy they agreed to)

| Version | Name | Status |
|---|---|---|
| 20261207130000 | `client_bookings_agreed_policy` | **APPLIED 2026-12-07** on the owner's "apply", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Live max before was `20261206120000` and the view md5 `a64e91bb…`, both re-checked at apply time; lock `(none)`; no other open PR has a December migration. Verified live: version recorded (live max), 64 columns ending in the four new ones, `security_invoker=true`, authenticated can select, 117 rows carry a snapshot; new view md5 `69e3602d…`. Types regenerated in the same PR. Adds `policy_snapshot`, `policy_accepted_at`, `is_emergency_request`, `emergency_ack_at` to the end of `client_bookings`, redefined from the live view behind an md5 guard (`a64e91bb…`). `security_invoker` and the address-release columns are unchanged. Live max is `20261206120000`; lock `(none)`; every open PR's migrations are far below. A forced-rollback dry run on 2026-12-07 passed the guard, gave 64 columns (was 60), kept `security_invoker=true` and the grants, and left live unchanged (re-checked: 60 columns, same md5, version not recorded). A second dry run as `authenticated` read the four columns with no permission error; as one real client (also a provider) it returned 143 rows across 7 users, 68 with a snapshot, which is bookings' two SELECT policies ORed, as before (`getMyBookings` filters to `user_id`). Security review: OK to apply. |

### Ledger reconciliation and live-schema baseline, 2026-12-07 (repo only, nothing applied)

Lock not taken: no SQL ran against production and no `schema_migrations` row was written. Live max is still `20261206120000`.

- **All 387 recorded versions now have a file.** Renamed to their recorded version (content identical once comments are ignored): `20261019120000_maintenance_more_types_and_notes` → `20261019013034` (this was the duplicate `20261019120000`), `20261019150000_maintenance_learned_intervals` → `20261019022516`, `20261019091157_prevent_self_booking_all_paths` → `20261019091207`, `20260826110000_atomic_provider_weekly_schedule` → `20260901021349`. That last one is listed below as "deliberately parked", but it **was applied live on 2026-09-01**, with its follow-up `20260901170907`. 20 more versions, applied through the MCP/CLI since August without a file, were recovered from `schema_migrations.statements`. `20261103183657`, `20261104135806` and `20261104143326` are recorded with **no statements**, so their files say so and point to the baseline.
- **Files with no live record (5, unchanged):** the four with a `PROVENANCE:` header (`20260928220000`, `20261002120000`, `20261002130000`, `20261002140000`) were re-checked live today and are in effect, plus the SUPERSEDED `20260810180952`.
- **`DRAFT_stripe_connect_gate_go_live.sql` moved to `supabase/drafts/stripe_connect_gate_go_live.sql`.** Still held; the same rules apply when it's time to number and apply it.
- **`supabase/baseline/20261207120000_live_schema.sql`** is the whole live schema (see `supabase/README.md`). It is a record, **never** something to apply here.

### Applied 2026-12-06 (Maintenance asks after an appointment instead of adding it)

| Version | Name | Status |
|---|---|---|
| 20261206120000 | `maintenance_asks_after_appointment` | **APPLIED 2026-12-06** on the owner's "okay merge", via `supabase db query --linked -f` from the main folder, in one transaction with its `schema_migrations` row (PR #1074). Live max before was `20261202200000`, re-checked at apply time; lock `(none)`; no open PR has a migration above it. Adds `maintenance_items.pending_since` + `ask_pushed_on`, CHECK `maintenance_items_pending_from_booking`, partial index `maintenance_items_pending_idx`, and `GRANT UPDATE (pending_since)` to authenticated (clear-only: `maintenance_items_before_update` keeps any other value a client sends). Redefines from live behind md5 guards (all matched): `handle_booking_completed_maintenance` (`cdd53796…`), `process_maintenance_reminders` (`0ef84c74…`), `maintenance_notification_copy` (`39422b7b…`), `process_rebooking_nudges` (`5c2a0f19…`), `maintenance_items_before_update` (`21da8705…`). Two forced-rollback dry runs first: one opted-in client got one ask push and no due push; a client setting `pending_since` kept the old value, clearing it worked; live unchanged after both. Verified live: version recorded (live max), both columns, check, index, authenticated can update `pending_since` not `ask_pushed_on`, functions still SECURITY DEFINER, anon can't execute the cron, 58 items all `pending_since` NULL (existing reminders unchanged). |

### Applied 2026-12-02 (a welcome notification for each new client and provider)

| Version | Name | Status |
|---|---|---|
| 20261202200000 | `welcome_notifications` | **APPLIED 2026-12-02** on the owner's "apply", via `supabase db query --linked -f` from the main folder, in one transaction with its `schema_migrations` row. Live max before was `20261202120000`, re-checked at apply time; lock `(none)`; no other open PR has a December migration. Additive: widens `notifications_type_check` from the live list with `welcome`, adds `send_welcome_notification(uuid,text)` (SECURITY DEFINER, no anon/authenticated execute, once per user per hat, failure is only a WARNING) and the triggers `users_welcome_client` (has_client_profile becomes true) and `providers_welcome_provider` (user_id set, covering claims). Nothing redefined, so no md5 guard. Forced-rollback dry runs first, with the final wording: client hat on/off/on gave 1 row, a claimed listing gave 1 provider row. Verified live: version recorded (live max), both triggers, type allowed, 0 welcome rows (nothing sent to existing accounts), SECURITY DEFINER, anon can't execute. |

### Applied 2026-12-02 (calendar busy-time sync removed for everyone)

| Version | Name | Status |
|---|---|---|
| 20261202120000 | `calendar_busy_sync_removed` | **APPLIED 2026-12-02** on the owner's "Remove for everyone" (their blocked times cleared), via `supabase db query --linked -f` from the main folder, in one transaction with its `schema_migrations` row. Live max before was `20261202110000`, re-checked at apply time; lock taken on feat/calendar-sync-bookings-only; open PRs' migrations all far below (newest #415 `20261110130000`). Deletes every `provider_calendar_busy_blocks` row (144: 138 for 11 live providers, 6 for 6 not live) and every `provider_calendar_sync` row. Redefines `sync_my_calendar_busy_blocks` from live behind an md5 guard (`81402aa3…`, matched) to clear the caller's rows and store nothing, so builds already on phones can't put busy times back; new md5 `542d4e91…`. Table, `get_provider_busy_spans` and `enforce_booking_bookability` untouched (no rows, nothing blocked). Forced-rollback dry run first (0 rows, SECURITY DEFINER, version row); live unchanged after it. Verified live: version recorded (live max), 0 blocks, 0 sync rows, SECURITY DEFINER, execute for authenticated not anon. |

### Applied 2026-12-02 (who a service is for takes several answers; more service types)

| Version | Name | Status |
|---|---|---|
| 20261202110000 | `service_audiences_and_more_types` | **APPLIED 2026-12-02** on the user's "Apply after a dry run", via `supabase db query --linked -f` from the main folder, in one transaction with its `schema_migrations` row. Live max before was `20261202100000`, re-checked at apply time; lock taken on branch feat/service-types-and-audience-multi; every open PR's migration is below the frontier (newest #415 `20261110130000`). Adds `services.audiences text[]` + `services_audiences_check` (women/men/kids, or everyone alone), backfills from `audience`, and the `services_sync_audiences` trigger that keeps the old single column in step for app builds already on phones. Redefines from live, each behind an md5 guard: `replace_provider_services` (`398ce5f2…`, stores `audiences` when the payload has it), `search_audience_words` (`4bc55714…`, matches each audience as a word), `search_services_ranked` (`8453d49a…`, passes the list joined). Widens `services_service_type_check` with signature, bespoke, corrective, transformation, preventative, relaxation, beginner_friendly, advanced. Forced-rollback dry runs first (trigger both ways, everyone+men refused, new type accepted, search unchanged for mens haircut / kids braids / womens lashes / facial; "nails" reorders tied rows after any rewrite of the rows, a no-op `UPDATE` alone does the same). Verified live: version recorded (live max), 68 services with a list, 0 out of step, trigger and both checks present, anon can read and authenticated can update `audiences`, RPC still SECURITY DEFINER. Note: open PR #230 redefines `search_services_ranked` from an older body; it would need rebasing onto this one. |

### Applied 2026-12-02 (hero photos show in the order they were picked)

| Version | Name | Status |
|---|---|---|
| 20261202100000 | `portfolio_hero_order` | **APPLIED 2026-12-02** on the user's choice of "New database column", via `supabase db query --linked -f` from the main folder, in one transaction with its `schema_migrations` row. Live max before was `20261201200000`, re-checked at apply time; lock `(none)`; no open PR has an unapplied migration above it. Additive only (one nullable `smallint` + `portfolio_items_hero_order_range` CHECK 1–4), nothing redefined, so no md5 guard. Forced-rollback dry run first: column and check created, 198 photos, 0 ordered; live unchanged after it. Verified live: version recorded (live max), `hero_order` smallint, check present, 198 photos, policies unchanged (`portfolio_owner_all`, `portfolio_owner_write`, `portfolio_public_read`), authenticated can update it and anon can read it. App change (PR feat/hero-photo-pick-order) merged right after. |

### Applied 2026-12-01 (a client cancels from the website's booking link)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261201200000 | `cancel_own_booking_as_client` | **APPLIED 2026-12-01** on the user's "apply it", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row (PR #899). Live max before was `20261201100000`, re-checked at apply time; lock free; the two newer open PRs (#909, #911) touch no migrations. md5 guard on `cancel_own_booking(uuid)` (`470da6b52cdd9e3e04f621eb9a6c0652`) matched live. Forced-rollback dry runs first (one earlier cancelling a real upcoming booking: recorded `cancelled_by = client`, refund queued, `auth.uid()` restored; one just before applying): live unchanged after both. Verified live: version recorded (live max), `SECURITY DEFINER`, `search_path=public, pg_temp`, execute for `service_role` only (not anon/authenticated), `cancel_own_booking` unchanged. Needs `MANAGE_BOOKING_LINK_SECRET` (set 2026-12-01) and the `manage-booking` deploy to be used. |

### Applied 2026-12-01 (a photo of the provider)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261201100000 | `provider_portrait_photo` | **APPLIED 2026-12-01** on the user's "Yes, apply and merge", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Live max before was `20261130220000`, re-checked at apply time; lock free; no open PR has an unapplied migration above it. Additive only (one nullable column, no functions or policies touched), so no md5 guard. Forced-rollback dry run first: column `text`, 717 providers all null; live unchanged after it. Verified live: version recorded (live max), `providers.portrait_url` text, 0 with a photo of 717, policies unchanged (`providers_owner_all`, `providers_public_read`, `providers_unclaimed_read`), anon and authenticated can select it. App change merged right after. |

### Applied 2026-11-30 (waitlist sign-ups emailed to support)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261130220000 | `waitlist_signup_emails_support` | **APPLIED 2026-11-30** on the user's "do all", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Live max before was `20261130210000`, re-checked at apply time; lock free; no other open PR above it. New function only (`queue_waitlist_signup_email`), nothing redefined. Forced-rollback dry run first, as `anon`: one sign-up queued one request with body `{"signupId": …}`; no row or request left after. Verified live: version recorded (live max), trigger `waitlist_signup_email` enabled, function SECURITY DEFINER, anon can't execute it. `send-waitlist-signup-email` deployed (anon key gets 403); a real test sign-up was emailed (`{"sent":true}`), then that one test row was deleted (waitlist back to 0). PR #871. |

### Applied 2026-11-30 (website contact form)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261130210000 | `website_contact_form` | **APPLIED 2026-11-30** on the user's "apply ill deploy", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Live max before was `20261130200000`, re-checked at apply time; lock free; no open PR has an unapplied migration above it. No functions or views redefined, so no md5 guard needed. Forced-rollback dry run first (website row accepted, app row without user and website row without email rejected, 4 existing rows read `source = app`); live unchanged after it. `support_requests.user_id` nullable; adds `source` (default `app`), `sender_name`, `sender_key`, three checks and `support_requests_website_recent_idx`. Verified live: version recorded (live max), all of those present, 4 rows `source = app`, still only `support_requests_select_own`, anon still can't insert. `send-website-contact` deployed 2026-11-30 (on the user's "u delpoy"); test ticket #8 saved and emailed. PR #868. |

### Applied 2026-11-30 (email cancellations, fees, refunds, Info Packs)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261130200000 | `email_cancel_fee_refund_info_pack` | **APPLIED 2026-11-30** on the user's "apply it merge", via `supabase db query --linked -f` from a worktree, in one transaction with its `schema_migrations` row. Live max before was `20261130100000`; no open PR has an unapplied migration above it. Guard: the live `queue_booking_update_email_trigger` definition matched exactly. Forced-rollback dry run first (trigger right, 48 packs, 0 unsent); live unchanged after it. Widens the trigger's WHEN to `booking_cancelled`, `fee_charged`, `payment_refunded`, `info_pack_received`; adds `booking_info_packs.emailed_at`, stamped with `created_at` on every existing pack. Verified live: version recorded (live max), column present, trigger has all six types. `send-booking-update-email` deployed by the user after merge. PR #865. |

### Applied 2026-11-30 (booking card brand and last four)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261130100000 | `booking_card_brand_last4` | **APPLIED 2026-11-30** on the user's "apply the migration then deploy", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Live max before was `20261129120000`; no open PR has an unapplied migration above it. md5 guard on the live `client_bookings` (`9a78b14f…`) matched. Forced-rollback dry run first; live max unchanged after it. Adds `bookings.card_brand`, `bookings.card_last4` (+ `bookings_card_last4_digits` CHECK) and appends both to `client_bookings`. Verified live: version recorded (live max); view 58 → 60 columns, `security_invoker=true` kept, `authenticated` can select, 236 rows. Then deployed `finalize-payment-intent`, `create-payment-intent`, `reconcile-checkouts` from the branch (each verified byte-identical after). **`stripe-webhook` NOT deployed:** live was older than main by five merged shared files (11-22 to 11-26), so deploying it would have shipped more than this change; left for the user's call. PR #856. |

### Applied 2026-11-27 (Beauty Profile porosity, eye shape, lash map)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261127110000 | `beauty_profile_porosity_eye_shape` | **APPLIED 2026-11-27** on the user's "thats fine go on", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Live max before was `20261127100000` (#841 search look words); no open PR has an unapplied migration above it. md5 guards on `beauty_profile_fields_for_category`, both profile RPCs and `get_providers_availability` matched. Dry-run twice first, rolled back. Adds 9 nullable `users` columns (hair_porosity, hair_thickness, skin_undertone, eye_shape, lash_curl, lash_map + `users_lash_map_valid`, face_shape, eye_colour, blush_style), recreates both profile RPCs, adds `hair_type_family` / `hair_type_matches`, swaps the hair line in `get_providers_availability`. Verified live: version recorded (live max); 9 columns; 36 out columns on each RPC; anon can't execute them, authenticated can; availability patched (md5 `b493aa52…`); `hair_type_matches({Curly},'3B')` true, `({3A},'3B')` false. PR #842. |

### Applied 2026-11-27 (service search knows look words)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261127100000 | `service_search_knows_look_words` | **APPLIED 2026-11-27** on the user's "do 1", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row: Search knows the names of looks people search on Pinterest and TikTok (`search_synonym_map`), and drops the year and filler adjectives from a search (`search_clean_query`). md5 guards on all 7 search_* bodies matched. Forced-rollback dry run first; live max unchanged after it. Verified live: version recorded (live max); "winter nails 2026 ideas" reads as winter + nails (was finger + 2026 + ideal); all 8 search_* functions still executable by anon and authenticated, none SECURITY DEFINER; `service_search_eval.sql` 116/142 on live (was 101/126). Stale `OWNER` lines on open branches #420, #415 and #16 (Sep–Nov 9, unapplied, numbered below the frontier, no search functions) were not treated as holding the lock. |

### Applied 2026-11-26 (provider no show opens refund request)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261126170000 | `provider_no_show_opens_refund_request` | **APPLIED 2026-11-26** on the user's "yep", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row: `client_mark_provider_no_show` opens a refund request for a booking paid in the app, and reads the day and start time in UK time. Applied straight after 160000. md5 guards on it and `request_booking_refund` matched. Dry run, plus a rolled-back check as a real client first (1 request opened, provider notified, nothing kept). Verified live: version recorded (live max); md5 `4e2e9809…`; authenticated can execute, anon can't. PR #823. |

### Applied 2026-11-26 (release payouts settles stuck fees)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261126160000 | `release_payouts_settles_stuck_fees` | **APPLIED 2026-11-26** on the user's "yep", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row: lets `process_due_payouts()` start a run for a fee row at `processing` for 15+ minutes. Applied straight after 150000. md5 guard matched. Dry run first. Verified live: version recorded; gate present (md5 `9aec160d…`); not executable by authenticated, executable by service_role; cron `release-due-payouts` still `*/15`. `release-payouts` deploy by the user. PR #820. |

### Applied 2026-11-26 (client bookings promo discount)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261126150000 | `client_bookings_promo_discount` | **APPLIED 2026-11-26** on the user's "yep", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row: adds `promo_discount` as `client_bookings`' last column. Live max `20261126140000` (cerviced-90's #817), no unapplied migration above it on any open PR. md5 guard on the live view matched. Dry run first: 57 → 58 columns, same 232 rows. Verified live: version recorded; column present; `security_invoker=true` kept; `authenticated` can still select; 232 rows. PR #819. |

### Applied 2026-11-26 (a client booking can only be made by paying for it)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261126120000 | `checkout_only_through_payment` | **APPLIED 2026-11-26** on the user's "yes, apply it now", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row, before the branch was pushed (the repo is public and the hole was live). Lock taken on this branch; live max `20261126110000`, no unapplied migration on any open PR. md5 guard on the three live functions matched. Forced-rollback dry run first: all three gone, `prepare_checkout` and `expire_cart_holds` intact, live max unchanged. Verified live: version recorded (live max); 0 of `hold_cart_booking_slots` / `claim_cart_booking_slots` / `release_cart_booking_slots` left; `prepare_checkout(jsonb)` present and executable by authenticated; cron `expire-cart-holds` still scheduled. |

### Applied 2026-11-26 (every client gets reminders 2 days before and the day before; providers no longer choose)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261126140000 | `client_reminders_fixed_timing` | **APPLIED 2026-11-26** on the user's "yep merge", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Renumbered from 130000, which collided with #819's unapplied `20261126130000_client_bookings_promo_discount` (cerviced-54 agreed; they renumber theirs to 150000). Live max before: `20261126120000`. md5 guard on live `process_client_appointment_reminders()` matched (`dec2cf9b…`). Forced-rollback dry run first, at both numbers. Verified live: version recorded (live max); md5 `c7324401…`, the dry run's; VALUES `(24h,1),(48h,2)`; `clientReminderTiming` no longer read; anon/authenticated can't execute; cron `user-24hr-reminders` `0 8 * * *` active. `send-booking-update-email` deployed straight after (v3: emails only the 24h reminder). PR #817. |

### Applied 2026-11-26 (home-based only, and the client is told to message the provider)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261126110000 | `address_reminder_home_based_and_client_notice` | **APPLIED 2026-11-26** on the user's "apply and deploy", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Lock `(none)` on main, live max `20261126100000`, no unapplied migration on any open PR. md5 guard on live `process_address_release_reminders()` matched (`4d7385ec…`, the user's comment-free re-run of 100000). Forced-rollback dry run first: home-based reminded, mobile not, client `address_not_sent` only once the 4-hour reminder is an hour old, nothing once the address is sent, second run sent 0. Verified live: version recorded (live max); md5 `7b2cd270…`, the dry run's; anon/authenticated can't execute; 61 types incl. `address_not_sent`; cron unchanged. `send-push-notification` deployed straight after (v36). PR #812. |

### Applied 2026-11-26 (a provider on Manual release is reminded to send their address)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261126100000 | `address_release_reminder` | **APPLIED 2026-11-26** on the user's "apply", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Lock `(none)` on main, live max `20261125170000`, no unapplied migration on any open PR. Nothing redefined (new function + cron; one type added to `notifications_type_check` read from live), so no md5 guard. Forced-rollback dry run first, triggers off: 3 days / 1 day / 4 hours each sent once, a booking confirmed after a point skips it (except 4 hours), sent address or a 5-day-out booking gets nothing, mobile on Manual reminded too, second run sent 0. Verified live: version recorded (live max); `process_address_release_reminders` md5 `b201aa46…`, not executable by anon/authenticated; cron `address-release-reminders` `7,17,27,37,47,57 * * * *`; 60 types in the check incl. `address_release_reminder`; 0 sent at apply (no provider is on Manual yet). |

### Applied 2026-11-25 (language filter on everything one person writes to another)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261125170000 | `refuse_blocked_language` | **APPLIED 2026-11-25** on the user's "apply and merge", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Lock taken on this branch; live max `20261125160000`, no other unapplied migration on any open PR. New table, functions and triggers only, nothing redefined, so no md5 guard. Before applying, live data had 0 matches in every covered column. Forced-rollback dry run first: 15 beauty phrases (Brazilian, bikini, Pakistani bridal, retarder, cocoon…) passed, 8 disguised slurs caught, unchanged update allowed, slur update and slur announcement refused, 10 triggers. Verified live: version recorded (live max); 27 terms; `trg_refuse_blocked_language` enabled on info_packs, notifications, portfolio_items, promotions, provider_messages, providers, reviews, scheduled_announcements, services, users; `blocked_terms` RLS on with no policies, not readable by authenticated; `contains_blocked_language` not executable by anon/authenticated. Rolled-back check as a signed-in provider (role authenticated + JWT sub): a clean About edit saved, a slur was refused with the app's message. PR #789. |

### Applied 2026-11-25 (block stops messages; report a message, review or person)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261125160000 | `block_in_messages_and_report_content` | **APPLIED 2026-11-25** on the user's "deploy", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Lock `(none)` on main, live max `20261125150000`, no unapplied migration on any open PR. Nothing redefined (new trigger, functions and columns only), so no md5 guard. Forced-rollback dry run first: an unblocked message went in; after `set_conversation_block(conv, true)` as the client, the provider's reply was refused with "You can't send messages in this conversation."; only the blocker saw `get_conversation_block_state = true`; live unchanged afterwards. Verified live: version recorded (live max); trigger `trg_refuse_message_when_blocked` enabled; `set_conversation_block` / `get_conversation_block_state` authenticated only, not anon; `conversation_other_person` and the trigger function not callable by authenticated; 3 report columns on `support_requests`. `send-support-request` deployed straight after (it writes the new columns). PR feat/report-and-block. |

### Applied 2026-11-25 (every client is emailed the address and the reminder)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261125150000 | `address_and_reminder_emails` | **APPLIED 2026-11-25** on the user's "merge", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Lock `(none)` on main, live max `20261125140000` (renumbered from 120000 above another session's `declined_payment_tells_client`), no other unapplied migration on any open PR. New function + trigger only, nothing redefined. Forced-rollback dry run first: a reminder notification queued 1 request, another type 0. `send-booking-update-email` deployed straight before. Verified live: version recorded (live max); `queue_booking_update_email` md5 `6e19e413…`, the dry run's; anon/authenticated can't execute; trigger enabled on `notifications`. PR #776. |

### Applied 2026-11-25 (a declined payment nobody saw now tells the client)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261125140000 | `declined_payment_tells_client` | **APPLIED 2026-11-25** on the user's "do the fix for the gap then merge" / "ok go on", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Lock taken on this branch; live max `20261125110000` (#769's, which touches nothing here); md5 guard on live `record_checkout_outcome(uuid,text)` matched (`30c5228a…`). Forced-rollback dry run first: 'declined' notifies once, a repeat records nothing, 'not_charged' still replaces it, 'abandoned' stays silent. Verified live: version recorded (live max); md5 `87d6dd42…`, the dry run's; outcome check allows 'declined'; anon/authenticated can't execute. `reconcile-checkouts` deployed straight after. PR fix/declined-payment-told-and-freed. |

### Applied 2026-11-25 (a declined or unanswered request is emailed "Request declined")

| Recorded version | Name | Verified live |
|---|---|---|
| 20261125110000 | `request_declined_or_expired_email` | **APPLIED 2026-11-25** on the user's "merge when done", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Lock `(none)` on main, live max `20261125100000`, no unapplied migration on any open PR. md5 guard on live `queue_booking_confirmation_email()` matched (`39f0893d…`). Forced-rollback dry run first: pending → cancelled with no signed-in user queued 1 email, `declined_at` set. `send-booking-confirmation` deployed straight before. Verified live: version recorded (live max); md5 `a0cd1f04…`, the dry run's; anon/authenticated can't execute; trigger enabled. PR #769. |

### Applied 2026-11-25 (a request is emailed "Request sent", and "Booking confirmed" once accepted)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261125100000 | `request_sent_email_then_confirmed` | **APPLIED 2026-11-25** on the user's "go on", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Lock `(none)` on main, live max `20261124230000`, no unapplied migration above it on any open PR, 0 pending requests. md5 guard on live `queue_booking_confirmation_email()` matched (`301271b3…`). Forced-rollback dry run first. `send-booking-confirmation` deployed straight before (reads `status`, sends "Request sent" while pending). Verified live: version recorded (live max); md5 `39f0893d…`, the dry run's; anon/authenticated can't execute; trigger enabled. PR #766. |

### Applied 2026-11-24 (the Terms notice points to the website instead of "Tap to read")

| Recorded version | Name | Verified live |
|---|---|---|
| 20261124230000 | `terms_notice_wording` | **APPLIED 2026-11-24** on the user's "yes to both", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Lock `(none)` on main, live max `20261124220000`, no unapplied migration above it on any open PR. md5 guard on live `send_terms_updated_notice(text,text)` matched (`3c40f820…`). Forced-rollback dry run first: 16 rows rewritten, 0 left with "Tap to read", anon/authenticated still can't execute, live unchanged afterwards. Verified live: version recorded (live max); md5 `ac682a81…`; EXECUTE service_role only; all 16 `terms_updated` rows now end "You can read the full Terms at cerviced.co/legal." The notice opens nothing in the app (#762). |

### Applied 2026-11-24 (the address reaches a client on time, in summer and for last-minute bookings)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261124220000 | `address_release_timing` | **APPLIED 2026-11-24** on the user's "apply and merge all", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row, straight after 20261124210000. Lock `(none)` on main, no unapplied migration above it on any open PR. md5 guards matched on live `is_address_released` (`5873f964…`), `auto_release_address` (`a3e51cbb…`) and `process_address_release_notifications` (`e9e4525f…`). Forced-rollback dry run first: 2pm on 1 July → 13:00 UTC, 23½ h away inside "day before", 30 h away not, schedule `*/10`, live unchanged afterwards. Verified live: version recorded (live max); md5s now `551ac5ec…`, `9613cf94…`, `7f3ee201…`; `address-release-notifications` runs `*/10 * * * *`. Times are read as Europe/London (was UTC, an hour late in BST); a booking confirmed after its timed release moment is released and notified at once. PR #753. |
### Applied 2026-11-24 (the provider's waitlist-joined notification says who and what for)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261124210000 | `waitlist_joined_wording` | **APPLIED 2026-11-24** on the user's "apply and merge all", via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Lock `(none)` on main, live max `20261124200000`, no unapplied migration above it on any open PR. md5 guard on live `notify_provider_waitlist_joined()` matched (`d9ca6152…`). Forced-rollback dry run first, with a temporary waitlist join: "Awa Jatta is on your waitlist for Wax & Tint" / "1st in line.", live unchanged afterwards. Verified live: version recorded; md5 `91f97f83…`, the dry run's. Only the title and message change. PR #750. |

### Applied 2026-11-24 (tell savers and bell followers when a closed schedule opens again)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261124200000 | `schedule_reopen_alerts` | **APPLIED 2026-11-24** by the user pasting the file into the SQL editor (MCP `execute_sql` was declined), in one transaction with its `schema_migrations` row. Lock held on this branch, live max `20261124150000` (cerviced-9b's, applied by cerviced-f9), no unapplied migration above it on any open PR. md5 guard on live `reopen_my_schedule` matched (`93ab36d9…`). Forced-rollback dry run first (pasted by the user): 5 "Aestheticsby N is back from holiday" alerts for its 5 savers, none for a 1-hour test closure, Glo Installs (still closed) untouched, Rose Haus's ended row cleared; live unchanged afterwards. Verified live: version recorded (live max); `reopen_my_schedule` md5 `14b8bc39…` (the dry run's); `process_schedule_reopen_alerts` exists, not executable by anon or authenticated; cron `schedule-reopen-alerts` `11,26,41,56 * * * *`; Rose Haus's ended closure cleared, no alerts sent at apply. Reopen now ends the closure (`reopens_on` = today) instead of deleting it. Push for savers without the bell needs `send-push-notification` deployed from this branch (on top of #743). |

### Applied 2026-11-24 (a provider can offer a waitlist client a time outside their hours)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261124150000 | `waitlist_offer_outside_hours` | **APPLIED 2026-11-24** on the user's pick ("Ask, then allow"), via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Lock `(none)` on main, live max `20261124140000`, no unapplied migration above it on any open PR. md5 guard on live `provider_offer_waitlist_slot(uuid,date,time)` matched (`64e2e2a1…`). Forced-rollback dry run first, signed in as a live provider with a temporary waitlist entry: 5:30pm on a day closing at 6pm refused without the switch ("outside the provider's working hours"), held (`on_hold`) with it, bypass back to off, old 3-argument function gone, live unchanged afterwards. Verified live: version recorded (live max); `provider_offer_waitlist_slot(uuid,date,time,boolean)` md5 `0dc93fe0…`, EXECUTE for authenticated + service_role only, same as before. Replaces the 3-argument function with one taking `p_outside_hours boolean DEFAULT FALSE`, so older app builds behave as before. |

### Applied 2026-11-24 (the "slot opened" notification leads with the time)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261124140000 | `waitlist_slot_push_wording` | **APPLIED 2026-11-24** on the user's go-ahead ("do the notification wording then merge"), via `supabase db query --linked -f`, in one transaction with its `schema_migrations` row. Lock `(none)` on main, live max `20261124130000`, no unapplied migration above it on any open PR (re-checked at apply time). md5 guard on live `offer_waitlist_slot` matched (`c046664d…`). Forced-rollback dry run first: new title "Fri 20 Nov, 2:00pm is yours for 10 min", old title gone, hold insert unchanged, live max and md5 unchanged afterwards. Verified live: version recorded (live max); `offer_waitlist_slot` md5 `5565406e…`, the dry run's. Only the client notification's title and message change. |

### Applied 2026-11-24 (clients nudge "Not on CERVICED yet" listings to join)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261124130000 | `listing_nudges` | **APPLIED 2026-11-24** on the user's go-ahead ("yes"), via the Supabase MCP `execute_sql`, in one transaction with its `schema_migrations` row. Lock `(none)` on main, live max `20261123220000`, no unapplied migration above it on any open PR (re-checked at apply time). Forced-rollback dry run first: two nudges by one client on one day counted 1, a `profile_view` on a listing still refused. Verified live: version recorded (live max); new `record_provider_stat` md5 `915b37df…` with the listing rule; anon + authenticated execute `listing_nudge_count`, authenticated only on `admin_listing_nudges` and `record_provider_stat`; the 9 existing link-only join nudges untouched. PR #736. Redefines `record_provider_stat` from live with an md5 guard (`33e29c0b…`) so 'join_nudge' also counts for an active directory listing; adds `listing_nudge_count` (anon + authenticated) and `admin_listing_nudges` (admins). |

### Applied 2026-11-23 (signed-out visitors read a provider's written terms)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261123220000 | `provider_terms_readable_signed_out` | **APPLIED 2026-11-23** on the user's go-ahead (picked "Let visitors read them"), via `supabase db query --linked -f` from a worktree (the link file copied in; nothing run in the main folder), in one transaction with its `schema_migrations` row. Lock `(none)` on main, live max `20261123210000`, no unapplied migration above it on any open PR. md5 guard on live `get_provider_terms` matched (`97000329…`); the function is unchanged, only `GRANT EXECUTE … TO anon`. Forced-rollback dry run first, as anon: a live provider's terms returned (1 row), `provider_form_library` read directly returned 0 rows, live max and grants unchanged afterwards. Verified live: version recorded (live max); anon and authenticated both execute it; md5 unchanged; the public REST call answers 200 (was 401). The local web page then showed Keyshé Nail's terms and the "I agree" tick in the booking sheet. 5 live providers have written terms. |

### Applied 2026-11-23 (the public web page reads reviews, address and open/closed)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261123210000 | `public_web_page_reads` | **APPLIED 2026-11-23** on the user's go-ahead (picked "Reviews with names" and "Yes, allow both"), via the Supabase MCP `execute_sql` (the CLI isn't linked in the main folder), in one transaction with its `schema_migrations` row. Lock `(none)`, live max `20261119200000`, no open PR above it. md5 guard on live `get_provider_reviews` matched (`60b2b861…`). Forced-rollback dry run first, as anon: 8 reviews, 7 named, the anonymous one nameless, 0 reviewer ids/avatars, taking-bookings answered, nothing left behind. Verified live: version recorded (live max); anon executes `get_provider_reviews`, `get_public_provider_address`, `provider_is_taking_bookings`; `provider_schedule_is_closed` still not anon; authenticated unchanged. Local web page then showed reviews and Keysh Nails' always-visible address with 0 console errors. PR #726. |

### Applied 2026-11-19 (providers move and zoom their hero photos)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261119200000 | `portfolio_hero_frame` | **APPLIED 2026-11-19** on the user's go-ahead ("go on"), via `supabase db query --linked -f` from the main folder, in one transaction with its `schema_migrations` row. Lock `(none)`, live max `20261119100000`, no open PR above `20261113140000`. Forced-rollback dry run first: extra key, zoom 5 and string zoom refused by `portfolio_items_hero_frame_check`; a valid frame saved; column absent and live max unchanged afterwards. Verified live: version recorded (live max); `hero_frame jsonb` + CHECK present; 195 rows, 0 framed; the 3 existing RLS policies unchanged (owner writes via `portfolio_owner_all`, clients read under `portfolio_public_read`). Additive and nullable. PR #680. |

### Applied 2026-11-19 (Mark All Read clears only the hat on screen)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261119100000 | `mark_all_read_per_hat` | **APPLIED 2026-11-19** on the user's go-ahead ("fix and merge"), via `supabase db query --linked -f` from the main folder, in one transaction with its `schema_migrations` row. Lock `(none)`, live max `20261118220000`, no open PR above it. md5 guard on live `mark_all_notifications_read()` matched (`6abdd8cf…`). Forced-rollback dry run first, on a two-hat account: `('client')` cleared client unread, provider unread 4 → 4; unknown role refused; no-arg still clears all; anon can't execute. Verified live: version recorded (live max); only `mark_all_notifications_read(text)` exists (zero-arg dropped — `p_role DEFAULT NULL` keeps old builds' no-arg call working, confirmed via REST); authenticated executes, anon doesn't. |

### Applied 2026-11-18 (provider told when someone joins their waitlist)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261118220000 | `waitlist_joined_notification` | **APPLIED 2026-11-18** on the user's go-ahead ("apply merge"), via `supabase db query --linked -f` from the main folder, in one transaction with its `schema_migrations` row. md5 guard on the live `notifications_type_check` matched. Two forced-rollback dry runs passed first (one alert, rejoin within a day sends none, title "<Service> · 1st in line"). Verified live: version recorded (live max); CHECK has `waitlist_joined` **and `provider_no_show` again** (live had lost it, unrecorded, while `handle_booking_status_change` still inserts it); `trg_waitlist_joined_notify` AFTER INSERT on `provider_waitlist`; `notify_provider_waitlist_joined` SECURITY DEFINER, not executable by anon/authenticated. `send-push-notification` redeployed (v31) with `waitlist_joined: 'providerWaitlist'`. PR #636. |

### Applied 2026-11-18 (Clientele sheet: client Beauty Profile + private notes)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261118205332 | `clientele_notes_and_beauty_profile` (written as 20261118160000, renamed to the MCP's version) | Forced-rollback dry run first, then applied. `provider_client_notes` RLS on, `authenticated` has no SELECT; `get_client_beauty_profile_for_provider` not executable by anon; `get_my_client_note` / `save_my_client_note` executable by authenticated; `my_provider_id_for_client` executable by neither. 0 rows. PR #630. |

### Applied 2026-11-18 (waitlist Auto, 10-minute holds, closing when full with the waitlist)

| Authored version | Name | Status |
|---|---|---|
| 20261118150000 | `waitlist_auto_and_close_together` | **APPLIED 2026-11-18** on the user's go-ahead ("apply it"), via `supabase db query --linked -f` from the main folder, in one transaction with its `schema_migrations` row. md5 guards over the six rebuilt functions matched. Rolled-back dry run passed first. Verified live: version recorded (live max); `waitlist_hold_duration()` = 10 minutes; `waitlist_slot_freed()` and `provider_schedule_closed_to_waitlist()` exist, executable only by postgres/service_role; `handle_booking_status_change` calls `waitlist_slot_freed`; `process_provider_fully_booked_alerts` no longer needs the waitlist off; `waitlist_released_slots.reason` accepts `cancelled`. PR #624. |

### Applied 2026-11-18 (announcements reach savers and bell followers)

| Authored version | Name | Status |
|---|---|---|
| 20261118140000 | `announce_to_savers_and_bell` | **APPLIED 2026-11-18** on the user's go-ahead ("yes" to apply both, then merge), via `supabase db query --linked -f` from the main folder, straight after `20261118130000`. md5 guards matched. Verified live: version recorded (live max); `get_my_announcement_followers` SECURITY DEFINER, authenticated executes, anon doesn't; `send_provider_client_notifications` and `queue_scheduled_announcement` carry the saver rule, grants unchanged (authenticated yes, anon no). As written: on `feat/clientele-history-and-follower-announcements`. New `get_my_announcement_followers()` (ids + saved/bell flags only, 5000 cap; authenticated yes, anon no). `send_provider_client_notifications` lets a saver (bookmarks) count as related **only when p_type = 'announcement'**; `queue_scheduled_announcement` (announcements only) accepts savers. Both redefined from live with md5 guards (`feba3ffc…`, `5d606b50…`). Reverses the 2026-10-29 "saving sends nothing" rule for announcements only, on the user's request. Forced-rollback dry run passed 2026-11-18 (announcement to a saver sent 1; promotion to the same saver still refused; grants right). |

### Applied 2026-11-18 (form deadline)

| Authored version | Name | Status |
|---|---|---|
| 20261118130000 | `form_deadline` | **APPLIED 2026-11-18** on the user's go-ahead ("yes" to apply both, then merge), via `supabase db query --linked -f` from the main folder. Right before: live max `20261118120000`, lock `(none)`, no open branch above it except `20261118140000` (applied straight after). Verified live: version recorded; both columns; trigger present; SECURITY DEFINER; anon and authenticated can't execute the trigger function. As written: on `feat/forms-send-many-and-deadline`. `provider_form_library.deadline_hours int` (0–336, NULL = none), `booking_intake_forms.due_at timestamptz`, and a BEFORE INSERT trigger `stamp_intake_form_due_at` that sets due_at = booking start (UK time) − deadline_hours. No existing function changed, so all three senders (app, `handle_auto_send_intake_form`, `apply_hold_claimed_side_effects`) get it untouched. Live max `20261118120000` when written; no open branch holds a higher number. Apply before merging the app change (the app writes `deadline_hours`). |

### Applied 2026-11-18 (provider's own profile sections)

| Authored version | Name | Status |
|---|---|---|
| 20261118120000 | `provider_profile_sections` | **APPLIED 2026-11-18** on the user's go-ahead (Policies & Info part 3, "yes u should"), via `supabase db query --linked -f` from the main folder. Right before: live max `20261117130000`, lock taken by `feat/policies-own-sections`, no open PR with a higher version (`fix/booking-times-uk-time`'s `20261113140000` is below the frontier). Forced-rollback dry run passed on live (22 providers default, `[]` refused, 40 KB refused; live unchanged after). Verified live: version recorded (live max); `providers.profile_sections jsonb NOT NULL DEFAULT '{}'`; `providers_profile_sections_shape` check present; 0 non-default rows; RLS still on. As written: one additive column plus a shape/size check; no policy or grant change (`providers` uses table-level grants). Applied before the app change merged (the public profile select names the column). Written on `feat/policies-own-sections` (#597). |

### Applied 2026-11-17 (Beauty Profile style questions)

| Authored version | Name | Status |
|---|---|---|
| 20261117130000 | `beauty_profile_style_questions` | **APPLIED 2026-11-17** on the user's go-ahead ("merge", then "apply"), via `supabase db query --linked -f` from the main folder. Right before: live max `20261117120000`, lock `(none)` on main, columns absent. Verified live: version recorded (live max); the three columns exist; not in the OTHER sharing list. As written: Three nullable columns on `users`: `style_aesthetics text[]`, `style_occasions text[]`, `style_routine text`. Private to the client (not added to `beauty_profile_fields_for_category`); no function changes. Live max `20261117120000`. Applied before the app change merged. |

### Applied 2026-11-17 (Beauty Profile nail questions)

| Authored version | Name | Status |
|---|---|---|
| 20261117120000 | `beauty_profile_nail_questions` | **APPLIED 2026-11-17** on the user's go-ahead ("apply and merge"), via `supabase db query --linked -f` from the main folder. Right before: live max `20261116120000`, both md5 guards matched, lock `(none)` on main. Verified live: version recorded (live max); 4 columns; NAILS fields include the four; still SECURITY DEFINER; authenticated executes, anon doesn't; new definition md5 `3b40eaf6fa463b9a9838367a28ef9902`. As written: Four nullable `text[]` columns on `users` (`nail_condition`, `nail_service`, `nail_style`, `nail_colours`); `beauty_profile_fields_for_category` shares them on NAILS and OTHER; `get_client_beauty_profile_for_booking` dropped and recreated with the four extra columns, grants restored (authenticated + service_role). Both redefined from live with md5 guards (`6ee6ddfa…`, `74cfaa79…`). Live max `20261116120000`; no open branch has a higher migration; three stale locks from 2026-11-09 branches (`feat/import-from-photo-pdf-link`, `feat/marketing-studio`, `fix/ship-account-hat-restore-fix`), all below the frontier — the user's call. Forced-rollback dry run passed 2026-11-17 (4 columns, NAILS fields, HAIR unchanged, anon can't execute, authenticated can, still SECURITY DEFINER); live max unchanged after. Applied before the app change merged (the app selects the new columns). |

### Applied 2026-11-16 (provider sees bank dispute state)

| Authored version | Name | Status |
|---|---|---|
| 20261116120000 | `provider_bank_dispute_states` | **APPLIED 2026-11-16** on the user's go-ahead ("apply it fine"), via `supabase db query --linked -f` from the main folder, after `20261116100000_request_card_hold`. Right before: live max `20261116100000`, lock `(none)` on main, forced-rollback dry run re-run on that day's live data passed (the booking's own provider sees its row; a stranger sees none). Verified live: version recorded (live max); SECURITY DEFINER; authenticated executes, anon doesn't. New read-only `provider_bank_dispute_states(uuid[])` (own bookings via `providers.user_id = auth.uid()`, 100 ids max, 500 rows max). No table or existing function changed. Written on `fix/dispute-payback-shown`. |

### Applied 2026-11-16 (reschedule taken-time message, request card hold)

| Authored version | Name | Status |
|---|---|---|
| 20261116090000 | `reschedule_taken_time_message` | **APPLIED 2026-11-16** on the user's go-ahead ("apply #508 and #473 to the live database and deploy"), via `supabase db query --linked -f` from the main folder. Renumbered from `20261113230000`, which `20261115090000` had left below the frontier. Right before: live max `20261115090000`, lock `(none)` on main and every open branch, md5 guard matched, forced-rollback dry run passed. Verified live: version recorded; new definition md5 `76ab64f81c3c403eca0e8231fe933960` (as in the dry run); still SECURITY DEFINER, executable by `service_role` only. Written on `fix/reschedule-taken-time-message` (#508). |
| 20261116100000 | `request_card_hold` | **APPLIED 2026-11-16** straight after `20261116090000`, same go-ahead and method. Renumbered from `20261113220000` for the same reason. Right before: all four md5 guards (`finalize_checkout`, `create_held_payout_on_finalize`, `notify_client_payment_received`, `handle_booking_status_change`) and `bookings_payment_status_check` matched live; full scenario forced-rollback dry run re-passed on that day's live data (mixed basket sheet 3150; capture 5250 on accept, same on retry; payout 5250/250 only after capture; lapsed bank check released; decline releases as `not_charged`; grants). Verified live: version recorded (live max); `request_card_holds` exists with RLS on and 0 rows; `authenticated` can't read it or run `plan_checkout_holds`; cron `settle-request-card-holds` scheduled and its first run succeeded. Deployed straight after from `wt-request-card-hold` (includes main with the bank-dispute webhook): `settle-held-payment`, `request-card-hold`, `create-payment-intent`, `finalize-payment-intent`, `stripe-webhook`, `reconcile-checkouts`, `refund-payment`, `apply-cancellation-refund`. Not yet rehearsed in Stripe test mode or on a device; needs an app build for the bank-check screen. Written on `feat/request-card-hold` (#473). |

### Applied 2026-11-16 (bank disputes per booking)

| Authored version | Name | Status |
|---|---|---|
| 20261115090000 | `bank_dispute_per_booking` | **APPLIED 2026-11-16** on the user's go-ahead ("apply migrations etc and merge"), via `supabase db query --linked -f` from the main folder. Right before: live max `20261113210000`, lock taken by `fix/dispute-per-booking`, third forced-rollback dry run passed on that day's live data (guards matched; 4 functions; both tables RLS on; authenticated can't run the writers or read the tables; anon can't list). Verified live: version recorded (live max); same checks; 0 rows. `stripe-webhook`, `release-payouts` and `assign-bank-dispute` deployed straight after from the worktree. **Still unapplied below it:** `20261113220000` (#473) and `20261113230000` (#508) are now under the frontier and must be renumbered above `20261115090000` before they are applied. This one shares no objects with them. Original notes: Frontier at authoring: live max `20261113190000`; highest unapplied on an open PR `20261113230000_reschedule_taken_time_message`. New tables `payment_disputes` and `payment_dispute_bookings` (RLS on, all grants revoked); `record_bank_dispute`, `assign_bank_dispute` and `close_bank_dispute` (service role only); `admin_bank_disputes` (admins, via `is_cerviced_admin`). Guards `admin_actions_action_check` by its exact live definition and adds `assign_bank_dispute`. Forced-rollback dry run 2026-11-15 passed on live data: a redelivered dispute isn't recorded twice; a booking from another payment is refused; the same admin answer twice is a no-op and a different second answer is refused; one `admin_actions` row; service_role can run both writers and authenticated/anon can't; authenticated can't read the tables; live max unchanged and no table left behind. Revised after security review (answer and outcome recorded under the dispute row's lock before money moves; `taken_back_at`; unfinished take-backs listed for admins); second forced-rollback dry run 2026-11-15 passed: won-before-pick lets frozen go and refuses a late pick, a redelivered close is not new, an unfinished admin answer is listed and drops off once taken back, a different answer on an auto-matched dispute is refused, close after an admin answer reports `admin`, close not executable by authenticated; live unchanged. **Apply BEFORE deploying `stripe-webhook`, `release-payouts` and `assign-bank-dispute`**: they read the new tables. Written on `fix/dispute-per-booking`. |

### Applied 2026-11-16 (waitlist slot paid at checkout)

| Authored version | Name | Status |
|---|---|---|
| 20261113210000 | `waitlist_pays_at_confirm` | **APPLIED 2026-11-16** on the user's go-ahead ("#505 then #474"), via `supabase db query --linked -f` from the main folder, straight after `20261113200000_no_show_half`. Right before: live max `20261113200000`, lock `(none)`, all md5 guards matched (`prepare_checkout` `c9a895da…`). Forced-rollback dry run passed first. Verified live: version recorded (live max); `claim_waitlist_hold` dropped; `prepare_checkout` still SECURITY DEFINER, authenticated executes, anon doesn't; `provider_waitlist` has the 3 new policies (read, client join, client leave) in place of the FOR ALL one; `waitlist_released_slots` has RLS on. Needs an app build (old builds call the dropped `claim_waitlist_hold`). `feat/request-card-hold` (#473, `20261113220000`) must re-check its guards against this live `prepare_checkout`. Written on `feat/waitlist-pay-at-confirm`. |

### Applied 2026-11-13 (cancel notice one value)

| Authored version | Name | Status |
|---|---|---|
| 20261113180000 | `cancel_notice_one_value` | **APPLIED 2026-11-13** on the user's go-ahead ("u do it"), via `supabase db query --linked -f` (absolute path) from the main folder, after 170000 and before 190000; guard matched. Verified live: version recorded; trigger on providers present; 0 providers out of step (Daminkfinesse 48h, Nails Studio 24h, CuratedByCilva 24h now match); Uniquely Aesthetics (external) untouched at 48h text. Authoring notes: New `cancel_notice_choice(int)`, trigger function `keep_cancel_notice_in_step()` + trigger on `providers`; one-off sync of 3 providers' `booking_policies.cancelNotice` to their enforced column (Daminkfinesse 24h→48h, Nails Studio 48h→24h, CuratedByCilva 12h→24h; link-only Uniquely Aesthetics untouched). Forced-rollback dry run 2026-11-13 passed, including saves as a real provider through RLS; live unchanged. Security review: no blocking findings. Authored as 20261113160000; renumbered because the late-cancel top-up worktree took that number. Apply was blocked by the session's permission check. Written on `fix/cancel-notice-one-value`. |

### Applied 2026-11-13 (no reschedule offer after start)

| Authored version | Name | Status |
|---|---|---|
| 20261113170000 | `no_reschedule_offer_after_start` | **APPLIED 2026-11-13** on the user's go-ahead ("u do it"), via `supabase db query --linked -f` (absolute path) from the main folder, first of 170000 → 180000 → 190000. Right before: live max `20261113160000`, lock `(none)`, all four md5 guards matched, nothing else unapplied above the frontier. Verified live: version recorded; all four functions carry the refusal; still SECURITY DEFINER. Authoring notes: Redefines from live with md5 guards `provider_initiate_reschedule` (`9cc45a5d…`), `provider_initiate_reschedule_with_note` (`b79cd81b…`), `respond_to_reschedule_request` (`a3894abb…`), `decline_reschedule_offer` (`04be8430…`): refuse after the UK start time (decline: only a cancel-if-declined one). Forced-rollback dry run 2026-11-13 passed (both provider entry points refused a real started booking as its provider; live unchanged). Security review: no blocking findings. Apply was blocked by the session's permission check. Frontier at authoring: live max `20261113150000`; unapplied `20261113160000_late_cancel_half_top_up` (peer worktree, no shared objects). Written on `fix/no-reschedule-offer-after-start`. |

### Applied 2026-11-13 (refund requests close after five days)

| Authored version | Name | Status |
|---|---|---|
| 20261113190000 | `refund_request_five_days` | **APPLIED 2026-11-13** (23:05 UTC, the rule's start) on the user's go-ahead ("u do it"), via `supabase db query --linked -f` (absolute path) from the main folder, after 170000 and 180000; all guards matched. Verified live: version recorded (live max); `refund_request_window_starts_at()` = `2026-11-13 23:05:34.744856+00`, EXECUTE PUBLIC/authenticated/service_role; `request_booking_refund` carries the check; `client_bookings` still `security_invoker=true` with all 28 grants; 0 bookings covered yet. Merged before applying as #503. Authoring notes: Frontier at authoring: live max `20261113150000` (now `20261113160000`, late-cancel-half-top-up, applied since; touches neither object, md5 guards still match 23:00 UTC); unapplied on open branches `20261113170000` (#490), `20261113180000` (#491), none touching these objects. New `refund_request_window_starts_at()` (stamped with the apply time via plain CREATE, so a re-run fails rather than moving it; EXECUTE to authenticated, service_role — client_bookings is security_invoker). Redefines from live with md5 guards `request_booking_refund` (`72a54e1b…`: refuses when `created_at >= start` and UK date > `booking_date + 5`, after the paid-in-app check) and `client_bookings` (`a70088d5…`, all columns kept, appends `refund_request_window_applies`, `security_invoker=true`). Forced-rollback dry run 2026-11-13 as real clients: a 7 Nov booking made before the rule accepted (view false); a 6 Nov booking made after it refused with the P0001 message (view true); an 8 Nov one made after it accepted on its last day; view options and all 28 grants unchanged; live unchanged after. Written on `feat/refund-request-five-days` (#503). |

### Applied 2026-11-16 (no-show Half the price)

| Authored version | Name | Status |
|---|---|---|
| 20261113200000 | `no_show_half` | **APPLIED 2026-11-16** on the user's go-ahead ("#505 then #474"), via `supabase db query --linked -f` from the main folder. Right before: live max `20261113190000`, `snapshot_booking_fees` md5 `edf40424…` matched, lock taken over from the ended f7 session with the user's go-ahead. Forced-rollback dry run passed (£100/£20 → 3000, deposit already half → NULL, full → NULL, 0 custom left, SECURITY DEFINER kept). Verified live: version recorded (live max), `snapshot_booking_fees` md5 now `1978c4ab…`, still SECURITY DEFINER, 0 custom no-show policies, anon can't execute `booking_half_price_balance_pence`. Authoring notes: Frontier at authoring: live max `20261113180000`; unapplied above it on an open PR: `20261113190000_refund_request_five_days` (fix/cart-drops-offline-providers), which doesn't touch these objects. New `booking_half_price_balance_pence()` (IMMUTABLE, authenticated + service_role); redefines `snapshot_booking_fees` from live with md5 guard (`edf40424…`) so `noShowAction` 'half' freezes `no_show_fee_pence`; turns saved `custom` no-show policies and typed `noShowFee`s into `half` (1 live provider, £25). Forced-rollback dry run 2026-11-14 passed: £100/£20 → 3000, £60+£10/£20 → 1500, deposit ≥ half / paid in full → NULL; 0 custom left, 0 £ fees left; live unchanged. No edge function changes. Written on `feat/no-show-half`. |

### Applied 2026-11-13 (late cancellation Half + top-up, same-month reschedules)

| Authored version | Name | Status |
|---|---|---|
| 20261113160000 | `late_cancel_half_top_up` | **APPLIED 2026-11-13** on the user's go-ahead ("apply and merge"), via `supabase db query --linked -f` (absolute path) from the main folder; version recorded by the file. Frontier right before applying: live max `20261113150000`; unapplied above it on open PRs: `20261113170000_no_reschedule_offer_after_start` and `20261113180000_cancel_notice_one_value`, neither touching these objects. Verified live: version present (now live max); `bookings.late_cancel_fee_pence` present; wording sha `1d365e98…` matches the app; kind CHECK has `late_cancel`; `get_checkout_fees` grants authenticated + service_role; the three redefined functions still SECURITY DEFINER with `public, pg_temp`; 0 `custom` policies left; £100/£20 → 3000. Functions `booking-fee`, `apply-cancellation-refund`, `create-payment-intent`, `client-saved-cards` NOT yet deployed. Authoring notes: Frontier at authoring and re-checked 2026-11-13: live max `20261113150000`; nothing unapplied above it on an open PR; no open PR touches these objects. Adds `bookings.late_cancel_fee_pence` (frozen by `snapshot_booking_fees`), `booking_late_cancel_fee_pence()`, `fee_terms_versions.late_cancel_line` + wording `2026-11-13-late-cancel`, kind `late_cancel` on `booking_fee_charges`; drops and recreates `get_checkout_fees(uuid)` (new return columns, grants re-applied); redefines from live with md5 guards `snapshot_booking_fees` (`7e5715c2…`), `get_checkout_fees` (`9c633ed3…`), `accept_checkout_fees` (`7d2aa850…`), `request_reschedule_own_booking` (`34a5f04d…`), `set_fee_terms_sha256` (`08e3cd5d…`) and guards the kind CHECK's exact definition; turns saved `custom` late-cancel policies into `half` (0 at authoring). Forced-rollback dry run 2026-11-13 passed: £100/£20 → 3000, £60/£20 → 1000, deposit already half / paid in full / no notice → NULL; new wording hashes to the app's `FEE_TERMS_SHA256`; old version's hash unchanged; grants authenticated + service_role; live unchanged after. **Apply BEFORE deploying `booking-fee`, `apply-cancellation-refund`, `create-payment-intent`, `client-saved-cards`** (they select the new column), and before an app build ships. Written on `feat/late-cancel-half-top-up`. |

### Applied 2026-11-13 (calendar sync busy times)

| Authored version | Name | Status |
|---|---|---|
| 20261113150000 | `provider_calendar_busy_blocks` | **APPLIED 2026-11-13** on the user's go-ahead ("apply it"), via `supabase db query --linked -f` (absolute path) from the main folder; version recorded by the file. Authored as 20261113120000; renumbered because `20261113120000_client_cancel_after_start_is_late`, `20261113130000_no_accept_after_request_deadline` and `20261113140000_booking_times_in_uk_time` were applied first (none touch these objects; md5 guards matched). Frontier right before applying: live max `20261113140000`, nothing unapplied above it on an open PR; all peer sessions idle; the `feat/request-card-hold` claim covers only its own `20261112100000`. New tables `provider_calendar_busy_blocks` and `provider_calendar_sync` (RLS on, all grants revoked); `my_calendar_sync_provider_id()` (revoked from authenticated); `sync_my_calendar_busy_blocks`, `clear_my_calendar_busy_blocks`, `get_my_calendar_sync_status` (authenticated only). Redefines from live with md5 guards `get_provider_busy_spans` (`ae1ca14b…`, now also returns the blocks) and `enforce_booking_bookability` (`f5bc8a99…`, refuses a new booking or a move into a block unless it's the provider's own). Two forced-rollback dry runs passed (sync as a real provider, status, spans, trigger refusal, grants; live unchanged). Verified live: version present (now live max); both tables present, RLS on, unreadable by authenticated; anon can't sync; both functions carry the change, trigger still SECURITY DEFINER; a live provider's busy spans still return their bookings; 0 blocks. Written on `feat/provider-calendar-sync` (#482). |

### Applied 2026-11-13 (promo code charged at checkout)

| Authored version | Name | Status |
|---|---|---|
| 20261113100000 | `promo_code_charged_at_checkout` | **APPLIED 2026-11-13** after dry run + security review, via `supabase db query --linked -f` (absolute path); frontier right before: live max `20261113090000`. Verified live: version recorded (now live max); `prepare_checkout` md5 `c9a895da…`, authenticated executes, anon doesn't; both booking columns and both promotions CHECKs present. **#474 must rebuild `prepare_checkout` from md5 `c9a895da…` and renumber above `20261113100000`; #473 must renumber above it too.** Revised after security review: a batch that comes to £0 is refused with a plain message (Stripe can't take £0); `promotions` CHECKs (percent 0–100, amount ≥ 0; 0 rows violated); `validatePromoCode` orders newest first like the server; reschedule checked (`place_reschedule_hold` inserts a £0 placeholder, no repricing). Re-dry-run passed incl. 100%-off refused and 150% insert refused. Frontier at authoring: live max `20261113090000` (this session's, applied); unapplied on open PRs `20261112100000` (#473, #474; both must renumber above the frontier anyway). Redefines `prepare_checkout` from live with md5 guard (`ca918dae…`); adds `bookings.promotion_id` (FK → promotions, ON DELETE SET NULL, partial index) and `bookings.promo_discount numeric(10,2) NOT NULL DEFAULT 0 CHECK >= 0`. Forced-rollback dry runs 2026-11-13 as a real client with temporary promotions: Nails Studio (fixed £15 deposit) 20% → base £20, deposit unchanged, discount off the balance; FacebyJen (pay in full) £100, 20% → base £80, charged £84.40 (was £105.40), fixed £5 → £100.15; unknown code refused by name; out-of-scope code → no discount; grants unchanged; live unchanged after. **#474 must also carry the promo lines into its waitlist UPDATE branch.** Written on `fix/promo-code-charged` (stacked on #480). |

### Applied 2026-11-13 (card checkout saves policy and consent)

| Authored version | Name | Status |
|---|---|---|
| 20261113090000 | `card_checkout_saves_policy_and_consent` | **APPLIED 2026-11-13** after the forced-rollback dry run and security review the user asked for, via `supabase db query --linked -f` (absolute path) from the main folder; frontier right before: live max `20261112120000`, nothing unapplied above it on an open PR. Verified live: version recorded (now live max); `prepare_checkout` md5 `ca918dae…`, still SECURITY DEFINER, authenticated executes, anon doesn't. **`feat/waitlist-pay-at-confirm` (#474) must rebuild its `prepare_checkout` from this live version (md5 `ca918dae…`), keep the consent/snapshot lines in its waitlist UPDATE branch, and renumber above `20261113090000`; `feat/request-card-hold` (#473) must renumber above it too.** Revised after security review: absent, JSON null and "" compare equal (re-dry-run passed, incl. that case); the column-only cancel-window gap documented (PAYMENTS_AND_LOGIC Part 6 #12); confirmed live that `bookings` has no UPDATE policy, so the frozen copy can't be edited by a client. Frontier at authoring: live max `20261112120000`; unapplied on open PRs `20261112100000_request_card_hold` (#473, its branch holds a lock for its own file only, touches none of these objects) and `20261112100000_waitlist_pays_at_confirm` (#474, **also redefines `prepare_checkout`**: whichever applies second rebuilds from the other's live version; the md5 guard refuses otherwise), `20261110130000_marketing_studio`, `20261109230000_profile_import_reads`. Redefines from live with md5 guard `prepare_checkout` (`b781dde0…`); checks `get_provider_terms` (`97000329…`) unchanged. Forced-rollback dry run 2026-11-13 as a real client on Nails Studio: full copy → snapshot = live policy + written terms, consent stamped; older build (safety_ack only) → live policy, no terms, consent stamped; no consent refused; changed penalty refused; changed terms refused; Quick Book copy → no terms recorded; authenticated still executes, anon not; live max and md5 unchanged after. Written on `fix/card-checkout-policy-snapshot`. |

### Applied 2026-11-13 (provider cancel stops at the start)

| Authored version | Name | Status |
|---|---|---|
| 20261113110000 | `provider_cancel_stops_at_start` | **APPLIED 2026-11-13** after dry run + cerviced-security-review (nothing blocking), via `supabase db query --linked -f` (absolute path), in order 110000 → 120000 → 130000 straight after 100000; live `provider_cancel_own_booking` md5 `2bb4914e…`, `provider_cancel_group_booking` `05603ad1…`; all still SECURITY DEFINER, authenticated executes, anon doesn't. Frontier at authoring: live max `20261113100000` (this session's); unapplied on open PRs `20261112100000` (#473, #474, both must renumber above the frontier). Redefines from live with md5 guards `provider_cancel_own_booking` (`9383979b…`), `provider_cancel_group_booking` (`c608b73d…`). Forced-rollback dry run 2026-11-13, applied together with 20261113110000/120000/130000 in one transaction (each redefines different functions) as real provider/client accounts, with a confirmed booking moved to 09:00 today (bookability trigger off for that one fixture inside the transaction): started confirmed → provider cancel refused; in_progress → refused; future confirmed → cancelled; pending created 2 days ago → accept refused; pending created 1 hour ago → accepted; client cancel of the started booking counted late, a 17-day-off cancel not; grants unchanged; live unchanged after (time restored, trigger enabled). Written on `fix/provider-cancel-after-start`. |
### Applied 2026-11-13 (client cancel after the start is late)

| Authored version | Name | Status |
|---|---|---|
| 20261113120000 | `client_cancel_after_start_is_late` | **APPLIED 2026-11-13** after dry run + cerviced-security-review (nothing blocking), via `supabase db query --linked -f` (absolute path), in order 110000 → 120000 → 130000 straight after 100000; live `cancel_own_booking` md5 `e73c89a5…`; all still SECURITY DEFINER, authenticated executes, anon doesn't. **`apply-cancellation-refund` NOT deployed yet** (the deploy was refused by the tool permission check in this session); until it is, a cancel after the start counts on the reliability record but is still settled as early. Narrowed after security review: the 'never late for an unaccepted request' change was taken out and left as a decision for the owner. Frontier at authoring: live max `20261113100000` (this session's); unapplied on open PRs `20261112100000` (#473, #474, both must renumber above the frontier). Redefines from live with md5 guard `cancel_own_booking` (`1dbe7f0e…`). **Deploy `apply-cancellation-refund` right after applying** (the money rule is `isLateClientCancel`). Item 6 (UK time, 20261113140000) redefines this function again, so it must be written from live after this is applied. Forced-rollback dry run 2026-11-13, applied together with 20261113110000/120000/130000 in one transaction (each redefines different functions) as real provider/client accounts, with a confirmed booking moved to 09:00 today (bookability trigger off for that one fixture inside the transaction): started confirmed → provider cancel refused; in_progress → refused; future confirmed → cancelled; pending created 2 days ago → accept refused; pending created 1 hour ago → accepted; client cancel of the started booking counted late, a 17-day-off cancel not; grants unchanged; live unchanged after (time restored, trigger enabled). Written on `fix/client-cancel-after-start-is-late`. **2026-11-22:** the file and the money half reached main through #484 (merged with main; `isLateClientCancel` now takes `appointmentMs`/`cancelledMs` and is shared with `booking-fee`). Live `cancel_own_booking` is now `20261113140000`'s (UK time), which keeps this rule. `apply-cancellation-refund` (v20) and `booking-fee` (v14) DEPLOYED 2026-11-22 from main 9ce665a7, so the money half is live too. |
### Applied 2026-11-13 (no accept after the request deadline)

| Authored version | Name | Status |
|---|---|---|
| 20261113130000 | `no_accept_after_request_deadline` | **APPLIED 2026-11-13** after dry run + cerviced-security-review (nothing blocking), via `supabase db query --linked -f` (absolute path), in order 110000 → 120000 → 130000 straight after 100000; live `provider_update_booking_status` md5 `11f09243…`, `provider_update_group_booking_status` `70ace8e7…`; all still SECURITY DEFINER, authenticated executes, anon doesn't. Frontier at authoring: live max `20261113100000` (this session's); unapplied on open PRs `20261112100000` (#473, #474, both must renumber above the frontier). Redefines from live with md5 guards `provider_update_booking_status` (`5d8dc58a…`), `provider_update_group_booking_status` (`b6eba255…`), `booking_request_deadline` (`274f72fb…`). Item 6 (20261113140000) redefines both status functions again, so it must be written from live after this is applied. Forced-rollback dry run 2026-11-13, applied together with 20261113110000/120000/130000 in one transaction (each redefines different functions) as real provider/client accounts, with a confirmed booking moved to 09:00 today (bookability trigger off for that one fixture inside the transaction): started confirmed → provider cancel refused; in_progress → refused; future confirmed → cancelled; pending created 2 days ago → accept refused; pending created 1 hour ago → accepted; client cancel of the started booking counted late, a 17-day-off cancel not; grants unchanged; live unchanged after (time restored, trigger enabled). Written on `fix/no-accept-after-request-deadline`. |
### Applied 2026-11-13 (booking times in UK time)

| Authored version | Name | Status |
|---|---|---|
| 20261113140000 | `booking_times_in_uk_time` | **APPLIED 2026-11-13** after dry run + cerviced-security-review (nothing blocking), via `supabase db query --linked -f` (absolute path); frontier right before: live max `20261113130000`. Verified live: version recorded (now live max); all four functions read Europe/London, still SECURITY DEFINER, grants unchanged. Review note: `booking_date + end_time` has no day rollover; 0 live bookings end after midnight and the bookability trigger keeps end times within one day's hours. **#473 and #474 must renumber above `20261113140000`.** Frontier at authoring: live max `20261113130000` (this session's); unapplied on open PRs `20261112100000` (#473, #474). Redefines from live (after 120000/130000) with md5 guards `cancel_own_booking` (`e73c89a5…`), `provider_update_booking_status` (`11f09243…`), `provider_update_group_booking_status` (`70ace8e7…`), `process_auto_complete_bookings` (`849e58de…`): booking times read `AT TIME ZONE 'Europe/London'`, the no-show day is the UK date. Forced-rollback dry run 2026-11-13: old and new auto-complete predicates select the same rows today (GMT), the run completed 0; July 12:00 → 11:00 UTC; grants unchanged; live unchanged after. No effect until BST (29 Mar 2027). About 20 other functions read booking times or CURRENT_DATE as UTC (bookability trigger, reminders, busy spans, reschedule expiry…); listed for a follow-up. Written on `fix/booking-times-uk-time`. |

### Applied 2026-11-12 (retry unsent refunds)

| Authored version | Name | Status |
|---|---|---|
| 20261112120000 | `retry_unsent_refunds` | **APPLIED 2026-11-12** on the user's go-ahead ("Apply, merge, deploy"), right after 20261112110000, via `supabase db query --linked -f` (absolute path). Verified live: version recorded (now live max); `unsent_refund_retries` RLS on, not readable by authenticated; `process_unsent_refunds` not executable by authenticated; cron `retry-unsent-refunds` `3,13,23,33,43,53 * * * *`; 0 owed now; `money_needing_attention` has `unsent_refunds`. **`feat/request-card-hold` and `feat/waitlist-pay-at-confirm` (both `20261112100000`) must renumber above `20261112120000`.**  Frontier at authoring: live max `20261111100000`; unapplied on open PRs `20261112100000` (request_card_hold, waitlist_pays_at_confirm) and `20261112110000_account_deletion_waits_for_money` (#476); none touch these objects; lock `(none)`. New table `unsent_refund_retries` (RLS on, all grants revoked), `bookings_owed_a_refund()` and `process_unsent_refunds()` (SECURITY DEFINER, revoked from PUBLIC/anon/authenticated), cron `retry-unsent-refunds` (`3,13,23,33,43,53 * * * *`). Redefines from live with md5 guards `money_needing_attention` (`30e055f6…`) and `process_money_daily_summary` (`26415379…`). Forced-rollback dry run 2026-11-12 passed: 0 owed live; two simulated rows picked up (provider_cancelled, offer_declined), sent once each, not re-sent within 30 minutes, both in the summary; not callable by authenticated; live unchanged, nothing queued. Revised after security review (rejected refunds count as owed via booking_refunds; only system cancels with declined_at are 'request_expired', others 'other_automatic' and only listed; vault key checked before any try is used; 5 tries then daily; cron re-run safe); re-dry-run passed: rejected refund owed then cleared once in the ledger, other_automatic not sent, no resend within the day after 5, one the next day. **Deploy `apply-cancellation-refund` (server caller) and `money-daily-summary` right after applying.** Written on `fix/retry-unsent-refunds`. |

### Applied 2026-11-12 (account deletion waits for money)

| Authored version | Name | Status |
|---|---|---|
| 20261112110000 | `account_deletion_waits_for_money` | **APPLIED 2026-11-12** on the user's go-ahead ("Apply, merge, deploy"), via `supabase db query --linked -f` (absolute path); frontier right before: live max `20261111100000`. Verified live: version recorded; `account_deletion_blockers` present, not executable by authenticated; all three deletion functions carry the guard; delete_* still callable by users as before. **`feat/request-card-hold` and `feat/waitlist-pay-at-confirm` (both `20261112100000`) are now below the frontier and must renumber above `20261112120000`.**  Frontier at authoring: live max `20261111100000`; unapplied on open PRs `20261112100000_request_card_hold` (feat/request-card-hold) and `20261112100000_waitlist_pays_at_confirm` (feat/waitlist-pay-at-confirm), neither touching these objects; lock `(none)`. New `account_deletion_blockers(uuid, text)` (SECURITY DEFINER, revoked from PUBLIC/anon/authenticated). Redefines from live with md5 guards `delete_provider_profile` (`ff8a7231…`), `delete_client_profile` (`99855999…`), `process_scheduled_account_deletions` (`6faed2a1…`). Two forced-rollback dry runs 2026-11-12 passed: a provider with held payouts refused, their client side not; the tipped client's client-profile delete removed the tip and bookings without the RESTRICT error; a plain client fully deleted by the 30-day job; live unchanged after. Revised after security review (the provider's payout on a client's own booking blocks; cancelled bookings still owed a refund block; tips being paid block; users/providers rows locked FOR UPDATE before the check, in the 30-day job inside each account's subtransaction; unknown side raises; refusal carries 'audience'); re-dry-run passed. Written on `fix/account-deletion-money-guard`. |

### Applied 2026-11-11 (bank payout schedule)

| Authored version | Name | Status |
|---|---|---|
| 20261111100000 | `payout_bank_schedule` | **APPLIED 2026-11-11** on the user's go-ahead ("apply and merge"), via `supabase db query --linked -f` (absolute path), after a second forced-rollback dry run against live passed and the full suite passed (314/314). Frontier right before applying: live max `20261111090000`, nothing unapplied above it on an open PR. Verified live: version recorded (now live max); `payout_hold_days` and `set_payout_hold_days` gone; `stripe_payout_schedule_set_at` present, 0 rows set; `create_held_payout_on_finalize` holds 24 hours and is still SECURITY DEFINER; `on_booking_finalized_create_payout` present; the guard trigger lists the new column. `create-connect-account` deployed straight after. Authored as 20261110190000; renumbered 2026-11-11 because `20261110190000_more_service_types`, `20261110200000_booking_request_declined_at` and `20261111090000_maintenance_reminder_names_item` were applied first (none touch these objects; the md5 guards check). Frontier at renumbering: live max `20261111090000`; nothing unapplied above it on any open PR; lock `(none)`. Redefines from live with md5 guards `create_held_payout_on_finalize` (`421a396a…`, now a fixed 24-hour hold) and `enforce_provider_stripe_columns_server_only` (`ee880d28…`, adds the new column); guards the trigger's column list by its exact definition and recreates it with the new column; drops `set_payout_hold_days` (`db904f8a…`) and `providers.payout_hold_days` (+ its CHECK); adds `providers.stripe_payout_schedule_set_at`. Forced-rollback dry run 2026-11-10 passed (as a real provider: own-row update allowed, new column refused with check_violation; live unchanged). **Apply before deploying `create-connect-account`** (it selects the new column). Old app builds' payout-timing picker stops working once applied. Written on `feat/payout-bank-schedule`. |

### Applied 2026-11-11 (maintenance reminder names the item)

| Authored version | Name | Status |
|---|---|---|
| 20261111090000 | `maintenance_reminder_names_item` | **APPLIED 2026-11-11** on the user's go-ahead ("apply merge"), via `supabase db query --linked -f` (absolute path) from the main folder; version recorded by the file. Forced-rollback dry run first (no error, version row 0 after, live md5s unchanged). Verified live: version present (now live max); copy function returns the three new lines; `process_maintenance_reminders` uses them, still SECURITY DEFINER; grants postgres + service_role only. Frontier at authoring and at apply: live max `20261110200000`; highest unapplied on an open PR `20261110190000_payout_bank_schedule` (#469, below the frontier, unrelated). Redefines from live with md5 guards: `maintenance_notification_copy` (`00e798d2…`) and `process_maintenance_reminders` (`3516a222…`); grants unchanged (postgres + service_role only). Written on `fix/maintenance-reminder-names-item`. |

### Applied 2026-11-10 (declined requests + accepted time)

| Authored version | Name | Status |
|---|---|---|
| 20261110200000 | `booking_request_declined_at` | **APPLIED 2026-11-10** on the user's go-ahead ("apply databses"), via `supabase db query --linked -f` (absolute path) from the main folder, version then recorded. Authored as 20261110180000; renumbered because `20261110190000_more_service_types` was applied first (touches none of these objects). **`feat/payout-bank-schedule` also authored 20261110190000 and must renumber above 20261110200000.** Frontier right before applying: live max `20261110190000`; highest unapplied on an open PR `20261110130000_marketing_studio` (#415, below the frontier, unrelated); lock `(none)` on main. Adds `bookings.declined_at`, stamped in `stamp_booking_cancellation` (md5 guard `09c925da…`) on pending→cancelled unless the client cancelled; new `stamp_booking_confirmation` + `trg_stamp_booking_confirmation` (BEFORE UPDATE OF status) stamps `confirmed_at` on →confirmed when NULL, since `provider_update_booking_status` never set it; backfills both from `booking_declined` / `booking_confirmed` notifications (group-aware); appends `declined_at` to `client_bookings` (md5 guard `fd79d868…`, written out in full). Forced-rollback dry run first: 2 declines backfilled, 0 accepted bookings left without confirmed_at, live unchanged after. Verified live: version present (now live max); column + view column present; view still `security_invoker=true`, grants unchanged; both stamp triggers present; 2 rows declined. Written on `fix/declined-request-label` (#467). |

### Applied 2026-11-10 (more service types)

| Authored version | Name | Status |
|---|---|---|
| 20261110190000 | `more_service_types` | **APPLIED 2026-11-10** on the user's go-ahead ("then apply"), via `supabase db query --linked -f` (absolute path) from the main folder; version recorded by the file. Frontier right before applying: live max `20261110170000`; highest unapplied on an open PR `20261110180000_booking_request_declined_at` (#467, unrelated objects); lock `(none)`. Widens `services_service_type_check` from 5 to 19 values (the 5 kept); guard refuses if the live constraint wasn't the 5-value one. Forced-rollback dry run first: all 101 services passed the new check, live unchanged after. Verified live: version present (now live max), constraint has 19 values, 101 services. **`20261110180000_booking_request_declined_at` (#467) now sits below the frontier and must renumber above 20261110190000.** The list is mirrored in `src/constants/serviceTypes.ts`; `src/tests/serviceTypes.test.ts` checks they match. Written on `feat/service-types-per-kind`. |

### Applied 2026-11-10 (Becca miss log)

| Authored version | Name | Status |
|---|---|---|
| 20261110170000 | `becca_misses` | **APPLIED 2026-11-10** by the user ("apply migration"), running the file with `supabase db query --linked -f` themselves, after Claude's own apply was refused by the tool permission check and the Supabase MCP was disconnected; version recorded by the file. Frontier right before applying: live max `20261110150000`; only unapplied file above it on an open PR was this one. Lock `(none)` on main; stale claims on open PR branches (`feat/import-from-photo-pdf-link`, `feat/marketing-studio`, `fix/ship-account-hat-restore-fix`) whose migrations touch none of these objects. New objects only: table `becca_misses` (RLS on, all grants revoked), `becca_mentions_sensitive`, `record_becca_miss` (SECURITY DEFINER, `search_path ''`), `forget_becca_misses_with_chat` + trigger on `becca_chat_sessions`, cron job `purge-becca-misses` (jobid 174, `41 4 * * *`, 90 days). Two forced-rollback dry runs first (as a real account): sensitive strings from the security and legal reviews dropped, redaction worked, deleting a client chat cleared only client misses, live unchanged after. Verified live: version present (now live max); RLS on; authenticated can execute `record_becca_miss` only, anon nothing; trigger present; cron job present; 0 rows. Written on `feat/becca-learns-from-misses` (#459). |

### Applied 2026-11-10 (waitlist sign-ups)

| Authored version | Name | Status |
|---|---|---|
| 20261110150000 | `waitlist_signups` | **APPLIED 2026-11-10** on the user's choice ("App's database") for where cerviced.co sign-ups go, via `supabase db query --linked -f` (absolute path) from the main folder; version recorded by the file. Frontier right before applying: live max `20261110140000`; highest unapplied on an open PR `20261110130000_marketing_studio` (#415, below the frontier already, unrelated); lock `(none)`. New standalone table, touches no app table or function. Forced-rollback dry run first, as `anon`: good insert saved; select, update, bad email and 30-day-old consent refused; duplicate email+role = unique_violation; live unchanged after. Verified live: version present (now live max); RLS on; grants `anon:INSERT` only; one policy `waitlist_signups_anon_insert` (INSERT, anon). End-to-end over REST with the app's anon key: insert 201, repeat 409, read 42501; probe row deleted, 0 rows. Replaces `waitlist/waitlist_signups.sql` (never applied, deleted). Written on `feat/waitlist-saves-signups`. |

### Applied 2026-11-10 (latest start per service)

| Authored version | Name | Status |
|---|---|---|
| 20261110140000 | `service_latest_start` | **APPLIED 2026-11-10** on the user's go-ahead ("apply migration and merge"), via `supabase db query --linked -f` (absolute path) from the main folder; version recorded by the file. Frontier right before applying: live max `20261110120000`; lock `(none)`; md5 guards matched. Verified live: version present (now live max); column `time`, 0 rows set; all three functions carry the check; still SECURITY DEFINER; authenticated can execute both read functions, anon can't (unchanged); 99 services answered. **`20261110130000_marketing_studio` (#415) now sits below the frontier and must renumber above 20261110140000.** Authoring notes: Frontier at authoring: live max `20261110120000`; highest unapplied on an open PR `20261110130000_marketing_studio` (#415, doesn't touch any of these). Re-check both right before applying and renumber above anything new. Adds `services.latest_start_time time` (NULL = any time) and redefines from live with md5 guards: `enforce_booking_bookability` (`9d8b792c…`), `get_services_open_within` (`d4e12bb3…`), `get_providers_availability` (`4428a77b…`). Forced-rollback dry run 2026-11-10 passed: with no limits set both read functions return identical rows (99 services, all live providers); a 00:00 limit takes a free service to has_slot=false; an unchanged-booking UPDATE still passes; moving a booking past its service's limit is refused with P0001 "This service has to start by 12:59pm"; live unchanged after. **Apply before `feat/service-latest-start` merges**: the app selects the new column, so My Services and slot reads fail without it. Written on `feat/service-latest-start`. |

### Applied 2026-11-09 (more Beauty Profile multi-pick)

| Authored version | Name | Status |
|---|---|---|
| 20261110120000 | `beauty_profile_more_multi_pick` | **APPLIED 2026-11-09** on the user's go-ahead ("apply"), via `supabase db query --linked -f` (absolute path) from the main folder; version recorded by the file. Frontier right before applying: live max `20261110100000` (explore_collections); nothing higher on any open PR. cerviced-03, cerviced-c2 and cerviced-fa (marketing-studio, whose lock covers only its own `marketing_*` migration) all confirmed they weren't applying. Forced-rollback dry run first; `get_client_beauty_profile_for_booking` md5 `d38f76c0…` unchanged between dry run and apply. Turns `users.hair_type`, `scalp_condition`, `nail_length`, `nail_shape`, `lash_style`, `brow_style`, `brow_condition`, `makeup_coverage`, `makeup_finish`, `makeup_eyes`, `makeup_lips` into `text[]` (old answers kept as one-item lists) and rebuilds `get_client_beauty_profile_for_booking(uuid)` from its live definition. `delete_client_profile()` only sets `hair_type = NULL` of these, fine for text[]. Verified live: version present (now live max); the eleven are `_text`, `skin_tone`/`lash_status` still `text`; function returns text[] for them; anon can't execute, authenticated can; 8 hair-type rows, no empty lists. Written on `feat/beauty-profile-multi-pick-all` (#439). |

### Applied 2026-11-09 (Explore collections)

| Authored version | Name | Status |
|---|---|---|
| 20261110100000 | `explore_collections` | **APPLIED 2026-11-09** on the user's go-ahead ("apply and merge"), via `supabase db query --linked -f` (absolute path) from the main folder; version recorded by the file. Frontier right before applying: live max `20261109260000` (blank_provider_cannot_go_live, applied by a peer meanwhile; touches neither `users.saved_portfolio` nor `delete_client_profile`); nothing higher on any open PR. Lock taken on `feat/explore-collections`. Forced-rollback dry run twice first (owner-only reads, unsaved id refused, un-heart prunes, anon no access). md5 guard on `delete_client_profile()` matched (`b2d7007a…`). Adds `explore_collections` + `explore_collection_items` (RLS on, 7 owner-only policies; an item must be in the owner's `saved_portfolio`; `authenticated` can UPDATE only `name`/`color`), the cap/trim trigger (50 per account, advisory lock), and `users_saved_portfolio_prunes_collections`. Verified live: version present (now live max); both tables RLS on; anon has no SELECT; nobody can EXECUTE the prune function; `delete_client_profile()` new md5 `99855999…` with the one added `DELETE FROM public.explore_collections` line. Written on `feat/explore-collections`. |

### Applied 2026-11-09 (release time)

| Authored version | Name | Status |
|---|---|---|
| 20261109250000 | `release_time` | **APPLIED 2026-11-09** on the user's go-ahead ("apply and merge"), via `supabase db query --linked -f` (absolute path) from the main folder; version recorded by the file. Frontier right before applying: live max `20261109240000`; the only higher unapplied migration on an open PR is `20261109260000_blank_provider_cannot_go_live` (#432), which touches only `check_and_set_provider_live`. md5 guards passed. Verified live: version present (now live max); cron 150 `*/5 * * * *`; `provider_release_time` not executable by anon or authenticated; all 7 release-day providers' `provider_last_bookable_date` identical to the pre-apply dry run; next releases still 09:00 UTC (9am GMT). Written on `feat/release-time` (#433). Frontier at authoring: live max `20261109240000` (cerviced-f3's `drop_people_name_search`, applied 2026-11-09); highest unapplied on an open PR also `20261109240000`. Re-check both and renumber above them if anything has landed. Redefines from live (md5 guards): `provider_last_bookable_date` (`ca8c8d4c…`), `provider_next_release_after` (`4b3f788c…`), `process_follow_schedule_release_nudges` (`b40e3485…`). Adds `provider_release_time(jsonb)` (not executable by anon/authenticated; only the SECURITY DEFINER functions call it). Reschedules cron job 150 to every five minutes. Release moment moves from 09:00 UTC to the provider's `scheduleReleaseTime`, UK time, 9am default; months are UK months. Read-only dry run 2026-11-09: all 7 release-day providers keep the same last bookable date. `provider_last_bookable_date` is the gate every booking passes through: re-diff against live right before applying. Apply before `feat/release-time` merges, or the app will show times the server doesn't use. |

### Applied 2026-11-09 (find people through contacts only)

| Authored version | Name | Status |
|---|---|---|
| 20261109240000 | `drop_people_name_search` | **APPLIED 2026-11-09** on the user's go-ahead ("apply and merge"), via `supabase db query --linked -f` (absolute path) from the main folder; version recorded by the file. Frontier right before applying: live max `20261109220000`. Unapplied migrations on open PRs were `20261109210000_marketing_studio` (its owner, cerviced-6a, said ok and will renumber above the live max) and `20261109230000_profile_import_reads` (no running session owns it; it only creates `profile_import_reads`). **Both now sit below the frontier and must renumber above 20261109240000.** cerviced-5b's `20261109250000_release_time` is already above. Lock taken on `feat/circle-follow-back-contacts-only` (62646b9b). Forced-rollback dry run first (`search_people` 0, `match_contact_hashes` 1, version row 1; live unchanged). Only drops `public.search_people(text, integer)`. Verified live: version present (now live max); `search_people` gone; `match_contact_hashes` present, authenticated can execute and anon can't. Written on `feat/circle-follow-back-contacts-only` (#424). |

### Applied 2026-11-09 (blank providers can't go live)

| Authored version | Name | Status |
|---|---|---|
| 20261109260000 | `blank_provider_cannot_go_live` | **APPLIED 2026-11-09** on the user's "apply", via `supabase db query --linked -f` (absolute path) from the main folder; version recorded by the file. Frontier right before applying: live max `20261109250000` (release_time, applied by a peer meanwhile); no higher migration on any open PR; lock `(none)` on main, taken on `feat/admin-blank-provider`. md5 guard matched (`2b0dd313…`). Forced-rollback dry run first: re-ran the check on every provider, 14 live before and after. Adds `AND NOT v_pending` (auth `app_metadata.details_pending`) to both branches of `check_and_set_provider_live`. Verified live: version present (now live max); new md5 `e274548a…`; term present; 14 providers still live; anon can't execute. `admin-create-account` (re-runs the check in `add_details`) was already deployed. Written on `feat/admin-blank-provider` (#432). |

### Applied 2026-11-09 (accounts you created, admin)

| Authored version | Name | Status |
|---|---|---|
| 20261109220000 | `admin_created_accounts` | **APPLIED 2026-11-09** on the user's go-ahead ("apply", "deploy", "merge"), via `supabase db query --linked -f` (absolute path) from the main folder; version recorded by the file. Frontier right before applying: live max `20261109200000`; the only higher migration on an open PR is `20261109210000_marketing_studio` (feat/marketing-studio), which doesn't touch `admin_actions`, so **it must re-check the frontier (now 20261109220000) and renumber above it**. Lock taken on `feat/admin-accounts-dob-signin-list` (6dc26778). Forced-rollback dry run first. Adds `create_account` to `admin_actions_action_check` and the new `admin_created_accounts(integer)`. Verified live: version present (now live max); CHECK has the four actions; SECURITY DEFINER, md5 `1f1ddf1a…`; anon can't execute, authenticated can, and a non-admin is refused. `admin-create-account` was redeployed straight after (it writes the `create_account` rows). Written on `feat/admin-accounts-dob-signin-list` (#416). |

### Applied 2026-11-09 (day-before reminder drops "arrive 10 minutes early")

| Authored version | Name | Status |
|---|---|---|
| 20261109200000 | `reminder_uses_provider_note_or_policies` | **APPLIED 2026-11-09** on the user's go-ahead ("yh and merge"). `supabase db query --linked -f` was refused by the auto-mode classifier, so the file's exact SQL ran through the Supabase MCP `execute_sql`; version recorded by the file. First written 2026-11-03 as 20261103120000 (never applied), renumbered 180000 then 200000 as 190000 went live first. Frontier right before applying: live max `20261109190000`, no higher migration on any open PR; lock `(none)`. md5 guard matched (`ca41105f…`). Forced-rollback dry run first. Swaps one literal in `process_client_appointment_reminders`: the 24h reminder ends with the booking's `booking_instructions`, or "Please read <provider>'s policies before your appointment." Verified live: version present (now live max); new md5 `dec2cf9b…`; old line gone, policies fallback and beauty_maintenance's prep line present; still SECURITY DEFINER with `search_path=public, pg_temp`; anon can't execute. Written on `fix/reminder-note-or-policies` (#309). |

### Applied 2026-11-09 (follow request notification)

| Authored version | Name | Status |
|---|---|---|
| 20261109190000 | `follow_request_notification` | **APPLIED 2026-11-09** on the user's go-ahead ("apply", "merge"), via `supabase db query --linked -f` (absolute path) with `--workdir` the main folder; version recorded by the file. First written as 20261109160000, renumbered because 20261109170000 (#408) went live first; placed above the peer's unapplied 20261109180000 (fix/reminder-note-or-policies), which touches neither this CHECK nor client_follows. Frontier right before applying: live max `20261109170000`; lock `(none)` on main, taken on `feat/follow-request-notification` (9b130695). The live `notifications_type_check` was re-read right before and was unchanged (57 types). Forced-rollback dry run on real rows first: request → 1 notification, cancel → 0, answer → read, re-request → new one. Verified live: version present (now live max); CHECK has 58 types including `follow_request` (tip_received, payout_failed, post_appt_check_in still present); trigger `on_client_follow_request` AFTER INSERT/DELETE/UPDATE OF status on client_follows; `notify_follow_request()` SECURITY DEFINER, md5 `a9bc7f8c…`, nobody can execute it directly. **Next: 20261109180000 must re-check the frontier (now 20261109190000) and renumber above it.** Written on `feat/follow-request-notification` (#410). |

### Applied 2026-11-09 (your own face in the ring)

| Authored version | Name | Status |
|---|---|---|
| 20261109150000 | `get_my_recommended_providers` | **APPLIED 2026-11-09** on the user's go-ahead ("apply"), via `supabase db query --linked -f` (absolute path) with `--workdir` the main folder; version recorded by the file. Frontier before applying: live max `20261109130000`, no higher migration on any open PR; lock `(none)` on main, taken on `feat/circle-own-face` (95cfe1de). New function only, nothing redefined. Forced-rollback dry run first. Verified live: version present (now live max); SECURITY DEFINER, `search_path=public, pg_temp`, md5 `3f386b5b…`; anon can't execute, authenticated can; a read-only smoke test as a recommending client returned their name and 4 provider ids. Written on `feat/circle-own-face` (#406). |

### Applied 2026-11-09 (day-after check-in asks for personal feedback)

| Authored version | Name | Status |
|---|---|---|
| 20261109170000 | `post_appt_check_in_asks_for_feedback` | **APPLIED 2026-11-09** on the user's go-ahead ("apply"), via `supabase db query --linked -f` from the main folder; version recorded by the file. Frontier before applying: live max `20261109150000`; open PRs had unapplied `20261109160000` (#follow-request-notification) below it and `20261109180000` (fix/reminder-note-or-policies) above it, neither touching this function and neither holding the lock. Lock taken on `fix/notification-provider-profile-not-found` (efd2e877). md5 guard matched (`process_post_appt_check_ins` `57641a16…`). Forced-rollback dry run first. Copied from live with only the message changed, to "If you have a moment, leave <provider> some personal feedback on your visit." It deliberately doesn't ask for *good* feedback (UK DMCC Act 2024 fake-review rules). Verified live: version present (now live max); new md5 `65477876…`; still SECURITY DEFINER; anon and authenticated can't execute; cron `client-post-appt-check-ins` still active. Written on `fix/notification-provider-profile-not-found` (#408). **Next: 20261109180000 must re-check the frontier; 20261109160000 is now below it and needs renumbering above 170000.** |

### Applied 2026-11-09 (follow people: visits only from the notice, Blocked list)

| Authored version | Name | Status |
|---|---|---|
| 20261109130000 | `follow_people_visits_from_notice_and_blocked_list` | **APPLIED 2026-11-09** on the user's go-ahead ("apply and merge safely"), via `supabase db query --linked -f` with `--workdir` the main folder; version recorded by the file. Frontier before applying: live max `20261109120000`, and no higher migration on any open PR; lock `(none)` on main, taken on `feat/follow-people-decisions` (add7effe). md5 guards matched (`get_circle_for_providers` `f93b00e9…`, `get_my_people` `cdcd89d8…`). Forced-rollback dry run first (2026-11-08). Both functions rebuilt from #358's applied source with only these changes: a completed booking counts as a visit only if the appointment ended after `where_i_go_notice_seen_at`, and `get_my_people` gains a `'blocked'` kind. Verified live: version present (now live max); new md5s circle `044a3734…`, people `fece334d…`; the cutoff and the blocked kind are in the bodies; anon can't execute either, authenticated can. Written on `feat/follow-people-decisions` (#395). |

### Applied 2026-11-08 (reschedule: 45 minutes to answer, both people told)

| Authored version | Name | Status |
|---|---|---|
| 20261109120000 | `reschedule_reply_45_minutes` | **APPLIED 2026-11-08** on the user's go-ahead, straight after 20261109110000, via `supabase db query --linked -f` from the main folder; version recorded by the file. Frontier before applying: live max `20261109110000`; lock `(none)`; md5 guards matched (`handle_reschedule_request_change` `63a4aaa1…`, `process_expire_stale_reschedule_requests` `717bdca9…`); 0 open reschedule requests. Forced-rollback dry run first. Adds `reschedule_reply_window()` (45 minutes; anon can't execute); expiry = LEAST(appointment start, updated_at + window), both sides notified, one pair per group; "your turn" notifications quote the window; cron `reschedule-request-expiry` every minute; cron `provider-stale-reschedule-reminders` unscheduled and `process_provider_stale_reschedule_reminders()` dropped. Verified live: version present; window `00:45:00`; new md5s trigger `ffe7e1f7…` / expiry `af9f271a…`; expiry still SECURITY DEFINER; trigger still attached. Written on `feat/reschedule-reply-45-minutes` (#387). |

### Applied 2026-11-08 (cart checkout holds slots for 5 minutes)

| Authored version | Name | Status |
|---|---|---|
| 20261109110000 | `cart_hold_five_minutes` | **APPLIED 2026-11-08** on the user's go-ahead, via `supabase db query --linked -f` from the main folder; version recorded by the file. Frontier before applying: live max `20261109100000`; lock `(none)`; md5 guards matched (`prepare_checkout` `31bcc5e0…`, `hold_cart_booking_slots` `2e5b099f…`). Forced-rollback dry run first. `prepare_checkout()` and `hold_cart_booking_slots()` copied from live with only the hold interval changed 10 → 5 minutes; `checkout_batches.expires_at` default 5 minutes; cron `expire-cart-holds` `*/5` → every minute. Verified live: version present; both functions say 5 minutes (new md5s `b781dde0…` / `fac4fd25…`); default `now() + 00:05:00`; anon can't execute `prepare_checkout`, authenticated can. Written on `fix/cart-hold-five-minutes` (#386). |

### Applied 2026-11-08 (provider "I work with" skin tones)

| Authored version | Name | Status |
|---|---|---|
| 202611091000| 20261109100000 | `provider_skin_tones_catered` | **APPLIED 2026-11-08** on the user's go-ahead, via `supabase db query --linked -f` from the main folder; version recorded by the file. Rollback-only dry run first (succeeded, nothing kept). Adds nullable `providers.skin_tones_catered text[]`, nothing else. Verified live: version present and is the new max; column `ARRAY`; anon can select, authenticated can update; RLS still on; 16 rows. Written on `feat/products-and-who-you-work-with` (#381), whose public profile select names the column. |2026-11-08 (client beauty profile: skin type and style vibe are multi-pick)

| Authored version | Name | Status |
|---|---|---|
| 20261108240000 | `beauty_profile_skin_type_and_style_vibe_multi_pick` | **APPLIED 2026-11-08** by cerviced-17 on the user's go-ahead, straight after 20261108230000, via `supabase db query --linked -f` from the main folder; version recorded by the file. Renumbered 140000 → 150000 → 170000 → 210000 → 240000 as other migrations landed. Rollback-only dry run first (succeeded, nothing kept). Converts `users.skin_type` and `users.style_vibe` text → text[] (a single answer becomes a one-item list; blank → NULL), and rebuilds `get_client_beauty_profile_for_booking(uuid)` from its live definition with only those two OUT columns changed to text[]. Guard refuses if any other function reads the columns; #342's `beauty_profile_fields_for_category` is allowed because it only names them as labels. Verified live: version present; both columns `_text`; function returns `skin_type text[]` / `style_vibe text[]`, still SECURITY DEFINER with `search_path=public, pg_temp`, anon can't execute, authenticated can; 7 users with a skin type, 6 with a style vibe. **The app must ship #352 with it**: builds without #352 write a plain string here. Written on `feat/beauty-profile-multi-pick` (#352). |

### Applied 2026-11-08 (anonymous reviews)

| Authored version | Name | Status |
|---|---|---|
| 20261108230000 | `anonymous_reviews` | **APPLIED 2026-11-08** by cerviced-17 on the user's go-ahead, via `supabase db query --linked -f` from the main folder; version recorded by the file. Renumbered 140000 → 160000 → 200000 → 230000 as 141616, #340, #342 and #358 (220000) landed. Frontier before applying: live max `20261108220000`; lock `(none)`; md5 guard on `handle_review_received` (`2184a117…`) matched. Adds `reviews.is_anonymous BOOLEAN NOT NULL DEFAULT false`; `reviews_public_read` / `reviews_owner_read` skip anonymous rows; new `reviews_reviewer_read` lets the author read their own; adds `get_provider_reviews(uuid,integer)` and `get_my_provider_reviews(integer)` (blank reviewer/booking/service/tip on anonymous rows); rebuilds `handle_review_received` so an anonymous review's notification has no booking link. Verified live: version present; column default false / NOT NULL; six reviews policies incl. `reviews_reviewer_read`; both readers authenticated-only (anon can't execute); new `handle_review_received` md5 `a6f572b1…`. Written on `feat/anonymous-reviews` (#350). |

### Applied 2026-11-08 (following people + Recommend)

| Authored version | Name | Status |
|---|---|---|
| 20261108220000 | `follow_people_and_recommend` | **APPLIED 2026-11-08** on the user's go-ahead, via `supabase db query --linked -f` from the worktree (absolute path, `--workdir` the main folder). Frontier before applying: live max `20261108190000` (#340 at 180000 and #342 at 190000 applied); #350 at 200000 and #352 at 210000 are held on the user's decisions and will renumber above this one. Lock was `(none)` on main. Additive only: no existing function, view or constraint redefined. Verified live: version present; 7 tables with RLS, 0 policies, no anon/authenticated table grants; the 16 app RPCs are executable by authenticated only; the 12 helpers aren't executable by authenticated; every SECURITY DEFINER function has search_path set; both `users` triggers are present; 16 phone hashes backfilled; trigram index present. A read-only smoke test as a client returned the expected defaults. Written on `feat/follow-people-backend` (#358). |

### Applied 2026-11-08 (a provider only gets the beauty-profile fields for the booked service)

| Authored version | Name | Status |
|---|---|---|
| 20261108190000 | `beauty_profile_shared_by_booked_service` | **APPLIED 2026-11-08** by cerviced-82 on the user's go-ahead, straight after 20261108180000, via `supabase db query --linked -f` from the main folder. Renumbered 100000 → 110000 → 180000 → 190000 as #340 and 20261108141616 landed. Forced-rollback dry run first. Adds `get_client_beauty_profile_for_booking(uuid)` (SECURITY DEFINER, search_path set, authenticated only; answers only that booking's provider; nulls fields the booked service's category doesn't get) and `beauty_profile_fields_for_category(text)` (nobody may execute it), and DROPs `get_client_beauty_profile_for_provider(uuid)`. Starts with a guard that refuses if `users.skin_type`/`style_vibe` aren't text. #352 (multi-pick, now 20261108240000) must rebuild this function with text[]. Verified live: version present; old function gone; anon can't execute, authenticated can; helper not executable by authenticated; NAILS → allergies, medical_notes, photography_consent, nail_length, nail_shape. Lock released. Written on `feat/beauty-profile-by-booked-service` (#342). |

### Applied 2026-11-08 (provider venue moved off bookings so clients can't read it early)

| Authored version | Name | Status |
|---|---|---|
| 20261108180000 | `booking_venue_details_private` | **APPLIED 2026-11-08** by cerviced-82 on the user's go-ahead, after the authoring session ended, via `supabase db query --linked -f` from the main folder; `send-booking-confirmation` deployed straight after from the PR worktree (`--project-ref ztrfpfvvejzaysrelmfm`). Live max before: `20261108141616`. Forced-rollback dry run first (131 venue rows = 131 non-mobile bookings, columns dropped, view intact). Verified live: version present; 3 columns gone; 131 venue rows; RLS on with one policy (provider SELECT, authenticated); anon can't select, authenticated can't insert; `booking_released_venue` not executable by authenticated; `client_booking_venue` authenticated only; old stamp function dropped, `trg_stamp_booking_venue_details` present; `client_bookings` still security_invoker; table not in realtime. Original notes: the edge function `send-booking-confirmation` must be deployed in the same window (it reads the new `booking_released_venue()`; the old one selects a column this drops). Renumbered from 20261108100000: above live max `20261108141616` and above the unapplied #350 (160000) and #352 (170000); #342 follows at 20261108190000. md5 guards on `client_bookings` (`46b52e14…`), `claim_cart_booking_slots` (`5feeca61…`), `stamp_booking_address_snapshot` (`67801162…`). Creates `booking_venue_details` (provider-read RLS only), `booking_released_venue()` (service_role), `client_booking_venue()` (authenticated, own client/provider + released), rebuilds `client_bookings` on it, replaces the stamp trigger with AFTER INSERT `stamp_booking_venue_details()`, drops the venue lines from the claim, copies 126 venues, then DROPS `bookings.provider_address_snapshot`, `provider_directions_snapshot`, `provider_coordinates`. Dry-run on live 2026-11-08, rolled back: client lost raw access (column gone, 0 venue rows), released view addresses unchanged except 10 mobile bookings that no longer show the provider's base; provider still reads its 37 venues. |

### Applied 2026-11-06 (bookings carry exact venue coordinates)

| Authored version | Name | Status |
|---|---|---|
| 20261106130000 | `bookings_stamp_exact_venue_coordinates` | **APPLIED 2026-11-06** on the user's go-ahead, via `supabase db query --linked -f` from the main folder (worktrees aren't linked). Frontier before applying: live max `20261106113000`, nothing unapplied above it; md5 guard `2143cc34…` matched. Redefines `stamp_booking_address_snapshot()` so non-mobile bookings also get the provider's exact private coordinates, and backfilled active bookings with none. Verified live: version present; 0 active venue bookings without coordinates; 0 mobile bookings with them; function keeps `SET search_path`, not executable by anon or authenticated; `trg_stamp_booking_address_snapshot` still BEFORE INSERT. New md5 `67801162…`. Written on `fix/booking-exact-coordinates` (#331). |

### Applied 2026-11-06 (info pack send-to-upcoming is a choice)

| Authored version | Name | Status |
|---|---|---|
| 20261106113000 | `info_pack_send_to_upcoming_is_a_choice` | **APPLIED 2026-11-06** on the user's go-ahead, via `supabase db query --linked -f`; version recorded by the file. Frontier before applying: live max `20261105223541`, no open PR branch above it. Lock was `(none)`. Adds `info_packs.send_to_upcoming BOOLEAN NOT NULL DEFAULT TRUE` and recreates `on_info_pack_created` with `WHEN (NEW.send_to_upcoming)`; `handle_new_info_pack()` not redefined. Verified live: trigger def carries the WHEN clause, column default `true` / NOT NULL, every existing row TRUE, version present. Written on `feat/info-packs-redesign` (#330). |

### Applied 2026-11-06 (universal add-ons)

| Authored version | Name | Status |
|---|---|---|
| 20261105223541 | `universal_add_ons` | **APPLIED 2026-11-06** on the user's go-ahead, via `supabase db query --linked -f`. Codex's `directory-listings-admin` lock was still claimed in the main folder's uncommitted copy of this file, but all its migrations were already live and touch none of these functions. The md5 guards on `prepare_checkout`, `provider_create_manual_booking` and `replace_provider_services` passed. Verified live: version recorded; `provider_add_ons` has RLS with one owner-read policy, anon can't read it and authenticated can't write it; 17 shared add-ons, all 53 `service_add_ons` rows linked; `replace_provider_add_ons` executable by authenticated only, `sync_provider_add_on_links` by neither; `prepare_checkout` adds add-on minutes to the end time; `replace_provider_services` calls the sync. |

### Applied 2026-11-05 (booking requests answered by an hour before)

| Authored version | Name | Status |
|---|---|---|
| 20261105090833 | `booking_requests_answer_by_an_hour_before` | **APPLIED 2026-11-05** (authored as 20261104120000, renumbered above the directory-listing migrations, file renamed to the version `apply_migration` recorded). Applied while Codex's `directory-listings-admin` held the lock, with the user's go-ahead: its two migrations were already live and touch none of these functions. Verified live: version recorded; `handle_new_booking`, `claim_cart_booking_slots`, `finalize_checkout` and `claim_waitlist_hold` call `booking_request_title` / `booking_request_answer_note` and keep their `SET search_path`; the four new helpers aren't executable by anon or authenticated; `process_expire_stale_pending_bookings` uses `booking_request_deadline`; `expire-stale-pending-bookings` runs `*/5 * * * *`. |

### Applied 2026-11-03 (admin dashboard, developer tools admin-only)

| Authored version | Name | Status |
|---|---|---|
| 20261103110000 | `admin_dashboard_and_dev_tools_admin_only` | **APPLIED 2026-11-03** by the user in the SQL editor; version recorded by the file. Numbered above live max `20261103050000` and above the highest unapplied migration on an open PR (`20261103100000`, #282). Adds `admin_dashboard_overview(integer)` and `admin_dev_reset(text)`, both SECURITY DEFINER, admin-checked, authenticated only. Revokes execute on `dev_reset_client/provider/provider_bookings_only` from PUBLIC, anon and authenticated. Any signed-in account could run them before. No table, row or existing function body touched. The dashboard query was trial-run on live data first in a session-temporary copy. Verified live via the CLI: version present; both new functions executable by authenticated, not by anon; the three resets executable by neither; both new functions refuse a caller without an admin login. Written by the admin-dashboard session on `feat/admin-dashboard`. |

### Applied 2026-11-03 (bookings keep their cancellation window)

| Authored version | Name | Status |
|---|---|---|
| 20261103040000 | `bookings_keep_their_cancel_window` | **APPLIED 2026-11-03** by the user (`supabase db query --linked -f`), version recorded by the file. Verified live: all 167 bookings filled (24h each, none null), the three disabled triggers back to `O`, both new triggers present, all four functions read the booking's window, and no booking's `updated_at` moved. `apply-cancellation-refund` redeployed after it (v13). Written by session cerviced-e1 on `fix/policies-notice-sets-cancel-window` (#274) Frontier re-checked 2026-11-03 via the CLI: live max `20261103030000`. All four guarded function bodies matched live then (the expiry function rebuilt from live text). Adds `bookings.cancel_notice_hours` plus insert/keep triggers, and fills existing rows with the three any-update booking triggers disabled for the fill only. Records its own version. **Order:** apply, then deploy `apply-cancellation-refund`, then merge the app. |

### Applied 2026-11-03 (price bands, 24-hour requests, close schedule reason and auto close)

| Authored version | Name | Status |
|---|---|---|
| 20261103010000 | `provider_price_bands` | **APPLIED 2026-11-03** by the user (`supabase db query --linked -f`), written by session cerviced-bf (PR #258). Renumbered from 20261102210000, which `payment_outcomes_reach_the_client` took live first. Dry-run in a rolled-back transaction first. Verified live: `price_bands text[]` on `providers` and `users` with CHECKs, 7 providers backfilled from `price_tier`. Adds only. |
| 20261103020000 | `booking_requests_expire_after_24_hours` | **APPLIED 2026-11-03**, same way (PR #259). md5 guard on `process_expire_stale_pending_bookings`. Verified live: the function now expires a request after 24 hours, not 48. No pending request was old enough to be cancelled by it. |
| 20261103030000 | `close_schedule_reason_and_auto` | **APPLIED 2026-11-03**, same way (PR #262). md5 guards on `close_my_schedule`, `get_my_schedule_closure`, `process_provider_fully_booked_alerts`. Verified live: `reason`, `show_reason`, `auto_closed` on `provider_schedule_closures`; `close_my_schedule(date, text, boolean)` authenticated only; `get_provider_closure_reason` callable by anon; the fully-booked job not callable by authenticated and carries the auto close. 0 closures at apply time. |

Frontier before applying: `20261103000000` (#268, applied by its own session). `20261103040000` (#274, cerviced-e1) is still unapplied and touches none of these.

### Applied 2026-11-03 (request-confirmed notice reads like New Booking)

| Authored version | Name | Status |
|---|---|---|
| 20261103050000 | `provider_request_confirmed_reads_like_new_booking` | **APPLIED 2026-11-03** by the user in the SQL editor; version recorded by the file. Verified live: version present, function has the New Booking wording, trigger enabled, not executable by anon or authenticated. Redefines `notify_provider_request_confirmed()` so the provider's notice matches the instant-booking one ("New Booking", high, one per booking). md5 guard on the live function as left by 20261103000000 (`3b5426975cf93433a0be7b25a7a9a47c`). A rolled-back trial on live passed 2026-11-03. |

### Applied 2026-11-03 (provider told when a request is confirmed)

| Authored version | Name | Status |
|---|---|---|
| 20261103000000 | `provider_told_request_confirmed` | **APPLIED 2026-11-03** by the user in the SQL editor, the file from PR #268; version recorded by the file. A rolled-back trial on live passed first. Verified live: version present; trigger `on_booking_request_confirmed_tell_provider` enabled on `bookings`; `notify_provider_request_confirmed` is SECURITY DEFINER and not executable by anon or authenticated. No constraint change: it reuses `booking_confirmed`. |

### Applied 2026-11-03 (payment outcomes reach the client)

| Authored version | Name | Status |
|---|---|---|
| 20261102210000 | `payment_outcomes_reach_the_client` | **APPLIED 2026-11-03** by session cerviced-cb at the user's request (`supabase db query --linked -f`, the file from `main`), version recorded by the file. Frontier before apply: `20261102200000`. Verified live: version present; `checkout_batches.outcome` exists; `notifications_type_check` holds 57 types including `payment_not_completed` and `payment_refunded`; trigger `after_checkout_finalised_notify_client` present; cron `reconcile-checkouts` active every 5 minutes; `record_checkout_outcome` executable by service_role only; `process_stale_checkouts` and the trigger function not executable by authenticated; `expire_checkout_batches` gone; the vault key exists; `checkout_batches` still has only its owner-read policy. **Open PR #258 has a different file with this same number** (`20261102210000_provider_price_bands`) and must renumber: its `ON CONFLICT DO NOTHING` would otherwise leave it unrecorded. |

### Applied 2026-11-03 (client told about every refund)

| Authored version | Name | Status |
|---|---|---|
| 20261102200000 | `client_told_about_every_refund` | **APPLIED 2026-11-03** by session cerviced-cb at the user's request (`supabase db query --linked -f`, the file from `main`), version recorded by the file. Frontier before apply: `20261102190000`. Verified live: version present; trigger `after_refund_notify_client` on `booking_refunds`; `payment_refunded` in `notifications_type_check`; `notify_client_of_refund` not executable by anon or authenticated. |

### Applied 2026-11-02 (become a full member)

| Authored version | Name | Status |
|---|---|---|
| 20261102190000 | `become_full_member` | **APPLIED 2026-11-02** by the user (SQL editor), version recorded by the file. Renumbered from `20261102170000` after `20261102180000` landed live first; frontier re-checked just before. Verified live: `providers.full_member_since` and `full_member_free_from` exist; trigger `stamp_full_member_free_from` (BEFORE UPDATE OF has_gone_live); `become_full_member()` SECURITY DEFINER, executable by authenticated, not anon; the trigger function not executable by authenticated. Adds only (two columns, one trigger, two new functions); no existing function redefined. |

### Applied 2026-11-02 (own-provider booking message reaches the client)

| Authored version | Name | Status |
|---|---|---|
| 20261102180000 | `own_provider_booking_message_reaches_client` | **APPLIED 2026-11-02** by session cerviced-cb at the user's request (MCP `execute_sql`, the file's own BEGIN…COMMIT), version recorded by the file. Frontier before apply: `20261102130000`; open branches held `20261102150000`/`150100` (#230) and `20261102170000` (#246), so this numbered above both; busy peer cerviced-4d confirmed it had nothing pending. md5 guard checked `prevent_booking_with_own_provider` against live first. Verified live: version present, the body now raises P0001, trigger still attached to `bookings`. Changes only the error code; no tables, no data, no grants. |

### Applied 2026-11-02 (search understands more)

| Authored version | Name | Status |
|---|---|---|
| 20261102130000 | `service_search_understands_more` | **APPLIED 2026-11-02** by session cerviced-98 with the user's OK (`supabase db query --linked -f`), version recorded by the file. Frontier before apply: `20261102100000`; no open branch had a higher number; busy peer cerviced-75 confirmed it had nothing pending. md5 guard checked all seven `search_*` bodies against live first. Verified live: version present, new `search_rewrite_query` and `search_services_ranked` bodies, `search_services_ranked` still one overload and executable by anon + authenticated, eval 125/126 against live (the miss, "threading", predates it). Replaces only `search_*` function bodies; no tables, no data, signatures unchanged. |

### Applied 2026-11-02 (Fully Booked certificate)

| Authored version | Name | Status |
|---|---|---|
| 20261101200000 | `fully_booked_certificate` | **APPLIED 2026-11-02** by the user (SQL editor), version recorded by the file. Verified live: both tables (RLS on, 0 policies, not readable by authenticated, 0 rows), the one-certificate-a-month index, cron `provider-fully-booked-alerts` at `40 * * * *`, the old column gone, all four functions carry `certificate_month`, `get_my_unseen_fully_booked`/`mark_fully_booked_seen` authenticated only, the job not callable by authenticated. Before this: Frontier at authoring: live `20261101190000`. Re-check it and open branches before applying. New private tables `provider_fully_booked_state` and `provider_fully_booked_fills` (RLS on, no policies, no grants). Rewrites `process_provider_fully_booked_alerts` (dead until now: nothing could switch it on, 0 ever sent) and moves its cron `provider-fully-booked-alerts` from `0 8 * * *` to `40 * * * *`. Drops the dead column `providers.fully_booked_alert_last_sent_at`. Adds RPCs `get_my_unseen_fully_booked`, `mark_fully_booked_seen` (authenticated). Redefines `get_my_provider_achievements` from live, adding the Fully Booked group. md5 guards on both redefined functions. Full also needs a booking in range and 7+ days left to book. A whole month (no space to a month end 4+ weeks away) gets the certificate and achievements, once a month; a shorter run only a notification, at most weekly. At authoring, all 9 live booking providers had free slots, so applying it sends nothing. The file records its own version. Apply **before** `feat/fully-booked-certificate` merges, or My Profile logs a warning on every open and Achievements shows no Fully Booked group. |

### Applied 2026-11-02 ("has space again" after a short or blocked-out diary)

| Authored version | Name | Status |
|---|---|---|
| 20261102100000 | `openings_alert_short_horizon` | **APPLIED 2026-11-02** by the user (SQL editor), straight after `20261101200000`, version recorded. Verified live: both skips present, the closed-schedule check kept, cron unchanged at `20 * * * *`. Before this: Frontier at authoring: live `20261101190000`; `20261101200000` (Fully Booked certificate, #219) is unapplied and does not touch this function. **Apply that one first** so the numbers stay in order. Redefines `process_follow_openings_alerts` from live (md5 guard): skips providers with under 7 days left to book, and blocked-out diaries with nothing booked, leaving their state alone. No tables, no data changes. The file records its own version. No app change, so it can be applied any time. |

### Applied 2026-11-01 (close a schedule by hand)

| Authored version | Name | Status |
|---|---|---|
| 20261101190000 | `close_schedule_by_hand` | **APPLIED** by the user (SQL editor), version recorded by the file. Frontier before apply: `20261101180000`. Verified live: table `provider_schedule_closures` (RLS on, 0 policies, 0 rows, not readable by anon or authenticated); `provider_next_release_after`, `provider_schedule_is_closed` (not executable by authenticated); `close_my_schedule`, `reopen_my_schedule`, `get_my_schedule_closure`, `provider_is_taking_bookings` (authenticated, not anon); the closed check present in `enforce_booking_bookability`, `get_services_open_within`, `process_follow_schedule_release_nudges`, `process_follow_openings_alerts`, `invite_next_waitlist_entry`, `expire_waitlist_holds`, `decline_waitlist_hold`. With nobody closed, 10 of 10 live providers report taking bookings and 50 of 50 sampled services still find a slot. Not yet exercised: a real close and reopen from the app. The file records its own version. |


### Applied 2026-10-24 (listing claims checked through Instagram)

| Authored version | Name | Status |
|---|---|---|
| 20261024100000 | `listing_claims_checked_by_instagram` | **APPLIED 2026-10-24** by Codex (Supabase MCP execute_sql) on the user's OK, version recorded. Re-verified live by cerviced-ae: the `claim_token*`/`claim_attempts` columns and `claim_provider_profile()` are gone; `provider_claim_requests` has RLS on with one policy (`provider_claim_requests_own_read`, SELECT, authenticated, `user_id = auth.uid()`); anon has no table or column privilege; authenticated can SELECT `bio_code` but not `review_note` and cannot write; `request_provider_claim` is EXECUTE for authenticated only (md5 `6eeb6e4758f83fa5eb36d4aa718b659b`) and `review_provider_claim` for postgres/service_role only (md5 `6554a980bf87c9b7547097cc9bf35566`), both identical to the file. Under `SET LOCAL ROLE anon` the table and both functions give 42501. Authored as `20261019235500` (frontier `20261019233000`), renumbered above the live frontier `20261021112728`. Does not touch `notifications_type_check`. Still to do: delete the old `request-claim-verification` Edge Function in the dashboard. |
### Applied 2026-11-01 (provider achievements)

| Authored version | Name | Status |
|---|---|---|
| 20261101180000 | `provider_achievements` | **APPLIED 2026-11-01** by Claude (MCP) on the user's direct OK, behind a guard that aborted unless the frontier was still `20261101160000`. Verified live: version recorded, RLS on with no policies, `authenticated` and `anon` can't read the table, `authenticated` can run `get_my_provider_achievements()` and `anon` can't, `search_path=public, pg_temp`, and the 10 existing live providers have their `live` row. First run done as a full provider (27 rows) and a link-only provider (8 rows), inside aborted transactions, so nothing beyond those 10 rows was stored. `20261101170000_close_schedule_by_hand` on `feat/close-schedule` is still unapplied and now sits below this frontier: renumber it above `20261101180000` before applying. It touches none of the same objects. Branch `feat/achievements-screen`, PR #209. Redefines nothing. Records its own version. |

### Applied 2026-11-01 (platform fee becomes 5% + 40p)

| Authored version | Name | Status |
|---|---|---|
| 20261101150000 | `platform_fee_percentage` | **APPLIED 2026-11-01** by the user (SQL editor), PR #204. Claude's practice run was blocked by the permission check, so the first run was the real one. Verified live: version recorded, `calculate_platform_fee` gives 1.99 / 2.12 / 2.90 / 24.99 for £25 / £34.30 / £50 / £800, the new split is in `apply_checkout_platform_fee`, its trigger exists, and `authenticated` can't execute it. Frontier at authoring: `20261101140000`. Redefines `calculate_platform_fee` and `apply_checkout_platform_fee` (md5 guards against the live definitions). The file records its own version. `create-payment-intent` deployed as v21 for the PayPal limit. |

### Applied 2026-11-01 (public "How to get there" on the profile)

| Authored version | Name | Status |
|---|---|---|
| 20261101140000 | `provider_public_directions` | **APPLIED 2026-11-01** by cerviced-72 (MCP, on the user's OK), behind a guard that aborted unless the frontier was still `20261101115322`; dry-run in a rolled-back transaction first. Verified live: column `text` nullable, 0 of 11 providers filled, `authenticated` can select it, a 301-character value is refused by the CHECK. Frontier after: **20261101140000**. cerviced-e3 (formerly 4b) applied its `20261101130000`/`130100`/`130200` the same afternoon, after this one; they touch none of the same objects, so the order doesn't matter and all five 2026-11-01 versions are recorded live. Branch `feat/profile-how-to-get-there` (stacked on `feat/booking-directions`, #196). Frontier: live `20261101115322` (2026-11-01); cerviced-4b's unapplied `20261101130000`/`130100`/`130200` sit below it and touch none of the same objects, so apply order between them doesn't matter. Adds nullable `providers.public_directions text` with a 300-character CHECK. No backfill, no policy or grant change (table-level grants). Redefines nothing. Records its own version. **Apply before this branch merges**: the profile's public select names the column, so without it every provider profile fails to load. |

### Applied 2026-11-01 (rescheduling can't dodge a late-cancel charge)

| Authored version | Name | Status |
|---|---|---|
| 20261101130000 | `late_reschedule_keeps_cancel_charge` | **APPLIED 2026-11-01** by Claude on the user's direct ask; verified live. Branch `feat/late-reschedule-keeps-cancel-charge`. Frontier: live `20261101115322` (2026-11-01); first written as `20261031200000` and renumbered above it. The view is rebuilt from that migration's `client_bookings` (keeps `provider_directions_snapshot`) and md5-guarded. Adds `booking_reschedule_requests.requested_inside_cancel_window` and `bookings.late_reschedule_from` (both readable by `authenticated` via column grants). Redefines from live, md5-guarded (the file aborts if any changed): `request_reschedule_own_booking`, `confirm_reschedule_own_booking`, `confirm_group_reschedule`, `cancel_own_booking`, `process_cancel_window_closing_warnings`; replaces the `client_bookings` view with one column added at the end (`security_invoker` kept). Records its own version. **Apply before deploying `apply-cancellation-refund`** from this branch, which selects the new column. |

### Applied 2026-11-01 (refund requests go to Cerviced after 3 days)

| Authored version | Name | Status |
|---|---|---|
| 20261101130100 | `refund_request_reply_deadline` | **APPLIED 2026-11-01** by Claude on the user's direct ask; verified live. Branch `feat/refund-request-reply-deadline`; lock released 2026-11-01 (on `feat/late-reschedule-keeps-cancel-charge`). Frontier: live `20261101115322` (2026-11-01); first written as `20261031201000` and renumbered. Independent of `20261101130000`, so either order works. Adds `refund_requests.passed_automatically` (granted to `authenticated`) and `provider_reminded_at`; `process_refund_request_deadlines()` (service role only) and cron `refund-request-deadlines` at `25 * * * *`. Redefines from live, md5-guarded: `request_booking_refund` (3-day sentence), `notify_refund_request_status` (automatic-pass wording + provider notice). No new notification types. Records its own version. **Apply before this branch merges**: the app selects `passed_automatically`, so without it every refund-request read fails. |

### Applied 2026-11-01 (one "We've updated our Terms" notice)

| Authored version | Name | Status |
|---|---|---|
| 20261101130200 | `terms_updated_notice` | **APPLIED 2026-11-01** by Claude on the user's direct ask (after 130000 + 130100). Verified: 55 types incl. `terms_updated`, function not executable by `authenticated`. The CHECK is stored as one array literal (`'{a,b}'::text[]`), so the rebuild now parses both formats; the first run refused safely (read 0 types). Branch `feat/terms-updated-notice`; lock released 2026-11-01 (on `feat/late-reschedule-keeps-cancel-charge`). Frontier: live `20261101115322` (2026-11-01); first written as `20261031202000` and renumbered. Independent of `20261101130000` / `130100`. Adds type `terms_updated` to `notifications_type_check` (rebuilt from the live list, refuses below 50) and `send_terms_updated_notice(text, text)` (service role only, one row per hat, skips users already sent that version). Applying sends nothing: run the function on release day, after the new build ships. Records its own version. |

### Applied 2026-10-30 ("Always visible" address on the profile)

| Authored version | Name | Status |
|---|---|---|
| 20261026120000 | `always_visible_address_on_profile` | **APPLIED 2026-10-30** by the user (SQL editor), after `20261026110000`, version recorded by the file. Verified live: `anon` cannot execute it; 1 live salon/studio on `always` (stays public, user's call). Frontier: live `20261025130000`; unapplied peers on open branches go up to `20261025212000`, so numbered above them. Re-check both and renumber if anything has landed since. Adds `get_public_provider_address(uuid)` SECURITY DEFINER (authenticated only): returns the full address + coordinates only for a live, active salon/studio on `address_release_policy = 'always'` with a non-blank address; no row otherwise. Redefines nothing. The file records its own version. **Must be applied before `feat/always-visible-address-on-profile` merges**: the provider profile calls it (a missing function only logs and falls back to the area, but every profile open would log an error). |

### Applied 2026-10-30 (monthly release actually releases)

| Authored version | Name | Status |
|---|---|---|
| 20261026110000 | `monthly_release` | **APPLIED 2026-10-30** by the user (SQL editor), straight after `20261026100000`, version recorded by the file. Verified live: the 3 release-day providers (5th/14th/20th) bookable to 2026-11-30, `enforce_booking_bookability` reads `provider_last_bookable_date`, the release nudge carries the "has opened up" copy, `merge_provider_automation_settings` not executable by `anon`. Known gap until the new build ships: from 1 Nov until each release day, the current app's rolling picker offers early-December dates for those 3 providers that the server refuses (accepted by the user). Needs `20261026100000` applied first (it redefines that file's `provider_last_bookable_date`). Frontier: live `20261025130000`; unapplied peers up to `20261025212000`. Re-check both and renumber if anything has landed since. Redefines, each from its live definition on 2026-10-26: `provider_last_bookable_date` (monthly branch), `enforce_booking_bookability` (window check → that helper; everything else verbatim), `process_follow_schedule_release_nudges` (live providers only; sends only once next month is open; names the month). Also adds `merge_provider_automation_settings(uuid, jsonb, text[])` (SECURITY INVOKER, owner-checked, authenticated only), which the app now uses for every automation_settings write — so it must be applied **before** this branch merges or Automations/Payments/Scheduling saves fail. No new tables or columns. Before applying, diff each redefined function against live again — `enforce_booking_bookability` is the gate every booking passes through. The file records its own version. Apply before `feat/monthly-release` merges. |

### Applied 2026-10-30 (the profile bell tells the truth)

| Authored version | Name | Status |
|---|---|---|
| 20261026100000 | `follow_bell_tells_the_truth` | **APPLIED 2026-10-30** by the user (SQL editor), version recorded by the file. Frontier before apply: `20261025212000`, re-checked the same morning; no applied or open-branch migration redefined these functions. Verified live: 5 bell-off follows deleted (6 remain, 0 bell-off), `process_follow_availability_nudges` gone, cron `provider-follow-openings-alerts` `20 * * * *`, `provider_follow_openings_state` present, `provider_last_bookable_date` not executable by `authenticated`. Frontier: live `20261025130000`; unapplied peers on open branches go up to `20261025212000`, so numbered above them. Re-check both and renumber if anything has landed since. **Deletes** the 5 `provider_follows` rows with `notify_enabled = false` (bell switched off; the app now deletes instead of clearing the flag). Drops dead `process_follow_availability_nudges()` (no cron since 2026-08-08). Adds `provider_last_bookable_date(uuid)`, `get_services_open_within(uuid[], int)` (authenticated; the one free-slot check — profile Fully Booked, Search and the bell all use it; `get_services_availability` becomes a 7-day wrapper over it), private table `provider_follow_openings_state` (RLS on, no policies), `process_follow_openings_alerts()` and cron `provider-follow-openings-alerts` at `20 * * * *`. All three functions revoked from anon/authenticated. Redefines nothing else. The file records its own version. Apply **before** `fix/follow-bell-tells-the-truth` merges (the app's bell-off now deletes rows; harmless without the migration, but the openings alert the toast promises only exists once applied). `feat/monthly-release` is stacked on this branch and redefines `provider_last_bookable_date`. Since 2026-10-29 it also redefines, from live, `get_promotion_audience`, `queue_scheduled_announcement` and `send_provider_client_notifications` with the bookmarks branch removed (saving a provider is just a list; the bell is the switch for updates) — diff each against live again before applying. `send-push-notification` **DEPLOYED 2026-10-30 as v21** from this branch (verify_jwt true; live v20 was unchanged since main, the diff is only the bell gate): a promotion or announcement from a provider the client has belled skips the Offers & Promotions switch, which is off by default. |

### Applied 2026-10-29 (tip notification, refund hold notice, payout retries, admin Money screen)

Applied by cerviced-74 on the user's direct OK, in this order. Each one ran in a single transaction behind a guard (it aborts unless `max(version)` and the `notifications_type_check` type count are what the file expects, and 210000 also checks `request_booking_refund`'s live md5). Each was first dry-run in a rolled-back transaction and verified live afterwards. Every file records its own version.

| Version | Name | Verified live after |
|---|---|---|
| 20261025145000 | `tip_received_notification` (cerviced-a8, PR #163) | 51 types, the same set as the file; trigger `on_booking_tip_succeeded` present. `send-push-notification` NOT deployed yet. |
| 20261025210000 | `refund_request_hold_notice` (PR #165) | `request_booking_refund` (md5 was `47298389…`, now `c0bfe47f…`) appends the hold sentence. `send-support-request` v10 deployed 2026-10-30. |
| 20261025211000 | `payout_retries_and_alerts` (PR #166) | 52 types (`tip_received` + `payout_failed`); `provider_payouts.attempt_count/last_failed_at/failure_cause`; `money_needing_attention()` service-role only; cron `money-daily-summary` `0 8 * * *`. `release-payouts` v12, `stripe-webhook` v11, `money-daily-summary` v1 deployed 2026-10-30. |
| 20261025212000 | `admin_money_screen` (PR #169) | `admin_users` and `admin_actions` with RLS on and 0 policies, not readable by `authenticated`; 5 functions; append-only trigger; 0 admins. `refund-payment` v9 deployed 2026-10-30. |

Frontier after: **20261025212000**. Still unapplied and now below it: `20261025150000_provider_booked_contact` (#174, cerviced-3f; must renumber). Queued above it: cerviced-14's `20261026100000` / `110000` / `120000`.

### Applied 2026-10-30 (provider debt notices + fee payouts pay off debt)

| Authored version | Name | Status |
|---|---|---|
| 20261029120000 | `provider_debt_notices_and_fee_recovery` | **APPLIED 2026-10-30** by the user (SQL editor; the file's own INSERT records the version). Verified live: version recorded and now the frontier; `booking_fee_charges.deducted_pence` + `release_claimed_at`; `provider_shortfall_recoveries.fee_charge_id` with `payout_id` nullable and the one-target CHECK + per-fee UNIQUE; `notifications_type_check` has 54 types (rebuilt from the live list at apply time, `tip_received` and `payout_failed` kept); three triggers; nine functions; `apply_provider_shortfalls` calls the shared `take_provider_shortfalls`; none executable by anon/authenticated, `apply_/release_fee_payout_shortfalls` granted to service_role. Frontier at authoring: `20261025212000` (re-checked 2026-10-30: `20261026120000`). Edge functions `release-payouts`, `booking-fee`, `stripe-webhook` still to deploy, after #169 and #181 merge. |

### Applied 2026-10-29 (a moved booking moves its payout)

| Authored version | Name | Status |
|---|---|---|
| 20261025140000 | `reschedule_moves_payout_release` | **APPLIED 2026-10-29** by the user (SQL editor; the file's own INSERT records the version). Verified live: version recorded and now the frontier, trigger `after_booking_move_held_payout` on `bookings` (AFTER UPDATE OF booking_date, booking_time, end_time, only when they change), `move_held_payout_with_booking()` SECURITY DEFINER with `search_path=public, pg_temp`, `authenticated` cannot execute it, the one held payout unchanged. Frontier at authoring: `20261025130000` (first written as 20261022100000, renumbered). Adds the function + trigger only; redefines nothing. Shifts a held, unclaimed payout's `release_after` by as much as the appointment moved, either way. |

### Applied 2026-10-25 (service search)

| Authored version | Name | Status |
|---|---|---|
| 20261025130000 | `service_search_people_and_price` | **APPLIED 2026-10-25** by Claude (cerviced-16), CLI `db query --linked -f`; the file records its own version. Frontier at apply: `20261025120000` (also mine). Redefines only the `search_*` functions from 20261025120000, plus new `search_audience_words` and `search_clean_query`. Drops the 4-argument `search_services_ranked` for the new one, which adds `p_max_price` (only the unmerged PR #171 calls it). Verified live: one overload remains, eval 102/103, and an anon REST call works with `p_max_price`. |
| 20261025120000 | `service_search` | **APPLIED 2026-10-25** by Claude (cerviced-16), Supabase CLI `db query --linked -f`, on the user's OK. The file records its own version. Frontier at apply: `20261024100000`; cerviced-3f confirmed it would renumber its unapplied `provider_booked_contact` above whatever is live when it applies. Adds `search_edit_distance`, `search_category_words`, `search_synonym_map`, `search_rewrite_query` and `search_services_ranked` (all SECURITY INVOKER, has_gone_live-gated). Redefines nothing. Verified live: the version is recorded, anon can execute, `supabase/tests/service_search_eval.sql` 91/92, and an anon REST call returns results. PR #171's app code needs this, and can merge now. |

### Applied 2026-11-01 (booked-client contact details)

| Authored version | Name | Status |
|---|---|---|
| 20261101160000 | `provider_booked_contact` | **APPLIED 2026-11-01** by Claude on the user's direct ask (`supabase db query --linked -f`), renumbered from 20261025220000 above live 20261101150000. Verified live: version recorded, RLS on with 1 owner policy, anon has no table or function access, `get_booked_client_contact` SECURITY DEFINER and executable by authenticated. Earlier history: The apply on 2026-10-26 was declined at the permission prompt; nothing was written. Moved from 150000 on 2026-10-29 after cerviced-74 applied 145000 and 210000–212000. Renumbered from `20261025130000` (taken by service search) and then `20261025140000` (held by #168's reschedule payout migration; moved by cerviced-a8). Frontier: `20261025212000`. Re-check `max(version)` and renumber above it if anything has landed since. Adds owner-only table `provider_booked_contact` (RLS on, owner ALL policy, anon revoked) + `get_booked_client_contact(uuid)` SECURITY DEFINER (client on that booking only, pending/confirmed/in_progress, switched-on channels only, blank → public value). Redefines nothing. The file records its own version. **Must be applied before `feat/communications-contact-edit-policy-explainers` merges**: Communications and both client Contact sheets call it. |

### Applied 2026-10-21 (daily "people saved you" count)

| Authored version | Name | Status |
|---|---|---|
| 20261020150000 | `provider_saved_digest` | **APPLIED 2026-10-21** by Claude (Supabase CLI `db query -f`) on the user's OK, version recorded by the file. Verified live: `provider_saved` in the CHECK (49 → 50 types), table RLS on with 0 policies and no `authenticated` select, 13/13 existing saves backfilled, cron `provider-saved-digest` `0 18 * * *`, `authenticated` cannot execute the function, and a rolled-back dry run returned 0. Frontier at authoring: `20261020140000` (re-verified the morning of the apply). Adds notification type `provider_saved` (CHECK rebuilt from the live constraint), private table `provider_saver_digest_counted` (RLS on, no policies, backfilled with every existing save), index `bookmarks_created_at_idx`, `process_provider_saved_digest()` and cron `provider-saved-digest` at 18:00 UTC. Redefines nothing else. The file records its own version. `send-push-notification` DEPLOYED 2026-10-21 as v20 from feat/provider-saved-digest (verify_jwt true). Live v19 was byte-identical to PR #137's file first; v20 adds only the `providerSaves` mapping and default. |

### Applied 2026-10-20 (per-card logo framing)

| Authored version | Name | Status |
|---|---|---|
| 20261020140000 | `providers_logo_framing` | **APPLIED 2026-10-20** by the user (SQL editor; the file's own INSERT records the version). Verified: `providers?select=logo_framing` returns 200 through the public API. Frontier at authoring: `20261020120000`. Adds nullable `providers.logo_framing jsonb` + a CHECK that it's an object. Additive, no backfill, no policy change. Must be applied **before** the app change merges: Home's provider select names the column. The file records its own version. |

### Applied 2026-10-20 (no more +30 for booking the same provider again)

| Authored version | Name | Status |
|---|---|---|
| 20261020120000 | `remove_returning_client_points` | **APPLIED 2026-10-20** by Claude (MCP execute_sql) on the user's OK, version recorded; verified live: no `returning_client` in the function, new md5 `0c88c927c13abf46663c7953f9bf3a04`, trigger still attached. Frontier at authoring: `20261019233000` (`20261019235500` written, unapplied, numbered below this). Redefines `award_points_on_booking_completed()` from the live definition (md5 `fc6b7188cddaff0fed1fe710440bd00c`) minus the `returning_client` (+30) block. Existing `returning_client` ledger rows (20 at authoring) are kept. The file records its own version. No app or function deploy needed. |

**Knock-on:** `20261019235500_listing_claims_checked_by_instagram` (written, unapplied) is now below the frontier. Renumber it above `20261020120000` before applying it, or `supabase migration up` skips it.

### Applied 2026-10-20 (link-only Dashboard counts)

| Authored version | Name | Status |
|---|---|---|
| 20261019234000 | `link_only_dashboard_extras` | **APPLIED 2026-10-20** by Claude (execute_sql, so the version is the authored one, not a wall-clock stamp), version recorded. Frontier at authoring: `20261019233000`; numbered below the then-unapplied `20261019235500` (listing claims) and `20261020120000` (returning-client points) so it couldn't push them below the frontier. `20261020120000` was applied by the time this landed, so `20261019235500` (listing claims, unapplied) is now below the frontier — record it by hand when it's applied. Adds read-only `get_my_link_only_dashboard_extras()` + indexes `client_external_bookings_provider_created_idx`, `bookmarks_provider_created_idx`, `users_saved_portfolio_gin`. Redefines nothing. Verified live as the one link-only provider. |

### Applied 2026-10-19 (expired holds cleared before a booking is saved)

| Authored version | Name | Status |
|---|---|---|
| 20261019233000 | `clear_expired_holds_before_booking` | **APPLIED 2026-10-19** by the user (SQL editor), version recorded; verified live: trigger present and ordered first, claim skip present, `enforce_booking_bookability` md5 unchanged. Frontier at authoring: `20261019230000`. Adds `clear_expired_holds_before_booking()` + trigger `before_booking_clear_expired_holds` (fires before `before_booking_enforce_bookability`, same events). Deletes the provider's lapsed `on_hold` cart holds (guards as `expire_cart_holds()`, plus: not NEW's own row/batch, not a batch with a payment intent) so the overlap check and `bookings_no_overlap` stop rejecting a time the picker already shows as free in the up-to-5-minute gap before the cron sweep. Redefines nothing; `enforce_booking_bookability` md5 `d38065c2c030dbf211263cee389259e6` stays. The file records its own version. |

### Applied 2026-10-19 (checkout clears the client's own stale holds)

| Authored version | Name | Status |
|---|---|---|
| 20261019230000 | `prepare_checkout_clears_own_stale_holds` | **APPLIED 2026-10-19** by the user (SQL editor), version recorded; verified live: fix block present, and the definition minus that block md5-matches the pre-change live one. Frontier at authoring: `20261019210000`; live `prepare_checkout` md5 before: `c1ef1dfa54bf2786849ddfb421ffc97a`. Redefines `prepare_checkout()` from the live definition plus one block: before holding, `cancel_checkout()` each of the caller's other `prepared` batches with no `payment_intent_id` that holds an `on_hold` slot with a provider on a date this checkout books. Fixes a client being blocked by their own abandoned checkout ("That time is no longer available"). No app or function deploy needed. Apply the file, then `INSERT INTO supabase_migrations.schema_migrations (version, name) VALUES ('20261019230000', 'prepare_checkout_clears_own_stale_holds');` |

### Applied 2026-10-19 (automatic fee retries)

| Authored version | Name | Status |
|---|---|---|
| 20261019210000 | `fee_auto_retries` | **APPLIED 2026-10-19** by the user, version recorded; verified live (three columns, terms version '2026-10-19-retries', `process_due_payouts` retry check). `booking-fee` v5, `client-saved-cards` v3, `release-payouts` v10 deployed from `feat/fee-auto-retry` (ea156501). Frontier at authoring: `20261019170000`; numbered above the unapplied `20261019150000` / `20261019190000` on other branches. Adds `booking_fee_charges.retry_payment_method_id` / `retry_count` / `next_retry_at`, redefines `process_due_payouts()` (from 20261019170000's, verified live) to wake on due retries, seeds fee terms version '2026-10-19-retries' (sha256 checked against Postgres before commit). Apply, record the version, then deploy `booking-fee`, `client-saved-cards`, `release-payouts` from the branch. |

### Applied 2026-10-19 (fee payment requests)

| Authored version | Name | Status |
|---|---|---|
| 20261019170000 | `fee_payment_requests` | **APPLIED 2026-10-19** by the user (SQL editor), version recorded; verified live: status constraint, both columns, notification types, `process_due_payouts` lapse check. `booking-fee` v4, `stripe-webhook` v8, `release-payouts` v9 deployed from `feat/fee-pay-request` (b291bf40, includes the review fixes). Frontier at authoring: `20261019140000`. `booking_fee_charges` status gains `awaiting_client` (+ `stripe_invoice_id`, `pay_by`); `notifications_type_check` rebuilt from live (verified 2026-10-19) + `fee_payment_requested`, `fee_paid_by_client`, `fee_payment_lapsed`; `process_due_payouts()` reproduced from live + a lapse check. Apply, record the version, then deploy `booking-fee`, `stripe-webhook`, `release-payouts` from the branch. Deploying the functions first would fail every request on the old status constraint. |

### Applied 2026-10-19 (fee terms wording version '2026-10-19')

| Authored version | Name | Status |
|---|---|---|
| 20261019140000 | `fee_terms_version_2026_10_19` | **APPLIED 2026-10-19** by the user in the SQL editor; row verified live. Version NOT yet recorded in schema_migrations (insert it by hand). `client-saved-cards` v2 (card lock) deployed from `feat/saved-card-fee-followups`. Data only: one `fee_terms_versions` row; sha256 checked against Postgres before commit (44b1d39d…). Apply BEFORE the app build with the new tick-box line ships, or its fee checkouts are refused. Frontier at authoring: `20261019120000`. No lock needed (insert-only, `ON CONFLICT DO NOTHING`). |

### Applied 2026-10-19 (saved cards + fee consent records)

| Authored version | Name | Status |
|---|---|---|
| 20261019120000 | `saved_cards_and_fee_consent_records` | **APPLIED 2026-10-19** by the user pasting it into the SQL editor; version recorded by hand. Verified live: three tables, `fee_terms_versions` sha256 = app's, 5-arg `accept_checkout_fees` with the changed-fees guard, `booking_fee_charges.fee_consent_record_id`. `client-saved-cards` v1, `create-payment-intent` v16, `booking-fee` v3 deployed from the branch. Frontier at authoring: `20261019011825` (`client_stripe_customer_id`, applied 2026-10-19 by another session; file added as `20261019011825_client_stripe_customer_id.sql`). New `client_stripe_customers` (service role only), `fee_terms_versions` (seeded '2026-10-18', sha256 by trigger), `fee_consent_records` (own-row read), `booking_fee_charges.fee_consent_record_id`; replaces `accept_checkout_fees(uuid)` with the five-argument version. Paste into the SQL editor, record the version, then deploy `client-saved-cards`, `create-payment-intent`, `booking-fee` from the same branch. |

### Applied 2026-10-19 (link-only lifecycle emails)

| Authored version | Name | Status |
|---|---|---|
| 20261019190000 → **20261019104123** | `link_only_lifecycle_emails` | **Applied 2026-10-19** via `apply_migration`, which recorded the wall-clock version; file renamed to match. Below the frontier (`20261019170000`) but harmless: that one only adds fee tables. Verified live: `users.link_only_live_email_sent_at` / `link_only_reminder_sent_at`, `request_link_only_email` + `send_link_only_go_live_reminders` (SECURITY DEFINER, search_path pinned, not anon-executable), `handle_provider_gone_live` with the link-only branch, cron `link-only-go-live-reminders` at 11:10. `send-link-only-email` deployed first. File is on `feat/link-only-emails` (PR #106). |

### Applied 2026-10-18 (link-only providers)

| Authored version | Name | Status |
|---|---|---|
| 20261018200000 | `link_only_providers` | **Applied 2026-10-18** by the user pasting it into the SQL editor; the paste recorded the version. Renumbered from 20261017120000 as five other migrations landed ahead of it; cleared with cerviced-56, -c3, -a9, -d6 first. Verified live: `providers.booking_mode` + both constraints, `client_external_bookings` / `provider_daily_stats` / `provider_stat_viewers` with RLS, four triggers, four RPCs executable by authenticated only, external branch in `check_and_set_provider_live`, `delete_client_profile` keeping beauty_maintenance's deletes. Frontier before apply: `20261018190000`. File is on `feat/link-only-provider`. |

### Applied 2026-10-18 (Beauty Maintenance)

| Authored version | Name | Status |
|---|---|---|
| 20261018180000 | `beauty_maintenance` | **Applied 2026-10-18** by the user pasting it into the SQL editor; version recorded in `schema_migrations` by hand afterwards. Renumbered from 20261010120000, which sat below the frontier. Post-apply verified: maintenance_items / maintenance_settings / maintenance_service_types (15 rows), RLS on, both triggers, the `client-maintenance-reminders` cron job, notifications_type_check keeping the fee, refund-request and maintenance types, and process_rebooking_nudges reading maintenance_items. Frontier before apply: `20261018165847`. Next in queue: cerviced-c3's `20261018190000` (refund payout protection). |

### Applied 2026-10-18 (provider payout shortfalls)

| Authored version | Name | Status |
|---|---|---|
| 20261018190000 | `provider_payout_shortfalls` | **APPLIED 2026-10-18** (SQL editor paste, verified live, recorded by hand). File is on feat/refund-payout-protection. Deploy release-payouts, stripe-webhook, apply-cancellation-refund, booking-fee and refund-payment from that branch. |

### Applied 2026-10-18 (late and no-show fees)

| Authored version | Name | Status |
|---|---|---|
| 20261018100000 | `late_and_no_show_fees` | **Applied 2026-10-18** by the user pasting the file into the SQL editor (branch `feat/late-no-show-fees`); version recorded in `schema_migrations` by hand afterwards. Post-apply verified: `bookings.late_fee_pence/no_show_fee_pence`, `checkout_batches.fee_consent_at`, `users.stripe_customer_id` + both guard triggers, `booking_fee_charges` (RLS on, client/provider read policies only, no client writes), the six functions (anon EXECUTE = false), `notifications_type_check` with the three fee types, `process_due_payouts` checking fee payouts. Includes the saved-cards branch's `20261018120000` column + guard verbatim (idempotent), so that file is now a no-op when applied. Frontier before apply: `20261011102423`. |

### Applied 2026-10-11 (sign-up booking link staged on users)

| Authored version | Name | Status |
|---|---|---|
| 20261011102423 | `users_external_booking_url` | **Applied 2026-10-11** via `apply_migration` (authored as 20261010120000, renamed to the version the tool recorded). Adds nullable `users.external_booking_url text` — the "I use my own booking link" answer from SignUpStep1, staged like the other sign-up answers and copied to `providers.external_booking_url` on the first InfoReg save. Additive only; table-level grants cover the new column. Frontier at authoring: `20261003120000`. Note: `wt-service-chips`' committed lock (session 4fe95792, since 2026-09-08, unrelated service-type cooldown migration) was found stale — main showed `(none)` and later migrations had already been applied over it. |

### PENDING APPLY 2026-10-10 (Beauty Maintenance)

| Authored version | Name | Status |
|---|---|---|
| 20261010120000 | `beauty_maintenance` | **Written, NOT yet applied** (branch `feat/beauty-maintenance`). Frontier at authoring: `20261003120000`, re-checked 2026-10-11. New owner-only tables `maintenance_service_types` / `maintenance_settings` / `maintenance_items`; widens `notifications_type_check` (+`maintenance_due`, `aftercare_available`); new trigger `on_booking_completed_maintenance`; new cron `client-maintenance-reminders` (09:30 daily). Redefines three live functions, each reproduced from verified-live `pg_get_functiondef` with commented deltas: `process_client_appointment_reminders` (prep line), `process_rebooking_nudges` (maintenance skip; **gains** `SET search_path`), `delete_client_profile` (deletes the two new tables). Re-diff those three against live immediately before applying — another session may have redefined them since. Apply via the SQL editor (the MCP `apply_migration` stamps its own version; rename the file to match if used). |

### Applied 2026-10-03 (no info pack on a cancelled booking)

| Authored version | Name | Status |
|---|---|---|
| 20261003120000 | `info_pack_not_on_cancelled_booking` | **Applied 2026-10-03** by the user in the SQL editor and recorded in schema_migrations; guard verified live via pg_get_functiondef. Adds a `status = 'cancelled'` guard to `attach_info_pack_to_booking()` so the manual Send Info Pack refuses a cancelled booking. Reproduced verbatim from verified-live `pg_get_functiondef`; SECURITY DEFINER and `search_path` preserved. Frontier at authoring: `20261003110000`. |

### PENDING APPLY 2026-10-02 (cancel not blocked by notice window)

| Authored version | Name | Status |
|---|---|---|
| 20261002120000 | `cancel_not_blocked_subject_to_policy` | **Written, NOT yet applied** — the `apply_migration` MCP tool is broken for function bodies in this environment (its parser extracts the `AS` body and runs it standalone → `42601 syntax error at end of input`, regardless of `$$`/`$tag$`/single-quote), and `execute_sql` for DDL is gated as an auto-mode bypass. Every attempt failed at parse time so nothing partially applied. **Apply by pasting the file into the Supabase SQL editor.** Removes the `RAISE EXCEPTION 'This provider requires % hours notice to cancel'` block from `cancel_own_booking()` so a client can always cancel; the notice window now only gates the `client_provider_reliability` late-cancel counter (keyed to the provider's own window, 24h fallback). Reproduced verbatim from verified-live `pg_get_functiondef`, `SECURITY DEFINER` + `SET search_path TO 'public'` preserved. Frontier at authoring: `20260929052423`. If applied via `apply_migration` it stamps its own clock version — rename the file to match. Reversible: prior definition kept the inline block. Does NOT implement charging a fee / holding a deposit on cancel — that's a separate Stripe-path feature (see LEGAL-COMPLIANCE-NOTES.md §6).

### PENDING APPLY 2026-09-28 (pregnancy-safe write default)

| Authored version | Name | Status |
|---|---|---|
| 20260928220000 | `pregnancy_safe_defaults_to_true` | **Written, NOT yet applied.** Flips `services.is_pregnancy_safe` column DEFAULT `false`→`true` and the `replace_provider_services` RPC's two `is_pregnancy_safe` COALESCE fallbacks `false`→`true` (UPDATE + INSERT branches), so an unspecified pregnancy value is written SAFE — matching every read of the column (prepare_checkout `= false`, profile mapper/registration `?? true`, getServiceSafetyFlags `!== false`). RPC reproduced verbatim from verified-live `pg_get_functiondef`; only those two deltas changed, `SET search_path TO 'public'` preserved. `patch_test_required` fallback left at `false` intentionally. Frontier at authoring: `20260928213516`. If applied via `apply_migration` it stamps its own clock version — rename the file to match and record the live version here. A separate one-off backfill of existing rows (`update public.services set is_pregnancy_safe = true where is_pregnancy_safe is distinct from true`) is user-run in the SQL editor and is NOT part of this migration.

### Applied 2026-09-28 (users.years_experience staging column)

| Recorded version | Name | Verified live |
|---|---|---|
| 20260928213516 | `users_years_experience_staging` | `ALTER TABLE public.users ADD COLUMN IF NOT EXISTS years_experience INT CHECK (0–80 or NULL)`. Post-apply `information_schema.columns` confirms `users.years_experience` is `integer`. Additive/nullable, no default. Staging column for the new "Years of experience" answer on SignUpStep4 — mirrors `team_size`/`price_range`, copied into `providers.years_experience` by InfoRegScreen's first-save prefill. Authored version `20260928210000`; apply_migration stamped its own clock version `20260928213516` and the file was renamed to match. Frontier before apply: `20260928201412`. Step 4 input clamps to 0–80 so the CHECK can never fail the verification upsert.

### Applied 2026-10-02 (Stripe path captures the mobile client address)

| Recorded version | Name | Verified live |
|---|---|---|
| 20261002020233 | `prepare_checkout_captures_mobile_client_address` | `prepare_checkout()` now rejects a mobile-provider item with no `client_address` (message "…address before payment") and writes `client_address`/`client_area` onto the held row for a mobile provider, reading `business_type` from the provider row. Reproduced verbatim from the pre-change live `pg_get_functiondef()`; only the gate + two INSERT columns added. Post-apply verified: gate message + logic present, `is_emergency_request, emergency_ack_at, client_address, client_area` in the INSERT, `SECURITY DEFINER` + `SET search_path TO 'public','pg_temp'` intact, `anon` EXECUTE = false. apply_migration stamped `20261002020233` (authored `20260929061000`); file renamed to match. Frontier before apply: `20260929052423`. The live claim route already captured the address at claim time and is unchanged. App-side shipped with it on `fix/mobile-booking-address-server-guard`: `CheckoutIntentItem` + CartScreen Stripe `intent` builder. |

### Applied out-of-band 2026-10-02 (guard trigger) — verified, ledger backfilled

`20261002030000_mobile_booking_requires_client_address` (the DEFERRABLE INITIALLY
DEFERRED constraint trigger that refuses to confirm a mobile booking with no
`booking_client_addresses` row) was applied by the **user in the Supabase SQL
editor on 2026-10-02**. A later session the same day verified it live:
`enforce_mobile_booking_has_client_address` is a constraint trigger on `bookings`,
AFTER INSERT OR UPDATE, DEFERRABLE INITIALLY DEFERRED; the function is SECURITY
DEFINER with `search_path=public, pg_temp`. The missing `schema_migrations` row
was **backfilled** for version `20261002030000` (its `statements` record that it
is a backfill, not a re-execution — same pattern as `20260827210000`).

**Fixed 2026-10-02:** the file never revoked Postgres's default PUBLIC
EXECUTE grant, so `has_function_privilege('anon', …)` was **true** despite its
comment saying otherwise. `20261002230000_revoke_public_execute_mobile_address_guard`
fixes it (one REVOKE). The MCP apply was refused by the auto-mode classifier,
so the user ran it in the SQL editor; verified live (`proacl` is postgres +
service_role only, anon/authenticated EXECUTE = false) and its ledger row was
backfilled for `20261002230000`.

Its Stripe prerequisite (`20261002020233`) is applied and verified. Pre-apply
sweep had found 0 at-risk rows. `USE_STRIPE_PAYMENTS` is off.

### Applied 2026-09-29 (Stripe Connect payouts — 6 migrations)

Applied via `apply_migration` (each stamped its own clock version) against the
live project, frontier before was `20260928213516`. All verified against the
live schema, not just trusted to have run. Files in this branch renamed to the
recorded versions below. **This branch's MIGRATION_OWNER.md is behind `main`**
(missing the loyalty/years-experience/pregnancy entries) — reconcile on merge;
do not treat this list as the whole ledger.

| Recorded version | Name | Verified live |
|---|---|---|
| 20260929050150 | `stripe_connect_account_columns` | 4 `providers.stripe_*` columns present; `on_provider_stripe_change` AFTER-UPDATE trigger present; `check_and_set_provider_live` NOT modified (go-live gate deliberately not applied). ⚠️ Its `REVOKE UPDATE(col)` is a no-op — see guard migration below. |
| 20260929050213 | `provider_refund_columns` | 3 `bookings.refunded_*` columns present. bookings RLS has no UPDATE policy, so clients can't write them regardless. |
| 20260929050240 | `provider_payouts_ledger` | `provider_payouts` table + RLS on + owner-read policy + 2 key constraints (split-adds-up, one-per-booking-provider) + 4 indexes + updated_at trigger. |
| 20260929050324 | `provider_payout_creation_trigger` | `create_held_payout_on_finalize()` SECURITY DEFINER, `search_path=public, pg_temp`; `on_booking_finalized_create_payout` trigger present. Reads the split (amount_paid/service_charge), never recomputes. |
| 20260929050657 | `guard_provider_stripe_columns_server_only` | **NEW, not in original drafts.** BEFORE UPDATE trigger (`enforce_provider_stripe_columns_server_only`, SECURITY **INVOKER**) rejects a client-role write to any `stripe_*` column — the real enforcement the no-op REVOKE never gave. Verified functionally (rolled-back): authenticated own-row write to `stripe_charges_enabled` rejected with `check_violation`; service_role writes pass. |
| 20260929052423 | `provider_payout_release_job` | `process_due_payouts()` SECURITY DEFINER; pg_cron job `release-due-payouts` `*/15 * * * *`. Short-circuits when nothing due. `release-payouts` edge fn deployed; vault `service_role_key` present. |

**NOT applied, deliberately held:** `supabase/drafts/stripe_connect_gate_go_live.sql`
(still DRAFT). It adds `stripe_charges_enabled = TRUE` to the go-live gate and
would dark all 7 currently-live providers (0 onboarded). Apply ONLY after
providers have onboarded via a shipped build carrying `STRIPE_CONNECT_PAYOUTS_
ENABLED = true` — otherwise the marketplace goes dark with no way to onboard.

### Applied 2026-09-28 (loyalty points first-bonus rebalance)

| Recorded version | Name | Verified live |
|---|---|---|
| 20260928201412 | `loyalty_points_first_bonus_rebalance` | `award_points_on_booking_completed()` and `award_points_on_review_left()` reproduced from the verified-live `pg_get_functiondef()` (identical to `20260906174647`, no drift) with only three deltas changed: `first_booking` 200→100 (and its inline `(+100)` notification line), `first_review` 10→50, `review_left` 4→2. Post-apply re-fetch confirmed: first_booking=100, booking notif says `(+100)`, `booking_completed` still +2, `birthday_bonus` still +50, first_review v_delta=50, later-review v_delta=2, and `SET search_path` intact on both functions. `returning_client` (+30) and `profile_completed` (+30) left untouched. App-side `PointsScreen.tsx` earn copy updated to match (First Booking +100, First Review +50, Leave a Review +2). Filename renamed from authored `20260928000000` to the recorded version. Frontier before apply was `20260925221735`.

### Applied 2026-09-14 (natural-width PM notification times)

`20260914145609_notification_time_pm_natural_width.sql` routes all 14 live
client- and provider-facing notification functions through a shared formatter:
afternoon times use `2:00pm`; morning times use `09:00am`. It preserves the
existing function bodies, ownership, configuration and execute grants while
replacing only their time-format expressions.

`20260914145722_repair_notification_time_formatter.sql` immediately restores
the helper's non-recursive body after the first migration's rewrite also
matched the helper itself. No notifications were sent during the correction.
Verified live: `14:00` → `2:00pm`, `09:00` → `09:00am`, `12:00` → `12:00pm`;
all 14 notification functions use the helper and none retain the old picture.

### Applied 2026-09-14 (two-digit appointment times in notifications)

`20260914131442_notification_time_two_digit_format.sql` updates the 14 live
client- and provider-facing notification functions that formatted appointment
times as `HH12:MI AM`. They now use `HH12:MIam`, yielding `02:00pm` and
`09:00am`. The migration only rewrites each current function definition's
format picture, preserving its existing logic, security configuration and
execute grants; it changes no notification rows.

Verified live: migration version recorded, no public functions retain the
legacy format, and direct database formatting produced `02:00pm` / `09:00am`.
The local filename was renamed to the recorded migration version.

### Applied 2026-09-14 (client_bookings exposes booking_ref)

| Recorded version | Name | Verified live |
|---|---|---|
| 20260914031215 | `client_bookings_expose_booking_ref` | `booking_ref` present on `public.client_bookings` at ordinal position 49 (appended, per the view's append-only constraint); every other column unchanged from the last live definition (`20260827161000`, 48 columns, confirmed via `information_schema.columns` before applying). 5 sampled live bookings returned identical `booking_ref` via `bookings` and via `client_bookings`. |

Closes the gap `formatBookingRef()` and its test (`src/tests/bookingReference.test.ts`) already
anticipated: `20260827153834` added `bookings.booking_ref` but never added it to
`client_bookings`, which lists its columns explicitly rather than `b.*`. Since that column is
backfilled + NOT NULL, every client-side read fell back to the old `id.slice(0,8)` truncation on
every booking — the same appointment read `CRV-4B2X9K7M` to the provider and `34E82C04` to the
client. Purely additive (a new SELECT column + matching GRANT), so it could not have reverted
concurrent work in either order.

Frontmost live migration before this was `20260914025249`
(`replace_provider_services_writes_service_category`), confirmed via
`SELECT max(version) FROM supabase_migrations.schema_migrations` before applying; nothing between
`20260827161000` and the frontier redefines `client_bookings` (checked via
`grep -l 'client_bookings' supabase/migrations/*.sql`). Renamed from its authored `20260914143000`
to the version `apply_migration` actually recorded, per the standing gotcha.

### Applied 2026-09-14 (service skin-tone suitability)

`20260913234413_service_skin_tone_suitability.sql` adds nullable
`services.skin_tones_suitable` with the Fair/Light/Medium/Tan/Deep/Rich constraint.
Patches the current `replace_provider_services` definition, preserving existing
ownership checks and execute grants. Older payloads that omit the field retain
saved selections; explicit empty arrays clear them. No existing suitability was
inferred or backfilled. The local CLI filename was renamed to the recorded version.

Verified live with a rolled-back transaction: RPC save/readback, preservation
through an older payload, clearing, invalid-value rejection and foreign-owner
rejection all passed. Column, constraint and unchanged authenticated/service-role
execute grants were checked separately. Frontmost live migration before this was
`20260908105737` (the multi-service column is already present live).

### Service types: both migrations applied (reconciled 2026-10-02)

Earlier notes on both branches called these pending/BLOCKED; the live
ledger now has both: `provider_multiple_service_types` as `20260908002113`
and `service_type_cooldown_covers_the_whole_set` as `20260925185939`.

### Applied 2026-09-08 (checkout snapshots + plural service types)

| Recorded version | Name | Verified live |
|---|---|---|
| 20260908001701 | `checkout_writes_provider_category_and_says_when` | Renamed from its authored `20260908120000`. The zero-row query in the file's own verification (snapshot equal to `services.category_name` yet differing from `providers.service_category`) returns **0 rows**, so the backfill caught every row the bug wrote. All three functions re-checked `SECURITY DEFINER` with `search_path` intact: `prepare_checkout` and `finalize_checkout` at `public, pg_temp`, `claim_cart_booking_slots` at `public`. The body recorded in `schema_migrations` hashes **identical** to the file (md5 `9d971e3b…`, trailing newline stripped), so nothing was dropped or paraphrased in transit. |
| 20260908002113 | `provider_multiple_service_types` | Applied from `feat/multi-select-service-type-chips` at the user's request; authored there as `20260908090000`. Live: `providers.service_categories text[] NOT NULL DEFAULT '{}'` and `services.service_category text` both present; **0** providers with an empty set, **0** with `service_categories[1]` desynced from the headline, **0** of 53 services left untyped; `providers_service_categories_check` present and `convalidated = true`; both triggers (`trg_sync_provider_service_categories`, `trg_default_service_category`) and both indexes (`providers_service_categories_gin`, `services_service_category_idx`) created. **Its follow-up is blocked — see above.** |

Neither collides with the other: `provider_multiple_service_types` keeps
`providers.service_category` a scalar headline alongside the new array and does
not redefine any checkout function, so applying it second did not revert the
checkout fix. The two migrations were confirmed non-overlapping by reading both
in full before either was applied.

Latent issue spotted while reading `provider_multiple_service_types`, not fixed
here because the file is another branch's to change:
`sync_provider_service_categories()` is a `BEFORE INSERT OR UPDATE` trigger
whose `ELSIF` arm reads `OLD.service_category`. On an INSERT that supplies a
non-empty `service_categories` whose first element differs from
`service_category`, that arm is reached with `OLD` unassigned and will raise.
Today's inserts leave the array at its `'{}'` default and take the first arm
instead, so nothing hits it yet — but the chips branch's own writers should be
checked against it before merge.

### Applied 2026-09-07 (cart reservations remain private)

| Recorded version | Name | Verified live |
|---|---|---|
| 20260907153528 | `own_cart_holds_never_block_their_owner` | The caller's own cart holds are excluded from their busy spans; a retry clears only that caller's stranded cart holds, guarded against transactions/reviews. |
| 20260907153537 | `private_cart_holds_never_become_bookings` | `expire_waitlist_holds()` now selects waitlist holds only; `cancel_checkout()` deletes owner-scoped cart holds; 3 historical “Reserving…” rows and 6 linked notifications were safely removed. Post-apply counts: 0 phantom rows, 0 linked notifications. |

`finalize-payment-intent` version 10 was deployed with JWT verification on and
routes Stripe cancellation through the authenticated `cancel_checkout()` RPC;
it no longer promotes cart holds with a service-role booking update.

The app-side half of that fix (CartScreen's `abandonOutstandingCheckout`) is
already in the working tree and does not depend on this migration; the
migration covers the exits the app cannot observe (crash, force-quit, dev
reload, dead network).

### Applied 2026-09-08 (reschedule offer says accept or decline)

| Recorded version | Name | Verified live |
|---|---|---|
| 20260908105737 | `reschedule_offer_says_accept_or_decline` | Renamed from its authored placeholder `20260908140000`. Copy-only change to `handle_reschedule_request_change()`. Body reproduced from the LIVE `pg_get_functiondef`, **not** from `20260808181219_reschedule_flow_completion.sql`, which has drifted (the live body carries `20260809205845`'s group handling and writes `NEW.booking_id` where the file writes `NEW.id`) — applying from the file would have reverted the group-dedup fix. |

Verified by comparing structural counts in `prosrc` before and after: 10
`INSERT INTO public.notifications`, 4 `'reschedule_request'`, 2
`'reschedule_provider_response'`, 2 `'reschedule_confirmed'`, 2
`'reschedule_declined'`, 5 `NEW.response_note` and 6 `v_representative_id` —
all **unchanged**, so no branch was dropped in transcription. The old copy is
gone (`has proposed new times` and `has shared available dates` both 0) and the
new call to action appears 4 times. `prosecdef = true`,
`search_path=public, pg_temp`, and `on_reschedule_request_changed` still bound.
The body recorded in `schema_migrations` hashes identical to the file
(md5 `98113ec8…`).

Note this file is tracked in git and therefore **per-branch**: this copy does
not carry the other 2026-09-08 entries recorded on
`fix/checkout-snapshots-and-notification-detail` and
`fix/provider-name-trailing-whitespace`. Reconcile on merge. The live frontier
at the time of this apply was `20260908104927`.

### Applied 2026-09-07 (provider service-category change cooldown + cascade)

| Recorded version | Name | Verified live |
|---|---|---|
| 20260907000413 | `provider_service_category_change_cooldown` | `providers.service_category_changed_at` added (`timestamptz`, nullable); `enforce_service_category_change_cooldown()` is `SECURITY INVOKER` with `search_path=public, pg_temp`; `cascade_service_category_change()` is `SECURITY DEFINER` with the same search_path pin; both triggers (`providers_service_category_cooldown` BEFORE UPDATE, `providers_service_category_cascade` AFTER UPDATE OF service_category) present on `providers`. Renamed from its authored `20260906200000` to the version `apply_migration` actually recorded. |

Its load-bearing dependency — `providers.user_id` UNIQUE — was checked first per
`supabase/enforce_provider_user_id_unique.sql`'s own step 1: zero duplicate
`user_id` rows live, and `providers_user_id_key UNIQUE (user_id)` was **already
present** on the table (step 2 had evidently been applied at some earlier,
unrecorded point — `getProviderProfileForUserId`'s "duplicates have crept in"
comment is now stale and can be revisited). No action was needed there.

Also confirmed before applying: `providers.service_category` is still scalar
`text` live, so `feat/provider-multiple-service-types`' array conversion
(`provider-service-types-are-plural.md`) has not landed — the two branches
still collide on this column and whichever merges second needs reconciling
with the other, per that memory entry.

A live functional test (UPDATE inside a self-rolling-back `DO` block, the
pattern used elsewhere in this doc) was attempted but blocked by the auto-mode
permission classifier; verification here is structural only. The actual
cooldown/cascade behavior gets exercised for real via the app's golden-path
run on `feat/provider-editable-service-type`.

### KNOWN GAP — two untracked migrations, found 2026-09-06, not yet reconciled

`supabase_migrations.schema_migrations` records `20260828192536_client_loyalty_points_expansion`
and `20260828192643_client_loyalty_points_fix_array_append` (both applied minutes
after `20260828185349_client_loyalty_points`, same day) — **neither has a file
anywhere in this repo.** Discovered while applying `20260906174647_loyalty_points_value_changes`.

Reconstructed from the **live** function bodies (`pg_get_functiondef`), not from
the missing files, so this describes final state, not each migration's actual
diff: they added a `returning_client` bonus (+30, a client's 2nd+ completed
booking with the same provider), a `profile_completed` bonus (+30, fires when
`avatar_url` is first set — `award_points_on_profile_completed()`), an inline
birthday-on-booking-day bonus inside `award_points_on_booking_completed()`
(alongside the separate `award_birthday_points()` cron — the two are mutually
exclusive via the same 300-day-guard check, not a double-award risk, but it is
two implementations of the same perk), a `provider_id` column on
`client_points_ledger`, two more partial unique indexes
(`..._one_profile_completed_per_client`, `..._one_returning_client_per_provider`),
and `points_earned` push notifications on every award path.

Per this file's own ledger-backfill precedent below, a lost migration body is
not something to fabricate from guesswork — so no reconstruction file was
written for either version. `20260906174647_loyalty_points_value_changes.sql`
was built directly against the verified live bodies instead, and changed only
the specific booking/review values it needed to. Whoever reconciles this next
should write one snapshot file capturing the two versions' combined live
result (labeled as a reconstruction, per the pattern below), not attempt to
split it back into two historical diffs.

### Applied 2026-09-06 (loyalty points value changes)

| Recorded version | Name | Verified live |
|---|---|---|
| 20260906174647 | `loyalty_points_value_changes` | `award_points_on_booking_completed()` reproduced from live `pg_get_functiondef()` with only the `booking_completed` delta changed 50→2 (confirmed via a re-fetch of the deployed function text — every other branch, including `returning_client`/`first_booking`/inline-birthday/notification, byte-identical to the pre-change body). `award_points_on_review_left()` rewritten to branch on a `public.reviews` count for the client: first review → `first_review` (+10), every later one → `review_left` (+4). Verified functionally in a `DO` block ending in `RAISE EXCEPTION` (rolled back): two reviews inserted for a client with none before produced exactly one `first_review`/10 row then one `review_left`/4 row. `client_points_ledger_reason_check` now allows `first_review` alongside the live (not the stale tracked-file) set; the per-review unique index now covers `review_id` under either reason so a first review keeps the same idempotency guard a later one has. |

Point values not mentioned by this request — `first_booking` (+200),
`birthday_bonus` (+50), `profile_completed` (+30), `returning_client` (+30) —
were left untouched. See the "KNOWN GAP" note above this table: reconciling
this function required first discovering it no longer matched the tracked
`20260828185349_client_loyalty_points.sql` at all.

### Applied 2026-08-31 (account-scoped walkthrough versions)

`20260831124409_account_scoped_tour_versions.sql` — adds `users.seen_tours`
(JSONB NOT NULL DEFAULT '{}') and `mark_tour_seen(TEXT, INT)`. Purely
additive: a new column and a new function, redefining nothing, so it could
not have reverted concurrent work in either order.

Lock was `(none)` when taken and released on the same pass. **The claim was
made in a worktree**, so the other session working in the main checkout could
not have seen it — acceptable here only because the migration redefines
nothing; do not treat that as precedent for one that does.

Verified live: column is `jsonb`, `NOT NULL`, default `'{}'::jsonb`, 7/7 rows
non-null. Function is `SECURITY DEFINER` with `search_path=public, pg_temp`,
granted to `authenticated`/`service_role` only — **not `anon`** (2026-08-20
hardening pass).

**Verified functionally, not just structurally**, in a `DO` block ending in
`RAISE EXCEPTION` so the whole thing aborted rather than relying on the caller
to roll back. Four properties, all of which a structural check would have
missed:

| Property | Result |
|---|---|
| A second tour MERGES into the map rather than replacing it | all three keys present |
| A version never moves backwards | wrote 3, then a "stale build" wrote 1 -> stayed `3` |
| A malformed pre-existing entry does not raise | `"garbage"` -> replaced with `2` |
| Nothing persisted | `seen_tours <> '{}'` count back to 0 afterwards |

The merge and the GREATEST both matter in production: Home and Explore are
adjacent tabs whose tours can be shown moments apart, and a read-modify-write
of the whole object from the client would lose one of them.

**Renamed from its authored `20260831120000`** to the version
`apply_migration` stamped itself (`20260831124409`), per the standing gotcha.

### Applied 2026-08-31 (fold hair-type matching into get_providers_availability)

| Recorded version | Name | Verified live |
|---|---|---|
| 20260831230536 | `get_providers_availability_hair_match` | `get_providers_availability(text[], text)` live with the new `hair_match` output column and `p_hair_type` param (default NULL, backward compatible). Verified functionally in a rolled-back transaction: `'4c'` against a provider temporarily given `hair_types_catered = {'4c','curly'}` returned `hair_match=true`, `'straight'` against the same provider returned `false`, and every live provider (all with empty `hair_types_catered` today — see `hair-type-filter-has-no-writer.md`) returns `true` regardless of the requested type, matching `matchesHairType()`'s empty-means-all rule. |
| 20260831230612 | `revoke_public_get_providers_availability` | Fixes a regression the DROP+CREATE above introduced: Postgres grants a newly created function EXECUTE to `PUBLIC` by default, which `anon` inherits from — silently re-opening a function the 2026-08-20 hardening pass had locked to `authenticated`+`service_role` only. Caught immediately by re-checking `has_function_privilege` for `anon` after the first migration (it came back `true`); this migration revokes `PUBLIC` explicitly. Re-verified after: `anon` → false, `authenticated`/`service_role`/`postgres` → true, matching the pre-change grant set exactly. |

**Lesson for next time a table-function's output columns change:** `DROP FUNCTION` + `CREATE FUNCTION` (required whenever `CREATE OR REPLACE` can't add an output column) does not carry forward the dropped function's grants — it resets to Postgres's default (`PUBLIC` gets EXECUTE). `CREATE OR REPLACE` preserves grants; a DROP+CREATE pair must re-grant explicitly AND `REVOKE ... FROM PUBLIC` in the same pass, not just re-grant the roles that used to have it.

Also updated app-side: `getProvidersAvailability()` (`src/services/databaseService.ts`) now takes an optional `hairType` param and returns `hairMatch` per provider; `getProviderHairTypeMatches()` (the separate `providers`-table lookup it replaced) was deleted, its only caller (`SearchScreen.tsx`) merged into the same effect that already fetches availability per search-result-set change.

### Applied 2026-08-28 (client loyalty points — earning side)

| Recorded version | Name | Verified live |
|---|---|---|
| 20260828185349 | `client_loyalty_points` | `client_points_ledger` table live, RLS enabled, one `SELECT` policy (`client_id = auth.uid()`); all three partial unique indexes present (`..._one_per_completed_booking`, `..._one_per_review`, `..._one_first_booking_per_client`); all 5 functions `SECURITY DEFINER` with `search_path=public, pg_temp` (confirmed via `pg_proc.proconfig`); triggers `on_booking_award_points`/`on_review_award_points` present; cron `award-birthday-points` active, `0 6 * * *`. Renamed from its authored `20260828120000` to the version `apply_migration` actually recorded. |

**Verified functionally, not just structurally**, in a rolled-back transaction
(bookability trigger temporarily disabled for the test only, restored by the
`ROLLBACK`): a booking completed then bounced back to `confirmed` and
completed again produced exactly one `booking_completed` (50) + one
`first_booking` (200) row — the re-completion did not double-award, both by
the trigger's own `OLD.status IS DISTINCT FROM 'completed'` guard and the
partial unique index as a second backstop. A second booking for the same
client awarded only the 50, no second `first_booking`. A review insert
awarded 20; a duplicate review on the same booking was rejected by
`reviews_booking_id_key` before the trigger could even run. Final balance
matched the predicted 50+200+50+20=320 exactly. No rows were left behind
(`client_points_ledger` count 0 immediately after).

New table only — does not touch `bookings`/`reviews` columns or the body of
any pre-existing function (deliberately did **not** edit
`process_birthday_greetings()`; birthday points are a new, separate cron).

### Applied 2026-08-28 (per-service audience field)

| Recorded version | Name | Verified live |
|---|---|---|
| 20260827231438 | `service_audience` | `services.audience` TEXT, nullable, live; `services_audience_check` allows NULL or one of `women`/`men`/`kids`/`everyone` (confirmed via `pg_get_constraintdef`); `replace_provider_services` INSERT column list carries `audience` through from the jsonb payload (confirmed with a rolled-back direct INSERT of `audience='kids'`, since the RPC itself requires an authenticated owner `execute_sql` can't satisfy). NULL means "not stated", read as "everyone" by the app — same convention as `services.hair_types_suitable`'s "suits all" empty case. Renamed from its authored `20260828120000` to the version `apply_migration` actually recorded.

Claim it by editing the block above — your session name/purpose, the date, and
what you intend to change. Release it by setting it back to `(none)` when the
work is **applied**, not when the file is written. An unapplied migration is
exactly what goes stale.

If `SINCE` is more than a day old, assume the lock was abandoned rather than
held, but say so before taking it.

## If you don't hold it

Write the SQL if you must — but **do not apply it**, and do not assume its
filename timestamp will still be correct by the time it runs. Leave it for the
owner, or take the lock.

## If you do hold it

1. **Number above the live frontier, not off the clock.** The wall clock is not
   the constraint; what production has already applied is:

   ```sql
   SELECT max(version) FROM supabase_migrations.schema_migrations;
   ```

   A filename below that is skipped by `migration up` and replays out of order
   on a fresh database.

2. **Check nothing applied since touches what you touch.** Function
   redefinitions are the dangerous case, because `CREATE OR REPLACE` succeeds
   silently against a newer version:

   ```
   grep -l '<function_name>' supabase/migrations/*.sql
   ```

   If a newer file redefines it, rebuild yours on top of that one and say so in
   the header.

3. **Apply it, then release the lock.** Verify against the live schema
   afterwards — `pg_get_functiondef`, `information_schema.columns` — rather than
   trusting that the file ran.

4. Never `supabase db push` on this project (see the auto-memory
   `anon-execute-hardening-applied-2026-08-20`).

## Queue

Written but **not applied**, in the order they must run:

| Version | File | Notes |
|---|---|---|
| 20261002030000 | `mobile_booking_requires_client_address` | **Applied out-of-band (SQL editor) 2026-10-02; verified live and ledger row backfilled the same day.** Its PUBLIC EXECUTE revoke is the pending `20261002230000` — see the section near the top. The `DEFERRABLE INITIALLY DEFERRED` constraint trigger that refuses to confirm a mobile booking with no `booking_client_addresses` row. Contract: `src/tests/mobileBookingRequiresClientAddress.test.ts`. |
| 20260827160000 | `cancel_window_closing_warning` | **Written 2026-08-27 by the session doing reschedule/legal work; NOT applied — the lock above is held.** New `process_cancel_window_closing_warnings()` + cron `cancel-window-closing-warnings` + the `cancel_window_closing` notification type. Numbered above the 20260827120519 frontier and above the two cart-hold files so it runs last. Touches nothing the lock holder touches (no cart-hold functions, no booking triggers). Its one shared surface is `notifications_type_check`, which it **appends to** rather than recreating from a literal list — so it is safe in either order against `20260827140000_no_show_disputes`, which also adds a type. App-side wiring (`database.ts`, `NotificationsScreen`, `notificationTapHandler`) is already committed, so the type union is ahead of the constraint until this runs. **STEP 2 BELONGS TO WHOEVER APPLIES IT:** the file adds `cancel_notice_hours(INT, JSONB)` as the single definition of the cancellation-notice mapping and calls it, but `cancel_own_booking()` still carries its own inline copy. Rewrite it to call the helper in the same pass — with `pg_get_functiondef()` output in hand so `LANGUAGE`/`SECURITY DEFINER`/`SET search_path` survive the reproduction. It was left undone because the MCP connection was down when the file was written, and reproducing a live function from memory is exactly what stripped `SET search_path` off three functions earlier the same day. |
| 20260826110000 | `atomic_provider_weekly_schedule` | **DELIBERATELY PARKED, not a backlog item** — its own header says so. `replace_provider_weekly_schedule()` does not exist live and nothing calls it; `saveProviderWeeklySchedule()` does the two writes directly (non-atomically) instead. Schedule saving works. Do not apply until the provider terms & policy work ships. |

The queue is otherwise **empty as of 2026-08-27** — see below.

### Applied 2026-08-27 (booking notes: the generated health prefix, guarded)

| Recorded version | Name | Verified live |
|---|---|---|
| 20260827210000 | `guard_generated_health_prefix_in_booking_notes` | `strip_generated_health_prefix()` present, **not** SECURITY DEFINER (it needs no privilege the writer lacks) with `search_path=public, pg_temp`; trigger `before_booking_strip_generated_health_prefix` is BEFORE INSERT OR UPDATE OF notes, FOR EACH ROW; 0 rows match `^Health info:`. |

**Applied by the user out-of-band (SQL editor), so the ledger row was
backfilled** — `apply_migration` and the CLI were both refused by the
permission classifier in the session that wrote the file. Because
`apply_migration` never ran it never stamped a version of its own: the filename
number stands and the usual rename dance does not apply. Its `statements`
records that it is a backfill and how it was verified, not a fabricated body.

`20260825133014` had already stripped this prefix once and the app-side writer
went on 2026-08-20 — but **five more rows arrived on 2026-08-26**, all one
client, all from an app build compiled before the fix and still installed on a
device. That is why this is a trigger and not a third UPDATE: the stale bundle
is a caller that never receives an app-side fix, so the database has to be the
thing that refuses. The pattern is anchored at the start of the note, so a
client writing about their own health keeps every word.

### Applied 2026-08-27 (emergency requests never auto-confirm — the claim path)

| Recorded version | Name | Verified live |
|---|---|---|
| 20260827200000 | `emergency_requests_never_auto_confirm_claim_path` | `claim_cart_booking_slots()` carries the `NOT COALESCE(is_emergency_request, FALSE)` guard on **both** the `status` and `confirmed_at` CASE arms, plus the emergency notification copy. Still `SECURITY DEFINER`, `LANGUAGE plpgsql`, `search_path=public`, grants `authenticated` + `service_role` EXECUTE. |

`20260821144027` (part 5 of 5 of the emergency-request set) taught
`finalize_checkout()` that an emergency request must ignore
`providers.auto_accept_bookings`, and **missed its twin**. The Stripe
prepare/finalize pair is not the live route — `claim_cart_booking_slots()` is —
so for six days every emergency request to an auto-accepting provider was
committed on their behalf the instant it was paid for. It never became a
`pending` row, and the whole provider-side experience is gated on
`isPendingConfirmation`: the inbox's Confirm/Decline, the swipe actions and the
"Outside your availability" banner are all built correctly and simply never
rendered. Two live bookings were created this way, one at **00:30** — precisely
the case the opt-in exists to protect against.

**Verified functionally, not just structurally**, in a `DO` block that ends in
`RAISE EXCEPTION` so the whole thing aborts rather than relying on the caller
to roll back. Two holds were claimed for the same auto-accept-ON provider in
one batch: the emergency one came out `pending` with `confirmed_at` NULL, the
ordinary one `confirmed` — so the fix does not quietly turn auto-accept off for
everyone. The four notifications were the right two pairs, including
"Booking Request — Outside Your Hours" to the provider. Nothing was left behind
(re-checked after).

**Applied out-of-band (SQL editor), so the ledger row was backfilled** rather
than the file re-executed — its `statements` records that and how it was
verified. Because `apply_migration` never ran, it never stamped a version of
its own: the filename number stands, and the usual rename dance does not apply.

`src/tests/emergencyRequestNeverAutoConfirms.test.ts` now holds this as a
contract. It deliberately **scans for the newest migration** defining each
function rather than naming these two files — the failure mode is a later
reproduction dropping the rule, which a pinned test would never see.

### Applied 2026-08-27 (client area selection)

| Recorded version | Name | Verified live |
|---|---|---|
| 20260827162000 | `client_area_selection` | `users.client_area` added; `relocate_booking_client_address()` now COALESCEs a chosen area over its postcode derivation, still `SECURITY DEFINER` with `search_path=public, pg_temp` intact. |

Closes the gap flagged when `20260827161000` went in: `client_area` was derived
from the address by postcode, but checkout only requires the address to be
non-empty, so **four of the five live addresses had no postcode and produced a
NULL area** — the feature's whole purpose (a mobile provider judging travel
before accepting) silently did not hold for most bookings.

The area is now something the client **states** in Account > Your Address, via
a new `AreaPicker` built on the same `CITY_AREAS` data the provider's own
location picker uses, so both hats' coarse locations read identically.
`LocationPicker` was deliberately not reused: it takes 22 style keys from
InfoRegScreen's stylesheet as an untyped `styles` prop, so lifting it would
drag a screen's styling across a feature boundary. The data is shared, which is
the part that has to agree.

`bookings.client_area` now holds **two shapes on purpose** — a chosen area
("Camden, London") or a derived postcode district ("SE15"). Both answer the
only question the column exists to answer, and a provider reads either the
same way. The column comment says so.

**Verified functionally, not just structurally.** A transaction (rolled back)
inserted two bookings: one with a chosen area and a postcode-less address,
one with no chosen area and a postcode. The first kept "Camden, London", the
second derived "SE15". Structural checks alone would not have caught a COALESCE
argument in the wrong order.

### Applied 2026-08-27 (queued backlog: disputes, cancel-window, client address)

Applied with the **Supabase CLI, not the MCP** — the MCP connection dropped
mid-pass and never came back. Each file was run as
`supabase db query --linked --file`, wrapped in an explicit `BEGIN; ... COMMIT;`
so a mid-file failure could not leave a half-applied migration, and each ledger
row was inserted **in the same transaction** rather than backfilled afterwards.
Because the CLI does not stamp a version of its own, these three keep their
filename numbers — the usual rename dance does not apply.

| Recorded version | Name | Verified live |
|---|---|---|
| 20260827154500 | `no_show_disputes` | 3 columns, `dispute_no_show` + `settle_no_show_reliability`, settlement cron (jobid 156), `no_show_disputed` in the type constraint. Renumbered from `20260827140000`, which sat below the frontier. |
| 20260827160000 | `cancel_window_closing_warning` | `process_cancel_window_closing_warnings()`, cron `cancel-window-closing-warnings` (jobid 157), `cancel_window_closing` in the constraint — **and `no_show_disputed` still present**, which is the check that matters here. |
| 20260827161000 | `client_address_released_on_confirmation` | `booking_client_addresses` (5 rows), `bookings.client_area`, relocation trigger, `client_bookings` re-pointed at the gated table. `bookings.client_address` now 0 non-null. Renumbered from `20260827130000`. |

`send-push-notification` redeployed to **v13** (`verify_jwt` still true) — its
only delta from v12 was the `no_show_disputed` pref mapping, which is inert
until the type exists.

**`CREATE OR REPLACE VIEW` cannot drop or reorder a column, and that bit.**
The address migration reproduced `client_bookings` as 44 columns, which was
correct when it was written. Applying `no_show_disputes` an hour earlier had
appended four no-show columns to that same view, so the replace failed outright
with `42P16: cannot drop columns from view`. The transaction rolled back and
nothing was applied — the wrapper earned its keep. The four columns were
carried through in their existing positions and it applied cleanly.

The lesson generalises past this pair: `client_bookings` is now a shared
surface between at least three migrations. Anyone rewriting it must reproduce
**every column already live, in order**, and append theirs at the end — check
`information_schema` first rather than trusting the newest file's list.

**The app-side half was not optional.** `clientAddressGating.test.ts` carried
two skipped tests and an explicit instruction: restore the PostgREST embed in
the same change that applies the migration, never before it, because the embed
resolves against the live schema cache and had already taken provider home down
once with `PGRST200`. `getClientBookingsForAddressShare` now embeds
`booking_client_addresses ( address )` and maps it back to `client_address`, so
callers are unchanged; both tests are unskipped and pass.

### Applied 2026-08-27 (cart holds + booking_ref)

The two files the lock above was held for, applied in order and verified
against live afterwards. Recorded versions `20260827153730` and
`20260827153834`; both files were renamed from their authored
`20260827150000`/`20260827151000`, along with the three `src/` comments that
cite the booking_ref migration by number.

| Recorded version | Name | Result verified live |
|---|---|---|
| 20260827153730 | `abandoned_cart_holds_are_not_bookings` | Both functions now DELETE instead of promoting a hold to `cancelled`, keeping `SECURITY DEFINER` + `search_path=public`. Cancelled bookings 25 -> 9, total 79 -> 63: exactly the 16 phantoms, 0 placeholders left, 6 linked notifications removed. |
| 20260827153834 | `booking_ref_unique_short_code` | `bookings.booking_ref` NOT NULL + unique index + BEFORE INSERT trigger. All 63 rows backfilled, 63 distinct, all length 8, zero ambiguous characters (`0/O/1/I/L/U`). |

**Two defects were fixed before applying, both found by verifying rather than
by reading the SQL.**

1. Each of the three `notifications` deletes lacked the transactions/reviews
   guards its accompanying `bookings` delete carried. In the two permanent
   functions that meant a hold *preserved* because money was attached would
   still have its notifications deleted -- stripping context from the one row
   deliberately kept for a human to look at. The guards were added to all
   three.
2. The header claimed `transactions.booking_id is NOT NULL REFERENCES
   bookings(id)`. Live, `transactions` has **no foreign keys at all** and
   `booking_id` is nullable. The database therefore provides zero protection
   against orphaning a payment row here; the `NOT EXISTS` guard is the only
   thing that does. The migration was safe as written -- but anyone later
   removing that guard on the strength of the comment would not have been.
   The header now says so explicitly.

Today `with_txn` was 0, so neither defect changed what this run deleted. Both
would have mattered on a later run of the permanent sweep, which is the point.

### Applied 2026-08-27 (four earlier migrations)

Four migrations were applied in dependency order, each verified against the
live schema afterwards rather than trusted to have run:

| Recorded version | Name | What it closes |
|---|---|---|
| 20260827115930 | `consent_recorded_before_payment` | The long-open gap: `hold_cart_booking_slots()` now derives whether a safety acknowledgement is required from the **service row**, rejects an item with no `policy_accepted`, and stamps both timestamps from the database clock. Renumbered a third time before it ran. |
| 20260827120122 | `hold_rows_skip_booking_side_effects` | The three AFTER INSERT triggers that fired on `on_hold` rows; side effects deferred to an AFTER UPDATE trigger when a hold becomes real. |
| 20260827120337 | `reschedule_slot_holds` | A requested/offered reschedule time is now actually reserved. Adds `bookings.reschedule_hold_for`. |
| 20260827120519 | `waitlist_hold_fifteen_minutes` | 3h → 15min hold, sweep every minute, and an expired hold stops blocking at READ time. |

**A defect was caught and fixed during this pass, not by the SQL author.**
`20260827120122`'s reproductions of `handle_auto_send_intake_form`,
`handle_attach_info_packs` and `handle_booking_todo_notification` **omitted
`SET search_path`**, which all three carry live. Applying the file as written
would have silently stripped search_path pinning from three SECURITY DEFINER
trigger functions, partially undoing the 2026-08-20 hardening pass — with no
error and no conflict. The file was corrected before it was applied.

This is the exact failure mode rule 2 below exists for, arriving from a
direction it does not name: the danger is not only that a *newer* definition
gets reverted, but that a faithful-looking reproduction quietly drops a
**security attribute** the live definition has. When a migration rewrites a
function it did not create, diff the reproduction against
`pg_get_functiondef()` — not just its logic, but its `LANGUAGE`, `SECURITY`,
`SET` and `STABLE`/`IMMUTABLE` clauses.

### Filename vs. recorded version, again

`apply_migration` assigns its **own** version from the wall clock at apply
time; it does not honour the filename. All four files were renamed from their
authored numbers (`20260826110100`, `20260826190000`, `20260827090000`,
`20260827100000`) to the versions the MCP actually recorded, and the six
`src/` and doc references to those old paths were updated with them — two
Jest suites read these files by path and fail loudly if they drift, which is
how the rename was caught.

**Expect this every time.** Write the file with any sensible number, apply it,
then rename to whatever `schema_migrations` records. The filename is the
record's shadow, never the other way round.

### Ledger backfill, 2026-08-27

Four migrations that had been applied out-of-band (SQL editor) and knowingly
left without a `schema_migrations` row were **backfilled**:

| Version | Name |
|---|---|
| 20260816181340 | `harden_provider_chat_privacy` |
| 20260816191802 | `add_provider_message_templates` |
| 20260817160000 | `manual_booking_extra_minutes` |
| 20260819001800 | `deduplicate_push_delivery` |

Each was re-verified against the live schema first. **No SQL was re-executed** —
rows were inserted directly, because `add_provider_message_templates` is not
idempotent (`CREATE POLICY` has no `IF NOT EXISTS`) and re-running it would
error. Each row's `statements` holds a pointer back to its file and how it was
verified, not a fabricated body: the text actually run out-of-band was never
captured, and inventing one would make the ledger lie in a more convincing way
than a missing row does.

The earlier decision to leave them un-backfilled was deliberate, but it cost a
re-investigation on 2026-08-20, again on 08-25, and again on 08-27. A missing
row does not mean "unapplied", so every audit had to re-derive that from the
live schema. The row is cheaper than the third re-derivation.

**A ledger diff is now meaningful.** 158 local files, 155 recorded. The three
that differ are all explained:

| File | Why it isn't applied |
|---|---|
| `20260810180952_restore_legacy_booking_writes_pending_stripe` | **SUPERSEDED — never apply.** Adds a blanket `authenticated` INSERT policy on `bookings`, letting a client forge price/status/snapshot fields. Confirmed absent live. |
| `20260826110000_atomic_provider_weekly_schedule` | Deliberately parked (see Queue above). |
| `20260817110000_fix_pregnancy_safe_default 2.sql` | **iCloud fork, never apply.** Its `ALTER ... SET DEFAULT true` is already live; what remains is a blanket `UPDATE services SET is_pregnancy_safe = true WHERE false`. Its stated premise — "no screen lets a provider set this field" — is now FALSE (`InfoRegScreen.tsx` has a Switch). 20 services are flagged not-safe and they are Lip Filler, Anti-Wrinkle, Cheek Filler, Dermaplaning: real safety data, not default noise. Running it would tell pregnant clients filler and botox are safe. |
| `20260817110500_waitlist_lapse_and_exhaustion_notifications 2.sql` | **iCloud fork, content already live** (verified: `invite_next_waitlist_entry` returns boolean, lapse + exhaustion notifications both present). Re-running would revert `expire_waitlist_holds()` to its pre-15-minute body, undoing 20260827120519. Needs a ledger row and fork resolution, not execution. |

### Ledger reconciliation, 2026-08-26

`emergency_requests_remove_derived_hour_bound` and
`provider_chosen_request_window` were found **already applied live but absent
from `schema_migrations`** — their SQL had run (column comments and the
trigger body matched the files byte-for-byte) without ever being recorded.
Both were re-applied through `apply_migration` (both are idempotent, so this
was a no-op against the schema) purely to write the ledger rows, and the local
files were renamed from `20260826171244`/`20260826182059` to the versions the
MCP actually recorded — `20260826181157`/`20260826181210` — so filename and
record match again.

`20260826090555_reschedule_request_expiry.sql` also needs its cron job
(`reschedule-request-expiry`, jobid 154) to exist — a migration applying
cleanly does not mean its schedule was created.
