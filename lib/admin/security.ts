import "server-only"
import { createJourneyDb } from "@/lib/journey/db"
import type { AdminIdentity } from "./access"
import { recordAdminAudit } from "./audit"

export type ConsentPurposeRow = {
  purpose: string
  granted: number
  revoked: number
  versions: string[]
}

export type SecurityResult = { purposes: ConsentPurposeRow[]; error: string | null }

/**
 * Consent state by purpose. Only the purpose, the boolean and the text version are
 * read — never who consented, and never any customer text.
 */
export async function loadConsents(admin: AdminIdentity): Promise<SecurityResult> {
  const db = createJourneyDb()
  if (!db) return { purposes: [], error: null }

  const { data, error } = await db.from("user_consents").select("purpose,granted,text_version")

  await recordAdminAudit(db, admin, "admin.view_security", { rows: (data ?? []).length })

  const byPurpose = new Map<string, ConsentPurposeRow>()
  for (const row of data ?? []) {
    const existing = byPurpose.get(row.purpose)
    const entry: ConsentPurposeRow = existing ?? { purpose: row.purpose, granted: 0, revoked: 0, versions: [] }
    if (row.granted) entry.granted += 1
    else entry.revoked += 1
    if (row.text_version && !entry.versions.includes(row.text_version)) entry.versions.push(row.text_version)
    byPurpose.set(row.purpose, entry)
  }

  return { purposes: [...byPurpose.values()].sort((a, b) => a.purpose.localeCompare(b.purpose)), error: error?.message ?? null }
}
