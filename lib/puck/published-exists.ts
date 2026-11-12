import { isPuckSlug } from "./slugs"

/** A published hit is cheap to reuse; a miss must go stale quickly so a new page can appear. */
export const PUBLISHED_PAGE_POSITIVE_TTL_MS = 60_000
/** A negative hit is shorter, so a just-published slug is not hidden for a full minute. */
export const PUBLISHED_PAGE_NEGATIVE_TTL_MS = 15_000
/** Hard cap on in-memory entries; the oldest write is evicted first. */
export const PUBLISHED_PAGE_CACHE_MAX_ENTRIES = 500
/** The proxy must not wait on a hung lookup; the page can still decide. */
export const PUBLISHED_PAGE_LOOKUP_TIMEOUT_MS = 1_500

type CacheEntry = { value: boolean; expiresAt: number }

const cache = new Map<string, CacheEntry>()

function cacheKey(locale: string, slug: string) {
  return `${locale}:${slug}`
}

function readCache(key: string): boolean | undefined {
  const entry = cache.get(key)
  if (!entry) return undefined
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key)
    return undefined
  }
  return entry.value
}

function writeCache(key: string, value: boolean) {
  if (cache.has(key)) cache.delete(key)
  while (cache.size >= PUBLISHED_PAGE_CACHE_MAX_ENTRIES) {
    const oldest = cache.keys().next().value
    if (oldest === undefined) break
    cache.delete(oldest)
  }
  const ttl = value ? PUBLISHED_PAGE_POSITIVE_TTL_MS : PUBLISHED_PAGE_NEGATIVE_TTL_MS
  cache.set(key, { value, expiresAt: Date.now() + ttl })
}

/**
 * Best-effort: drop a cached existence answer for this locale+slug.
 *
 * Next compiles `proxy.ts` into a separate bundle from server actions, so a
 * call from `savePage` most likely clears a different Map instance than the
 * one the proxy reads. The call is kept because it is harmless and is
 * effective only when both sites share the same module instance (tests, or a
 * single process that loaded the module once). Across bundles the TTLs are
 * the real bound: a newly published page may 404 for up to 15s, and an
 * unpublished page may stay visible for up to 60s.
 */
export function invalidatePublishedPuckPage(locale: string, slug: string) {
  cache.delete(cacheKey(locale, slug))
}

/** Test helper: clear the module-level cache between cases. */
export function resetPublishedPuckPageCache() {
  cache.clear()
}

/**
 * Whether a published Puck page exists for this locale and slug.
 *
 * `true` / `false` are definite answers. `null` means the check could not run
 * (missing config, timeout, or a transient error), so the request should continue
 * and the page can still call `notFound()`. Lookup errors are never cached.
 */
export async function publishedPuckPageExists(locale: string, slug: string): Promise<boolean | null> {
  if ((locale !== "bg" && locale !== "de") || !isPuckSlug(slug)) return false

  const key = cacheKey(locale, slug)
  const cached = readCache(key)
  if (cached !== undefined) return cached

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "")
  const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !secret) return null

  const query = new URLSearchParams({
    select: "slug",
    locale: `eq.${locale}`,
    slug: `eq.${slug}`,
    published: "eq.true",
    limit: "1",
  })

  try {
    const response = await fetch(`${url}/rest/v1/site_pages?${query.toString()}`, {
      headers: {
        apikey: secret,
        Authorization: `Bearer ${secret}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(PUBLISHED_PAGE_LOOKUP_TIMEOUT_MS),
    })
    if (!response.ok) return null
    const rows = await response.json()
    const exists = Array.isArray(rows) && rows.length > 0
    writeCache(key, exists)
    return exists
  } catch {
    return null
  }
}
