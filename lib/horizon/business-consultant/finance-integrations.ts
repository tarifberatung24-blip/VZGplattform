/**
 * HORIZON Business Consultant — finance integration registry (Module J).
 *
 * This is an architecture seam, not a live integration. It declares, for each
 * accounting system, what a connection to it *would* be allowed to do, so the
 * boundary is fixed before any credential or HTTP client exists. Today nothing
 * here is connected and no provider is reachable from this module.
 *
 * The boundary is structural, not a promise:
 * - Every capability is read-only. There is no `write`, `post`, `send` or
 *   `delete` capability in the closed list, so no caller can request one.
 * - `isReadOnlyCapability` is the only way to test a capability, and it rejects
 *   anything outside the read-only list.
 * - A provider with no configured connection reports `not_connected`; it never
 *   reports an empty success that would look like "nothing to import".
 *
 * HORIZON does not become a bookkeeping system and does not file anything. The
 * systems below stay the system of record; HORIZON reads, at most, with the
 * owner's consent, and the owner decides what to do with what it reads.
 */

/** The only capabilities a connection may ever declare. All read-only. */
export const READ_ONLY_CAPABILITIES = [
  /** Read the chart of accounts. */
  "read_accounts",
  /** Read issued and received invoices. */
  "read_invoices",
  /** Read contacts (customers and suppliers). */
  "read_contacts",
  /** Read posted transactions. */
  "read_transactions",
] as const
export type ReadOnlyCapability = (typeof READ_ONLY_CAPABILITIES)[number]

export function isReadOnlyCapability(value: unknown): value is ReadOnlyCapability {
  return typeof value === "string" && (READ_ONLY_CAPABILITIES as readonly string[]).includes(value)
}

/** How a connection is authenticated. Named, not implemented here. */
export const AUTH_METHODS = ["oauth2", "api_key", "datev_connect"] as const
export type AuthMethod = (typeof AUTH_METHODS)[number]

export type FinanceProvider = {
  id: string
  name: string
  /** The country the system is built for. Kept explicit so a claim stays honest. */
  market: "de"
  authMethod: AuthMethod
  capabilities: readonly ReadOnlyCapability[]
  /** Where the owner grants and revokes access. The owner does this, not HORIZON. */
  consentOwner: "user"
  /** Always true. Present so the type cannot express a writable connector. */
  readOnly: true
  /**
   * The documented failure modes the UI must be able to explain, so a failed
   * connection never looks like an empty account.
   */
  failureModes: readonly string[]
}

/**
 * The registry. Adding a provider means declaring its capabilities here first;
 * `isReadOnlyCapability` then refuses anything that is not read-only.
 */
export const FINANCE_PROVIDERS: readonly FinanceProvider[] = [
  {
    id: "lexware_office",
    name: "Lexware Office",
    market: "de",
    authMethod: "api_key",
    capabilities: ["read_invoices", "read_contacts"],
    consentOwner: "user",
    readOnly: true,
    failureModes: ["not_connected", "invalid_credentials", "rate_limited", "provider_unavailable"],
  },
  {
    id: "sevdesk",
    name: "sevdesk",
    market: "de",
    authMethod: "api_key",
    capabilities: ["read_invoices", "read_contacts", "read_transactions"],
    consentOwner: "user",
    readOnly: true,
    failureModes: ["not_connected", "invalid_credentials", "rate_limited", "provider_unavailable"],
  },
  {
    id: "datev",
    name: "DATEV",
    market: "de",
    authMethod: "datev_connect",
    capabilities: ["read_accounts", "read_invoices", "read_transactions"],
    consentOwner: "user",
    readOnly: true,
    failureModes: ["not_connected", "invalid_credentials", "consent_required", "provider_unavailable"],
  },
]

/** The state of one connection. `not_connected` is the only honest default. */
export const CONNECTION_STATES = ["not_connected", "connected", "error"] as const
export type ConnectionState = (typeof CONNECTION_STATES)[number]

export type ConnectionStatus = {
  providerId: string
  state: ConnectionState
  /** A failure mode from the provider's own list, when `state` is `error`. */
  reason: string | null
}

/**
 * The status to show when nothing has been connected. Every provider is
 * `not_connected`, so the UI states that rather than drawing an empty account.
 */
export function initialConnectionStatuses(): ConnectionStatus[] {
  return FINANCE_PROVIDERS.map((provider) => ({ providerId: provider.id, state: "not_connected", reason: null }))
}

/** Looks up a provider. Returns null for an unknown id instead of a guess. */
export function getFinanceProvider(id: string): FinanceProvider | null {
  return FINANCE_PROVIDERS.find((provider) => provider.id === id) ?? null
}
