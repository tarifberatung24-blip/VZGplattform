#!/usr/bin/env bash
# Production backup (encrypted) and transactional dry-run for the canonical
# HORIZON / VZGplattform Supabase project. Used only from the
# horizon-backup-dry-run GitHub Actions workflow.
#
# Usage (on the runner, with secrets in the environment):
#   scripts/ci/horizon-backup-dry-run.sh backup
#   scripts/ci/horizon-backup-dry-run.sh dry-run
#
# Safety:
#   - set -euo pipefail, never set -x
#   - does not echo the DSN, the password, the passphrase, or row data
#   - does not commit schema changes: dry-run ends with an explicit ROLLBACK
#   - does not read or write SUPABASE_DB_URL
#   - dry-run should be started at a quiet hour (see the workflow header)
set -euo pipefail

# ---------------------------------------------------------------------------
# Connection parameters for project mteguzgbiuexmdcrqajj
# ---------------------------------------------------------------------------
# Verified in-repo:
#   * project ref and region eu-central-1 — supabase/project.json
#   * session-mode shared pooler host aws-0-eu-central-1.pooler.supabase.com
#     and user postgres.<ref> on port 5432 — comment on
#     .github/workflows/horizon-apply-migration.yml, and
#     .openhands/skills/horizon-supabase-audit/SKILL.md (IPv4 pooler; GitHub
#     hosted runners are treated as IPv4).
#
# Official docs (https://supabase.com/docs/guides/database/connecting-to-postgres):
#   * Shared pooler session mode is aws-[INDEX]-[REGION].pooler.supabase.com:5432
#     with username postgres.[PROJECT-REF]. Port 6543 is transaction mode and is
#     not suitable for pg_dump or a multi-statement dry-run.
#   * ASSUMPTION: the pooler cluster index is 0. Supabase docs state that the
#     index cannot be derived from the region alone and must be copied from the
#     Dashboard Connect dialog. We use aws-0 because that is what this repo
#     already documents; confirm against the Connect dialog before the first run.
#   * Official guidance prefers a direct connection (db.<ref>.supabase.co:5432)
#     for pg_dump when IPv6 (or the IPv4 add-on) is available. This job uses the
#     session pooler so the runner can reach the database over IPv4, matching
#     the in-repo apply-workflow comment.
#
# Connection is made with libpq environment variables and PGPASSWORD, never
# with a URI on a command line and never by writing a DSN file. VZG_DB_USER may
# select a dedicated least-privilege backup/dry-run role; otherwise the legacy
# postgres.<project-ref> username is used. The password
# therefore needs no percent-encoding for the live connection.
# ---------------------------------------------------------------------------

readonly PROJECT_REF="mteguzgbiuexmdcrqajj"
readonly PGHOST="aws-0-eu-central-1.pooler.supabase.com"
readonly PGPORT="5432"
readonly PGUSER="${VZG_DB_USER:-postgres.${PROJECT_REF}}"
readonly PGDATABASE="postgres"
readonly PGSSLMODE="require"
readonly PGCONNECT_TIMEOUT="30"

export PGHOST PGPORT PGUSER PGDATABASE PGSSLMODE PGCONNECT_TIMEOUT

die() { echo "::error::$*" >&2; exit 1; }

require_secret() {
  local name="$1"
  if [ -z "${!name:-}" ]; then
    die "missing secret or env ${name}"
  fi
}

# Point libpq at the project via environment variables only.
configure_connection() {
  require_secret VZG_DB_PASSWORD
  export PGPASSWORD="${VZG_DB_PASSWORD}"
  trap cleanup EXIT
}

cleanup() {
  if [ -n "${PLAIN_DUMP:-}" ] && [ -f "$PLAIN_DUMP" ]; then
    shred -u "$PLAIN_DUMP" 2>/dev/null || rm -f "$PLAIN_DUMP"
  fi
  if [ -n "${PASS_FILE:-}" ] && [ -f "$PASS_FILE" ]; then
    shred -u "$PASS_FILE" 2>/dev/null || rm -f "$PASS_FILE"
  fi
  if [ -n "${DRY_RUN_SQL:-}" ] && [ -f "$DRY_RUN_SQL" ]; then
    rm -f "$DRY_RUN_SQL"
  fi
  unset PGPASSWORD || true
  unset VZG_DB_USER || true
}

