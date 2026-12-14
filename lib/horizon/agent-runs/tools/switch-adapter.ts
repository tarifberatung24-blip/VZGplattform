/**
 * Adapter behind the "switch energy provider" action.
 *
 * AC-1 ships ONLY the sandbox adapter: it never calls a provider, a comparison portal or any
 * external system. Confirming a switch produces a sandbox reference; the request record in
 * `agent_action_requests` is the only thing written. A real adapter (portal API, broker
 * hand-over) is a later, separately approved decision.
 */
export type SwitchRequest = { requestId: string; userId: string; tariffId: string }
export type SwitchResult = { status: "submitted_sandbox"; reference: string }

export interface SwitchAdapter {
  readonly kind: "sandbox"
  submit(request: SwitchRequest): Promise<SwitchResult>
}

export const sandboxSwitchAdapter: SwitchAdapter = {
  kind: "sandbox",
  async submit(request) {
    return { status: "submitted_sandbox", reference: `SANDBOX-${request.requestId.slice(0, 8).toUpperCase()}` }
  },
}

/** Synthetic tariff catalogue for the sandbox (fake providers, fake prices). */
export const SANDBOX_TARIFFS = [
  { id: "sbx_green_12", green: true, price_cents_per_kwh: 31.9, base_eur_month: 11.5, term_months: 12 },
  { id: "sbx_fix_24", green: false, price_cents_per_kwh: 29.4, base_eur_month: 13.9, term_months: 24 },
  { id: "sbx_flex_1", green: false, price_cents_per_kwh: 33.2, base_eur_month: 9.9, term_months: 1 },
] as const

export type SandboxTariffId = (typeof SANDBOX_TARIFFS)[number]["id"]
export const SANDBOX_TARIFF_IDS = SANDBOX_TARIFFS.map((tariff) => tariff.id) as [SandboxTariffId, ...SandboxTariffId[]]

export function estimatedAnnualEur(tariff: (typeof SANDBOX_TARIFFS)[number], kwh: number): number {
  return Math.round(((tariff.price_cents_per_kwh * kwh) / 100 + tariff.base_eur_month * 12) * 100) / 100
}
