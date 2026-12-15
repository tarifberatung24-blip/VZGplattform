import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest, NextResponse } from "next/server"

const { updateSessionMock, publishedPuckPageExistsMock } = vi.hoisted(() => ({
  updateSessionMock: vi.fn(),
  publishedPuckPageExistsMock: vi.fn(),
}))

vi.mock("./lib/supabase/proxy", () => ({
  updateSession: updateSessionMock,
}))

vi.mock("./lib/puck/published-exists", () => ({
  publishedPuckPageExists: publishedPuckPageExistsMock,
}))

import { proxy } from "./proxy"
import { config } from "./proxy"

describe("public code map assets", () => {
  it("bypasses locale middleware for the standalone graph files", () => {
    expect(config.matcher[0]).toContain("code-map/")
  })
})

describe("localized workspace routes", () => {
  beforeEach(() => {
    updateSessionMock.mockReset()
    updateSessionMock.mockResolvedValue(NextResponse.next())
    publishedPuckPageExistsMock.mockReset()
    publishedPuckPageExistsMock.mockResolvedValue(null)
  })

  it.each(["/bg/forum", "/de/forum", "/bg/admin/forum", "/de/welcome-desk/standort", "/bg/welcome-desk/join/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "/de/welcome-desk/standort/handoff/44444444-4444-4444-8444-444444444444", "/bg/onboarding/language", "/de/onboarding/services"])("passes %s through the proxy", async (path) => {
    const response = await proxy(new NextRequest(`https://horizon.test${path}`))

    expect(response.status).toBe(200)
    expect(updateSessionMock).toHaveBeenCalledTimes(1)
  })
})

describe("removed Learning Center routes", () => {
  beforeEach(() => {
    updateSessionMock.mockReset()
    publishedPuckPageExistsMock.mockReset()
  })

  it.each(["/bg/learning-center", "/de/how-it-works", "/bg/ratgeber", "/de/vorlagen"])("answers 404 for %s", async (path) => {
    const response = await proxy(new NextRequest(`https://horizon.test${path}`))

    expect(response.status).toBe(404)
    expect(response.headers.get("x-robots-tag")).toBe("noindex")
    expect(updateSessionMock).not.toHaveBeenCalled()
  })
})

describe("unknown public CMS pages", () => {
  beforeEach(() => {
    updateSessionMock.mockReset()
    updateSessionMock.mockResolvedValue(NextResponse.next())
    publishedPuckPageExistsMock.mockReset()
  })

  it("answers 404 for an ill-formed /p slug before the layout can stream a 200", async () => {
    const response = await proxy(new NextRequest("https://horizon.test/bg/p/Not-Valid"))

    expect(response.status).toBe(404)
    expect(response.headers.get("x-robots-tag")).toBe("noindex")
    expect(updateSessionMock).not.toHaveBeenCalled()
    expect(publishedPuckPageExistsMock).not.toHaveBeenCalled()
  })

  it("answers 404 when the slug is well-formed but no published page exists", async () => {
    publishedPuckPageExistsMock.mockResolvedValue(false)

    const response = await proxy(
      new NextRequest("https://horizon.test/bg/p/qa-nonexistent-slug-startup-qa-bot"),
    )

    expect(response.status).toBe(404)
    expect(response.headers.get("x-robots-tag")).toBe("noindex")
    expect(await response.text()).toContain("Страницата не е намерена")
    expect(publishedPuckPageExistsMock).toHaveBeenCalledWith("bg", "qa-nonexistent-slug-startup-qa-bot")
    expect(updateSessionMock).not.toHaveBeenCalled()
  })

  it("passes a published slug through to the page", async () => {
    publishedPuckPageExistsMock.mockResolvedValue(true)

    const response = await proxy(new NextRequest("https://horizon.test/de/p/about"))

    expect(response.status).toBe(200)
    expect(publishedPuckPageExistsMock).toHaveBeenCalledWith("de", "about")
    expect(updateSessionMock).toHaveBeenCalledTimes(1)
  })

  it("does not hide a live page when the existence check cannot run", async () => {
    publishedPuckPageExistsMock.mockResolvedValue(null)

    const response = await proxy(new NextRequest("https://horizon.test/bg/p/about"))

    expect(response.status).toBe(200)
    expect(updateSessionMock).toHaveBeenCalledTimes(1)
  })

  it.each(["/de/welcome-desk/standort/handoff/not-a-uuid", "/bg/welcome-desk/standort/handoff/44444444-4444-4444-8444-444444444444/extra"])("answers %s with 404 before rendering", async (path) => {
    const response = await proxy(new NextRequest(`https://horizon.test${path}`))
    expect(response.status).toBe(404)
  })
})

describe("security headers and worker-language prefixes", () => {
  beforeEach(() => {
    updateSessionMock.mockReset()
    updateSessionMock.mockResolvedValue(NextResponse.next())
    publishedPuckPageExistsMock.mockReset()
  })

  it("sets a nonce Content-Security-Policy on localized pages", async () => {
    const response = await proxy(new NextRequest("https://horizon.test/de/welcome-desk/standort"))
    const csp = response.headers.get("content-security-policy") ?? ""
    expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/)
    const forwarded = updateSessionMock.mock.calls[0][0] as NextRequest
    expect(csp).toContain(`'nonce-${forwarded.headers.get("x-nonce")}'`)
  })

  it.each([
    ["/ro/welcome-desk", "/bg/welcome-desk"],
    ["/pl/welcome-desk", "/bg/welcome-desk"],
    ["/ro", "/bg"],
  ])("redirects %s to %s instead of a nested 404 (audit L10)", async (path, target) => {
    const response = await proxy(new NextRequest(`https://horizon.test${path}`))
    expect(response.status).toBe(307)
    expect(new URL(response.headers.get("location") ?? "").pathname).toBe(target)
  })
})
