#!/usr/bin/env bash
# Apply every supabase/migrations file whose version is not already in
# supabase_migrations.schema_migrations. One transaction per file, including
# the ledger row, so a failure does not mark the file as applied.
#
# Prefers SUPABASE_DB_URL (DB_URL). When that secret is empty, uses the same
# session-pooler connection as scripts/ci/horizon-backup-dry-run.sh and the
# password in VZG_DB_PASSWORD. Neither value is printed. Connection settings
# are passed to libpq as variables, not as a URI on the command line.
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

if [ -n "${DB_URL:-}" ]; then
  DB_URL="$DB_URL" ENV_FILE="$ENV_FILE" python3 - << 'PY'
import os, sys
from urllib.parse import unquote, urlparse

raw = os.environ.get("DB_URL", "")
parsed = urlparse(raw)
if parsed.scheme not in ("postgres", "postgresql") or not parsed.hostname or not parsed.username or not parsed.password:
    sys.stderr.write("::error::SUPABASE_DB_URL is not a usable Postgres URL. The value was not printed.\n")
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
  echo "Using SUPABASE_DB_URL. The value is not printed."
elif [ -n "${VZG_DB_PASSWORD:-}" ]; then
  # Keep these four lines identical to horizon-backup-dry-run.sh.
  {
    echo "export PGHOST='aws-0-eu-central-1.pooler.supabase.com'"
    echo "export PGPORT='5432'"
    echo "export PGUSER='postgres.mteguzgbiuexmdcrqajj'"
    echo "export PGDATABASE='postgres'"
    echo "export PGSSLMODE='require'"
    printf "export PGPASSWORD='%s'\n" "$(printf '%s' "$VZG_DB_PASSWORD" | sed "s/'/'\\\\''/g")"
  } > "$ENV_FILE"
  unset VZG_DB_PASSWORD
  echo "SUPABASE_DB_URL is not set. Using the backup session-pooler connection. The password is not printed."
else
  die "SUPABASE_DB_URL is not set and VZG_DB_PASSWORD is not set. Production was not changed."
fi
# shellcheck disable=SC1090
. "$ENV_FILE"

if ! psql -X -q -v ON_ERROR_STOP=1 -At -c "select 1 from supabase_migrations.schema_migrations limit 1" >/dev/null; then
  die "could not read supabase_migrations.schema_migrations"
fi

declare -A applied_by_version=()
while IFS='|' read -r version name; do
  [ -n "$version" ] || continue
  if [[ -n "\${applied_by_version[$version]+x}" && "\${applied_by_version[$version]}" != "$name" ]]; then
    die "migration ledger contains conflicting names for version $version"
  fi
  applied_by_version["$version"]="$name"
done < <(psql -X -q -v ON_ERROR_STOP=1 -At -F '|' -c "select version, name from supabase_migrations.schema_migrations")

shopt -s nullglob
files=(supabase/migrations/*.sql)
IFS=$'\n' files=($(printf '%s\n' "\${files[@]##*/}" | LC_ALL=C sort))
unset IFS

declare -A repo_by_version=()
applied_one=0
for file in "\${files[@]}"; do
  version="\${file%%_*}"
  name="\${file#*_}"
  name="\${name%.sql}"
  if [[ ! "$version" =~ ^[0-9]{14}$ || ! "$name" =~ ^[a-z0-9_]+$ ]]; then
    die "migration filename must be YYYYMMDDHHMMSS_snake_case.sql ($file)"
  fi
  if [[ -n "\${repo_by_version[$version]+x}" ]]; then
    die "repository contains duplicate migration version $version"
  fi
  repo_by_version["$version"]="$name"

  if [[ -n "\${applied_by_version[$version]+x}" ]]; then
    if [[ "\${applied_by_version[$version]}" != "$name" ]]; then
      die "migration version $version is already recorded as '\${applied_by_version[$version]}', not '$name'"
    fi
    echo "skip $version (already in ledger with matching name)"
    continue
  fi

  echo "apply $file"
  ledger_sql="INSERT INTO supabase_migrations.schema_migrations (version, name) VALUES ('$version', '$name') ON CONFLICT (version) DO NOTHING; DO \$assert\$ BEGIN IF NOT EXISTS (SELECT 1 FROM supabase_migrations.schema_migrations WHERE version = '$version' AND name = '$name') THEN RAISE EXCEPTION 'migration ledger conflict for version %', '$version'; END IF; END \$assert\$;"
  psql -X -v ON_ERROR_STOP=1 --single-transaction \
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

for file in "\${files[@]}"; do
  version="\${file%%_*}"
  name="\${file#*_}"
  name="\${name%.sql}"
  actual="\${final_by_version[$version]:-}"
  if [ "$actual" != "$name" ]; then
    die "post-apply verification failed for $file (ledger name: \${actual:-missing})"
  fi
done

if [ "$applied_one" -eq 0 ]; then
  echo "no pending migrations"
else
  echo "pending migrations applied"
fi
echo "verified \${#files[@]} repository migrations against the production ledger"
