import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const root = process.cwd()
const migration = readFileSync(join(root, "supabase/migrations/20261114090000_vollmacht_center.sql"), "utf8")
const rlsTest = readFileSync(join(root, "supabase/tests/rls/vollmacht_ownership.sql"), "utf8")
const executable = migration.split("\n").map((line) => line.replace(/--[\s\S]*$/, "")).join("\n").toLowerCase()

const tables = [
  "vollmacht_templates",
  "vollmacht_documents",
  "vollmacht_events",
  "vollmacht_provider_contacts",
  "vollmacht_campaign_events",
]

describe("Vollmacht schema security contract", () => {
  it("is an additive prepared migration and enables RLS on every new table", () => {
    for (const table of tables) {
      expect(executable).toContain(`create table if not exists public.${table}`)
      expect(executable).toContain(`alter table public.${table} enable row level security`)
    }
    expect(migration).toContain("not applied by the implementation task")
    expect(executable).not.toMatch(/drop\s+(table|column|policy|trigger|index)/)
  })

  it("limits document and campaign mutation to server-controlled paths", () => {
    expect(executable).not.toMatch(/grant\s+[^;]*\binsert\b[^;]*on public\.vollmacht_documents\s+to authenticated/)
    expect(executable).not.toMatch(/grant\s+[^;]*\bdelete\b[^;]*on public\.vollmacht_documents\s+to authenticated/)
    expect(executable).not.toMatch(/grant\s+[^;]*\binsert\b[^;]*on public\.vollmacht_campaign_events\s+to authenticated/)
    expect(executable).toContain("(select auth.uid()) = user_id")
    expect(executable).toContain("signed_vollmacht_evidence_is_immutable")
    expect(executable).toContain("current_user <> 'service_role'")
  })

  it("locks legal content and signature authorization behind service-only routines", () => {
    expect(executable).toContain("template_content_is_versioned_and_immutable")
    expect(executable).toContain("template_approval_requires_service_role")
    expect(executable).toContain("signature_requires_server_authorization")
    expect(executable).toContain("send_record_requires_server_authorization")
    expect(executable).toContain("retention_job_requires_service_role")
    expect(executable).toContain("interval '90 days'")
  })

  it("includes a disposable-database ownership test without applying it", () => {
    expect(rlsTest).toContain("set local role authenticated")
    expect(rlsTest).toContain("customer B must not see customer A document")
    expect(rlsTest).toContain("rollback;")
    expect(rlsTest).toContain("not executed here")
  })
})
