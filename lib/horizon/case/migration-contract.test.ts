import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { CASE_MODULES, HORIZON_CASE_STATUSES } from "./contract"
import { LEGACY_CASE_STATUSES } from "./lifecycle"

const root = process.cwd()
const read = (relativePath: string) => readFileSync(join(root, relativePath), "utf8")

const engineMigration = read("supabase/migrations/20260919150000_horizon_case_engine.sql")
const auditReconcile = read("supabase/migrations/20260920090000_horizon_audit_events_reconcile.sql")
const rlsReconcile = read("supabase/migrations/20260920090100_horizon_case_engine_rls_policies.sql")
const draftFix = read("supabase/migrations/20260920090200_horizon_draft_review_status_fix.sql")
const spineMigration = read("supabase/migrations/20260909112037_kintex_assistant_baseline.sql")
const isolationTest = read("supabase/tests/rls/horizon_case_engine_isolation.sql")
const repository = [
  "lib/horizon/case/repository.ts",
  "lib/horizon/case/repository/audit.ts",
  "lib/horizon/case/repository/cases.ts",
  "lib/horizon/case/repository/documents.ts",
  "lib/horizon/case/repository/facts.ts",
  "lib/horizon/case/repository/messages.ts",
  "lib/horizon/case/repository/drafts.ts",
  "lib/horizon/case/repository/tasks.ts",
  "lib/horizon/case/repository/context.ts",
  "lib/horizon/case/repository/facade.ts",
  ].map(read).join("\n")
const idempotencyMigration = read("supabase/migrations/20261105120000_service_request_id_idempotency.sql")
const idempotencyTest = read("supabase/tests/rls/service_request_id_idempotency.sql")
const artifactIdempotencyMigration = read("supabase/migrations/20261106160000_service_request_artifact_idempotency.sql")
const artifactIdempotencyTest = read("supabase/tests/rls/service_request_artifact_idempotency.sql")

const reconciliationMigrations = [auditReconcile, rlsReconcile, draftFix]
const horizonMigrations = [engineMigration, ...reconciliationMigrations]

/**
 * Strips `--` line comments so security assertions test executable SQL rather
 * than prose. Without this, a comment that merely quotes a forbidden pattern
 * would fail the test and a comment that hides one would pass it.
 */
const stripSqlComments = (sql: string) =>
  sql
    .split("\n")
    // `readFileSync()` preserves CRLF on Windows. `.*$` does not consume the
    // final `\r` in that form, so it left an entire `-- …` comment behind and
    // made the security assertion inspect prose instead of SQL.
    .map((line) => line.replace(/--[\s\S]*$/, ""))
    .join("\n")

const executableRls = stripSqlComments(rlsReconcile)

const canonicalTables = [
  "cases",
  "source_documents",
  "document_pages",
  "extracted_facts",
  "case_messages",
  "correspondence_drafts",
  "approvals",
  "tasks",
  "audit_events",
]

describe("canonical spine is owner-scoped in the database", () => {
  it("enables RLS on every canonical table", () => {
    for (const table of canonicalTables) {
      expect(spineMigration).toContain(`alter table public.${table} enable row level security`)
    }
  })

  it("keeps the read policies scoped to auth.uid()", () => {
    // approvals and audit_events key on a differently named owner column.
    expect(spineMigration).toContain("public.cases for select to authenticated using ((select auth.uid())=owner_id)")
    expect(spineMigration).toContain("public.extracted_facts for select to authenticated using ((select auth.uid())=owner_id)")
    expect(spineMigration).toContain("public.correspondence_drafts for select to authenticated using ((select auth.uid())=owner_id)")
    expect(spineMigration).toContain("public.approvals for select to authenticated using ((select auth.uid())=user_id)")
    expect(spineMigration).toContain("public.audit_events for select to authenticated using ((select auth.uid())=actor_id)")
  })

  it("never grants select to anon on the canonical spine", () => {
    expect(spineMigration).not.toMatch(/grant\s+[^;]*\bon public\.cases to anon/)
    expect(engineMigration).not.toMatch(/to anon/)
    expect(engineMigration).not.toMatch(/to public/)
    for (const migration of reconciliationMigrations) {
      expect(migration).not.toMatch(/to anon/)
      expect(migration).not.toMatch(/\bto public\b(?!\s+\.)/)
    }
  })
})

