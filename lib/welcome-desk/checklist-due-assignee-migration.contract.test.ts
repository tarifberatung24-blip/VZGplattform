import { describe, expect, it } from "vitest"
import fs from "node:fs"
import path from "node:path"

describe("checklist due_date/assignee migration contract", () => {
  const migration = fs.readFileSync(path.resolve("supabase/migrations/20261208100000_welcome_desk_checklist_due_assignee.sql"), "utf8")
  const rollback = fs.readFileSync(path.resolve("supabase/rollback/20261208100000_welcome_desk_checklist_due_assignee.rollback.sql"), "utf8")
  const rls = fs.readFileSync(path.resolve("supabase/tests/rls/welcome_desk_checklist_due_assignee.sql"), "utf8")
  const workflow = fs.readFileSync(path.resolve(".github/workflows/ci.yml"), "utf8")

  it("is additive and idempotent on the existing checklist table", () => {
    expect(migration).toMatch(/alter table public\.welcome_desk_checklist_items\s+add column if not exists due_date date,\s+add column if not exists assignee_id uuid references auth\.users\(id\) on delete set null/)
    expect(migration).not.toMatch(/create table/i)
    expect(migration).not.toMatch(/drop (table|column|policy)/i)
    expect(migration).not.toMatch(/^\s*(update|delete from|insert into)\s/im)
  })

  it("guards the assignee in the database as security definer with empty search_path", () => {
    expect(migration).toContain("security definer")
    expect(migration).toContain("set search_path = ''")
    expect(migration).toMatch(/m\.role in \('owner', 'admin', 'member'\)/)
    expect(migration).toContain("revoke all on function private.welcome_desk_checklist_assignee_guard() from public, anon, authenticated")
    expect(migration).toMatch(/before insert or update of assignee_id on public\.welcome_desk_checklist_items/)
  })

  it("ships a rollback and a disposable-DB test in the manually triggered Optional CI workflow", () => {
    expect(rollback).toContain("drop column if exists assignee_id")
    expect(rollback).toContain("drop column if exists due_date")
    expect(rls.trim().endsWith("rollback;")).toBe(true)
    expect(rls).toContain("RLS_TEST_FAILED: worker must not be an assignee")
    expect(workflow).toContain("supabase/tests/rls/welcome_desk_checklist_due_assignee.sql")
  })

  it("refuses the payroll handoff fact key for session roles", () => {
    expect(migration).toMatch(/current_user in \('anon', 'authenticated'\)/)
    expect(migration).toMatch(/before insert or update or delete on public\.extracted_facts/)
    expect(migration).toMatch(/welcome_desk_payroll_handoff_fact_guard\(\)\s+returns trigger\s+language plpgsql\s+security invoker/)
    expect(rollback).toContain("drop trigger if exists welcome_desk_payroll_handoff_fact_guard on public.extracted_facts")
    expect(rls).toContain("RLS_TEST_FAILED: a session user must not forge a payroll handoff")
  })
})
