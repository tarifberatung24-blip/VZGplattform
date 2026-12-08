---
name: horizon-supabase-audit
description: Audit Supabase project, migrations, RLS, storage, and auth metadata without mutating production. Use for database, storage, auth, RLS, or project-identity questions.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.0.0"
---

Use for database, storage, auth, RLS, or project-identity questions.

## When not to use

- Applying migrations, rotating keys, or inspecting customer rows — this skill is read-only.

Confirm the canonical project from repository configuration. Inspect metadata read-only first. Compare migration history with deployed state and identify gaps before proposing additive changes. Verify owner isolation and service-role boundaries. Never apply migrations, delete data, rotate keys, or inspect customer rows without explicit approval and a reversible plan.

## Gotchas

- **One project only** (`mteguzgbiuexmdcrqajj` = production); there is no staging. Management API tokens in
  the sandbox return 401 — do not retry them. `$SUPABASE_ACCESS_TOKEN` is a service_role JWT: fine for
  PostgREST/GoTrue admin, **not** the Management API.
- **Migrations cannot be applied from this sandbox.** `db.<ref>.supabase.co` is IPv6-only and there is no
  IPv6 egress; use the Supavisor pooler `aws-0-eu-central-1.pooler.supabase.com:5432` (only `eu-central-1`
  recognises the tenant). PostgREST has no `exec_sql`, so DDL needs the DB password, which is not present.
  Use the manual `.github/workflows/horizon-apply-migration.yml` (validate + apply) instead.
- **Verify RLS the way the app does it:** the publishable key (role `anon`) as `apikey` plus a user access
  token exercises policies; `SUPABASE_SECRET_KEY` bypasses them for GoTrue admin / service-role REST. RLS
  regression tests run on `postgres:17-alpine` with `supabase/migrations/*` and `supabase/tests/rls/*`.
- **Never fix an applied migration by deleting its file** — ship a forward migration. A migration must also
  apply on the bare harness the workflow uses (roles + `auth` only, no earlier migrations): guard
  cross-table ALTERs with `to_regclass`.
- A green migration workflow run does **not** prove production changed unless the repo secret
  `SUPABASE_DB_URL` exists and `apply=true`; read the run annotation.
