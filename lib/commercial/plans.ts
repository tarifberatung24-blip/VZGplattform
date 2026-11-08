/**
 * HORIZON commercial tiers, entitlements and plan catalog.
 *
 * This module describes what each tier *includes*, never what it costs. No price
 * appears anywhere in this file: `priceStatus` is a literal that says the number
 * is an owner decision, so the type cannot hold a price even by accident. The UI
 * renders that as "price on request" rather than showing a made-up figure.
 *
 * The tiers map onto the three products:
 *   - `one`        — HORIZON ONE: personal administration and services.
 *   - `business`   — HORIZON BUSINESS: the business workspace and intelligence.
 *   - `enterprise` — HORIZON ENTERPRISE: teams, permissions, integrations.
 *
 * Every entitlement is a closed key with a typed limit. A limit of `null` means
 * "not included in this tier"; a number means "included up to this many"; and
 * `"unlimited"` is the explicit literal. There is no shape for an
 * unlimited-but-unknown value, so a missing limit is never read as "no limit".
 */

export const PRODUCT_TIERS = ["one", "business", "enterprise"] as const
export type ProductTier = (typeof PRODUCT_TIERS)[number]

export function isProductTier(value: unknown): value is ProductTier {
  return typeof value === "string" && (PRODUCT_TIERS as readonly string[]).includes(value)
}

/** Closed list of metered capabilities. Adding one is a deliberate change. */
export const ENTITLEMENT_KEYS = [
  /** Cases the owner can run at once. */
  "active_cases",
  /** Business workspaces the owner can hold. */
  "business_workspaces",
  /** Agent runs started per billing month. */
  "agent_runs_per_month",
  /** Documents processed per billing month. */
  "documents_per_month",
  /** Seats (users) in the workspace. */
  "seats",
  /** Read-only finance integrations that may be connected. */
  "finance_integrations",
] as const
export type EntitlementKey = (typeof ENTITLEMENT_KEYS)[number]

export function isEntitlementKey(value: unknown): value is EntitlementKey {
  return typeof value === "string" && (ENTITLEMENT_KEYS as readonly string[]).includes(value)
}

/** `null` = not included; a number = included up to that many; `"unlimited"` = no cap. */
export type EntitlementLimit = number | "unlimited" | null

export type PlanEntitlements = Record<EntitlementKey, EntitlementLimit>

/** Boolean capabilities a tier either has or does not. Closed list. */
export const ENTITLEMENT_FEATURES = [
  "business_workspace",
  "business_diagnosis",
  "invoice_reconciliation",
  "team_management",
  "role_permissions",
  "audit_export",
  "advanced_integrations",
] as const
export type EntitlementFeature = (typeof ENTITLEMENT_FEATURES)[number]

export type PlanFeatures = Record<EntitlementFeature, boolean>

/**
 * Billing periods a tier can be sold on. Monthly and annual are both supported
 * for every tier; annual is a period, not a discount, and this module carries no
 * discount rate.
 */
export const BILLING_PERIODS = ["monthly", "annual"] as const
export type BillingPeriod = (typeof BILLING_PERIODS)[number]

export type CommercialTier = {
  id: ProductTier
  name: string
  /** What the tier is for, in both languages. */
  summary: { bg: string; de: string }
  entitlements: PlanEntitlements
  features: PlanFeatures
  periods: readonly BillingPeriod[]
  /**
   * Always `owner_decision_required`. Present so a price cannot be stored here;
   * the checkout shows "price on request" until the owner sets one.
   */
  priceStatus: "owner_decision_required"
}

const NOT_INCLUDED: PlanEntitlements = {
  active_cases: null,
  business_workspaces: null,
  agent_runs_per_month: null,
  documents_per_month: null,
  seats: null,
  finance_integrations: null,
}

const NO_FEATURES: PlanFeatures = {
  business_workspace: false,
  business_diagnosis: false,
  invoice_reconciliation: false,
  team_management: false,
  role_permissions: false,
  audit_export: false,
  advanced_integrations: false,
}

/**
 * The catalog. Limits are deliberately conservative and are an owner decision to
 * change; they are not measured production values.
 */
export const COMMERCIAL_TIERS: readonly CommercialTier[] = [
  {
    id: "one",
    name: "HORIZON ONE",
    summary: {
      bg: "Лична администрация, документи, договори и услуги.",
      de: "Persönliche Verwaltung, Dokumente, Verträge und Services.",
    },
    entitlements: {
      ...NOT_INCLUDED,
      active_cases: 10,
      business_workspaces: 0,
      agent_runs_per_month: 50,
      documents_per_month: 50,
      seats: 1,
      finance_integrations: 0,
    },
    features: { ...NO_FEATURES },
    periods: ["monthly", "annual"],
    priceStatus: "owner_decision_required",
  },
  {
    id: "business",
    name: "HORIZON BUSINESS",
    summary: {
      bg: "Работно пространство за бизнеса и оперативна интелигентност.",
      de: "Unternehmens-Arbeitsbereich und operative Intelligenz.",
    },
    entitlements: {
      ...NOT_INCLUDED,
      active_cases: 100,
      business_workspaces: 1,
      agent_runs_per_month: 500,
      documents_per_month: 500,
      seats: 3,
      finance_integrations: 2,
    },
    features: {
      ...NO_FEATURES,
      business_workspace: true,
      business_diagnosis: true,
      invoice_reconciliation: true,
    },
    periods: ["monthly", "annual"],
    priceStatus: "owner_decision_required",
  },
  {
    id: "enterprise",
    name: "HORIZON ENTERPRISE",
    summary: {
      bg: "Няколко потребителя, екипи, права и разширени интеграции.",
      de: "Mehrere Nutzer, Teams, Rechte und erweiterte Integrationen.",
    },
    entitlements: {
      ...NOT_INCLUDED,
      active_cases: "unlimited",
      business_workspaces: "unlimited",
      agent_runs_per_month: "unlimited",
      documents_per_month: "unlimited",
      seats: "unlimited",
      finance_integrations: "unlimited",
    },
    features: {
      business_workspace: true,
      business_diagnosis: true,
      invoice_reconciliation: true,
      team_management: true,
      role_permissions: true,
      audit_export: true,
      advanced_integrations: true,
    },
    periods: ["monthly", "annual"],
    priceStatus: "owner_decision_required",
  },
]

export function getCommercialTier(id: string): CommercialTier | null {
  return COMMERCIAL_TIERS.find((tier) => tier.id === id) ?? null
}

/** Whether a tier includes a capability at all (a numeric limit > 0 or `"unlimited"`). */
export function isEntitlementIncluded(limit: EntitlementLimit): boolean {
  if (limit === null) return false
  if (limit === "unlimited") return true
  return limit > 0
}
