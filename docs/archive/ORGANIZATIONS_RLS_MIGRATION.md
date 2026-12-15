> ARCHIVED 2026-12-15: superseded, do not follow. Current rules: AGENTS.md, docs/REPO_MAP.md.

# Organizations / RLS and audit retention migration

Status: **local only**. Validated on a local PostgreSQL 17 database. It has not
been applied to staging or production. Staging was skipped by owner decision
and local tests are the gate. Production apply needs a fresh manual `pg_dump`
backup and a dry run first (see "Rollout").

## Files

| File | Purpose |
| --- | --- |
| `supabase/migrations/20261112090000_horizon_organizations_rls.sql` | organizations, memberships, roles, opt-in case sharing, child inheritance, `private` helpers |
| `supabase/migrations/20261112090100_horizon_audit_events_retention.sql` | audit trail survives deletion, pseudonym, append-only, retention flag, `organization_id` |
| `supabase/rollback/20261112090100_horizon_audit_events_retention.rollback.sql` | rollback of the audit migration (run first) |
| `supabase/rollback/20261112090000_horizon_organizations_rls.rollback.sql` | rollback of the organizations migration (run second) |
| `supabase/tests/rls/horizon_organizations_isolation.sql` | behavioral tenant-isolation test (rolls back) |
| `supabase/tests/rls/horizon_audit_events_append_only.sql` | behavioral audit test (rolls back) |
| `lib/horizon/organizations/migration-contract.test.ts` | vitest contract test over the SQL |
| `lib/horizon/organizations/contract.ts` | role constants shared by app code |
| `lib/office/supabase/database.ts` | types: new tables, `organization_id`, audit columns |

## Model

* `organizations(id, name, created_by, created_at)`
* `organization_members(organization_id, user_id, role)`, where `role` is one
  of `owner | admin | member | worker`. The primary key is
  `(organization_id, user_id)`.
* `create_organization(p_name)` is the RPC that creates the organization and
  makes the caller its first owner, in one transaction.

| Capability | owner | admin | member | worker |
| --- | :-: | :-: | :-: | :-: |
| See the organization row | ✓ | ✓ | ✓ | ✓ |
| See the roster | ✓ | ✓ | ✓ | only own row |
| Rename the organization | ✓ | ✓ | – | – |
| Add, change or remove non-owners | ✓ | ✓ | – | – |
| Add, change or remove owners | ✓ | – | – | – |
| Read cases shared with the org, and their children | ✓ | ✓ | ✓ | only own |
| Read the audit trail of shared cases | ✓ | ✓ | – | only own |
| Write to someone else's case | – | – | – | – |
| Leave the organization | ✓ (not as the last owner) | ✓ | ✓ | ✓ |

## Case sharing

* `cases.organization_id` is `NULL` for every existing B2C case. The migration
  does not touch existing rows.
* Sharing is **opt-in** and happens **only when the case is created**:
  * `authenticated` has an INSERT grant on the column and no UPDATE grant;
  * a RESTRICTIVE insert policy lets the case owner share only into an
    organization they belong to;
  * a trigger makes the value immutable, and it binds `service_role` too.
* Organization staff see a shared case only **while the case owner is still a
  member**. When a worker leaves, the employer's view of their cases ends at
  once. The worker always keeps their own access.
* Private cases are never visible to an organization.
* The child tables get `organization_id` copied from their case by a
  `BEFORE INSERT` trigger. For `approvals` it is copied from the draft. Clients
  cannot set it, and nobody can change it:
  `source_documents`, `document_pages`, `document_translations`,
  `case_messages`, `extracted_facts`, `correspondence_drafts`, `approvals`,
  `tasks`.
* Out of scope: `agent_runs`, `business_*`, `platform_*` and storage objects.
  Storage objects stay owner-only for now.

## Audit retention

