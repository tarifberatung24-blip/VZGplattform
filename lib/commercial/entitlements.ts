/**
 * HORIZON entitlement evaluation.
 *
 * Given a tier and the owner's current usage, this decides — deterministically —
 * whether an action is within the plan. It is a pure function: no database, no
 * clock, no model. The caller supplies usage; the module only compares numbers.
 *
 * The one rule that keeps this honest: a limit that is not included is not the
 * same as a limit of zero, and `null` is never coerced to a number. An action
 * against a capability the tier does not include is refused with
 * `not_included`, which the UI explains as "not in your plan" — not as "you hit
 * a limit you can raise", which would be false.
 */

import {
  type EntitlementFeature,
  type EntitlementKey,
  type PlanEntitlements,
  type PlanFeatures,
  type ProductTier,
  getCommercialTier,
} from "./plans"

/** How much of each metered capability the owner has used this period. */
export type PlanUsage = Partial<Record<EntitlementKey, number>>

export const ENTITLEMENT_DECISIONS = [
  /** Within the plan. */
  "allowed",
  /** The tier does not include this capability at all. */
  "not_included",
  /** Included, but the used amount has reached the limit. */
  "limit_reached",
] as const
export type EntitlementDecision = (typeof ENTITLEMENT_DECISIONS)[number]

export type EntitlementCheck = {
  key: EntitlementKey
  decision: EntitlementDecision
  limit: number | "unlimited" | null
  used: number
  /** How many more are allowed before the limit, or `null` when uncapped/unavailable. */
  remaining: number | null
}

/**
 * Checks one metered key against the plan.
 *
 * `used` is clamped to a non-negative integer: a negative or fractional usage is
 * a caller bug, and treating it as zero is safer than letting it raise the limit.
 */
export function checkEntitlement(
  entitlements: PlanEntitlements,
  key: EntitlementKey,
  used: number,
): EntitlementCheck {
  const limit = entitlements[key]
  const safeUsed = Number.isFinite(used) && used > 0 ? Math.floor(used) : 0

  if (limit === null || limit === 0) {
    return { key, decision: "not_included", limit, used: safeUsed, remaining: null }
  }
  if (limit === "unlimited") {
    return { key, decision: "allowed", limit, used: safeUsed, remaining: null }
  }
  const remaining = Math.max(0, limit - safeUsed)
  return {
    key,
    decision: remaining > 0 ? "allowed" : "limit_reached",
    limit,
    used: safeUsed,
    remaining,
  }
}

/** Checks every metered key. Deterministic order, matching `ENTITLEMENT_KEYS`. */
export function checkAllEntitlements(
  entitlements: PlanEntitlements,
  usage: PlanUsage,
): EntitlementCheck[] {
  return (Object.keys(entitlements) as EntitlementKey[]).map((key) =>
    checkEntitlement(entitlements, key, usage[key] ?? 0),
  )
}

/** Whether a boolean capability is included in the tier. */
export function hasFeature(features: PlanFeatures, feature: EntitlementFeature): boolean {
  return features[feature] === true
}

export type PlanCheckResult = {
  tier: ProductTier
  entitlements: PlanEntitlements
  features: PlanFeatures
  checks: EntitlementCheck[]
  /** True when every metered check is `allowed`. */
  withinPlan: boolean
}

/**
 * Evaluates a tier against usage. Returns `null` for an unknown tier id rather
 * than falling back to a permissive default — an unknown plan must not silently
 * grant access.
 */
export function evaluatePlan(tierId: string, usage: PlanUsage): PlanCheckResult | null {
  const tier = getCommercialTier(tierId)
  if (!tier) return null
  const checks = checkAllEntitlements(tier.entitlements, usage)
  return {
    tier: tier.id,
    entitlements: tier.entitlements,
    features: tier.features,
    checks,
    withinPlan: checks.every((check) => check.decision === "allowed"),
  }
}

/**
 * The smallest tier that would allow the given usage, or `null` when the current
 * tier already fits or even the highest tier would not. Used to suggest an
 * upgrade — never to move a user automatically.
 */
export function suggestUpgrade(tierId: string, usage: PlanUsage): ProductTier | null {
  const current = getCommercialTier(tierId)
  if (!current) return null
  // If the current plan already covers the usage, there is nothing to suggest.
  if (evaluatePlan(current.id, usage)?.withinPlan) return null
  const order: ProductTier[] = ["one", "business", "enterprise"]
  const from = order.indexOf(current.id)
  for (const candidateId of order.slice(from + 1)) {
    const result = evaluatePlan(candidateId, usage)
    if (result?.withinPlan) return candidateId
  }
  return null
}
