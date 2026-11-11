import "server-only"
import { createJourneyDb } from "@/lib/journey/db"
import { FINANCE_PROVIDERS } from "@/lib/horizon/business-consultant/finance-integrations"
import { isAwinConfigured } from "@/lib/affiliate/awin"
import { resolveSmtpConfig } from "@/lib/horizon/connectors/store"
import type { AdminIdentity } from "./access"
import { recordAdminAudit } from "./audit"

/**
 * The Connectors screen: which external systems HORIZON can talk to, what each is
 * allowed to do, and whether it is configured.
 *
 * Three sources are merged into one honest table:
 *  - `provider_integrations` — the persisted registry of named providers;
 *  - the finance registry — read-only accounting connectors, declared before any
 *    credential exists, so the boundary is fixed up front;
 *  - environment presence — whether a connector's credential is set. A value is
 *    never read; only `Boolean(process.env[...])` leaves this module.
 *
 * The screen never claims a connector is "connected" when it is only "configured":
 * a present credential is `configured`, and only a real connection could ever say
 * more.
 */

export type ConnectorRow = {
  key: string
  name: string
  kind: "provider" | "finance" | "email" | "affiliate"
  /** The persisted availability when it comes from `provider_integrations`. */
  availability: string | null
  /** Read-only capabilities, when the connector declares any. */
  capabilities: readonly string[]
  /** Whether the credential that connector needs is present in the environment. */
  configured: boolean
  /** A read-only connector can never write to the external system. */
  readOnly: boolean
}

export type ConnectorEnvKey = { key: string; set: boolean }

export type ConnectorsResult = {
  connectors: ConnectorRow[]
  envKeys: ConnectorEnvKey[]
  error: string | null
  notConfigured: boolean
}

/**
 * The environment keys that decide whether a connector can act. Names only; the
 * screen answers "set" or "missing".
 */
const CONNECTOR_ENV_KEYS = [
  "HORIZON_GOOGLE_CLIENT_ID",
  "HORIZON_GOOGLE_CLIENT_SECRET",
  "HORIZON_SMTP_HOST",
  "HORIZON_SMTP_FROM",
  "AWIN_PUBLISHER_ID",
  "AWIN_API_TOKEN",
  "AUTOMATION_WEBHOOK_URL",
] as const

export async function loadConnectors(admin: AdminIdentity): Promise<ConnectorsResult> {
  const smtp = await resolveSmtpConfig()
  const envKeys: ConnectorEnvKey[] = CONNECTOR_ENV_KEYS.map((key) => ({ key, set: Boolean(process.env[key]) }))

  const finance: ConnectorRow[] = FINANCE_PROVIDERS.map((provider) => ({
    key: `finance:${provider.id}`,
    name: provider.name,
    kind: "finance",
    availability: null,
    capabilities: provider.capabilities,
    configured: false,
    readOnly: true,
  }))

  const email: ConnectorRow[] = [
    {
      key: "email:smtp",
      name: "SMTP",
      kind: "email",
      availability: smtp.config.ok ? "AVAILABLE" : "NOT_AVAILABLE",
      capabilities: ["send"],
      configured: smtp.config.ok,
      readOnly: false,
    },
  ]

  const affiliate: ConnectorRow[] = [
    {
      key: "affiliate:awin",
      name: "Awin",
      kind: "affiliate",
      availability: isAwinConfigured() ? "AVAILABLE" : "NOT_AVAILABLE",
      capabilities: ["read_transactions"],
      configured: isAwinConfigured(),
      readOnly: true,
    },
  ]

  const db = createJourneyDb()
  if (!db) {
    return { connectors: [...finance, ...email, ...affiliate], envKeys, error: null, notConfigured: true }
  }

  const providersResult = await db
    .from("provider_integrations")
    .select("provider_key,display_name,availability,capability_status")
    .order("display_name")

  const persisted: ConnectorRow[] = (providersResult.data ?? []).map((row) => ({
    key: `provider:${row.provider_key}`,
    name: row.display_name,
    kind: "provider",
    availability: row.availability,
    capabilities: [row.capability_status].filter(Boolean),
    configured: row.availability === "AVAILABLE",
    readOnly: true,
  }))

  await recordAdminAudit(db, admin, "admin.view_connectors", {
    providers: persisted.length,
    finance: finance.length,
  })

  return {
    connectors: [...persisted, ...finance, ...email, ...affiliate],
    envKeys,
    error: providersResult.error?.message ?? null,
    notConfigured: false,
  }
}
