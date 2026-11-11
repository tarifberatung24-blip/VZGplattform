import "server-only"
import { createJourneyDb } from "@/lib/journey/db"
import { listOperatingAgentCards } from "@/lib/horizon/ai/operating-agents"
import { listProviderStatuses, type ProviderStatus } from "@/lib/horizon/ai-connect/providers"
import { HORIZON_AI_CAPABILITIES, HORIZON_AI_FORBIDDEN_DECISIONS, HORIZON_AI_MODEL, HORIZON_PROMPT_VERSIONS } from "@/lib/horizon/ai/registry"
import type { AdminIdentity } from "./access"
import { recordAdminAudit } from "./audit"

/**
 * The AI screen: who the agents are, what they may do, which model backs them, and
 * which provider credentials are present.
 *
 * The roster comes from the same registry the execution path reads, so the console
 * cannot show a permission the engine would refuse. The provider half is
 * presence-only: `listProviderStatuses` reports whether a credential is set, never
 * its value, and this module never widens that.
 */

export type AiAgentRow = {
  id: string
  version: string
  name: string
  role: string
  scope: string
  operations: readonly string[]
  products: readonly string[]
  refusals: readonly string[]
  evidenceRequired: boolean
}

export type AiResult = {
  agents: AiAgentRow[]
  providers: ProviderStatus[]
  model: string
  promptVersions: string[]
  capabilities: readonly string[]
  forbidden: readonly string[]
  /** Enabled saved credentials, counted only. Never a key, never a fingerprint. */
  savedCredentials: number
  runsTotal: number
  error: string | null
  notConfigured: boolean
}

export async function loadAi(admin: AdminIdentity, locale: "bg" | "de"): Promise<AiResult> {
  const agents: AiAgentRow[] = listOperatingAgentCards().map((card) => ({
    id: card.id,
    version: card.version,
    name: card.name[locale],
    role: card.role[locale],
    scope: card.scope[locale],
    operations: card.operations,
    products: card.products,
    refusals: card.refusals,
    evidenceRequired: card.evidenceRequired,
  }))

  const base = {
    agents,
    providers: await listProviderStatuses(),
    model: HORIZON_AI_MODEL,
    promptVersions: Object.values(HORIZON_PROMPT_VERSIONS),
    capabilities: HORIZON_AI_CAPABILITIES,
    forbidden: HORIZON_AI_FORBIDDEN_DECISIONS,
  }

  const db = createJourneyDb()
  if (!db) return { ...base, savedCredentials: 0, runsTotal: 0, error: null, notConfigured: true }

  const [credentialsResult, runsResult] = await Promise.all([
    db.from("horizon_ai_provider_credentials").select("enabled").eq("enabled", true),
    db.from("agent_runs").select("id", { count: "exact", head: true }),
  ])

  await recordAdminAudit(db, admin, "admin.view_ai", {
    agents: agents.length,
    providers: base.providers.length,
    credentials: (credentialsResult.data ?? []).length,
  })

  return {
    ...base,
    savedCredentials: (credentialsResult.data ?? []).length,
    runsTotal: runsResult.count ?? 0,
    error: credentialsResult.error?.message ?? runsResult.error?.message ?? null,
    notConfigured: false,
  }
}