describe("reconciliation migrates live-production corrections into the repo", () => {
  it("declares neither a policy nor a grant that is already covered", () => {
    // The reconciliation must be idempotent so it can run against both a fresh
    // database and the already-reconciled production project.
    expect(auditReconcile).toContain("create table if not exists public.audit_events")
    expect(auditReconcile).toContain("if not exists")
    expect(rlsReconcile).toContain("if not exists")
    expect(rlsReconcile).toContain("pg_policies")
  })

  it("creates the write policies production needed rather than only granting columns", () => {
    for (const policy of [
      "source_documents_insert_own",
      "extracted_facts_insert_own",
      "extracted_facts_update_own",
      "case_messages_insert_own",
      "correspondence_drafts_insert_own",
      "correspondence_drafts_update_own",
      "approvals_insert_own",
      "tasks_insert_own",
      "tasks_update_own",
      "audit_events_insert_own",
    ]) {
      expect(rlsReconcile).toContain(policy)
    }
  })

  it("scopes every reconciliation policy to auth.uid() and authenticated only", () => {
    expect(executableRls).not.toContain("using (true)")
    expect(executableRls).not.toContain("with check (true)")
    expect(executableRls).not.toContain("for all to authenticated")

    // Policies are created via `execute format(..)`, so the count comes from the
    // values lists rather than from literal `create policy` statements.
    const policyNames = executableRls.match(/'[a-z_]+_own'/g) ?? []
    expect(policyNames).toHaveLength(11)

    // Both generated statements must pin the role and the owner predicate.
    expect(executableRls).toContain("for insert to authenticated with check ((select auth.uid())")
    expect(executableRls).toContain(
      "for update to authenticated using ((select auth.uid()) = %I) with check ((select auth.uid()) = %I)",
    )
  })

  it("never builds a predicate from caller-supplied input", () => {
    // The owner column is a fixed literal per table, so format() cannot
    // interpolate anything attacker-controlled into the policy.
    const ownerColumns = rlsReconcile.match(/'owner_id'|'user_id'|'actor_id'/g) ?? []
    expect(ownerColumns.length).toBeGreaterThanOrEqual(11)
    expect(rlsReconcile).not.toMatch(/target\.\w+\s*=/)
  })

  it("keeps the forbidden-pattern check meaningful on real SQL", () => {
    // Sanity-check the comment stripper itself: a genuine `using (true)` policy
    // must still be detected, so the assertion above is not vacuously true.
    expect(stripSqlComments("create policy x on t for select using (true);")).toContain("using (true)")
    expect(stripSqlComments("-- using (true)")).not.toContain("using (true)")
  })

  it("adds the case write grants the engine needs for institution and deadline", () => {
    expect(rlsReconcile).toContain("grant insert (institution, deadline, horizon_status, horizon_module)")
    expect(rlsReconcile).toContain("grant update (")
    expect(rlsReconcile).toContain("institution, deadline")
  })

  it("keeps draft content immutable while allowing review_status to change", () => {
    expect(draftFix).toContain("create or replace function public.reject_draft_update()")
    expect(draftFix).toContain("- 'review_status'")
    expect(draftFix).toContain("is distinct from")
    // The trigger itself must not be recreated, which would risk duplicate firing.
    expect(draftFix).not.toContain("create trigger")
    expect(draftFix).not.toContain("drop trigger")
  })

  it("only ever removes review_status from the compared row", () => {
    // Guards against a rewrite that strips a content field and silently allows
    // approved bodies to be edited in place.
    const stripped = draftFix.match(/- '([a-z_]+)'/g) ?? []
    expect(stripped).toEqual(["- 'review_status'", "- 'review_status'"])
  })

  it("contains no destructive statement in any reconciliation", () => {
    for (const migration of reconciliationMigrations) {
      expect(migration).not.toMatch(/drop\s+table/i)
      expect(migration).not.toMatch(/drop\s+column/i)
      expect(migration).not.toMatch(/drop\s+policy/i)
      expect(migration).not.toMatch(/drop\s+trigger/i)
      expect(migration).not.toMatch(/delete\s+from/i)
      expect(migration).not.toMatch(/truncate/i)
      expect(migration).not.toMatch(/alter\s+column[^;]*rename/i)
      expect(migration).not.toMatch(/grant\s+all\s+on\s+public\.\w+\s+to\s+authenticated/i)
      expect(migration).not.toMatch(/grant\s+delete/i)
    }
  })

  it("keeps the platform compatibility family untouched in every migration", () => {
    for (const migration of [engineMigration, ...reconciliationMigrations]) {
      expect(migration).not.toContain("platform_cases")
      expect(migration).not.toContain("platform_tasks")
      expect(migration).not.toContain("platform_audit_events")
    }
  })
})

