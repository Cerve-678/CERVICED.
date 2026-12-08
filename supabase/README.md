# Supabase source of truth

This directory is being migrated from a collection of manually-run SQL files to a reproducible Supabase migration workflow.

## Current state

- `config.toml` is the standard Supabase CLI configuration for local/CI development.
- `remote-migrations/` is a **read-only archive** of the migration records currently stored in the linked production project. Regenerate it with `npm run export:remote-migrations`.
- `remote-schema-inventory.json` is a read-only live catalog snapshot. Regenerate it with `npm run export:remote-schema`.
- `fix_cart_checkout_slot_hold.sql` is a verified recovery of a production feature that was not present in either Git history or Supabase's migration history.
- `RUN_ALL_MIGRATIONS.sql` is legacy reference material. It is **not** a fresh-environment deployment source, and nothing new should be appended to it — new work goes in `migrations/` (rule 5 below).
- `migrations/` was reconciled against the live migration history on **2026-08-20**. Every one of the 121 migrations recorded in the linked project now has a matching file here, by exact `version_name`:
  - 5 existed only in the live DB and were recovered verbatim from `supabase_migrations.schema_migrations.statements`.
  - 12 were recorded live but had no file here (their content lived only as root-level `supabase/*.sql` under the older convention); copied in from the archive.
  - 21 were the same migration under a **different version number** than the one the remote recorded — the local files had hand-picked timestamps, while the MCP/CLI apply assigned its own. Renamed to the recorded version so the local chain's order matches what actually ran. This mismatch was the real reason the two records looked like independent histories.
- **`baseline/20261207120000_live_schema.sql`** (2026-12-07) is the whole live schema: `pg_dump --schema-only` of the linked project at version `20261206120000`, plus the storage buckets and policies and pg_cron jobs pg_dump leaves out (the Realtime tables are in the pg_dump part). The migration chain starts in July 2026, after the core tables were built by hand, so it has never been able to build a database on its own. **A fresh environment is the baseline, then every `migrations/` file numbered above `20261206120000`.** Never run the baseline against production (it already is that schema), and don't record it in `schema_migrations`. **Proven 2026-12-08:** the Database job in `.github/workflows/quality.yml` builds a clean Supabase from it on every pull request (`scripts/sql-harness.sh`: baseline, then the migrations above it, then `verify:live-contract`, then the SQL tests in `tests/database/`), so `baseline.provenInCleanEnvironment` is `true`. The first clean build found, and #1104 fixed, a repeated Realtime block that stopped it at its last statement. Its header says how to regenerate it without Docker; regenerate it when the migrations above it pile up, and bump the version in its header.
- `migrations/` was reconciled with the live history again on **2026-12-07**: all 387 recorded versions now have a file. 4 files were the same migration under a different number (renamed to the recorded version; content identical), and 20 versions applied since August through the MCP/CLI had no file (recovered from `schema_migrations.statements`; 3 of them were recorded with no SQL at all, and say so in their header). The draft Stripe go-live gate moved to `drafts/`, since `migrations/` holds only what runs.
- Of the 11 root files below, 7 are now covered by the baseline (the audit checks each one's objects are in it) and 4 are retired: the three cart-hold fixes, whose functions `20261126120000_checkout_only_through_payment` dropped, and the one-off portfolio category data fill.
- Historical note: the 11 files `audit:migrations` listed until 2026-12-07 are applied to production but exist only as root-level `supabase/*.sql`. Verified live 2026-08-20 — production is complete; the gap is fresh-environment reproducibility only. Closing each one means capturing its **live** definition as a migration, not adopting the root file as-is: several predate the definition actually deployed.
- 4 files in `migrations/` have no row in the live migration history. All four were applied out-of-band via the SQL editor and carry a `PROVENANCE:` header naming the live object that proves they ran. Separately, `20260810180952_restore_legacy_booking_writes_pending_stripe.sql` was never applied and never will be — it is marked `SUPERSEDED — DO NOT APPLY`; the client-insert dependency it existed for was removed from the app on 2026-08-20 instead.

## Safety rules during the baseline recovery

1. Do not run `RUN_ALL_MIGRATIONS.sql` against any environment.
2. Do not run `supabase db push`, `supabase migration repair`, or `supabase db reset` against the linked project while no canonical numbered migration chain exists.
3. Before changing booking, availability, payment, reschedule, waitlist, notification, address, or provider-visibility logic, run `npm run verify:live-contract`.
4. `npm run audit:migrations` passes since 2026-12-08: every entry is covered, through the baseline, and the baseline is proven in a clean environment. If the CI Database job ever fails at its build steps, set `provenInCleanEnvironment` back to `false` until it passes, so the audit fails again rather than vouching for a rebuild that doesn't work. As of 2026-08-20 it measures coverage against the canonical `migrations/` chain rather than inclusion in the legacy `RUN_ALL_MIGRATIONS.sql` — under the old check every entry failed by construction, so the number could never improve. It now reads 12/23 covered, 11 outstanding, and those 11 are the actual remaining Phase 1 work.
5. Future migrations must be new, immutable, timestamped files under `supabase/migrations/`; never edit a previously deployed migration.

## Phase 1 exit criteria

The baseline is ready only when a clean Docker-backed Supabase environment can apply the canonical migration chain and pass the critical-contract check, then its catalog matches the linked-project inventory or has documented intentional differences.

**Met 2026-12-08.** `tests/catalog/fingerprint.sql` run on live and on the CI clean build (live at `20261207150000`) matched for columns (1,155), policies (162), views and cron jobs (39). Functions (383) and triggers (121) match except three differences that change nothing:
- `process_schedule_reopen_alerts()` and `reopen_my_schedule()`: live's bodies have Windows line endings (CRLF), the baseline's don't. Same SQL.
- trigger `bookings.after_booking_move_held_payout`: the same WHEN condition, printed with different brackets by live's Postgres (17.6.1.084) and the local image's (17.6.1.143).

To recheck: `supabase db query --linked -f supabase/tests/catalog/items.sql` against the `clean-build-catalog` artifact of a CI run.

See `docs/vault/CERVICED E2E Readiness Programme.md` for the execution tracker.
