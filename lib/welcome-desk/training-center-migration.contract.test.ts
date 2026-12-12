import { describe, expect, it } from "vitest"
import fs from "node:fs"
import path from "node:path"

describe("training center migration contract", () => {
  const migration = fs.readFileSync(path.resolve("supabase/migrations/20261212200000_welcome_desk_training_center.sql"), "utf8")
  const rollback = fs.readFileSync(path.resolve("supabase/rollback/20261212200000_welcome_desk_training_center.rollback.sql"), "utf8")
  const rls = fs.readFileSync(path.resolve("supabase/tests/rls/welcome_desk_training_center.sql"), "utf8")

  it("is additive: creates only its own tables and rewrites no existing row", () => {
    expect(migration).not.toMatch(/^\s*(update|delete from|insert into)\s/im)
    expect(migration).not.toMatch(/drop (table|column)/i)
    for (const table of ["trainings", "training_versions", "training_translations", "training_assignments", "training_attempts"]) {
      expect(migration).toContain(`create table if not exists public.welcome_desk_${table}`)
      expect(migration).toContain(`alter table public.welcome_desk_${table} enable row level security`)
      expect(rollback).toContain(`drop table if exists public.welcome_desk_${table}`)
    }
  })

  it("keeps evidence server-written and approval owner/admin-only", () => {
    expect(migration).toContain("grant select on table public.welcome_desk_training_attempts to authenticated;")
    expect(migration).not.toMatch(/grant (insert|update|delete)[^;]*on table public\.welcome_desk_training_attempts to authenticated/)
    expect(migration).toContain("only an owner or admin may approve a training translation")
    expect(migration).toContain("assignment results are recorded by the server only")
    expect(migration).not.toMatch(/grant update \([^)]*status[^)]*\) on table public\.welcome_desk_training_assignments to authenticated/)
  })

  it("has a disposable-DB RLS test that ends in rollback", () => {
    expect(rls.trim().endsWith("rollback;")).toBe(true)
    expect(rls).toContain("RLS_TEST_FAILED: a member must not approve a translation")
    expect(rls).toContain("RLS_TEST_FAILED: another organization must not read trainings")
    expect(rls).toContain("RLS_TEST_FAILED: staff must not forge a passed result")
  })
})
