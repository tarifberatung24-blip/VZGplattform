/** Supabase/PostgREST caps one response at 1000 rows by default. */
export const PAGE_SIZE = 1000

export type PageResult<T> = { data: T[] | null; error: { message: string } | null }

export type AllRows<T> = {
  /** Every row read, or `null` when the source failed — never a silent empty list. */
  rows: T[] | null
  error: string | null
  /** True when `max` was reached, so totals are a lower bound. */
  truncated: boolean
}

/**
 * Reads a query page by page so admin totals are not silently capped at the API
 * row limit. `page(from, to)` must return the rows for that inclusive range.
 */
export async function fetchAllRows<T>(
  page: (from: number, to: number) => PromiseLike<PageResult<T>>,
  max = 50_000,
  pageSize = PAGE_SIZE,
): Promise<AllRows<T>> {
  const rows: T[] = []
  for (let from = 0; from < max; from += pageSize) {
    const to = Math.min(from + pageSize, max) - 1
    const { data, error } = await page(from, to)
    if (error) return { rows: null, error: error.message, truncated: false }
    const batch = data ?? []
    rows.push(...batch)
    if (batch.length < to - from + 1) return { rows, error: null, truncated: false }
  }
  return { rows, error: null, truncated: true }
}

/** Counts rows per key. */
export function tallyBy<T>(rows: readonly T[], keyOf: (row: T) => string): Record<string, number> {
  const out: Record<string, number> = {}
  for (const row of rows) {
    const key = keyOf(row)
    out[key] = (out[key] ?? 0) + 1
  }
  return out
}
