# GitHub Environments — owner setup

This document describes the owner-side configuration required by the production workflows.
The workflow files reference these environments and secrets, but this document does not
create GitHub Environments or prove that their protection rules are active.

Do not merge the production workflow changes until the main ruleset is active and all required
environments/secrets below are configured and tested. The owner's interactive Codespaces
accounts keep their existing Write permissions but must follow the branch/PR rules. A separate
GitHub App identity is needed only for a future fully unattended/headless writer. Do not add
production environment secrets while direct pushes to main are still possible.

## 1. Create the environments

Create these four environments in **Settings → Environments**. For every environment,
set deployment branches to **Selected branches → main**. Do not select "Protected branches
only" while branch protection has not yet been enabled.

| Environment | Required reviewers | Prevent self-review | Administrator bypass |
|---|---:|---:|---:|
| `production-db-read` | None | Off | Off |
| `production-backup` | None | Off | Off |
| `production-ops` | None | Off | Off |
| `production-db` | `tarifberatung24-blip` | **Off** | **Off** |

The repository must remain public for GitHub Free environment protection features.
If repository visibility or plan changes, re-check the availability and behaviour of
required reviewers before relying on them.

For `production-db`, keep the owner as the required reviewer. Do not enable Prevent
self-review: the owner may be the person who initiated the approved workflow. Do not allow
administrators to bypass the protection rule.

## 2. Add environment secrets

### `production-db-read`

| Secret | Purpose |
|---|---|
| `PRODUCTION_DB_READ_URL` | Postgres connection using a dedicated read-only role with SELECT on `supabase_migrations.schema_migrations` only |

The role needs schema usage plus SELECT on the migration ledger; it must not have DDL,
DML, role-management, or other project access.

### `production-backup`

| Secret | Purpose |
|---|---|
| `PRODUCTION_BACKUP_DB_USER` | Dedicated Postgres backup username |
| `PRODUCTION_BACKUP_DB_PASSWORD` | Password for the backup identity |
| `PRODUCTION_BACKUP_GPG_PASSPHRASE` | Passphrase used to encrypt backup artifacts |

Use a dedicated backup identity with the minimum permissions required for the existing
`pg_dump` backup. The username and password are passed to the backup script as
`VZG_DB_USER` and `VZG_DB_PASSWORD`. Before the first run, verify the session-pooler host and
pooler index (`aws-0-eu-central-1.pooler.supabase.com:5432`) against Supabase Dashboard →
Connect; the script documents index 0 as an assumption, not a confirmed production endpoint.
Validate that the role can create a consistent, restorable backup before removing the previous
credential.

### `production-db`

| Secret | Purpose |
|---|---|
| `PRODUCTION_DB_URL` | Dedicated Postgres URL used for transactional migration apply |
| `PRODUCTION_DB_USER` | Postgres username used by the owner-approved production schema dry-run |
| `PRODUCTION_DB_PASSWORD` | Password used by the owner-approved production schema dry-run |

These credentials allow schema writes. The environment's required reviewer is the
approval boundary. Do not expose them to ordinary CI, pull-request jobs, local agents,
or MCP servers.

### `production-ops`

| Secret | Purpose |
|---|---|
| `PRODUCTION_OPS_HORIZON_BASE_URL` | HORIZON service base URL |
| `PRODUCTION_OPS_NOTIFICATIONS_CRON_SECRET` | Notifications and affiliate reconciliation endpoint secret |
| `PRODUCTION_OPS_AGENT_RUNS_WORKER_SECRET` | Agent Runs dispatch secret |

These secrets are used only by scheduled/manual operational workflows on `main`.

## 3. Rotation and removal of old repository secrets

The existing workflow files use repository-level secrets. The revised workflows reference
only the environment secret names above.

Only after CODEOWNERS and the required CI check are merged, the active main ruleset blocks
direct pushes, and the production Environments are protected:

1. Rotate the database credentials that were previously available as repository-level
   secrets. Treat them as exposed to every repository writer and every workflow that could
   read them.