assert_pg17() {
  local ver
  ver="$(pg_dump --version)"
  echo "pg_dump: $ver"
  if ! printf '%s\n' "$ver" | grep -Eq '\(PostgreSQL\) 17(\.|$)'; then
    die "expected pg_dump major version 17, got: $ver"
  fi
}

# pg_dump 17 can dump servers 15 and 16 as well as 17. Abort only when the
# server is 18 or newer (server_version_num >= 180000), whose dump format
# this client cannot be assumed to read back.
assert_server_version() {
  local ver num
  ver="$(psql -X -q --no-password -v ON_ERROR_STOP=1 -At -c 'SHOW server_version')"
  num="$(psql -X -q --no-password -v ON_ERROR_STOP=1 -At -c 'SHOW server_version_num')"
  echo "server_version: ${ver} (server_version_num=${num})"
  if ! printf '%s' "$num" | grep -Eq '^[0-9]+$'; then
    die "could not parse server_version_num: ${num}"
  fi
  if [ "$num" -ge 180000 ]; then
    die "server major version is 18 or newer (server_version_num=${num}); this workflow accepts 15, 16, or 17"
  fi
}

cmd_backup() {
  require_secret BACKUP_GPG_PASSPHRASE
  configure_connection
  assert_pg17
  assert_server_version

  local out_dir stamp encrypted toc entries plain_hash decrypted_hash
  out_dir="${BACKUP_OUT_DIR:-${RUNNER_TEMP:-/tmp}/vzg-backup}"
  mkdir -p "$out_dir"
  chmod 700 "$out_dir"
  stamp="$(date -u +%Y%m%dT%H%M%SZ)"
  PLAIN_DUMP="${out_dir}/vzg-${PROJECT_REF}-${stamp}.dump"
  encrypted="${PLAIN_DUMP}.gpg"
  toc="${out_dir}/toc.txt"

  echo "Starting pg_dump -Fc (custom format) via session pooler."
  pg_dump -Fc --no-password --file="$PLAIN_DUMP"
  [ -s "$PLAIN_DUMP" ] || die "pg_dump produced an empty file"

  echo "Verifying dump with pg_restore --list."
  pg_restore --list "$PLAIN_DUMP" >"$toc"
  entries="$(grep -cE '^[0-9]+' "$toc" || true)"
  if [ "${entries:-0}" -lt 1 ]; then
    die "pg_restore --list reported no TOC entries; dump is not usable"
  fi
  echo "Dump TOC entries: ${entries}"
  plain_hash="$(sha256sum "$PLAIN_DUMP" | awk '{print $1}')"
  echo "Dump sha256: ${plain_hash}"

  PASS_FILE="$(mktemp "${out_dir}/gpg-pass.XXXXXX")"
  chmod 600 "$PASS_FILE"
  python3 - "$PASS_FILE" <<'PY'
import os, sys
path = sys.argv[1]
with open(path, "w", encoding="utf-8") as fh:
    fh.write(os.environ["BACKUP_GPG_PASSPHRASE"])
os.chmod(path, 0o600)
PY

  gpg --batch --yes --pinentry-mode loopback \
    --passphrase-file "$PASS_FILE" \
    --symmetric --cipher-algo AES256 \
    --output "$encrypted" \
    "$PLAIN_DUMP"
  [ -s "$encrypted" ] || die "gpg produced an empty encrypted file"

  # Confirm the artifact decrypts back to the same dump before we drop the plain file.
  decrypted_hash="$(
    gpg --batch --pinentry-mode loopback --passphrase-file "$PASS_FILE" \
      --decrypt --output - "$encrypted" | sha256sum | awk '{print $1}'
  )"
  if [ "$decrypted_hash" != "$plain_hash" ]; then
    die "encrypted artifact did not decrypt back to the verified dump"
  fi
  echo "Encrypted artifact decrypts to the same sha256 as the verified dump."

  shred -u "$PLAIN_DUMP" 2>/dev/null || rm -f "$PLAIN_DUMP"
  PLAIN_DUMP=""
  shred -u "$PASS_FILE" 2>/dev/null || rm -f "$PASS_FILE"
  PASS_FILE=""
  rm -f "$toc"

  echo "Encrypted backup written (filename only): $(basename "$encrypted")"
  if [ -n "${GITHUB_OUTPUT:-}" ]; then
    {
      echo "artifact=$(basename "$encrypted")"
      echo "toc_entries=${entries}"
    } >>"$GITHUB_OUTPUT"
  fi
  if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
    {
      echo "### Backup"
      echo ""
      echo "- Project ref: \`${PROJECT_REF}\`"
      echo "- Host (session pooler, assumed index 0): \`${PGHOST}:${PGPORT}\`"
      echo "- pg_dump format: custom (\`-Fc\`), verified with \`pg_restore --list\`"
      echo "- TOC entries: ${entries}"
      echo "- Encrypted artifact: \`$(basename "$encrypted")\` (gpg AES256, 14-day retention)"
      echo "- Unencrypted dump: shredded on the runner; not uploaded"
    } >>"$GITHUB_STEP_SUMMARY"
  fi
}

