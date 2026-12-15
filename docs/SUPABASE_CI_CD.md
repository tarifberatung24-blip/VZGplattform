# HORIZON — GitHub Actions ↔ Supabase CI/CD

## Production flow

The canonical Supabase project is recorded in `supabase/project.json`:

- Project ref: `mteguzgbiuexmdcrqajj`
- Region: `eu-central-1`

The production application runs on Fly.io (app `vzgplatform`, Frankfurt) at `https://horizon-platform.de`; the manual `fly-deploy` workflow deploys a selected `main` revision. Supabase database schema is versioned in `supabase/migrations/`.

### Pull requests

1. `CI` installs the pinned pnpm lockfile and runs the canonical Supabase project config check, lint, typecheck, tests, skills checks, i18n checks and production build.
2. `Migrations dry run` replays the migration chain on a disposable PostgreSQL 17 service when a PR changes migrations or its harness. It never connects to production.
3. No production migration is applied from a pull request.

### Pushes to main

1. CI runs first for the exact commit pushed to `main`.
2. `HORIZON migrate after CI` listens for completion of the `CI` workflow. It proceeds only for a `push` run on `main`; a failed CI run fails closed and never reaches production.
3. It compares the tested commit with the head SHA of the most recent successful Supabase sync run. This captures every commit in a multi-commit push, retains unapplied migrations after a failed sync, and safely skips an older run that has already been superseded by a newer successful sync.
4. Migration history is append-only: only new files with `YYYYMMDDHHMMSS_snake_case.sql` names, newer than the last successful sync baseline, are accepted.
5. If there are no new migration files, the Supabase database deployment job is skipped.
6. For new migrations, a disposable PostgreSQL 17 instance replays the entire repository migration chain before production credentials are used.
7. Only after the replay passes, GitHub Actions creates and verifies an encrypted production backup, uploads it as an Actions artifact, applies migrations not yet in the Supabase migration ledger, verifies exact version/name matches, and checks `https://horizon-platform.de/api/health`.
8. A single concurrency group serializes this workflow with the existing manual production migration and backup flows.

## Required GitHub Actions secrets

The existing production backup/apply path uses these repository secrets. Keep their values out of the repository, workflow logs and pull requests:

- `VZG_DB_PASSWORD` — database password for the canonical project.
- `BACKUP_GPG_PASSPHRASE` — encrypts production backup artifacts.
- `SUPABASE_DB_URL` — optional direct/session-pooler Postgres URL. If absent, the existing IPv4 session-pooler fallback uses `VZG_DB_PASSWORD`.

The workflow checks for required secrets without printing their values. Secret values are configured in GitHub repository settings, not in this document.

## Scope and safeguards

- No production database action runs for pull requests or failed CI.
- Each new migration runs transactionally with its ledger entry.
- Existing migration versions must match their exact filename names. Reusing a version with another name fails closed.
- The encrypted production backup is uploaded before migrations are applied.
- Migration files are append-only; do not edit or delete historical migrations. Add a new corrective migration instead.
- No tenant mapping or customer data update is automated by this pipeline. Welcome Desk tenant mapping decisions remain a separate, evidence-based manual process.
- The workflow does not automatically deploy Supabase Edge Functions. Production currently reports no deployed Edge Functions, while the repository contains `send-sms`, which requires the Supabase runtime secrets `SEND_SMS_HOOK_SECRET` and `SEVEN_API_KEY`. Add a separate reviewed deployment job only after those secrets are configured and the function deployment is explicitly approved.
- The workflow does not modify Auth settings, Storage policies, secrets, RLS or other project settings outside SQL migrations.

## Manual operations retained

- `HORIZON Apply Migration` remains the manually triggered path for validating and applying one named migration when an explicit operator action is required.
- `HORIZON backup and dry run` remains the backup-only scheduled/manual path; its manual dry-run is a rollback-only verification and does not commit schema changes.

## Monitoring

Open the repository **Actions** tab and inspect:

- `CI` — application checks for PRs and pushes to `main`.
- `Migrations dry run` — isolated migration-chain checks on PRs.
- `HORIZON migrate after CI` — post-CI production database sync when new migrations are present.
- `HORIZON backup and dry run` — encrypted backups and manual rollback-only checks.

A green workflow means its listed steps passed; it does not imply that tenant records were automatically assigned or that Edge Functions were deployed.
