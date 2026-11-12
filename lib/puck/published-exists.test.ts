import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import {
  PUBLISHED_PAGE_CACHE_MAX_ENTRIES,
  PUBLISHED_PAGE_LOOKUP_TIMEOUT_MS,
  PUBLISHED_PAGE_NEGATIVE_TTL_MS,
  PUBLISHED_PAGE_POSITIVE_TTL_MS,
  invalidatePublishedPuckPage,
  publishedPuckPageExists,
  resetPublishedPuckPageCache,
} from "./published-exists"

function stubLookup() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co")
  vi.stubEnv("SUPABASE_SECRET_KEY", "service-role")
}

function jsonResponse(rows: unknown[]) {
  return { ok: true, json: async () => rows }
}

describe("publishedPuckPageExists", () => {
  beforeEach(() => {
    resetPublishedPuckPageCache()
  })

  afterEach(() => {
    resetPublishedPuckPageCache()
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it("returns false for a slug that can never be stored", async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)
    expect(await publishedPuckPageExists("bg", "Not-Valid")).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("returns null when Supabase is not configured, so the page can still decide", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "")
    vi.stubEnv("SUPABASE_SECRET_KEY", "")
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "")
    expect(await publishedPuckPageExists("bg", "about")).toBeNull()
  })

  it("returns true only when a published row is returned, with limit=1 and no count header", async () => {
    stubLookup()
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse([{ slug: "about" }]))
    vi.stubGlobal("fetch", fetchMock)

    expect(await publishedPuckPageExists("de", "about")).toBe(true)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    const called = new URL(url)
    expect(called.origin).toBe("https://project.supabase.co")
    expect(called.pathname).toBe("/rest/v1/site_pages")
    expect(called.searchParams.get("locale")).toBe("eq.de")
    expect(called.searchParams.get("slug")).toBe("eq.about")
    expect(called.searchParams.get("published")).toBe("eq.true")
    expect(called.searchParams.get("limit")).toBe("1")
    const headers = new Headers(init.headers)
    expect(headers.get("Prefer")).toBeNull()
    expect(headers.get("Authorization")).toBe("Bearer service-role")
  })

  it("returns false when the query succeeds and no published row exists", async () => {
    stubLookup()
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse([])))
    expect(await publishedPuckPageExists("bg", "qa-nonexistent-slug-startup-qa-bot")).toBe(false)
  })

  it("returns null when the lookup fails, so a transient error does not hide a live page", async () => {
    stubLookup()
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")))
    expect(await publishedPuckPageExists("bg", "about")).toBeNull()
  })

  it("reuses a cached hit until the positive TTL expires", async () => {
    stubLookup()
    vi.useFakeTimers({ toFake: ["Date"] })
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse([{ slug: "about" }]))
    vi.stubGlobal("fetch", fetchMock)

    expect(await publishedPuckPageExists("bg", "about")).toBe(true)
    expect(await publishedPuckPageExists("bg", "about")).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(PUBLISHED_PAGE_POSITIVE_TTL_MS - 1)
    expect(await publishedPuckPageExists("bg", "about")).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(1)
    expect(await publishedPuckPageExists("bg", "about")).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("reuses a cached miss until the shorter negative TTL expires", async () => {
    stubLookup()
    vi.useFakeTimers({ toFake: ["Date"] })
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse([]))
    vi.stubGlobal("fetch", fetchMock)

    expect(await publishedPuckPageExists("bg", "missing")).toBe(false)
    expect(await publishedPuckPageExists("bg", "missing")).toBe(false)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(PUBLISHED_PAGE_NEGATIVE_TTL_MS - 1)
    expect(await publishedPuckPageExists("bg", "missing")).toBe(false)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(1)
    expect(await publishedPuckPageExists("bg", "missing")).toBe(false)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("never caches a null lookup error", async () => {
    stubLookup()
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce(jsonResponse([{ slug: "about" }]))
    vi.stubGlobal("fetch", fetchMock)

    expect(await publishedPuckPageExists("bg", "about")).toBeNull()
    expect(await publishedPuckPageExists("bg", "about")).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("evicts the oldest entry once the cache reaches its cap", async () => {
    stubLookup()
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      const slug = new URL(url).searchParams.get("slug")?.replace(/^eq\./, "")
      return Promise.resolve(jsonResponse([{ slug }]))
    })
    vi.stubGlobal("fetch", fetchMock)

    for (let i = 1; i <= PUBLISHED_PAGE_CACHE_MAX_ENTRIES; i += 1) {
      await publishedPuckPageExists("bg", `page-${i}`)
    }
    expect(fetchMock).toHaveBeenCalledTimes(PUBLISHED_PAGE_CACHE_MAX_ENTRIES)

    expect(await publishedPuckPageExists("bg", "page-1")).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(PUBLISHED_PAGE_CACHE_MAX_ENTRIES)
    expect(await publishedPuckPageExists("bg", `page-${PUBLISHED_PAGE_CACHE_MAX_ENTRIES}`)).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(PUBLISHED_PAGE_CACHE_MAX_ENTRIES)

    expect(await publishedPuckPageExists("bg", "page-overflow")).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(PUBLISHED_PAGE_CACHE_MAX_ENTRIES + 1)

    expect(await publishedPuckPageExists("bg", "page-1")).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(PUBLISHED_PAGE_CACHE_MAX_ENTRIES + 2)
    expect(await publishedPuckPageExists("bg", "page-overflow")).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(PUBLISHED_PAGE_CACHE_MAX_ENTRIES + 2)
  })

  it("invalidates only the affected locale and slug", async () => {
    stubLookup()
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse([]))
    vi.stubGlobal("fetch", fetchMock)

    expect(await publishedPuckPageExists("bg", "about")).toBe(false)
    expect(await publishedPuckPageExists("de", "about")).toBe(false)
    expect(fetchMock).toHaveBeenCalledTimes(2)

    invalidatePublishedPuckPage("bg", "about")
    expect(await publishedPuckPageExists("bg", "about")).toBe(false)
    expect(await publishedPuckPageExists("de", "about")).toBe(false)
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it("returns null when the lookup times out, without caching the miss", async () => {
    stubLookup()
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout")
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(Object.assign(new Error("The operation was aborted"), { name: "TimeoutError" }))
      .mockResolvedValueOnce(jsonResponse([{ slug: "about" }]))
    vi.stubGlobal("fetch", fetchMock)

    expect(await publishedPuckPageExists("bg", "about")).toBeNull()
    expect(timeoutSpy).toHaveBeenCalledWith(PUBLISHED_PAGE_LOOKUP_TIMEOUT_MS)
    expect(await publishedPuckPageExists("bg", "about")).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(init.signal).toBeInstanceOf(AbortSignal)
  })
})

describe("savePage cache invalidation", () => {
  it("drops the cached entry for the saved locale and slug after a successful write", () => {
    const source = readFileSync(join(process.cwd(), "lib/puck/pages.ts"), "utf8")
    expect(source).toContain('import { invalidatePublishedPuckPage } from "@/lib/puck/published-exists"')
    const errorReturn = source.indexOf('if (error) return { error: error.message }')
    const invalidate = source.indexOf("invalidatePublishedPuckPage(locale, slug)")
    expect(errorReturn).toBeGreaterThan(-1)
    expect(invalidate).toBeGreaterThan(errorReturn)
  })
})