# Counts and hashes only — no row payloads in the output.
#
# Organization columns verified from
# supabase/migrations/20261112090000_horizon_organizations_rls.sql
# (no later migration adds columns to these two tables):
#   public.organizations: id (uuid, not null, pk),
#     name (text, not null),
#     created_by (uuid, nullable, ON DELETE SET NULL),
#     created_at (timestamptz, not null)
#   public.organization_members: organization_id (uuid, not null),
#     user_id (uuid, not null),
#     role (text, not null),
#     created_at (timestamptz, not null)
# Every concatenated column is wrapped in coalesce, including the NOT NULL ones.
control_snapshot() {
  psql -X -q --no-password -v ON_ERROR_STOP=1 -At <<'SQL'
CREATE TEMP TABLE horizon_control_snapshot (value text);

DO $snapshot$
DECLARE
  v_ledger_count text := 'MISSING';
  v_ledger_max text := 'MISSING';
  v_ledger_hash text := 'MISSING';
  v_org_count text := 'MISSING';
  v_org_hash text := 'MISSING';
  v_members_count text := 'MISSING';
  v_members_hash text := 'MISSING';
  v_public_tables text;
  v_public_policies text;
  v_public_functions text;
  v_public_triggers text;
BEGIN
  -- Use dynamic SQL for optional relations. CASE does not protect a missing
  -- relation from parse-time name resolution in PostgreSQL.
  IF to_regclass('supabase_migrations.schema_migrations') IS NOT NULL THEN
    EXECUTE $q$ SELECT count(*)::text FROM supabase_migrations.schema_migrations $q$
      INTO v_ledger_count;
    EXECUTE $q$ SELECT coalesce(max(version), 'empty') FROM supabase_migrations.schema_migrations $q$
      INTO v_ledger_max;
    EXECUTE $q$
      SELECT coalesce(md5(string_agg(coalesce(version, ''), '|' ORDER BY version)), 'empty')
      FROM supabase_migrations.schema_migrations
    $q$ INTO v_ledger_hash;
  END IF;

  IF to_regclass('public.organizations') IS NOT NULL THEN
    EXECUTE $q$ SELECT count(*)::text FROM public.organizations $q$
      INTO v_org_count;
    EXECUTE $q$
      SELECT coalesce(md5(string_agg(
        coalesce(id::text, '') || ':' ||
        coalesce(name, '') || ':' ||
        coalesce(created_by::text, '') || ':' ||
        coalesce(created_at::text, ''),
        '|' ORDER BY id)), 'empty')
      FROM public.organizations
    $q$ INTO v_org_hash;
  END IF;

  IF to_regclass('public.organization_members') IS NOT NULL THEN
    EXECUTE $q$ SELECT count(*)::text FROM public.organization_members $q$
      INTO v_members_count;
    EXECUTE $q$
      SELECT coalesce(md5(string_agg(
        coalesce(organization_id::text, '') || ':' ||
        coalesce(user_id::text, '') || ':' ||
        coalesce(role, '') || ':' ||
        coalesce(created_at::text, ''),
        '|' ORDER BY organization_id, user_id)), 'empty')
      FROM public.organization_members
    $q$ INTO v_members_hash;
  END IF;

  SELECT count(*)::text INTO v_public_tables
    FROM pg_catalog.pg_tables WHERE schemaname = 'public';
  SELECT count(*)::text INTO v_public_policies
    FROM pg_catalog.pg_policies WHERE schemaname = 'public';
  SELECT count(*)::text INTO v_public_functions
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public';
  SELECT count(*)::text INTO v_public_triggers
    FROM pg_catalog.pg_trigger t
    JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND NOT t.tgisinternal;

  INSERT INTO pg_temp.horizon_control_snapshot(value)
  VALUES (format(
    'ledger_count=%s ledger_max=%s ledger_hash=%s organizations_count=%s organizations_hash=%s organization_members_count=%s organization_members_hash=%s public_tables=%s public_policies=%s public_functions=%s public_triggers=%s',
    v_ledger_count, v_ledger_max, v_ledger_hash,
    v_org_count, v_org_hash, v_members_count, v_members_hash,
    v_public_tables, v_public_policies, v_public_functions, v_public_triggers));
END;
$snapshot$;

SELECT value FROM pg_temp.horizon_control_snapshot;
SQL
}

