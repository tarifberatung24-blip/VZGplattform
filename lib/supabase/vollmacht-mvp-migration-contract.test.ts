import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const root = process.cwd()
const migration = readFileSync(join(root, "supabase/migrations/20261117140000_vollmacht_mvp.sql"), "utf8")
const rlsTest = readFileSync(join(root, "supabase/tests/rls/vollmacht_organization.sql"), "utf8")
const executable = migration.replace(/--[^\n]*/g, "")

describe("Vollmacht MVP migration", () => {
  it("is prepared and not applied by this change", () => {
    expect(migration).toContain("Not applied to production")
    expect(executable).not.toMatch(/insert into public\.vollmacht_documents/i)
  })

  it("keeps reads limited to the customer and the owning organization", () => {
    expect(executable).toContain("vollmacht_documents_org_select")
    expect(executable).toContain("private.org_shared_visible(organization_id, user_id)")
    expect(executable).not.toMatch(/grant\s+insert[^;]*vollmacht_documents\s+to authenticated/i)
    expect(rlsTest).toContain("outsider can read an organization Vollmacht")
    expect(rlsTest).toContain("customer lost access")
    expect(rlsTest).toContain("rollback;")
  })

  it("records ready-to-send and revocation without a send integration", () => {
    expect(executable).toContain("'ready_to_send'")
    expect(executable).toContain("mark_vollmacht_ready_to_send")
    expect(executable).toContain("'sent', false")
    expect(executable).toContain("revoke_vollmacht_as_actor")
    expect(executable).toContain("'actorId', p_actor_id")
    expect(executable).not.toContain("send_mail")
  })

  it("allows expired beside draft, signed and revoked", () => {
    expect(executable).toContain("'draft', 'signed', 'revoked', 'expired'")
    expect(executable).toContain("old.status = 'signed' and new.status = 'expired'")
  })
})
