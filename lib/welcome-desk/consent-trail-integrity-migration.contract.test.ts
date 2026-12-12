import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

describe("Art. 9 consent and Decision Trail integrity migration contract", () => {
  const read = (p: string) => fs.readFileSync(path.resolve(p), "utf8")
  const migration = read("supabase/migrations/20261209090000_welcome_desk_consent_and_trail_integrity.sql")
  const rollback = read("supabase/rollback/20261209090000_welcome_desk_consent_and_trail_integrity.rollback.sql")
  const rls = read("supabase/tests/rls/welcome_desk_consent_and_trail_integrity.sql")
  const workflow = read(".github/workflows/ci.yml")
  const hardeningV2 = read("supabase/migrations/20261212090000_welcome_desk_hardening_v2.sql")
  const hardeningV2Rollback = read("supabase/rollback/20261212090000_welcome_desk_hardening_v2.rollback.sql")
  const hardeningV2Rls = read("supabase/tests/rls/welcome_desk_hardening_v2.sql")

  it("is idempotent and does not touch data or tables", () => {
    expect(migration).not.toMatch(/create table|alter table|drop table|drop column/i)
    expect(migration).not.toMatch(/^\s*(update|delete from|insert into)\s/im)
    expect(migration).toContain("create or replace function private.welcome_desk_art9_consent_fact_guard")
    expect(migration).toContain("drop trigger if exists welcome_desk_art9_consent_fact_guard")
    expect(migration).toContain("drop policy if exists welcome_desk_candidate_agent_events_org_insert")
  })

  it("refuses session-role writes of the consent key and forces the trail actor", () => {
    expect(migration).toMatch(/current_user in \('anon', 'authenticated'\)/)
    expect(migration).toContain("new.key = 'welcome_desk_art9_consent'")
    expect(migration).toMatch(/security invoker/)
    expect(migration).toContain("new.actor_id := v_uid")
    expect(migration).toMatch(/actor_id = \(select auth\.uid\(\)\)/)
    expect(migration).not.toMatch(/actor_id is null or/)
  })

  it("ships a rollback and an RLS test in the manually triggered Optional CI workflow", () => {
    expect(rollback).toContain("drop trigger if exists welcome_desk_art9_consent_fact_guard")
    expect(rollback).toContain("drop trigger if exists welcome_desk_candidate_agent_event_actor_guard")
    expect(rls.trim().endsWith("rollback;")).toBe(true)
    expect(rls).toContain("RLS_TEST_FAILED: HR must not forge the worker Art. 9 consent")
    expect(rls).toContain("RLS_TEST_FAILED: a forged approved_by must be refused")
    expect(workflow).toContain("supabase/tests/rls/welcome_desk_consent_and_trail_integrity.sql")
  })

  it("limits the Art. 9 writer to the service-only invite RPC and keeps rollback additive", () => {
    expect(hardeningV2).toContain("create or replace function private.welcome_desk_art9_consent_fact_guard")
    expect(hardeningV2).toContain("welcome_desk.art9_worker_origin")
    expect(hardeningV2).toContain("create or replace function public.welcome_desk_record_worker_art9_consent")
    expect(hardeningV2).toMatch(/security definer[\s\S]*set search_path = ''/)
    expect(hardeningV2).toContain("grant execute on function public.welcome_desk_record_worker_art9_consent(uuid, uuid, text, text)")
    expect(hardeningV2).toContain("from public, anon, authenticated")
    expect(hardeningV2).toContain("to service_role")
    expect(hardeningV2Rollback).toContain("drop function if exists public.welcome_desk_record_worker_art9_consent")
    expect(hardeningV2Rollback).not.toContain("drop trigger")
    expect(hardeningV2Rls).toContain("RLS_TEST_FAILED: direct service-role insert wrote Art. 9 consent")
    expect(hardeningV2Rls.trim().endsWith("rollback;")).toBe(true)
    expect(workflow).toContain("supabase/migrations/20261212090000_welcome_desk_hardening_v2.sql")
    expect(workflow).toContain("supabase/tests/rls/welcome_desk_hardening_v2.sql")
  })
})