list_ledger_versions() {
  local present
  present="$(psql -X -q --no-password -v ON_ERROR_STOP=1 -At -c \
    "SELECT CASE WHEN to_regclass('supabase_migrations.schema_migrations') IS NULL THEN 'missing' ELSE 'ok' END")"
  if [ "$present" != "ok" ]; then
    die "supabase_migrations.schema_migrations is missing; refusing to guess pending migrations"
  fi
  psql -X -q --no-password -v ON_ERROR_STOP=1 -At -c \
    "SELECT version FROM supabase_migrations.schema_migrations"
}

# A COMMIT (or other transaction-control statement) at the SQL level would
# persist even with psql --single-transaction. CONCURRENTLY and VACUUM cannot
# run inside a transaction, and a psql meta-command can change session state.
#
# Scan after stripping, in order:
#   1. dollar-quoted bodies ($tag$...$tag$), so PL/pgSQL BEGIN/END inside
#      functions is not treated as transaction control. A '$' immediately
#      preceded by a letter, digit or underscore does not start a tag;
#   2. -- line comments and /* */ block comments (PostgreSQL-nested) that
#      sit outside string literals and quoted identifiers;
#   3. split the remainder on ';' (not inside strings or quoted identifiers)
#      and apply the fail-closed regexes to each statement, anchored at
#      statement start, so "select 1; commit;" on one line is caught.
#   4. flag any backslash outside a string literal, and also apply
#      (?m)^\s*\\ over the whole stripped text, because psql meta-commands
#      do not end with ';' (e.g. a leading \! on the next line, or \gexec
#      mid-line after a string).
# CONCURRENTLY stays unanchored inside the statement so "create index
# concurrently" is still caught. String tracking understands E'...'
# (backslash escapes) and "..." quoted identifiers ("" escape). Unclosed
# E' strings, or a "..." that contains an apostrophe, are fail-closed.
# perl is preinstalled on the ubuntu-24.04 runner (perl-base).
# Print unsafe findings as "line:kind:text" on stdout (empty if none).
scan_sql_for_unsafe() {
  local path="$1"
  command -v perl >/dev/null || die "perl is required to strip dollar-quoted SQL before the dry-run safety scan"
  # Program comes from the heredoc (stdin); the SQL file is opened by path.
  perl -0777 - "$path" <<'PERL'
use strict;
use warnings;

my $path = $ARGV[0];
local $/;
open my $fh, "<", $path or die "cannot read $path: $!";
my $src = <$fh>;

# --- dollar-quoted bodies: keep delimiters, preserve newlines --------------
sub strip_dollar_quotes {
  my ($s) = @_;
  # A "$" immediately preceded by a letter, digit or underscore is part of
  # an identifier (e.g. a$b$c) and must not start a dollar-quote tag.
  $s =~ s{(?<![A-Za-z0-9_])(\$[A-Za-z_0-9]*\$)(.*?)\1}{
    my $open = $1;
    my $body = $2;
    my $nls = ($body =~ tr/\n/\n/);
    $open . ("\n" x $nls) . $open
  }ges;
  return $s;
}

sub is_ident_char {
  my ($c) = @_;
  return defined $c && $c =~ /[A-Za-z0-9_]/;
}

# E' / e' starts an escape string only when E is not part of an identifier.
sub is_escape_string_at {
  my ($s, $i) = @_;
  return 0 if $i + 1 >= length($s);
  my $c = substr($s, $i, 1);
  return 0 unless $c eq "E" || $c eq "e";
  return 0 unless substr($s, $i + 1, 1) eq "'";
  return 1 if $i == 0;
  return !is_ident_char(substr($s, $i - 1, 1));
}

# Advance past a '...' standard string ('' escape). Returns undef if unclosed.
sub skip_standard_string {
  my ($s, $i) = @_;
  my $n = length($s);
  return undef if $i >= $n || substr($s, $i, 1) ne "'";
  $i++;
  while ($i < $n) {
    my $c = substr($s, $i, 1);
    $i++;
    if ($c eq "'") {
      if ($i < $n && substr($s, $i, 1) eq "'") { $i++; next; }
      return $i;
    }
  }
  return undef;
}

# Advance past E'...' with backslash escapes. Returns undef if unclosed.
sub skip_escape_string {
  my ($s, $i) = @_;
  my $n = length($s);
  return undef unless is_escape_string_at($s, $i);
  $i += 2;
  while ($i < $n) {
    my $c = substr($s, $i, 1);
    if ($c eq "\\") {
      return undef if $i + 1 >= $n; # dangling backslash: fail closed
      $i += 2;
      next;
    }
    $i++;
    if ($c eq "'") { return $i; }
  }
  return undef;
}

# Advance past "..." quoted identifier ("" escape).
# Returns ($new_i, $had_apostrophe) or (undef, 0) if unclosed.
sub skip_quoted_ident {
  my ($s, $i) = @_;
  my $n = length($s);
  return (undef, 0) if $i >= $n || substr($s, $i, 1) ne '"';
  $i++;
  my $had_apos = 0;
  while ($i < $n) {
    my $c = substr($s, $i, 1);
    $had_apos = 1 if $c eq "'";
    if ($c eq '"') {
      if ($i + 1 < $n && substr($s, $i + 1, 1) eq '"') { $i += 2; next; }
      return ($i + 1, $had_apos);
    }
    $i++;
  }
  return (undef, $had_apos);
}

# Strip -- and /* */ (nested) outside strings and quoted identifiers.
# Also records parse-doubt findings (unclosed E' / unclosed ident).
# Newlines inside comments are kept.
sub strip_comments {
  my ($s) = @_;
  my $out = "";
  my $i = 0;
  my $n = length($s);
  my @doubt;
  while ($i < $n) {
    if (is_escape_string_at($s, $i)) {
      my $start = $i;
      my $end = skip_escape_string($s, $i);
      if (!defined $end) {
        push @doubt, [line_at($s, $start), "unclosed E' string"];
        $out .= substr($s, $i);
        last;
      }
      $out .= substr($s, $i, $end - $i);
      $i = $end;
      next;
    }
    my $ch = substr($s, $i, 1);
    if ($ch eq "'") {
      my $end = skip_standard_string($s, $i);
      if (!defined $end) {
        push @doubt, [line_at($s, $i), "unclosed string literal"];
        $out .= substr($s, $i);
        last;
      }
      $out .= substr($s, $i, $end - $i);
      $i = $end;
      next;
    }
    if ($ch eq '"') {
      my $start = $i;
      my ($end, $had_apos) = skip_quoted_ident($s, $i);
      if (!defined $end) {
        push @doubt, [line_at($s, $start), 'unclosed quoted identifier'];
        $out .= substr($s, $i);
        last;
      }
      if ($had_apos) {
        push @doubt, [line_at($s, $start), 'quoted identifier contains an apostrophe'];
      }
      $out .= substr($s, $i, $end - $i);
      $i = $end;
      next;
    }
    if ($ch eq "-" && $i + 1 < $n && substr($s, $i + 1, 1) eq "-") {
      while ($i < $n && substr($s, $i, 1) ne "\n") { $i++; }
      next;
    }
    if ($ch eq "/" && $i + 1 < $n && substr($s, $i + 1, 1) eq "*") {
      $i += 2;
      my $depth = 1;
      while ($i < $n && $depth > 0) {
        my $pair = ($i + 1 < $n) ? substr($s, $i, 2) : "";
        if ($pair eq "/*") { $depth++; $i += 2; next; }
        if ($pair eq "*/") { $depth--; $i += 2; next; }
        $out .= "\n" if substr($s, $i, 1) eq "\n";
        $i++;
      }
      next;
    }
    $out .= $ch;
    $i++;
  }
  return ($out, \@doubt);
}

# Split on ';' that are not inside standard/E' strings or quoted identifiers.
sub split_statements {
  my ($s) = @_;
  my @stmts;
  my $cur = "";
  my $i = 0;
  my $n = length($s);
  while ($i < $n) {
    if (is_escape_string_at($s, $i)) {
      my $end = skip_escape_string($s, $i);
      if (!defined $end) { $cur .= substr($s, $i); last; }
      $cur .= substr($s, $i, $end - $i);
      $i = $end;
      next;
    }
    my $ch = substr($s, $i, 1);
    if ($ch eq "'") {
      my $end = skip_standard_string($s, $i);
      if (!defined $end) { $cur .= substr($s, $i); last; }
      $cur .= substr($s, $i, $end - $i);
      $i = $end;
      next;
    }
    if ($ch eq '"') {
      my ($end, $had) = skip_quoted_ident($s, $i);
      if (!defined $end) { $cur .= substr($s, $i); last; }
      $cur .= substr($s, $i, $end - $i);
      $i = $end;
      next;
    }
    if ($ch eq ";") {
      push @stmts, $cur;
      $cur = "";
      $i++;
      next;
    }
    $cur .= $ch;
    $i++;
  }
  push @stmts, $cur if $cur =~ /\S/;
  return @stmts;
}

sub line_at {
  my ($s, $off) = @_;
  return 1 + (substr($s, 0, $off) =~ tr/\n/\n/);
}

sub emit {
  my ($hits, $line, $kind, $text) = @_;
  $text =~ s/^\s+//;
  $text =~ s/\s+\z//;
  $text =~ s/\s+/ /g;
  my $key = "$line:$kind:$text";
  return if $hits->{_seen}{$key}++;
  push @{$hits->{rows}}, [$line, $kind, $text];
}

sub find_unquoted_backslashes {
  my ($s, $hits) = @_;
  my $i = 0;
  my $n = length($s);
  while ($i < $n) {
    if (is_escape_string_at($s, $i)) {
      my $end = skip_escape_string($s, $i);
      last if !defined $end;
      $i = $end;
      next;
    }
    my $ch = substr($s, $i, 1);
    if ($ch eq "'") {
      my $end = skip_standard_string($s, $i);
      last if !defined $end;
      $i = $end;
      next;
    }
    if ($ch eq '"') {
      my ($end, $had) = skip_quoted_ident($s, $i);
      last if !defined $end;
      $i = $end;
      next;
    }
    if ($ch eq "\\") {
      my $line = line_at($s, $i);
      my $start = rindex($s, "\n", $i - 1) + 1;
      my $end = index($s, "\n", $i);
      $end = $n if $end < 0;
      emit($hits, $line, "meta", substr($s, $start, $end - $start));
    }
    $i++;
  }
}

# --- main scan -------------------------------------------------------------
my ($stripped, $doubt) = strip_comments(strip_dollar_quotes($src));
my $hits = { rows => [], _seen => {} };

for my $d (@$doubt) {
  my ($line, $why) = @$d;
  emit($hits, $line, "guard", $why);
}

my $offset = 0;
for my $stmt (split_statements($stripped)) {
  my $lead = 0;
  $lead = length($1) if $stmt =~ /^(\s*)/;
  my $line = line_at($stripped, $offset + $lead);
  $offset += length($stmt) + 1;
  my $kind;
  if ($stmt =~ /^\s*(begin|start\s+transaction|prepare\s+transaction|commit|end|rollback|abort|savepoint|release)\b/i) {
    $kind = "tx";
  } elsif ($stmt =~ /concurrently/i || $stmt =~ /^\s*vacuum\b/i) {
    $kind = "other";
  } else {
    next;
  }
  emit($hits, $line, $kind, $stmt);
}

find_unquoted_backslashes($stripped, $hits);

while ($stripped =~ /(?m)^\s*\\/g) {
  my $off = $-[0];
  my $line = line_at($stripped, $off);
  my $start = rindex($stripped, "\n", $off - 1) + 1;
  my $end = index($stripped, "\n", $off);
  $end = length($stripped) if $end < 0;
  emit($hits, $line, "meta", substr($stripped, $start, $end - $start));
}

for my $row (sort { $a->[0] <=> $b->[0] || $a->[1] cmp $b->[1] } @{$hits->{rows}}) {
  printf "%d:%s:%s\n", @$row;
}
PERL
}

