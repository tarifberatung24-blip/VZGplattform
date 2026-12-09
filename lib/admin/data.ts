import "server-only"
import { createJourneyDb } from "@/lib/journey/db"
import type { AdminIdentity } from "./access"
import { recordAdminAudit } from "./audit"
import { fetchAllRows, tallyBy } from "./paginate"

export type DataResult = {
  /** `null` when the source failed, so the screen shows "no data" instead of 0. */
  casesByModule: Record<string, number> | null
  documentsByStatus: Record<string, number> | null
  casesTotal: number | null
  documentsTotal: number | null
  truncated: boolean
  error: string | null
  notConfigured: boolean
}

/**
 * Case and document metadata, as counts only. `title`, `extracted_text` and file
 * names are never selected — the screen exists to show volume and shape, not content.
 * Rows are read page by page so totals are not capped at the 1000-row API limit.
 */
export async function loadData(admin: AdminIdentity): Promise<DataResult> {
  const db = createJourneyDb()
  if (!db) {
    return { casesByModule: null, documentsByStatus: null, casesTotal: null, documentsTotal: null, truncated: false, error: null, notConfigured: true }
  }

  const [cases, documents] = await Promise.all([
    fetchAllRows<{ horizon_module: string | null }>((from, to) => db.from("cases").select("horizon_module").order("id").range(from, to)),
    fetchAllRows<{ processing_status: string | null }>((from, to) => db.from("documents").select("processing_status").order("id").range(from, to)),
  ])

  await recordAdminAudit(db, admin, "admin.view_data", {
    cases: cases.rows?.length ?? null,
    documents: documents.rows?.length ?? null,
  })

  return {
    casesByModule: cases.rows ? tallyBy(cases.rows, (row) => row.horizon_module ?? "unset") : null,
    documentsByStatus: documents.rows ? tallyBy(documents.rows, (row) => row.processing_status ?? "unknown") : null,
    casesTotal: cases.rows?.length ?? null,
    documentsTotal: documents.rows?.length ?? null,
    truncated: cases.truncated || documents.truncated,
    error: cases.error ?? documents.error ?? null,
    notConfigured: false,
  }
}
