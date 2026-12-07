import { describe, expect, it } from "vitest"
import fs from "node:fs"
import path from "node:path"

describe("candidate documents migration contract (P0/P1)", () => {
  const migration = fs.readFileSync(path.resolve("supabase/migrations/20261207140000_welcome_desk_candidate_documents.sql"), "utf8")
  const corrective = fs.readFileSync(path.resolve("supabase/migrations/20261207154000_welcome_desk_candidate_documents_guard_fix.sql"), "utf8")

  it("adds composite unique target before composite FK", () => {
    expect(migration).toContain("welcome_desk_hiring_candidates_id_org_unique")
    expect(migration.indexOf("welcome_desk_hiring_candidates_id_org_unique")).toBeLessThan(migration.indexOf("welcome_desk_candidate_documents_owner_candidate_org_fk"))
  })

  it("guard blocks ready paper signatures without human verification (no early return bug)", () => {
    for (const sql of [migration, corrective]) {
      expect(sql).toContain("Paper signature is not human verified")
      // Must not return early before the ready-status check.
      expect(sql).not.toMatch(/paper_signed = false or new\.human_verified_by is null or new\.human_verified_at is null\) then\s+return new;/)
      expect(sql).toMatch(/processing_status = 'ready'[\s\S]*Paper signature is not human verified/)
    }
  })
})
