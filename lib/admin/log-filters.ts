/**
 * Pure log-filter helpers, kept out of `logs.ts` so they can be unit-tested without
 * pulling in the server-only database client.
 */

/** Turn a `yyyy-mm-dd` bound into an ISO instant, or null when absent or invalid. */
export function toIsoBound(value: string | undefined, endOfDay: boolean): string | null {
  if (!value) return null
  const date = new Date(endOfDay ? `${value}T23:59:59.999Z` : `${value}T00:00:00.000Z`)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

/** A page number that is always a positive integer, defaulting to 1. */
export function normalizePage(value: number | undefined): number {
  return Number.isFinite(value) && (value ?? 0) > 0 ? Math.floor(value as number) : 1
}