describe("P5 migration is additive and does not weaken security", () => {
  it("adds the canonical columns without touching legacy ones", () => {
    expect(engineMigration).toContain("add column if not exists horizon_status text")
    expect(engineMigration).toContain("add column if not exists horizon_module text")
  })

  it("drops nothing, renames nothing, and deletes no policy", () => {
    expect(engineMigration).not.toMatch(/drop\s+table/i)
    expect(engineMigration).not.toMatch(/drop\s+column/i)
    expect(engineMigration).not.toMatch(/drop\s+policy/i)
    expect(engineMigration).not.toMatch(/alter\s+column[^;]*rename/i)
    expect(engineMigration).not.toMatch(/rename\s+to/i)
    expect(engineMigration).not.toMatch(/delete\s+from/i)
    expect(engineMigration).not.toMatch(/truncate/i)
  })

  it("grants only column-scoped privileges, never a table-wide grant", () => {
    // `grant all` or a bare `grant select on t to authenticated` would widen access.
    expect(engineMigration).not.toMatch(/grant\s+all/i)
    expect(engineMigration).not.toMatch(/grant\s+select\s+on\s+public\.\w+\s+to\s+authenticated/i)
    expect(engineMigration).not.toMatch(/grant\s+delete/i)
    expect(engineMigration).not.toMatch(/service_role/)
  })

  it("constrains the new columns to the canonical vocabularies", () => {
    for (const status of HORIZON_CASE_STATUSES) {
      expect(engineMigration).toContain(`'${status}'`)
    }
    for (const caseModule of CASE_MODULES) {
      expect(engineMigration).toContain(`'${caseModule}'`)
    }
  })

  it("keeps the legacy status vocabulary consistent with the live CHECK constraint", () => {
    for (const status of LEGACY_CASE_STATUSES) {
      expect(spineMigration).toContain(`'${status}'`)
    }
  })

  it("leaves the platform compatibility family untouched", () => {
    expect(engineMigration).not.toContain("platform_cases")
    expect(engineMigration).not.toContain("platform_tasks")
    expect(engineMigration).not.toContain("platform_audit_events")
  })
})

describe("repository enforces ownership in every operation", () => {
  const sourceScopedTables = [
    "cases",
    "source_documents",
    "extracted_facts",
    "case_messages",
    "correspondence_drafts",
    "tasks",
    "audit_events",
  ]

  it("filters reads by the owning user", () => {
    // Every canonical read must carry either the owner_id or the acting-user filter.
    expect(repository).toContain('.eq("owner_id", this.userId)')
    expect(repository).toContain('.eq("actor_id", this.userId)')
    expect(repository).toContain('.eq("user_id", this.userId)')
    const ownerFilters = repository.match(/\.eq\("owner_id", this\.userId\)/g) ?? []
    expect(ownerFilters.length).toBeGreaterThanOrEqual(sourceScopedTables.length)
  })

  it("never uses a service-role client, so RLS is always in force", () => {
    expect(repository).not.toContain("createAdminClient")
    expect(repository).not.toContain("service_role")
    expect(repository).not.toContain("SERVICE_ROLE")
  })

  it("does not let a caller supply the owner id", () => {
    // Owner is always taken from the session; no public input carries it.
    expect(repository).not.toMatch(/input\.ownerId/)
    expect(repository).not.toMatch(/ownerId:\s*input/)
  })

  it("routes state changes through the transition table rather than free-form status writes", () => {
    expect(repository).toContain("nextCaseStatus(")
    expect(repository).toContain("is not allowed from")
  })
})

describe("isolation test covers every canonical table", () => {
  it("asserts per-table isolation for A and B", () => {
    for (const table of canonicalTables) {
      expect(isolationTest).toContain(`from public.${table}`)
    }
  })

  it("rolls back its fixtures and never commits", () => {
    expect(isolationTest.trimStart().startsWith("--")).toBe(true)
    expect(isolationTest).toContain("begin;")
    expect(isolationTest.trimEnd().endsWith("rollback;")).toBe(true)
  })

  it("checks read, cross-case write, ownership reassignment, and anon access", () => {
    expect(isolationTest).toContain("set local role authenticated")
    expect(isolationTest).toContain("set local role anon")
    expect(isolationTest).toContain("reassigned ownership")
    expect(isolationTest).toContain("approved B draft")
    expect(isolationTest).toContain("could not confirm own fact")
  })

  it("uses FOUND only inside a PL/pgSQL block", () => {
    // A top-level `if not found` is a SQL syntax error, not an RLS failure, so it
    // would abort the whole script before any assertion ran. Only an unindented
    // occurrence is top-level; an indented one is inside a block.
    expect(isolationTest).not.toMatch(/^if not found/m)

    const blocks = isolationTest.split(/do\s*\$\$/).slice(1)
    const blocksUsingFound = blocks.filter((block) => /if not found/.test(block.split("$$;")[0]))
    expect(blocksUsingFound).toHaveLength(1)
  })
})

