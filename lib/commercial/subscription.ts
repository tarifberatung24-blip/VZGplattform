/**
 * HORIZON subscription lifecycle.
 *
 * The states and the allowed moves between them. This is a model, not a billing
 * integration: it decides what state a subscription is *allowed* to move to, and
 * refuses anything else. No payment is taken here and no payment is confirmed —
 * the module never sets `active` from a client claim. A move to `active` requires
 * a `paymentProviderRef`, which only a real provider webhook can supply.
 *
 * The lifecycle:
 *
 *   trialing ──► active ──► past_due ──► active
 *      │           │           │
 *      │           ├──► cancelled ──► active   (reactivate before period end)
 *      └───────────┘           │
 *                              └──► expired    (terminal)
 *
 * `expired` is terminal: a lapsed subscription is not silently revived.
 */

export const SUBSCRIPTION_STATUSES = [
  /** In the free trial window. */
  "trialing",
  /** Paid and current. Only a provider webhook may move a subscription here. */
  "active",
  /** Payment failed; access is limited but the plan is not yet lost. */
  "past_due",
  /** The owner cancelled; access runs to the end of the paid period. */
  "cancelled",
  /** The period ended without renewal. Terminal. */
  "expired",
] as const
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number]

export function isSubscriptionStatus(value: unknown): value is SubscriptionStatus {
  return typeof value === "string" && (SUBSCRIPTION_STATUSES as readonly string[]).includes(value)
}

/** The moves the model permits. Anything not listed here is refused. */
const TRANSITIONS: Record<SubscriptionStatus, readonly SubscriptionStatus[]> = {
  trialing: ["active", "cancelled", "expired"],
  active: ["past_due", "cancelled"],
  past_due: ["active", "cancelled", "expired"],
  cancelled: ["active", "expired"],
  expired: [],
}

export function canTransition(from: SubscriptionStatus, to: SubscriptionStatus): boolean {
  return (TRANSITIONS[from] ?? []).includes(to)
}

/** The user-driven moves. Everything else is a provider event. */
export const SUBSCRIPTION_ACTIONS = ["start_trial", "upgrade", "downgrade", "cancel", "reactivate"] as const
export type SubscriptionAction = (typeof SUBSCRIPTION_ACTIONS)[number]

export const ACTION_TARGET: Record<SubscriptionAction, SubscriptionStatus> = {
  start_trial: "trialing",
  upgrade: "active",
  downgrade: "active",
  cancel: "cancelled",
  reactivate: "active",
}

export type SubscriptionState = {
  status: SubscriptionStatus
  tier: string
  period: "monthly" | "annual"
  /**
   * The provider's reference. Required to reach `active`: a subscription without
   * one cannot be `active`, so a client cannot fake a payment.
   */
  paymentProviderRef: string | null
}

export const SUBSCRIPTION_REFUSALS = [
  "INVALID_TRANSITION",
  "PAYMENT_NOT_CONFIRMED",
  "TRIAL_ALREADY_USED",
  "UNKNOWN_ACTION",
] as const
export type SubscriptionRefusal = (typeof SUBSCRIPTION_REFUSALS)[number]

export type SubscriptionResult =
  | { ok: true; state: SubscriptionState }
  | { ok: false; refusal: SubscriptionRefusal }

/** Validates the shape of a state loaded from storage. Never trusts a partial row. */
export function isValidSubscriptionState(value: unknown): value is SubscriptionState {
  if (!value || typeof value !== "object") return false
  const state = value as Record<string, unknown>
  if (!isSubscriptionStatus(state.status)) return false
  if (typeof state.tier !== "string" || state.tier.length === 0) return false
  if (state.period !== "monthly" && state.period !== "annual") return false
  if (state.paymentProviderRef !== null && typeof state.paymentProviderRef !== "string") return false
  return true
}

export type TransitionOptions = {
  /** Set by the caller only from a verified provider webhook, never from a request body. */
  paymentProviderRef?: string | null
  /** Whether a free trial has already been consumed on this account. */
  trialAlreadyUsed?: boolean
  /** The tier to move to, for upgrade/downgrade. */
  targetTier?: string
}

/**
 * Applies an action to a state. Pure and total.
 *
 * Reaching `active` requires a `paymentProviderRef`. This is the single guard
 * that stops a fabricated "payment succeeded" from producing an active
 * subscription: the caller cannot pass a reference it does not have, and the
 * model refuses the move without one.
 */
export function applySubscriptionAction(
  current: SubscriptionState,
  action: SubscriptionAction,
  options: TransitionOptions = {},
): SubscriptionResult {
  const target = ACTION_TARGET[action]
  if (!target) return { ok: false, refusal: "UNKNOWN_ACTION" }

  if (action === "start_trial" && options.trialAlreadyUsed) {
    return { ok: false, refusal: "TRIAL_ALREADY_USED" }
  }
  if (!canTransition(current.status, target)) {
    return { ok: false, refusal: "INVALID_TRANSITION" }
  }

  // A move to `active` must carry a provider reference. Without it the move is
  // refused, so no code path can mark a subscription paid without a payment.
  const nextRef = target === "active" ? options.paymentProviderRef ?? null : current.paymentProviderRef
  if (target === "active" && !nextRef) {
    return { ok: false, refusal: "PAYMENT_NOT_CONFIRMED" }
  }

  return {
    ok: true,
    state: {
      status: target,
      tier: options.targetTier ?? current.tier,
      period: current.period,
      paymentProviderRef: nextRef,
    },
  }
}
