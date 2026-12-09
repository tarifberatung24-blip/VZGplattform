import "server-only"
import { createJourneyDb } from "@/lib/journey/db"
import type { AdminIdentity } from "./access"
import { recordAdminAudit } from "./audit"
import { welcomeDeskAiStatus, type WelcomeDeskAiStatus } from "@/lib/welcome-desk/ai-status"

export type ProviderRow = {
  key: string
  name: string
  availability: string
  capabilityStatus: string
}

export type EmailConnectionSummary = {
  provider: string
  count: number
}

export type IntegrationResult = {
  /** `null` when the source failed, so the screen shows "no data" instead of 0. */
  providers: ProviderRow[] | null
  emailConnections: EmailConnectionSummary[] | null
  emailTotal: number | null
  /** Welcome Desk AI processors (translation, document AI): state only, no secrets. */
  ai: WelcomeDeskAiStatus
  error: string | null
  notConfigured: boolean
}

/**
 * Connector and provider status. The email table stores encrypted tokens, so only
 * the provider name is selected and rows are tallied — no address, no token, no
 * ciphertext ever reaches this module.
 */
export async function loadIntegrations(admin: AdminIdentity): Promise<IntegrationResult> {
  const db = createJourneyDb()
  const ai = welcomeDeskAiStatus()
  if (!db) return { providers: null, emailConnections: null, emailTotal: null, ai, error: null, notConfigured: true }

  const [providersResult, emailResult] = await Promise.all([
    db.from("provider_integrations").select("provider_key,display_name,availability,capability_status").order("display_name"),
    db.from("user_email_connections").select("provider"),
  ])

  const byProvider = new Map<string, number>()
  for (const row of emailResult.data ?? []) byProvider.set(row.provider, (byProvider.get(row.provider) ?? 0) + 1)

  await recordAdminAudit(db, admin, "admin.view_integrations", {
    providers: (providersResult.data ?? []).length,
    emailConnections: (emailResult.data ?? []).length,
  })

  const providersOk = !providersResult.error
  const emailOk = !emailResult.error
  return {
    providers: !providersOk ? null : (providersResult.data ?? []).map((row) => ({
      key: row.provider_key,
      name: row.display_name,
      availability: row.availability,
      capabilityStatus: row.capability_status,
    })),
    emailConnections: !emailOk ? null : [...byProvider.entries()].map(([provider, count]) => ({ provider, count })).sort((a, b) => a.provider.localeCompare(b.provider)),
    emailTotal: emailOk ? (emailResult.data ?? []).length : null,
    ai,
    error: providersResult.error?.message ?? emailResult.error?.message ?? null,
    notConfigured: false,
  }
}
