import { describe, expect, it } from "vitest"
import { checkEntitlement, evaluatePlan, hasFeature, suggestUpgrade } from "./entitlements"
import { getCommercialTier } from "./plans"

/**
 * Entitlement checks must fail closed and must never treat "not included" as
 * "limit reached" — the two mean different things to the user.
 */

const one = getCommercialTier("one")!
const business = getCommercialTier("business")!

describe("checkEntitlement", () => {
  it("allows usage under the limit", () => {
    const check = checkEntitlement(one.entitlements, "active_cases", 3)
    expect(check.decision).toBe("allowed")
    expect(check.remaining).toBe(7)
  })

  it("reports limit_reached exactly at the limit", () => {
    const check = checkEntitlement(one.entitlements, "active_cases", 10)
    expect(check.decision).toBe("limit_reached")
    expect(check.remaining).toBe(0)
  })

  it("reports not_included for a capability the tier does not have", () => {
    const check = checkEntitlement(one.entitlements, "business_workspaces", 0)
    expect(check.decision).toBe("not_included")
    expect(check.remaining).toBeNull()
  })

  it("never treats not_included as limit_reached", () => {
    expect(checkEntitlement(one.entitlements, "finance_integrations", 0).decision).toBe("not_included")
  })

  it("treats unlimited as allowed with no remaining figure", () => {
    const enterprise = getCommercialTier("enterprise")!
    const check = checkEntitlement(enterprise.entitlements, "active_cases", 9999)
    expect(check.decision).toBe("allowed")
    expect(check.remaining).toBeNull()
  })

  it("clamps a negative or fractional usage instead of raising the limit", () => {
    expect(checkEntitlement(one.entitlements, "active_cases", -5).used).toBe(0)
    expect(checkEntitlement(one.entitlements, "active_cases", 3.9).used).toBe(3)
  })
})

describe("evaluatePlan", () => {
  it("is within plan when every check allows", () => {
    const result = evaluatePlan("business", { active_cases: 5, agent_runs_per_month: 10 })
    expect(result?.withinPlan).toBe(true)
  })

  it("is outside the plan when a limit is reached", () => {
    const result = evaluatePlan("one", { active_cases: 10 })
    expect(result?.withinPlan).toBe(false)
    expect(result?.checks.find((check) => check.key === "active_cases")?.decision).toBe("limit_reached")
  })

  it("returns null for an unknown tier rather than granting access", () => {
    expect(evaluatePlan("nonexistent", { active_cases: 1 })).toBeNull()
  })
})

describe("hasFeature", () => {
  it("reads the boolean capability", () => {
    expect(hasFeature(business.features, "business_diagnosis")).toBe(true)
    expect(hasFeature(one.features, "business_diagnosis")).toBe(false)
  })
})

describe("suggestUpgrade", () => {
  it("suggests the smallest tier that fits", () => {
    expect(suggestUpgrade("one", { active_cases: 50 })).toBe("business")
  })

  it("returns null for an unknown tier", () => {
    expect(suggestUpgrade("nonexistent", { active_cases: 1 })).toBeNull()
  })

  it("never suggests an upgrade for the unlimited tier", () => {
    // Enterprise is unlimited everywhere, so nothing is out of its reach.
    expect(suggestUpgrade("enterprise", { active_cases: 1_000_000 })).toBeNull()
  })

  it("never suggests the current tier", () => {
    expect(suggestUpgrade("business", { active_cases: 1 })).toBeNull()
  })
})
