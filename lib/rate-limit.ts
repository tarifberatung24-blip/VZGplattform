type Bucket = { count: number; resetAt: number }

type RateLimitOptions = {
  limit: number
  windowMs: number
}

const buckets = new Map<string, Bucket>()
const MAX_BUCKETS = 10_000

export function checkRateLimit(key: string, options: RateLimitOptions) {
  const now = Date.now()
  const current = buckets.get(key)
  if (!current || current.resetAt <= now) {
    if (buckets.size >= MAX_BUCKETS) {
      for (const [bucketKey, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(bucketKey)
      }
      if (buckets.size >= MAX_BUCKETS) buckets.delete(buckets.keys().next().value as string)
    }
    const next = { count: 1, resetAt: now + options.windowMs }
    buckets.set(key, next)
    return { allowed: true, remaining: options.limit - 1, retryAfter: 0 }
  }

  if (current.count >= options.limit) {
    return { allowed: false, remaining: 0, retryAfter: Math.max(1, Math.ceil((current.resetAt - now) / 1000)) }
  }

  current.count += 1
  return { allowed: true, remaining: options.limit - current.count, retryAfter: 0 }
}

/**
 * The client IP for rate limiting (audit L2). Render serves through Cloudflare, which
 * sets `CF-Connecting-IP` (and `True-Client-IP`) to the real client and rejects a
 * forged value. The leftmost `X-Forwarded-For` entry is client-controlled on Render,
 * so it is only the last resort (local development without an edge proxy).
 */
export function getClientIp(request: Request): string {
  const headers = request.headers
  const trusted = headers.get("cf-connecting-ip")?.trim() || headers.get("true-client-ip")?.trim() || headers.get("x-real-ip")?.trim()
  if (trusted) return trusted
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown"
}

export function getRequestKey(request: Request, suffix: string) {
  return `${suffix}:${getClientIp(request)}`
}
