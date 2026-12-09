import "server-only"
import {
  COMMERCIAL_TIERS,
  ENTITLEMENT_FEATURES,
  ENTITLEMENT_KEYS,
  type CommercialTier,
  type EntitlementFeature,
  type EntitlementKey,
} from "@/lib/commercial/plans"

export type CommercialResult = {
  tiers: readonly CommercialTier[]
  entitlementKeys: readonly EntitlementKey[]
  featureKeys: readonly EntitlementFeature[]
  /** No payment provider is integrated, so there is no subscription source: `null`, never a fake 0. */
  subscriptionCount: null
}

/**
 * The commercial catalog, read straight from `lib/commercial/plans.ts`. It is pure
 * code with no price field, so this screen cannot invent a number: it shows the
 * entitlements and marks every tier `owner_decision_required`.
 *
 * There is no subscription table and no payment provider in this repository, so the
 * subscription count is `null` (shown as "no data") rather than a number that would look like data.
 */
export function loadCommercial(): CommercialResult {
  return {
    tiers: COMMERCIAL_TIERS,
    entitlementKeys: ENTITLEMENT_KEYS,
    featureKeys: ENTITLEMENT_FEATURES,
    subscriptionCount: null,
  }
}
