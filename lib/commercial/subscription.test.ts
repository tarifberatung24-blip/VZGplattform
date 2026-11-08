import { describe, expect, it } from "vitest"
import {
  applySubscriptionAction,
  canTransition,
  isValidSubscriptionState,
  type SubscriptionState,
} from "./subscription"

/**
 * The subscription model must never reach `active` without a payment provider
 * reference. That single guard is what stops a fabricated confirmation.
 */

const trialing: SubscriptionState = { status: "trialing", tier: "one", period: "monthly", paymentProviderRef: null }
const active: SubscriptionState = { status: "active", tier: "one", period: "monthly", paymentProviderRef: "ref_1" }
const cancelled: SubscriptionState = { status: "cancelled", tier: "one", period: "monthly", paymentProviderRef: "ref_1" }

describe("canTransition", () => {
  it("allows the documented moves", () => {
    expect(canTransition("trialing", "active")).toBe(true)
    expect(canTransition("active", "past_due")).toBe(true)
    expect(canTransition("past_due", "active")).toBe(true)
    expect(canTransition("cancelled", "active")).toBe(true)
  })

  it("refuses undocumented moves", () => {
    expect(canTransition("active", "trialing")).toBe(false)
    expect(canTransition("expired", "active")).toBe(false)
    expect(canTransition("trialing", "past_due")).toBe(false)
  })

  it("makes expired terminal", () => {
    expect(canTransition("expired", "cancelled")).toBe(false)
    expect(canTransition("expired", "expired")).toBe(false)
  })
})

describe("applySubscriptionAction", () => {
  it("refuses to activate without a payment provider reference", () => {
    const result = applySubscriptionAction(trialing, "upgrade", { targetTier: "business" })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.refusal).toBe("PAYMENT_NOT_CONFIRMED")
  })

  it("activates with a provider reference", () => {
    const result = applySubscriptionAction(trialing, "upgrade", { paymentProviderRef: "ref_2", targetTier: "business" })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.state.status).toBe("active")
      expect(result.state.tier).toBe("business")
      expect(result.state.paymentProviderRef).toBe("ref_2")
    }
  })

  it("refuses a second trial on the same account", () => {
    const result = applySubscriptionAction(active, "start_trial", { trialAlreadyUsed: true })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.refusal).toBe("TRIAL_ALREADY_USED")
  })

  it("refuses an invalid transition", () => {
    const result = applySubscriptionAction(cancelled, "cancel")
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.refusal).toBe("INVALID_TRANSITION")
  })

  it("cancels from active without needing a payment", () => {
    const result = applySubscriptionAction(active, "cancel")
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.state.status).toBe("cancelled")
  })

  it("reactivates a cancelled subscription only with a provider reference", () => {
    expect(applySubscriptionAction(cancelled, "reactivate").ok).toBe(false)
    const result = applySubscriptionAction(cancelled, "reactivate", { paymentProviderRef: "ref_3" })
    expect(result.ok).toBe(true)
  })

  it("keeps the period through a change", () => {
    const annual: SubscriptionState = { status: "trialing", tier: "one", period: "annual", paymentProviderRef: null }
    const result = applySubscriptionAction(annual, "upgrade", { paymentProviderRef: "ref_4" })
    expect(result.ok && result.state.period).toBe("annual")
  })
})

describe("isValidSubscriptionState", () => {
  it("accepts a well-formed state", () => {
    expect(isValidSubscriptionState(active)).toBe(true)
  })

  it("rejects a partial or malformed row", () => {
    expect(isValidSubscriptionState({ status: "active" })).toBe(false)
    expect(isValidSubscriptionState({ status: "nonsense", tier: "one", period: "monthly", paymentProviderRef: null })).toBe(false)
    expect(isValidSubscriptionState(null)).toBe(false)
  })
})
