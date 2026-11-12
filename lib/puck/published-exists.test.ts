import { afterEach, describe, expect, it, vi } from "vitest"
import { publishedPuckPageExists } from "./published-exists"

describe("publishedPuckPageExists", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it("returns false for a slug that can never be stored", async () => {
    expect(await publishedPuckPageExists("bg", "Not-Valid")).toBe(false)
  })

  it("returns null when Supabase is not configured, so the page can still decide", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "")
    vi.stubEnv("SUPABASE_SECRET_KEY", "")
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "")
    expect(await publishedPuckPageExists("bg", "about")).toBeNull()
  })

  it("returns true only when a published row is returned", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co")
    vi.stubEnv("SUPABASE_SECRET_KEY", "service-role")
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ slug: "about" }],
    })
    vi.stubGlobal("fetch", fetchMock)

    expect(await publishedPuckPageExists("de", "about")).toBe(true)
    const called = new URL(fetchMock.mock.calls[0][0] as string)
    expect(called.origin).toBe("https://project.supabase.co")
    expect(called.pathname).toBe("/rest/v1/site_pages")
    expect(called.searchParams.get("locale")).toBe("eq.de")
    expect(called.searchParams.get("slug")).toBe("eq.about")
    expect(called.searchParams.get("published")).toBe("eq.true")
  })

  it("returns false when the query succeeds and no published row exists", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co")
    vi.stubEnv("SUPABASE_SECRET_KEY", "service-role")
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => [] }))
    expect(await publishedPuckPageExists("bg", "qa-nonexistent-slug-startup-qa-bot")).toBe(false)
  })

  it("returns null when the lookup fails, so a transient error does not hide a live page", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co")
    vi.stubEnv("SUPABASE_SECRET_KEY", "service-role")
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")))
    expect(await publishedPuckPageExists("bg", "about")).toBeNull()
  })
})
