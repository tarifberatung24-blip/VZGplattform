# Database migrations: write them, never apply them yourself

Applies to every file in `supabase/migrations/`. Production project: `mteguzgbiuexmdcrqajj`.

## Who may do what
| Who | May do | May NOT do |
|---|---|---|
| Coding agent (OpenCode, Cline, Hermes, ChatGPT) | Write a new migration **file** in a PR. | Apply it. Run SQL on production. |
| Reviewing agent (BuildingTeam) | Trigger `horizon-apply-migration.yml` **only** after the owner said so in chat. Run **read-only** queries to verify. | Apply through Supabase MCP or ad-hoc SQL. Change branch protection. |
| Owner | Approves every production migration. | — |

## Hard rules (do / don't)
- DON'T apply a migration with Supabase MCP (`apply_migration`, `execute_sql`), `psql`, the
  Supabase dashboard, or any script. The only allowed path is the workflow
  `.github/workflows/horizon-apply-migration.yml`.
- DON'T edit a migration file that is already on `main`. Add a new, later file.
- DO make new migrations additive and idempotent (`create or replace`, `if not exists`,
  `drop policy if exists` + `create policy`). Example:
  `supabase/migrations/20261211000000_organization_member_management.sql`.
- DO name files `YYYYMMDDHHMMSS_snake_case.sql`. The workflow rejects any other name.
- DO give every `SECURITY DEFINER` function `set search_path = ''`, an in-function role check,
  and an explicit `revoke ... from public, anon` + `grant ... to authenticated` (same example).

## How the workflow works (verified on `main`)
1. Inputs: `migration` (bare file name) and `apply` (boolean, default `false`).
2. Job `validate` always runs the file against a throw-away PostgreSQL 17 container
   (`scripts/ci/migration-dry-run.sh`). `apply=false` stops here: this is the dry run.
3. Job `apply` (only with `apply=true`) reads the production ledger
   `supabase_migrations.schema_migrations`, runs `scripts/ci/plan-pending-migrations.mjs`, and
   **fails unless the selected file is the first pending migration**.
4. It takes an advisory lock, runs the file and inserts the ledger row in one transaction.
5. **One migration per run.** Several pending files means several runs, **in order**, oldest first.
6. The current workflow has **no backup step and no automatic approval gate**. The owner must
   explicitly authorize a production apply; the operator must complete the required backup
   outside this workflow before triggering `apply=true`. These are operational prerequisites,
   not controls enforced by the workflow. Verify the current YAML before relying on any gate.

## Procedure for the reviewing agent (after the owner's explicit yes)
1. List pending files: compare `supabase/migrations/` with the ledger
   (`node scripts/ci/plan-pending-migrations.mjs --ledger-file <tsv> --json`, key `pendingFiles`).
2. Read each pending file. If it changes or backfills **existing rows** (`update`, `delete`,
   `insert ... select`), first save a **pre-image**: a read-only `select` of exactly those rows,
   written to a file outside the repo (never committed, never pasted into chat, no secrets).
   Pure `create function` / `create policy` files need no pre-image.
3. Trigger the dry run (`apply=false`) for the first pending file. Wait for green.
4. Trigger `apply=true` for the **same** file. Start the next only after the previous finished.
5. After **each** run verify with read-only queries only:
   - `select version, name from supabase_migrations.schema_migrations order by version desc limit 5;`
   - the new object exists (`select proname from pg_proc where proname = '...'`) and has the
     expected grants (`information_schema.routine_privileges`).
6. Check the site still works: `GET /api/health` and the page that uses the change.
7. Report exact file names and results. Never claim "applied" without the ledger row.

## Rule: run the first pending file, not the file you care about
- The workflow refuses any other file with "The selected migration is not the first pending
  migration". Read `pendingFiles[0]` first and run that one.

## Rule: code must survive a migration that is not applied yet
- A route that calls a new RPC must map `PGRST202` / `42883` to a clear 503 or a limited mode.
  Example: `isMissingFunctionError` in `lib/welcome-desk/members.ts` and the `GET` fallback in
  `app/api/horizon/welcome-desk/members/route.ts` (list without e-mails until the function exists).
