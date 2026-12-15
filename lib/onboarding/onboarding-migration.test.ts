import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const migration = readFileSync(join(process.cwd(), "supabase/migrations/20261215120000_profiles_onboarding_services.sql"), "utf8")

describe("onboarding services migration contract", () => {
  it("adds the service columns additively with a 1000-character check", () => {
    expect(migration).toMatch(/add column if not exists service_priorities text\[\]/i)
    expect(migration).toMatch(/add column if not exists service_need_text text/i)
    expect(migration).toMatch(/add column if not exists services_selected_at timestamptz/i)
    expect(migration).toMatch(/char_length\(service_need_text\)\s*<=\s*1000/i)
    expect(migration).toMatch(/cardinality\(service_priorities\)\s*<=\s*4/i)
  })

  it("expands the onboarding step check with services without dropping legacy values", () => {
    expect(migration).toContain("profiles_onboarding_step_check")
    expect(migration).toMatch(/onboarding_step in \('language', 'services', 'profile', 'tour', 'email', 'finish', 'completed'\)/i)
    expect(migration).toMatch(/not valid/i)
    expect(migration).toMatch(/validate constraint profiles_onboarding_step_check/i)
  })

  it("grants update on the new columns only for authenticated and keeps existing RLS untouched", () => {
    expect(migration).toContain("grant update (service_priorities, service_need_text, services_selected_at)")
    expect(migration).toMatch(/on public\.profiles to authenticated/i)
    expect(migration).not.toMatch(/to\s+anon/i)
    expect(migration).not.toMatch(/grant\s+all/i)
    expect(migration).not.toMatch(/drop\s+policy/i)
    expect(migration).not.toMatch(/update\s+public\.profiles/i)
    expect(migration).not.toMatch(/insert\s+into\s+public\.profiles/i)
  })
})
