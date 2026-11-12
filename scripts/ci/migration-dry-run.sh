#!/usr/bin/env bash
# Dry-run one migration on a throwaway PostgreSQL, the way production will see it.
#
# Usage: scripts/ci/migration-dry-run.sh <migration-file-name>
#
# Connection comes from the standard libpq env vars (PGHOST, PGPORT, PGUSER,
# PGPASSWORD, PGDATABASE). Point them ONLY at a disposable database: this script
# replays the whole migration chain into it.
#
# Order:
#   1. Supabase-like harness (roles, `auth`, minimal `storage`/`extensions`).
#   2. Every migration in supabase/migrations that sorts BEFORE the target
#      (byte order, same as the Supabase CLI), so objects the target depends on
#      (e.g. public.cases) exist — production already has them.
#   3. The target itself, then the target a second time to prove idempotency.
# Any error stops the run and names the file that failed.
set -euo pipefail

# Keep the log readable: idempotent DDL ("... does not exist, skipping") is noise.
export PGOPTIONS="${PGOPTIONS:-} -c client_min_messages=warning"

TARGET="${1:-}"
case "$TARGET" in
  */*|*..*|"") echo "::error::migration must be a bare file name"; exit 1 ;;
esac

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
MIG_DIR="$ROOT/supabase/migrations"
if [ ! -f "$MIG_DIR/$TARGET" ]; then
  echo "::error::supabase/migrations/$TARGET not found"; exit 1
fi

run_sql() {
  local label="$1" file="$2"
  if ! psql -X -q -v ON_ERROR_STOP=1 -f "$file" > /dev/null; then
    echo "::error::dry run failed while applying $label ($file)"
    exit 1
  fi
}

run_sql "harness (roles, auth)" "$ROOT/supabase/tests/rls/README_agent_runs_local_harness.sql"
run_sql "harness (storage, extensions)" "$ROOT/supabase/tests/rls/README_storage_local_harness.sql"

prior=0
while IFS= read -r name; do
  [ "$name" = "$TARGET" ] && break
  run_sql "prior migration $name" "$MIG_DIR/$name"
  prior=$((prior + 1))
done < <(cd "$MIG_DIR" && ls -1 -- *.sql | LC_ALL=C sort)
echo "Applied $prior prior migration(s) before $TARGET."

run_sql "target $TARGET" "$MIG_DIR/$TARGET"
run_sql "target $TARGET (second apply, idempotency)" "$MIG_DIR/$TARGET"
echo "Validated $TARGET on top of $prior prior migration(s) (applies cleanly and is idempotent)."
