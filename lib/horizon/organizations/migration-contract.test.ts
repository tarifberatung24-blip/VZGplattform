import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import {
  AUDIT_ACTOR_PSEUDONYM_PATTERN,
  AUDIT_RETENTION_PURGE_SETTING,
  ORGANIZATION_AUDIT_READER_ROLES,
  ORGANIZATION_CASE_READER_ROLES,
  ORGANIZATION_ROLES,
  isOrganizationRole,
} from "./contract"

const root = process.cwd()
const read = (relativePath: string) => readFileSync(join(root, relativePath), "utf8")
const stripSqlComments = (sql: string) =>
  sql
    .split("\n")
    .map((line) => line.replace(/--[\s\S]*$/, ""))
    .join("\n")

const orgMigration = stripSqlComments(read("supabase/migrations/20261112090000_horizon_organizations_rls.sql"))
const auditMigration = stripSqlComments(read("supabase/migrations/20261112090100_horizon_audit_events_retention.sql"))
const orgRollback = read("supabase/rollback/20261112090000_horizon_organizations_rls.rollback.sql")
const auditRollback = read("supabase/rollback/20261112090100_horizon_audit_events_retention.rollback.sql")
const orgTest = read("supabase/tests/rls/horizon_organizations_isolation.sql")
const auditTest = read("supabase/tests/rls/horizon_audit_events_append_only.sql")
const databaseTypes = read("lib/office/supabase/database.ts")

const childTables = [
  "source_documents",
  "document_pages",
  "document_translations",
  "case_messages",
  "extracted_facts",
  "correspondence_drafts",
  "approvals",
  "tasks",
]

describe("organizations migration contract", () => {
  it("keeps the TypeScript roles identical to the SQL CHECK constraint", () => {
    const check = orgMigration.match(/role in \(([^)]*)\)/)
    expect(check).not.toBeNull()
    const sqlRoles = check![1].split(",").map((r) => r.trim().replace(/'/g, ""))
    expect(sqlRoles).toEqual([...ORGANIZATION_ROLES])
    expect(databaseTypes).toContain("export type OrganizationRole = 'owner' | 'admin' | 'member' | 'worker'")
    expect(isOrganizationRole("worker")).toBe(true)
    expect(isOrganizationRole("superadmin")).toBe(false)
  })

  it("enables RLS on the new tables and never grants anon", () => {
    expect(orgMigration).toContain("alter table public.organizations enable row level security")
    expect(orgMigration).toContain("alter table public.organization_members enable row level security")
    expect(orgMigration).not.toMatch(/grant[^;]*\bto\s+anon\b/i)
    expect(orgMigration).not.toMatch(/using\s*\(\s*true\s*\)/i)
    expect(auditMigration).not.toMatch(/using\s*\(\s*true\s*\)/i)
  })

  it("keeps policy helpers in the private schema as SECURITY DEFINER with an empty search_path", () => {
    for (const fn of ["has_org_role", "is_org_member", "org_shared_visible"]) {
      const body = orgMigration.slice(orgMigration.indexOf(`function private.${fn}(`))
      expect(body.slice(0, 400)).toMatch(/security definer\s+set search_path = ''/)
    }
    expect(orgMigration).toContain("revoke all on schema private from public, anon")
  })

  it("makes sharing opt-in at creation and immutable afterwards", () => {
    expect(orgMigration).toContain("grant insert (organization_id) on public.cases to authenticated")
    expect(orgMigration).not.toMatch(/grant update \([^)]*organization_id[^)]*\) on public\.cases/)
    expect(orgMigration).toMatch(/create policy cases_insert_org_membership on public\.cases\s+as restrictive for insert/)
    expect(orgMigration).toContain("cases_organization_immutable")
  })

  it("limits shared-case reads to staff roles and audit reads to owner/admin", () => {
    expect(orgMigration).toContain(
      `private.has_org_role(p_organization_id, array[${ORGANIZATION_CASE_READER_ROLES.map((r) => `'${r}'`).join(",")}])`,
    )
    expect(auditMigration).toContain(
      `private.has_org_role(organization_id, array[${ORGANIZATION_AUDIT_READER_ROLES.map((r) => `'${r}'`).join(",")}])`,
    )
  })

  it("inherits organization_id on every canonical child table", () => {
    for (const table of childTables) {
      expect(orgMigration).toContain(`('${table}',`)
    }
    expect(orgMigration).toContain("private.inherit_case_organization()")
  })
})

describe("audit_events retention contract", () => {
  it("no longer cascades audit events away with the user or the case", () => {
    expect(auditMigration).toMatch(/foreign key \(actor_id\) references auth\.users\(id\) on delete set null/)
    expect(auditMigration).toMatch(/foreign key \(case_id\) references public\.cases\(id\) on delete set null/)
    expect(auditMigration).toMatch(/on delete set null \(case_id\)/)
    expect(auditMigration).not.toMatch(/on delete cascade/i)
  })

  it("is append-only with an explicit retention flag", () => {
    expect(auditMigration).toContain("before update or delete on public.audit_events")
    expect(auditMigration).toContain("before truncate on public.audit_events")
    expect(auditMigration).toContain(`current_setting('${AUDIT_RETENTION_PURGE_SETTING}', true)`)
    expect(auditMigration).toContain("revoke update, delete, truncate on public.audit_events from anon, authenticated")
  })

  it("stores a random pseudonym in the documented format", () => {
    expect(AUDIT_ACTOR_PSEUDONYM_PATTERN.test(`deleted-user-${"a".repeat(32)}`)).toBe(true)
    expect(AUDIT_ACTOR_PSEUDONYM_PATTERN.test("deleted-user-alice@example.com")).toBe(false)
    expect(auditMigration).toContain("'deleted-user-' || replace(gen_random_uuid()::text, '-', '')")
    expect(auditMigration).toContain("before delete on auth.users")
  })
})

describe("rollback and behavioral tests exist and are guarded", () => {
  it("refuses destructive rollbacks", () => {
    expect(auditRollback).toContain("ROLLBACK_BLOCKED")
    expect(orgRollback).toContain("ROLLBACK_BLOCKED")
  })

  it("ships SQL tests that roll back their fixtures", () => {
    for (const test of [orgTest, auditTest]) {
      expect(test.trimEnd().endsWith("rollback;")).toBe(true)
    }
  })
})
