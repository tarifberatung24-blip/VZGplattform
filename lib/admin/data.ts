import "server-only"
import { createJourneyDb } from "@/lib/journey/db"
import type { AdminIdentity } from "./access"
import { recordAdminAudit } from "./audit"

export type DataResult = {
  casesByModule: Record<string, number>
  documentsByStatus: Record<string, number>
  casesTotal: number
  documentsTotal: number
  error: string | null
  notConfigured: boolean
}

/**
 * Case and document metadata, as counts only. `title`, `extracted_text` and file
 * names are never selected — the screen exists to show volume and shape, not content.
 */
export async function loadData(admin: AdminIdentity): Promise<DataResult> {
  const db = createJourneyDb()
  if (!db) {
    return { casesByModule: {}, documentsByStatus: {}, casesTotal: 0, documentsTotal: 0, error: null, notConfigured: true }
  }

  const [casesResult, documentsResult] = await Promise.all([
    db.from("cases").select("horizon_module"),
    db.from("documents").select("processing_status"),
  ])

  const casesByModule: Record<string, number> = {}
  for (const row of casesResult.data ?? []) {
    const key = row.horizon_module ?? "unset"
    casesByModule[key] = (casesByModule[key] ?? 0) + 1
  }
  const documentsByStatus: Record<string, number> = {}
  for (const row of documentsResult.data ?? []) {
    const key = row.processing_status ?? "unknown"
    documentsByStatus[key] = (documentsByStatus[key] ?? 0) + 1
  }

  await recordAdminAudit(db, admin, "admin.view_data", {
    cases: (casesResult.data ?? []).length,
    documents: (documentsResult.data ?? []).length,
  })

  return {
    casesByModule,
    documentsByStatus,
    casesTotal: (casesResult.data ?? []).length,
    documentsTotal: (documentsResult.data ?? []).length,
    error: casesResult.error?.message ?? documentsResult.error?.message ?? null,
    notConfigured: false,
  }
}
