#!/usr/bin/env bash
# The SQL test harness. Builds a clean CERVICED database the way a fresh
# environment has to be built, then runs the tests that check the logic living
# in the database (money in prepare_checkout, address release in the
# client_bookings view, notification triggers). Jest can't see any of that.
#
# Order, as supabase/README.md describes:
#   1. supabase/baseline/<version>_live_schema.sql  (the whole live schema)
#   2. every supabase/migrations/ file numbered above the baseline's version
#   3. scripts/verify-live-critical-contract.mjs against this database
#   4. every supabase/tests/database/*.sql file. Each one runs in a single
#      transaction it rolls back (see _helpers/setup.sql), and the run stops at
#      the first failed assertion
#
# It needs an EMPTY local Supabase (Docker). CI provides one: see the
# "Database" job in .github/workflows/quality.yml, which starts Supabase with
# supabase/migrations/ moved aside so nothing is applied before step 1.
# Never point DB_URL at production.
set -euo pipefail
cd "$(dirname "$0")/.."

DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
case "$DB_URL" in
  *127.0.0.1*|*localhost*) ;;
  *) echo "sql-harness: DB_URL must be a local database, not $DB_URL" >&2; exit 2 ;;
esac

BASELINE="$(ls supabase/baseline/*_live_schema.sql | tail -1)"
# The version the baseline was dumped at, from its header ("…newest recorded
# migration was 20261206120000_…"). Files numbered above it come after it.
BASELINE_VERSION="$(grep -m1 -oE 'migration was [0-9]{14}' "$BASELINE" | grep -oE '[0-9]{14}')"

run_sql() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }

echo "── 1. Baseline: $BASELINE (live at $BASELINE_VERSION)"
run_sql -f "$BASELINE" > /dev/null

echo "── 2. Migrations above $BASELINE_VERSION"
# The Supabase CLI makes this table on a project's first migration, and this
# repo's migration files record themselves in it (applied with `db query`).
# Same shape as the CLI's.
run_sql -c "CREATE SCHEMA IF NOT EXISTS supabase_migrations;
  CREATE TABLE IF NOT EXISTS supabase_migrations.schema_migrations (
    version text PRIMARY KEY, statements text[], name text);" > /dev/null
applied=0
for file in supabase/migrations/*.sql; do
  version="$(basename "$file" | cut -c1-14)"
  if [[ "$version" > "$BASELINE_VERSION" ]]; then
    echo "   $(basename "$file")"
    run_sql -f "$file" > /dev/null
    applied=$((applied + 1))
  fi
done
echo "   $applied applied"

echo "── 3. Critical contract"
node scripts/verify-live-critical-contract.mjs --db-url "$DB_URL"

echo "── 3b. Catalog fingerprint (compare with live: see supabase/tests/catalog/fingerprint.sql)"
psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 -f supabase/tests/catalog/fingerprint.sql
if [ -n "${CATALOG_ITEMS_OUT:-}" ]; then
  psql "$DB_URL" -X -q -A -t -v ON_ERROR_STOP=1 -f supabase/tests/catalog/items.sql > "$CATALOG_ITEMS_OUT"
  # The same list with whole definitions instead of their md5s.
  sed -E 's/md5\((pg_get_(function|trigger)def\([a-z]\.oid\))\)/\1/' supabase/tests/catalog/items.sql \
    | psql "$DB_URL" -X -q -A -t -v ON_ERROR_STOP=1 > "${CATALOG_ITEMS_OUT%.txt}-full.txt"
fi

echo "── 4. SQL tests"
shopt -s nullglob
tests=(supabase/tests/database/*.sql)
if [ ${#tests[@]} -eq 0 ]; then echo "   none"; fi
for file in "${tests[@]}"; do
  echo "   $(basename "$file")"
  # Query results go nowhere: each assertion reports itself as a NOTICE ("ok - …").
  run_sql -f "$file" > /dev/null
done
echo "sql-harness: clean build and all SQL tests passed"
