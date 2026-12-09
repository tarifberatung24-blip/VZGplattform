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

/** A product-event module filter matching the `product_events.module` check constraint, or null. */
export function normalizeModule(value: string | undefined): string | null {
  const v = value?.trim().toLowerCase()
  return v && /^[a-z][a-z-]{0,39}$/.test(v) ? v : null
}

export type LogSeverity = "error" | "info"

/**
 * Severity of a product event. `product_events.event` is constrained to
 * `page_view` | `client_error`, so severity maps 1:1 onto the event name.
 */
export function normalizeSeverity(value: string | undefined): LogSeverity | null {
  return value === "error" || value === "info" ? value : null
}

export function severityEvent(severity: LogSeverity): string {
  return severity === "error" ? "client_error" : "page_view"
}

/** Join every failed source as `source: message`, or null when all loaded. */
export function joinSourceErrors(errors: Record<string, { message: string } | null | undefined>): string | null {
  const parts = Object.entries(errors).flatMap(([source, err]) => (err ? [`${source}: ${err.message}`] : []))
  return parts.length ? parts.join("; ") : null
}
