import type { ExtractedField, ExtractedFieldKey } from "./field-extraction"

/**
 * Client side of the scan OCR flow. `analysePage` posts one page to the
 * authenticated endpoint; `mergeFieldPages` folds per-page results into one
 * field list, shifting each page's `page` number by its index in the session so
 * evidence points at the right page.
 *
 * The merge keeps the highest-confidence non-null value per field and never
 * invents one: if no page contains a field, it stays null.
 */

export type AnalyseResult = { fields: ExtractedField[]; pages: { pageNo: number; confidence: number; hasText: boolean }[] }

export class ScanAnalyseError extends Error {
  readonly code: string

  constructor(code: string) {
    super(code)
    this.name = "ScanAnalyseError"
    this.code = code
  }
}

export async function analysePage(file: File, signal?: AbortSignal): Promise<AnalyseResult> {
  const body = new FormData()
  body.append("file", file)
  const response = await fetch("/api/horizon/scan/extract", { method: "POST", body, signal })
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { code?: string } | null
    throw new ScanAnalyseError(payload?.code ?? `SCAN_HTTP_${response.status}`)
  }
  return (await response.json()) as AnalyseResult
}

/** Merges per-page results (array index = page index) into one field list. */
export function mergeFieldPages(perPage: ExtractedField[][]): ExtractedField[] {
  const byKey = new Map<ExtractedFieldKey, ExtractedField>()
  perPage.forEach((fields, pageIndex) => {
    for (const field of fields) {
      const shifted: ExtractedField = { ...field, page: field.page === null ? null : field.page + pageIndex }
      const existing = byKey.get(field.key)
      if (!existing || (existing.value === null && shifted.value !== null) || (shifted.value !== null && shifted.confidence > existing.confidence)) {
        byKey.set(field.key, shifted)
      }
    }
  })
  return [...byKey.values()]
}
