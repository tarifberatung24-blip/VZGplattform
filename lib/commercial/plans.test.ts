import { describe, expect, it } from "vitest"
import {
  BILLING_PERIODS,
  COMMERCIAL_TIERS,
  ENTITLEMENT_FEATURES,
  ENTITLEMENT_KEYS,
  getCommercialTier,
  isEntitlementIncluded,
  isEntitlementKey,
  isProductTier,
} from "./plans"

/**
 * The plan catalog must never carry a price and must describe three tiers. These
 * tests pin the shape: no numeric price, both periods, and a closed entitlement
 * vocabulary.
 */

describe("commercial plans", () => {
  it("defines exactly three tiers in product order", () => {
    expect(COMMERCIAL_TIERS.map((tier) => tier.id)).toEqual(["one", "business", "enterprise"])
  })

  it("marks every tier's price as an owner decision", () => {
    for (const tier of COMMERCIAL_TIERS) {
      expect(tier.priceStatus).toBe("owner_decision_required")
    }
  })

  it("carries no numeric price anywhere in the catalog", () => {
    // Serialise and scan for a currency amount; the type has no price field, and
    // this guards against one being smuggled in through a summary string.
    const serialised = JSON.stringify(COMMERCIAL_TIERS)
    expect(serialised).not.toMatch(/\d+[.,]\d{2}\s?(€|EUR)/)
    expect(serialised).not.toMatch(/(€|EUR)\s?\d/)
  })

  it("supports both monthly and annual for every tier", () => {
    for (const tier of COMMERCIAL_TIERS) {
      expect(tier.periods).toEqual(BILLING_PERIODS)
    }
  })

  it("gives every tier a complete entitlement set", () => {
    for (const tier of COMMERCIAL_TIERS) {
      for (const key of ENTITLEMENT_KEYS) {
        expect(tier.entitlements).toHaveProperty(key)
      }
    }
  })

  it("gives every tier a complete feature set", () => {
    for (const tier of COMMERCIAL_TIERS) {
      for (const feature of ENTITLEMENT_FEATURES) {
        expect(tier.features).toHaveProperty(feature)
      }
    }
  })

  it("does not include the business workspace on the personal tier", () => {
    const one = getCommercialTier("one")
    expect(one?.features.business_workspace).toBe(false)
    expect(one?.entitlements.business_workspaces).toBe(0)
  })

  it("includes teams and permissions only on enterprise", () => {
    expect(getCommercialTier("one")?.features.team_management).toBe(false)
    expect(getCommercialTier("business")?.features.team_management).toBe(false)
    expect(getCommercialTier("enterprise")?.features.team_management).toBe(true)
  })

  it("returns null for an unknown tier instead of a default", () => {
    expect(getCommercialTier("free")).toBeNull()
  })

  it("validates tier and entitlement keys", () => {
    expect(isProductTier("business")).toBe(true)
    expect(isProductTier("pro")).toBe(false)
    expect(isEntitlementKey("agent_runs_per_month")).toBe(true)
    expect(isEntitlementKey("unlimited_stuff")).toBe(false)
  })

  it("treats null, 0 and unlimited distinctly", () => {
    expect(isEntitlementIncluded(null)).toBe(false)
    expect(isEntitlementIncluded(0)).toBe(false)
    expect(isEntitlementIncluded(5)).toBe(true)
    expect(isEntitlementIncluded("unlimited")).toBe(true)
  })
})
