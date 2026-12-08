import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

describe("Art. 9 consent and Decision Trail integrity migration contract", () => {
  const read = (p: string) => fs.readFileSync(path.resolve(p), "utf8")
  const migration = read("supabase/migrations/20261209090000_welcome_desk_consent_and_trail_integrity.sql")
  const rollback = read("supabase/rollback/20261209090000_welcome_desk_consent_and_trail_integrity.rollback.sql")
  const rls = read("supabase/tests/rls/welcome_desk_consent_and_trail_integrity.sql")
  const workflow = read(".github/workflows/ci.yml")

  it("is idempotent and does not touch data or tables", () => {
    expect(migration).not.toMatch(/create table|alter table|drop table|drop column/i)
    // Writes inside the two new function bodies are fine; the migration itself rewrites no rows.
    const outsideFunctions = migration.replace(/\$\$[\s\S]*?\$\$/g, "")
    expect(outsideFunctions).not.toMatch(/^\s*(update|delete from|insert into)\s/im)
    expect(migration).toContain("create or replace function private.welcome_desk_art9_consent_fact_guard")
    expect(migration).toContain("drop trigger if exists welcome_desk_art9_consent_fact_guard")
    expect(migration).toContain("drop policy if exists welcome_desk_candidate_agent_events_org_insert")
  })

  it("refuses consent writes that lack the worker-origin marker and forces the trail actor", () => {
    expect(migration).toContain("welcome_desk.art9_worker_origin")
    expect(migration).toContain("create or replace function public.welcome_desk_record_worker_art9_consent")
    expect(migration).toContain("revoke all on function public.welcome_desk_record_worker_art9_consent(uuid, uuid, text, text) from public, anon, authenticated")
    expect(migration).toContain("pg_advisory_xact_lock(hashtext(v_uid::text))")
    expect(migration).toContain("new.key = 'welcome_desk_art9_consent'")
    expect(migration).toMatch(/security invoker/)
    expect(migration).toContain("new.actor_id := v_uid")
    expect(migration).toMatch(/actor_id = \(select auth\.uid\(\)\)/)
    expect(migration).not.toMatch(/actor_id is null or/)
  })

  it("ships a rollback and a CI-wired RLS test", () => {
    expect(rollback).toContain("drop trigger if exists welcome_desk_art9_consent_fact_guard")
    expect(rollback).toContain("drop trigger if exists welcome_desk_candidate_agent_event_actor_guard")
    expect(rls.trim().endsWith("rollback;")).toBe(true)
    expect(rls).toContain("RLS_TEST_FAILED: HR must not forge the worker Art. 9 consent")
    expect(rls).toContain("RLS_TEST_FAILED: a forged approved_by must be refused")
    expect(workflow).toContain("supabase/tests/rls/welcome_desk_consent_and_trail_integrity.sql")
  })
})
