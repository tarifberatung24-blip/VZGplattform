> ARCHIVED 2026-12-15: superseded, do not follow. Current rules: AGENTS.md, docs/REPO_MAP.md.

# GitHub Environments — owner setup

This is the final owner-side setup for the production workflows in [PR #274](https://github.com/tarifberatung24-blip/VZGplattform/pull/274). The workflows refer to these environments and secrets; this document does not create them or prove that their protection rules are active.

## 1. Current repository rollout

Already merged into `main`:

- [PR #267](https://github.com/tarifberatung24-blip/VZGplattform/pull/267): project-scoped, read-only Supabase MCP and agent configuration checks.
- [PR #272](https://github.com/tarifberatung24-blip/VZGplattform/pull/272): CODEOWNERS, Dependency Review, append-only migration guard, and the `Required PR and CI gates` CI aggregator.
- [PR #273](https://github.com/tarifberatung24-blip/VZGplattform/pull/273): canonical `.agents/skills/` plus byte-identical Claude and Cline mirrors, sync and conformance checks.

The original PRs #269 and #270 were superseded by #272 and #273. The original #268 was superseded by the current Draft PR #274.

The Dependency Graph is enabled and `HORIZON_DEPENDENCY_REVIEW_ENABLED=true` is set. Dependency Review has passed on the current production-workflow PR. Automatic dependency submission remains OFF; it is not required for this Node.js/pnpm repository.

### Important: finish the active main ruleset

The active ruleset `HORIZON-main-protection` currently blocks direct updates/deletions and requires PRs/linear history. Its latest GitHub read-back still showed:
- no required status checks;
- zero required approvals;
- Code Owner review disabled;
- no required latest-push approval or review-thread resolution.

Therefore the ruleset is active but is **not yet a complete CI/review gate**. Before adding production secrets or merging #274, edit the existing ruleset and add the single required check **`Required PR and CI gates`**, require one approval and Code Owner review, dismiss stale approvals, require approval of the latest reviewable push, resolve review conversations, and require branches to be up to date. The exact values are in `docs/agents/GITHUB-RULESET-SETUP.md`.

Keep the owner's interactive Codespaces accounts and their existing Write permissions. They must use branches/PRs; do not grant them Admin or ruleset bypass.

## 2. Create the four GitHub Environments

Open **Settings → Environments**. Create these four environments. For every environment, set deployment branches to **Selected branches → main**.

| Environment | Required reviewer | Prevent self-review | Administrator bypass |
|---|---|---|---|
| `production-db-read` | None | Off | Off |
| `production-backup` | None | Off | Off |
| `production-ops` | None | Off | Off |
| `production-db` | `tarifberatung24-blip` | **Off** | **Off** |

For `production-db`, keep the primary owner as required reviewer. Keep Prevent self-review OFF so the owner can approve a workflow they initiated, and keep administrator bypass OFF.

The repository currently relies on GitHub Free protections for a public repository. Do not change visibility to Private without re-checking the availability and behaviour of Environment required reviewers.

## 3. Add the environment secrets

### `production-db-read`

| Secret | Purpose |
|---|---|
| `PRODUCTION_DB_READ_URL` | PostgreSQL URL for a dedicated read-only role |

The role needs schema usage plus SELECT on `supabase_migrations.schema_migrations` only. It must not have DDL, DML, role-management, or unrelated project access.

### `production-backup`

| Secret | Purpose |
|---|---|
| `PRODUCTION_BACKUP_DB_USER` | Dedicated PostgreSQL backup username |
| `PRODUCTION_BACKUP_DB_PASSWORD` | Password for the backup identity |
| `PRODUCTION_BACKUP_GPG_PASSPHRASE` | Passphrase for encrypted backup artifacts |

Use a dedicated backup identity with the minimum permissions required by the existing `pg_dump` backup. The username and password are passed to the script as `VZG_DB_USER` and `VZG_DB_PASSWORD`.

Before the first backup, verify the session-pooler host and pooler index against Supabase Dashboard → Connect. The value `aws-0-eu-central-1.pooler.supabase.com:5432` and index 0 are documented assumptions, not a confirmed production endpoint. Verify that the backup can be restored before removing old credentials.

### `production-db`

| Secret | Purpose |
|---|---|
| `PRODUCTION_DB_URL` | Dedicated PostgreSQL URL for transactional migration apply |
| `PRODUCTION_DB_USER` | Username used by the owner-approved production schema dry-run |
| `PRODUCTION_DB_PASSWORD` | Password used by that dry-run |

These credentials allow schema writes. They must never be exposed to ordinary CI, pull-request jobs, local agents, or MCP servers. The Environment's required reviewer is the approval boundary.

### `production-ops`

| Secret | Purpose |
|---|---|
| `PRODUCTION_OPS_HORIZON_BASE_URL` | HORIZON service base URL |
| `PRODUCTION_OPS_NOTIFICATIONS_CRON_SECRET` | Notifications and affiliate reconciliation endpoint secret |
| `PRODUCTION_OPS_AGENT_RUNS_WORKER_SECRET` | Agent Runs dispatch secret |

These secrets are used only by scheduled/manual operational workflows on `main`.

## 4. Create three separate database identities

Create and validate three different PostgreSQL roles/credentials:

1. **Ledger reader:** SELECT on the migration ledger only.
2. **Backup role:** minimum permissions required to create a consistent, restorable backup.
3. **Migration writer:** the permissions needed for owner-approved schema migrations.

Do not reuse the Supabase service role, a project superuser, or one shared credential for all three jobs. Do not send passwords or connection strings in chat, issues, commits, PR descriptions, or logs.

## 5. Safe activation order

1. Complete the existing `HORIZON-main-protection` ruleset: final required check `Required PR and CI gates`, one approval, Code Owner review, stale-review dismissal, latest-push approval, conversation resolution, and up-to-date branches. The live read-back must confirm these values.
2. Create the four Environments above, all restricted to branch `main`.
3. Create and test the three least-privilege database identities. Verify the Supabase session-pooler endpoint from the Dashboard's Connect panel.
4. Add the secrets to their corresponding Environments. Do not add them as repository-wide secrets.
5. Rotate old repository-level database credentials only after the new roles and environment credentials are validated. Treat old repository-level credentials as available to repository writers and workflows that can read them.
6. Verify that a scheduled encrypted backup is restorable and that the read-only ledger connection works. Do not remove old repository secrets until replacement workflows have succeeded and no other workflow still references them.
7. Only then change PR #274 from Draft to Ready for review and merge it after its CI passes. The PR contains the migration planner, audit, backup and approval-gated workflows.
8. After #274 is merged, run **Actions → HORIZON migration ledger audit**. This workflow is read-only and compares all repository migration files against the actual production ledger.
9. Review the complete pending-migration plan and the encrypted backup artifact. Only then approve a `production-db` apply job. The workflow re-checks the ledger after approval and again under a transaction-scoped advisory lock.
10. Verify the migration ledger and expected schema objects after the approved apply. Never use Supabase MCP or an ad-hoc Dashboard SQL session for this migration.

The migration `20261208100000_welcome_desk_checklist_due_assignee.sql` has **not** been confirmed as applied or pending in production. The read-only audit must establish its state.

## 6. Rotation of old repository secrets

The revised workflows use Environment secret names instead of the former repository-level names. Only after the replacement workflows are confirmed, check whether these old secrets are still used elsewhere and then rotate/remove them as appropriate:

- `SUPABASE_DB_URL`
- `VZG_DB_PASSWORD`
- `BACKUP_GPG_PASSPHRASE`
- `HORIZON_BASE_URL`
- `NOTIFICATIONS_CRON_SECRET`
- `AGENT_RUNS_WORKER_SECRET`

Never paste secret values into issues, pull requests, workflow summaries, logs, or chat.

## 7. Safety boundaries

- No production database read, backup, or schema migration has been performed by preparing these PRs.
- A missing Environment or secret must fail closed; never add a fallback to repository-level production credentials.
- The ledger-read role must not be reused for backup or apply.
- The backup credential must not be reused for application writes.
- Repository-level secrets are not protected merely because workflows are currently expected to run from `main`.
- For manual single-file apply, the workflow first validates on disposable PostgreSQL and takes an encrypted backup; it permits only the earliest pending migration. `apply=false` does not request production approval.
