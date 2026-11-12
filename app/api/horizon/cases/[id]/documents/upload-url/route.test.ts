import { beforeEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({ result: {} as Record<string, unknown>, calls: [] as unknown[] }))

vi.mock("@/lib/horizon/intake/direct-upload-service", () => ({
  prepareDirectUpload: async (input: unknown) => {
    state.calls.push(input)
    return state.result
  },
}))

import { POST } from "./route"

const CASE = "11111111-1111-1111-1111-111111111111"
const post = (body: unknown) =>
  POST(
    new Request(`http://localhost/api/horizon/cases/${CASE}/documents/upload-url`, { method: "POST", body: JSON.stringify(body) }),
    { params: Promise.resolve({ id: CASE }) },
  )

describe("POST /api/horizon/cases/[id]/documents/upload-url", () => {
  beforeEach(() => {
    state.calls = []
  })

  it("passes only metadata and returns the signed upload target uncached", async () => {
    state.result = { ok: true, error: null, path: "p", token: "t", signedUrl: "s" }
    const response = await post({ fileName: "a.pdf", mime: "application/pdf", sizeBytes: 10, extra: "ignored" })
    expect(response.status).toBe(200)
    expect(response.headers.get("cache-control")).toBe("no-store")
    expect(state.calls).toEqual([{ caseId: CASE, fileName: "a.pdf", mime: "application/pdf", sizeBytes: 10 }])
  })

  it.each([
    ["UNAUTHORIZED", 401],
    ["CASE_NOT_FOUND", 404],
    ["DIRECT_UPLOAD_DISABLED", 409],
    ["FILE_TOO_LARGE", 400],
    ["STORAGE_NOT_CONFIGURED", 503],
    ["UPLOAD_FAILED", 502],
    ["DIRECT_UPLOAD_NOT_READY", 503],
  ])("maps %s to %i", async (error, status) => {
    state.result = { ok: false, error }
    expect((await post({})).status).toBe(status)
  })

  it("returns 429 with Retry-After when rate-limited", async () => {
    state.result = { ok: false, error: "RATE_LIMITED", retryAfter: 37 }
    const response = await post({})
    expect(response.status).toBe(429)
    expect(response.headers.get("retry-after")).toBe("37")
  })
})
