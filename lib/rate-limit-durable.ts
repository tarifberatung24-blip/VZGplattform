import { checkRateLimit } from "@/lib/rate-limit"

type Options = { limit: number; windowMs: number }
type Result = { allowed: boolean; remaining: number; retryAfter: number }
type RpcRow = { allowed: boolean; remaining: number; retry_after: number }
type RpcClient = { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: RpcRow[] | null; error: { code?: string; message?: string } | null }> }

/** After a "function does not exist" answer, skip the database for this long (migration not applied yet). */
const MISSING_BACKOFF_MS = 5 * 60_000
let missingUntil = 0

export function resetDurableRateLimitStateForTests() {
  missingUntil = 0
}

function isMissingFunction(error: { code?: string; message?: string }): boolean {
  return error.code === "PGRST202" || error.code === "42883" || /could not find the function|does not exist/i.test(error.message ?? "")
}

/**
 * Cross-process rate limit (audit L4). The in-memory limiter runs first as a cheap guard and as
 * the complete fallback: when the `check_rate_limit` RPC (migration 20261209170000) is absent,
 * the service role is not configured, or the call fails, the in-memory answer is used unchanged.
 */
export async function checkRateLimitDurable(key: string, options: Options): Promise<Result> {
  const local = checkRateLimit(key, options)
  if (!local.allowed) return local
  if (Date.now() < missingUntil) return local

  try {
    // Loaded lazily: a route that never reaches this point (or a test) does not pull in the
    // service-role client, and any failure to load it simply keeps the in-memory answer.
    const { createAdminClient } = await import("@/lib/office/supabase/admin")
    const admin = createAdminClient() as unknown as RpcClient | null
    if (!admin) return local
    const { data, error } = await admin.rpc("check_rate_limit", {
      p_key: key.slice(0, 200),
      p_limit: options.limit,
      p_window_seconds: Math.max(1, Math.ceil(options.windowMs / 1000)),
    })
    if (error) {
      if (isMissingFunction(error)) missingUntil = Date.now() + MISSING_BACKOFF_MS
      return local
    }
    const row = data?.[0]
    if (!row) return local
    return { allowed: row.allowed, remaining: row.remaining, retryAfter: row.retry_after }
  } catch {
    return local
  }
}
