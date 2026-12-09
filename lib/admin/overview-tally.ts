export type StatusTally = { total: number; owners: number; byStatus: Record<string, number> }

/** Counts rows per status key and distinct owners. Pure, so the Overview maths is unit-testable. */
export function tallyStatuses<T>(
  rows: readonly T[],
  statusOf: (row: T) => string,
  ownerOf?: (row: T) => string | null | undefined,
): StatusTally {
  const byStatus: Record<string, number> = {}
  const owners = new Set<string>()
  for (const row of rows) {
    const key = statusOf(row)
    byStatus[key] = (byStatus[key] ?? 0) + 1
    const owner = ownerOf?.(row)
    if (owner) owners.add(owner)
  }
  return { total: rows.length, owners: owners.size, byStatus }
}
