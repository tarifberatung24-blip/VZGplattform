import { translateWorkerGuidance, type WorkerGuidanceLanguage } from "./translation"

type Guidance = Awaited<ReturnType<typeof translateWorkerGuidance>>

const CACHE_TTL_MS = 60 * 60_000
const CACHE_MAX = 500
const cache = new Map<string, { value: Guidance; expiresAt: number }>()

/**
 * Worker guidance depends only on (language, missing keys) and carries no personal
 * data, so one answer per key is reused for an hour (audit L2). A provider failure
 * (fallback text) is not cached, so a recovered provider is used on the next call.
 */
export async function cachedWorkerGuidance(language: WorkerGuidanceLanguage, missing: string[], now = Date.now()): Promise<Guidance> {
  const key = `${language}|${[...missing].sort().join(",")}`
  const hit = cache.get(key)
  if (hit && hit.expiresAt > now) return hit.value
  const value = await translateWorkerGuidance(language, missing)
  if (value.source !== "fallback") {
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string)
    cache.set(key, { value, expiresAt: now + CACHE_TTL_MS })
  }
  return value
}

export function clearWorkerGuidanceCache() {
  cache.clear()
}