2. Create and validate the dedicated read-only ledger role and backup role.
3. Add the new secrets to their respective environments.
4. Verify the scheduled backup and the read-only migration plan using controlled workflow
   runs.
5. Remove obsolete repository-level secrets only after the new workflows succeed:
   `SUPABASE_DB_URL`, `VZG_DB_PASSWORD`, `BACKUP_GPG_PASSPHRASE`,
   `HORIZON_BASE_URL`, `NOTIFICATIONS_CRON_SECRET`, and
   `AGENT_RUNS_WORKER_SECRET`, if they are no longer used by any other workflow.

Do not paste secret values into issues, pull requests, workflow summaries, logs, or chat.

## 4. Safe rollout order

1. Preserve the owner's existing personal Codespaces accounts and their confirmed Write
   permissions. They must create branches and PRs and must not have ruleset bypass. For future
   fully unattended/headless writers, use a repository-scoped GitHub App identity instead of
   the owner's personal credentials. This is not a prerequisite for interactive Codespaces work.
2. Enable the Dependency Graph and repository security features. Set the Actions variable
   `HORIZON_DEPENDENCY_REVIEW_ENABLED=true`, then rerun PR #269 and verify that
   `Review dependency changes` succeeds instead of being skipped.
3. Before merging bootstrap PRs, activate the `main` ruleset using the existing GitHub Actions
   check named `check` as a temporary required status check. The current main commit has a
   successful run of this check. Configure the Admin bypass as **For pull requests only**;
   never grant bypass to the machine identity or GitHub Actions.
4. Merge PR #267 after manual owner review. The PR author is the owner account, so GitHub will
   not allow the owner to approve their own PR; use the Admin pull-request-only bypass. Verify
   both Supabase MCP configurations remain project-scoped and read-only.
5. After #267 merges, retarget PR #269 and PR #270 to `main`, refresh them as needed, and
   rerun CI. Merge #269 only after its CI, Dependency Review, migration guard, and
   `Required PR and CI gates` all pass. Use the same owner-only PR bypass for this
   owner-authored PR.
6. Replace the ruleset's temporary `check` requirement with the final required status check
   **Required PR and CI gates**. Confirm that check succeeds on main. Do not select the
   path-dependent migration job as a separate required status check.
7. Merge PR #270 after retargeting it to main and verifying the final required check passes.
8. Create the four Environments with deployment branch `main`. Set the
   `production-db` required reviewer to the owner, Prevent self-review OFF, and administrator
   bypass OFF.
9. Create and validate separate least-privilege database roles: ledger read-only, backup, and
   production schema writer. Add the environment secrets only after the ruleset is active and
   direct pushes to main are blocked.
10. Rotate the former repository-level database credentials only after the new roles and
    environment secrets are validated. Verify the scheduled backup and read-only ledger
    connection, then remove obsolete repository-level secrets after all replacement workflows
    are confirmed.
11. Only now merge PR #268. Keep its automatic apply job pending owner approval. Review the
    complete migration ledger plan and encrypted backup before approving the `production-db`
    job. The read-only workflow `HORIZON migration ledger audit` can be run manually after
    merge to inspect the repository/ledger comparison.
12. Verify the migration ledger and expected schema objects after the approved apply. Never
    use Supabase MCP or Dashboard SQL for this migration; the workflow records the exact
    canonical version/name in the same transaction.

For a manual one-file apply, the workflow first validates on disposable PostgreSQL, takes an
encrypted backup, then checks the full ledger and allows only the earliest pending migration.
`apply=false` does not request production approval.

## 5. Boundaries

- No production migration is applied by this setup document.
- The read-only plan role must not be reused for backup or apply.
- The backup credential must not be reused for application writes.
- Repository-level secrets must not be considered protected merely because workflows
  currently use them only from `main`.
- Environment secrets are not available until the environment protection rules pass.
- A missing environment or missing secret must fail closed; never add a fallback to
  repository-level production credentials.