assert_pending_files_safe() {
  local mig_dir="$1"
  shift
  local name path matches failed=0
  for name in "$@"; do
    path="${mig_dir}/${name}"
    [ -f "$path" ] || die "pending migration not found: ${path}"
    matches="$(scan_sql_for_unsafe "$path")"
    if [ -n "$matches" ]; then
      echo "::error::${name} contains a transaction-control statement, CONCURRENTLY, VACUUM, or a psql meta-command; a COMMIT would persist even with --single-transaction" >&2
      printf '%s\n' "$matches" >&2
      failed=1
    fi
  done
  if [ "$failed" -ne 0 ]; then
    die "refusing to dry-run pending migrations that contain transaction-control statements, CONCURRENTLY, VACUUM, or psql meta-commands"
  fi
}

cmd_dry_run() {
  configure_connection
  assert_server_version

  local before after ledger_file pending_file mig_dir name version
  local -a pending=()

  echo "Taking pre-dry-run control snapshot (counts and hashes only)."
  before="$(control_snapshot)"
  echo "Control before: ${before}"
  if printf '%s' "$before" | grep -q MISSING; then
    echo "::notice::one or more control relations are missing in production; the unchanged check still applies to the MISSING marker"
  fi

  mig_dir="supabase/migrations"
  [ -d "$mig_dir" ] || die "missing ${mig_dir}"

  ledger_file="$(mktemp)"
  pending_file="$(mktemp)"
  list_ledger_versions | LC_ALL=C sort -u >"$ledger_file"

  # A file is pending when its leading version (digits before the first '_')
  # is not present in the ledger. Already-applied files are not replayed.
  # Files whose effects exist in production but are missing from the ledger
  # will be attempted inside the rolled-back transaction; see the PR body.
  while IFS= read -r name; do
    version="${name%%_*}"
    if ! grep -Fxq "$version" "$ledger_file"; then
      pending+=("$name")
      printf '%s\n' "$name" >>"$pending_file"
    fi
  done < <(
    # Same file order as scripts/ci/migration-dry-run.sh and the Supabase CLI
    # (LC_ALL=C byte sort of the directory listing). Filenames are versioned
    # [0-9]*_*.sql, so ls is safe here.
    # shellcheck disable=SC2012
    cd "$mig_dir" && ls -1 -- *.sql | LC_ALL=C sort
  )

  echo "Pending migration files (not in the ledger): ${#pending[@]}"
  if [ "${#pending[@]}" -gt 0 ]; then
    cat "$pending_file"
  fi

  for name in "${pending[@]}"; do
    case "$name" in
      */*|*..*|"") die "unexpected migration file name: ${name}" ;;
    esac
  done

  if [ "${#pending[@]}" -gt 0 ]; then
    assert_pending_files_safe "$mig_dir" "${pending[@]}"
  fi

  # --single-transaction issues BEGIN at the start and COMMIT at the end.
  # The script ends with an explicit ROLLBACK so the automatic COMMIT is a
  # no-op ("there is no transaction in progress") and nothing is applied.
  # lock_timeout / statement_timeout are set inside the same transaction so
  # they apply to the dry-run statements and are rolled back with it.
  # The generated script is written to a temp file and passed with -f rather
  # than on stdin, so psql reports a filename on errors.
  DRY_RUN_SQL="$(mktemp "${TMPDIR:-/tmp}/vzg-dry-run.XXXXXX")"
  chmod 600 "$DRY_RUN_SQL"
  {
    printf '\\set ON_ERROR_STOP on\n'
    echo "SET lock_timeout = '5s';"
    echo "SET statement_timeout = '120s';"
    if [ "${#pending[@]}" -eq 0 ]; then
      echo "SELECT 'no pending migrations' AS dry_run_status;"
    else
      for name in "${pending[@]}"; do
        printf '\\echo dry-run including %s\n' "$name"
        printf '\\i %s/%s\n' "$mig_dir" "$name"
      done
    fi
    echo "ROLLBACK;"
  } >"$DRY_RUN_SQL"
  psql -X --no-password -v ON_ERROR_STOP=1 --single-transaction -f "$DRY_RUN_SQL" && dry_run_ok=1 || dry_run_ok=0
  rm -f "$DRY_RUN_SQL"
  DRY_RUN_SQL=""

  echo "Taking post-dry-run control snapshot."
  after="$(control_snapshot)"
  echo "Control after:  ${after}"
  rm -f "$ledger_file" "$pending_file"

  if [ "$before" != "$after" ]; then
    die "control snapshot changed after the dry-run; expected ROLLBACK to leave organizations, organization_members, the migration ledger and the public-schema fingerprint unchanged. before=${before} after=${after}"
  fi
  echo "Control snapshot unchanged: org tables, migration ledger and public-schema fingerprint match the pre-dry-run values."

  if [ "$dry_run_ok" -ne 1 ]; then
    die "dry-run psql failed; the control snapshot is unchanged, so the explicit or implicit ROLLBACK left production rows as they were"
  fi
  echo "Explicit ROLLBACK issued and verified."

  if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
    {
      echo "### Dry run"
      echo ""
      echo "- Pending migrations attempted (rolled back): ${#pending[@]}"
      if [ "${#pending[@]}" -gt 0 ]; then
        echo "- Files:"
        for name in "${pending[@]}"; do
          echo "  - \`${name}\`"
        done
      fi
      echo "- \`psql -v ON_ERROR_STOP=1 --single-transaction\` with \`SET lock_timeout = '5s'\`, \`SET statement_timeout = '120s'\`, and an explicit \`ROLLBACK\`"
      echo "- Control snapshot (organizations, organization_members, schema_migrations, public tables/policies/functions/triggers): **unchanged**"
      echo "- Control fingerprint: \`${before}\`"
    } >>"$GITHUB_STEP_SUMMARY"
  fi
}

usage() {
  die "usage: $0 backup|dry-run"
}

main() {
  case "${1:-}" in
    backup) cmd_backup ;;
    dry-run) cmd_dry_run ;;
    *) usage ;;
  esac
}

main "${1:-}"
