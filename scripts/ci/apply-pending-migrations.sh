#!/usr/bin/env bash
# Apply only pending repository migrations, as defined by the canonical
# supabase_migrations.schema_migrations ledger. Each migration and ledger row
# are committed atomically. The caller must pass the protected environment's
# PRODUCTION_DB_URL as DB_URL; there is deliberately no password fallback.
set -euo pipefail

die() { echo "::error::$*" >&2; exit 1; }

ENV_FILE="$(mktemp)"
chmod 600 "$ENV_FILE"
cleanup() {
  if [ -n "${ENV_FILE:-}" ] && [ -f "$ENV_FILE" ]; then
    shred -u "$ENV_FILE" 2>/dev/null || rm -f "$ENV_FILE"
  fi
  unset PGPASSWORD || true
  unset VZG_DB_PASSWORD || true
}
trap cleanup EXIT

if [ -z "${DB_URL:-}" ]; then
  die "DB_URL is not set. A protected production database URL is required."
fi

DB_URL="$DB_URL" ENV_FILE="$ENV_FILE" python3 - << 'PY'
import os, sys
from urllib.parse import unquote, urlparse

raw = os.environ.get("DB_URL", "")
parsed = urlparse(raw)
if parsed.scheme not in ("postgres", "postgresql") or not parsed.hostname or not parsed.username or not parsed.password:
    sys.stderr.write("::error::PRODUCTION_DB_URL is not a usable Postgres URL. The value was not printed.\n")
    sys.exit(1)

def quote(value: str) -> str:
    return "'" + value.replace("'", "'\\''") + "'"

database = (parsed.path or "/postgres").lstrip("/") or "postgres"
port = str(parsed.port or 5432)
lines = [
    f"export PGHOST={quote(parsed.hostname)}",
    f"export PGPORT={quote(port)}",
    f"export PGUSER={quote(unquote(parsed.username))}",
    f"export PGPASSWORD={quote(unquote(parsed.password))}",
    f"export PGDATABASE={quote(database)}",
    "export PGSSLMODE=require",
]
with open(os.environ["ENV_FILE"], "w", encoding="utf-8") as handle:
    handle.write("\n".join(lines) + "\n")
PY
unset DB_URL
echo "Connected using the protected production database URL. The value is not printed."
# shellcheck disable=SC1090
. "$ENV_FILE"

if ! psql -X -q -v ON_ERROR_STOP=1 -At -c "select 1 from supabase_migrations.schema_migrations limit 1" >/dev/null; then
  die "could not read supabase_migrations.schema_migrations"
fi

declare -A applied_by_version=()
while IFS='|' read -r version name; do
  [ -n "$version" ] || continue
  if [[ -n "${applied_by_version[$version]+x}" && "${applied_by_version[$version]}" != "$name" ]]; then
    die "migration ledger contains conflicting names for version $version"
  fi
  applied_by_version["$version"]="$name"
done < <(psql -X -q -v ON_ERROR_STOP=1 -At -F '|' -c "select version, name from supabase_migrations.schema_migrations")

shopt -s nullglob
files=(supabase/migrations/*.sql)
IFS=$'\n' files=($(printf '%s\n' "${files[@]##*/}" | LC_ALL=C sort))
unset IFS

declare -A repo_by_version=()
max_applied_version="$(printf '%s\n' "${!applied_by_version[@]}" | LC_ALL=C sort | tail -n 1)"
for file in "${files[@]}"; do
  version="${file%%_*}"
  name="${file#*_}"
  name="${name%.sql}"
  if [[ ! "$version" =~ ^[0-9]{14}$ || ! "$name" =~ ^[a-z0-9_]+$ ]]; then
    die "migration filename must be YYYYMMDDHHMMSS_snake_case.sql ($file)"
  fi
  if [[ -n "${repo_by_version[$version]+x}" ]]; then
    die "repository contains duplicate migration version $version"
  fi
  repo_by_version["$version"]="$name"

  if [[ -n "${applied_by_version[$version]+x}" ]]; then
    if [[ "${applied_by_version[$version]}" != "$name" ]]; then
      die "migration version $version is already recorded as '${applied_by_version[$version]}', not '$name'"
    fi
  elif [[ -n "$max_applied_version" && "$version" < "$max_applied_version" ]]; then
    die "out-of-order pending migration $file is older than latest applied ledger version $max_applied_version; manual reconciliation is required"
  fi
done

applied_one=0
for file in "${files[@]}"; do
  version="${file%%_*}"
  name="${file#*_}"
  name="${name%.sql}"
  if [[ -n "${applied_by_version[$version]+x}" ]]; then
    echo "skip $version (already in ledger with matching name)"
    continue
  fi

  echo "apply $file"
  ledger_sql="INSERT INTO supabase_migrations.schema_migrations (version, name) VALUES ('$version', '$name') ON CONFLICT (version) DO NOTHING; DO \$assert\$ BEGIN IF NOT EXISTS (SELECT 1 FROM supabase_migrations.schema_migrations WHERE version = '$version' AND name = '$name') THEN RAISE EXCEPTION 'migration ledger conflict for version %', '$version'; END IF; END \$assert\$;"
  guard_sql="DO \$guard\$ BEGIN IF EXISTS (SELECT 1 FROM supabase_migrations.schema_migrations WHERE version = '$version') THEN RAISE EXCEPTION 'migration version % was applied while waiting for the advisory lock', '$version'; END IF; IF EXISTS (SELECT 1 FROM supabase_migrations.schema_migrations WHERE version >= '$version') THEN RAISE EXCEPTION 'migration version % is no longer newer than the applied ledger', '$version'; END IF; END \$guard\$;"
  psql -X -v ON_ERROR_STOP=1 --single-transaction \
    -c "SELECT pg_advisory_xact_lock(hashtextextended('horizon-migrations:mteguzgbiuexmdcrqajj', 0));" \
    -c "$guard_sql" \
    -f "supabase/migrations/$file" \
    -c "$ledger_sql"
  applied_by_version["$version"]="$name"
  applied_one=1
done

# Re-read the canonical ledger after applying. Extra legacy ledger versions are
# tolerated, but every migration file in this repository must have an exact
# version/name match before the workflow is allowed to report success.
declare -A final_by_version=()
while IFS='|' read -r version name; do
  [ -n "$version" ] || continue
  final_by_version["$version"]="$name"
done < <(psql -X -q -v ON_ERROR_STOP=1 -At -F '|' -c "select version, name from supabase_migrations.schema_migrations")

for file in "${files[@]}"; do
  version="${file%%_*}"
  name="${file#*_}"
  name="${name%.sql}"
  actual="${final_by_version[$version]:-}"
  if [ "$actual" != "$name" ]; then
    die "post-apply verification failed for $file (ledger name: ${actual:-missing})"
  fi
done

if [ "$applied_one" -eq 0 ]; then
  echo "no pending migrations"
else
  echo "pending migrations applied"
fi
echo "verified ${#files[@]} repository migrations against the production ledger"
