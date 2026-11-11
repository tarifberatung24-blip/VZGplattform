import "server-only"
import { createJourneyDb } from "@/lib/journey/db"
import { readPlatformStatus, type PlatformStatus } from "@/lib/horizon/platform/status"
import { resolveSmtpConfig } from "@/lib/horizon/connectors/store"
import type { AdminIdentity } from "./access"
import { recordAdminAudit } from "./audit"

/**
 * The Platform screen: is the deployment serving, what can it actually do, and how
 * much data has it accumulated. The capability half comes from the same
 * `readPlatformStatus` the `/api/health` probe uses, so the console and the probe
 * cannot disagree. The volume half is counts only, read through the service-role
 * client; no row content is read.
 */

export type PlatformTableCount = { table: string; count: number | null }

export type PlatformResult = {
  status: PlatformStatus
  /** A count per core table. `null` means the count could not be read, never zero. */
  tables: PlatformTableCount[]
  dbConfigured: boolean
  error: string | null
}

/**
 * The tables an operator checks first when the platform feels wrong. A count that
 * fails to read stays `null` so the screen shows "unavailable" rather than a
 * misleading zero.
 */
const CORE_TABLES = ["cases", "documents", "agent_runs", "product_events", "audit_events", "profiles"] as const

export async function loadPlatform(admin: AdminIdentity): Promise<PlatformResult> {
  const smtp = await resolveSmtpConfig()
  const status = readPlatformStatus(process.env, { configured: smtp.config.ok, source: smtp.source })
  const db = createJourneyDb()
  if (!db) return { status, tables: CORE_TABLES.map((table) => ({ table, count: null })), dbConfigured: false, error: null }

  const counts = await Promise.all(
    CORE_TABLES.map(async (table) => {
      const { count, error } = await db.from(table).select("id", { count: "exact", head: true })
      return { table, count: error ? null : count ?? 0 }
    }),
  )

  await recordAdminAudit(db, admin, "admin.view_platform", { tables: counts.length })

  return { status, tables: counts, dbConfigured: true, error: null }
}