describe("P6 text intake stays non-destructive", () => {
  const intake = read("lib/horizon/intake/text.ts")
  const repositorySource = repository

  it("admits text intake without dropping a database constraint", () => {
    // Text intake has no file to store, and `source_documents.mime` admits only
    // PDF/JPEG/PNG. Widening that CHECK would require dropping a constraint, so
    // the decision is to persist text on the message spine instead. A future
    // constraint drop is a schema change needing explicit owner authorization
    // and must not arrive silently inside a feature commit.
    for (const sql of horizonMigrations) {
      // Comments may quote the forbidden pattern to explain the decision, so the
      // assertion runs against executable SQL only.
      const executable = stripSqlComments(sql).toLowerCase()
      expect(executable).not.toContain("drop constraint")
      expect(executable).not.toMatch(/alter column .* drop/)
    }
    expect(intake).toContain("case_messages")
  })

  it("persists the supplied text instead of deriving facts from prose", () => {
    // Intake returns only { text, kind, characterCount }. It must not surface a
    // parsed date, amount or recipient, because guessing those from prose is
    // inventing facts.
    expect(intake).not.toContain("ExtractedFact")
    expect(intake).not.toContain("NewFactInput")
    expect(intake).not.toMatch(/new Date\(/)
    expect(intake).not.toMatch(/parseFloat|parseInt|Number\(/)
    // No date-like or amount-like pattern is matched out of the text.
    expect(intake).not.toMatch(/\\d\{2\}\.\\d\{2\}\.\\d\{4\}/)
  })

  it("bounds intake length to the stored column constraint", () => {
    expect(intake).toContain("TEXT_INTAKE_MAX_LENGTH = 30000")
    expect(spineMigration).toContain("check(length(content) between 1 and 30000)")
  })

  it("routes text intake through the owner-scoped case spine, not a service client", () => {
    expect(repositorySource).toContain("async addTextIntake(")
    expect(repositorySource).toContain("normalizeTextIntake(")
    const intakeMethod = repositorySource.split("async addTextIntake(")[1].split("async listMessages(")[0]
    expect(intakeMethod).toContain("getMine(caseId)")
    expect(intakeMethod).not.toContain("createAdminClient")
  })
})

describe("Service Request → Case idempotency is enforced in the database", () => {
  it("adds a partial unique index on (owner_id, service_request_id)", () => {
    expect(idempotencyMigration).toContain("create unique index if not exists cases_owner_service_request_id_uniq")
    expect(idempotencyMigration).toContain("on public.cases (owner_id, service_request_id)")
    // Partial: null request ids (every non-intake case) are outside the index.
    expect(idempotencyMigration).toContain("where service_request_id is not null")
    expect(idempotencyMigration).toContain("add column if not exists service_request_id text")
  })

  it("grants only the idempotency column, never a table-wide grant", () => {
    expect(idempotencyMigration).toContain("grant insert (service_request_id) on public.cases to authenticated")
    expect(idempotencyMigration).not.toMatch(/grant\s+all/i)
    expect(idempotencyMigration).not.toMatch(/grant\s+delete/i)
    expect(idempotencyMigration).not.toMatch(/to anon/)
  })

  it("checks for existing duplicates before creating the index and mutates nothing", () => {
    // The pre-flight must be present and read-only: it raises, it never deletes.
    expect(idempotencyMigration).toContain("having count(*) > 1")
    expect(idempotencyMigration).toContain("raise exception")
    expect(idempotencyMigration).not.toMatch(/delete\s+from/i)
    expect(idempotencyMigration).not.toMatch(/truncate/i)
    expect(idempotencyMigration).not.toMatch(/drop\s+(table|column|constraint|index)/i)
    expect(idempotencyMigration).not.toMatch(/update\s+public\.cases/i)
  })

  it("adds the column before the pre-flight reads it, so a first run does not fail", () => {
    // Regression guard: the duplicate pre-flight reads `service_request_id`. On a
    // first run the column does not exist yet, so the ALTER TABLE must come first.
    // Asserted on executable SQL (comments stripped), because the ordering is a
    // property of the statements, not of the prose around them.
    const executable = stripSqlComments(idempotencyMigration)

    const addColumnAt = executable.indexOf("add column if not exists service_request_id")
    expect(addColumnAt).toBeGreaterThan(-1)

    // The pre-flight is the only `do $$` block; find the first read of the column
    // inside it.
    const preflightAt = executable.indexOf("do $$")
    expect(preflightAt).toBeGreaterThan(-1)
    const firstReferenceInPreflight = executable.indexOf("service_request_id", preflightAt)
    expect(firstReferenceInPreflight).toBeGreaterThan(preflightAt)

    expect(addColumnAt).toBeLessThan(firstReferenceInPreflight)
  })

  it("still raises rather than silently proceeding when duplicate pairs exist", () => {
    const executable = stripSqlComments(idempotencyMigration)
    // The guard is a real `raise exception` inside the `do $$` block, not a notice.
    expect(executable).toContain("if dup_pairs > 0 then")
    expect(executable).toContain("raise exception")
    expect(executable).not.toMatch(/raise\s+notice/i)
  })

  it("is idempotent so it is safe to re-run", () => {
    const executable = stripSqlComments(idempotencyMigration)
    expect(idempotencyMigration).toContain("if not exists")
    expect(executable).not.toMatch(/create unique index(?!\s+if not exists)/)
    expect(executable).toContain("create unique index if not exists cases_owner_service_request_id_uniq")
  })

  it("leaves the platform compatibility family untouched", () => {
    expect(idempotencyMigration).not.toContain("platform_cases")
  })

  it("ships an SQL test that proves exactly one case per owner and request id", () => {
    expect(idempotencyTest).toContain("begin;")
    expect(idempotencyTest.trimEnd().endsWith("rollback;")).toBe(true)
    expect(idempotencyTest).toContain("unique_violation")
    expect(idempotencyTest).toContain("set local role authenticated")
    expect(idempotencyTest).toContain("service_request_id is null")
  })
})


describe("Service Request artifacts are protected by per-artifact idempotency keys", () => {
  it("adds nullable keys and unique owner-scoped indexes for facts, messages and audit events", () => {
    for (const table of ["extracted_facts", "case_messages", "audit_events"]) {
      expect(artifactIdempotencyMigration).toContain(`alter table public.${table}`)
      expect(artifactIdempotencyMigration).toContain("add column if not exists idempotency_key text")
    }
    expect(artifactIdempotencyMigration).toContain("on public.extracted_facts (owner_id, idempotency_key)")
    expect(artifactIdempotencyMigration).toContain("on public.case_messages (owner_id, idempotency_key)")
    expect(artifactIdempotencyMigration).toContain("on public.audit_events (actor_id, idempotency_key)")
  })

  it("grants only the new insert column and never constrains fact business keys", () => {
    expect(artifactIdempotencyMigration).toContain("grant insert (idempotency_key) on public.extracted_facts to authenticated")
    expect(artifactIdempotencyMigration).toContain("grant insert (idempotency_key) on public.case_messages to authenticated")
    expect(artifactIdempotencyMigration).toContain("grant insert (idempotency_key) on public.audit_events to authenticated")
    expect(artifactIdempotencyMigration).not.toMatch(/unique\s*\([^)]*case_id\s*,\s*key\s*\)/i)
    expect(artifactIdempotencyMigration).not.toMatch(/grant\s+all/i)
    expect(artifactIdempotencyMigration).not.toMatch(/grant\s+delete/i)
    expect(artifactIdempotencyMigration).not.toMatch(/to anon/)
  })

  it("is additive and ships a rollback-only SQL test for uniqueness and authenticated grants", () => {
    expect(artifactIdempotencyMigration).not.toMatch(/drop\s+(table|column|policy|index)/i)
    expect(artifactIdempotencyMigration).not.toMatch(/delete\s+from/i)
    expect(artifactIdempotencyTest).toContain("begin;")
    expect(artifactIdempotencyTest.trimEnd().endsWith("rollback;")).toBe(true)
    expect(artifactIdempotencyTest).toContain("unique_violation")
    expect(artifactIdempotencyTest).toContain("set local role authenticated")
  })
})