* The old cascading FKs are replaced:
  * `actor_id` → `auth.users` changes to `on delete set null`, and `actor_id`
    becomes nullable;
  * a new plain `case_id` → `cases` FK uses `on delete set null`;
  * the compound `(case_id, actor_id)` → `cases(id, owner_id)` FK is kept so
    nobody can forge an event onto another user's case. Its action is now
    `on delete set null (case_id)`, which needs PostgreSQL 15 or newer.
* `case_ref` keeps the original case id. It is backfilled, set by trigger and
  never changed.
* When a user is deleted, a `BEFORE DELETE` trigger on `auth.users` writes one
  random `deleted-user-<32 hex>` pseudonym to all of their events. The value is
  not derived from the user id or e-mail and is not stored anywhere else.
* The table is append-only:
  * UPDATE is rejected, except for the FK-driven transitions (`case_id` → NULL,
    `actor_id` → NULL, and writing the pseudonym once);
  * DELETE and TRUNCATE are rejected unless the transaction sets
    `set local horizon.audit_retention_purge = 'on'`, which is meant for the
    retention job only;
  * `authenticated` has no UPDATE or DELETE grant.
* `organization_id` is copied from the case at insert. Owners and admins of the
  organization can read it. The column has no FK, so the audit row outlives the
  organization.

## Local verification

The commands below were run on PostgreSQL 17.11 on top of
`supabase/tests/rls/README_agent_runs_local_harness.sql`. The run also used a
small local stub for `storage.*` and `auth.jwt()`, which is not committed.

1. All 60 migrations applied from scratch. A second apply of the two new
   migrations was a no-op.
2. Both new SQL tests pass on the fresh database.
3. Upgrade path: legacy B2C data was seeded, then the two migrations were
   applied:
   * row counts were identical before and after;
   * no row got an `organization_id`;
   * `case_ref` was backfilled;
   * the owner could still read their data;
   * both tests pass.
4. Negative tests: 16 deliberate weakenings were each applied to a copy of the
   database, one at a time, and every one made the matching test fail. They
   included dropping a policy or trigger, a permissive policy, putting the
   cascades back, and admins being able to grant owner.
5. Rollback (audit, then organizations) restores the schema. The only
   difference is that the duplicate `audit_events_case_id_actor_id_fkey` from
   the baseline is not re-created, because it is identical to
   `audit_events_case_owner_fk`. Data was preserved. Re-applying the migrations
   and re-running the tests passes. The audit rollback refuses to run once
   pseudonymized rows exist.
6. Existing RLS tests:
   * `horizon_case_engine_isolation.sql` and `kintex_b2c_isolation.sql` fail
     **on unmodified `main` too**, with the same errors. They expect a
     different error code or path; it is not a data leak.
   * All the others pass.

## Risks / open points

* Production may differ from the repository. The reconcile migrations exist
  for exactly that reason. The audit FK replacement drops whatever FKs to
  `auth.users`/`cases` it finds, by catalog lookup rather than by name.
* The trigger on `auth.users` must be accepted by the Supabase project. This
  is normally allowed, but it was not verified because staging was skipped.
* PostgreSQL 15 or newer is required for `on delete set null (case_id)`.
* The dry-run step of the `HORIZON Apply Migration` workflow validates a single
  file on top of the minimal harness only. These migrations depend on
  `public.cases` and earlier tables, so that validation step is expected to
  fail for them, even though the migration itself is fine. Before using the
  workflow, either extend the validation to apply the earlier migrations or
  apply manually in one transaction after a backup.
* Not in scope: organization access to storage objects, invitations, UI, and
  billing.
* Legal: this does not replace a DPA (Art. 28 DSGVO) with each employer, the
  §87 BetrVG co-determination check, or a retention period decision for the
  purge job.

## Rollout (each step needs explicit owner approval)

1. Review the PR. Do not merge without review.
2. Take a manual `pg_dump` backup, because the Free plan has no backups.
3. Do a dry run, then apply `20261112090000` and then `20261112090100`, each in
   one transaction.
4. Run both SQL tests against production with disposable users. They roll
   back.
5. Rollback: run the audit rollback first, then the organizations rollback.
