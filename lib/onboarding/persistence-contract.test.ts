import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { isOnboardingStep, resolveOnboardingStep } from "./state"

const migration = readFileSync(join(process.cwd(), "supabase/migrations/20261114100000_profiles_onboarding_email_step.sql"), "utf8")

describe("email onboarding persistence contract", () => {
  it("allows email in the profiles check constraint while retaining legacy steps", () => {
    expect(migration).toContain("profiles_onboarding_step_check")
    expect(migration).toMatch(/'language'\s*,\s*'profile'\s*,\s*'tour'\s*,\s*'email'\s*,\s*'finish'\s*,\s*'completed'/)
    expect(migration).not.toMatch(/update\s+public\.profiles/i)
  })

  it("recognizes email as a persisted onboarding step", () => {
    expect(isOnboardingStep("email")).toBe(true)
    expect(resolveOnboardingStep("email")).toBe("email")
  })
})
