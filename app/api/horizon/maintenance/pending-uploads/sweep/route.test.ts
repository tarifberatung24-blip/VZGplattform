import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({
  admin: true,
  result: { scanned: 1, expired: 1, repaired: 0, failed: 0, purgedRecords: 0 } as Record<string, number>,
  throws: false,
  calls: 0,
}))

vi.mock("@/lib/office/supabase/admin", () => ({ createAdminClient: () => (state.admin ? {} : null) }))
vi.mock("@/lib/horizon/intake/pending-upload-sweeper", () => ({
  sweepExpiredPendingUploads: async () => {
    state.calls += 1
    if (state.throws) throw new Error("PENDING_UPLOADS_UNAVAILABLE")
    return state.result
  },
}))

import { POST } from "./route"

const SECRET = "s".repeat(32)
const post = (secret?: string) =>
  POST(new Request("http://localhost/api/horizon/maintenance/pending-uploads/sweep", {
    method: "POST",
    headers: secret ? { "x-horizon-cron-secret": secret } : {},
  }))

beforeEach(() => {
  vi.stubEnv("NOTIFICATIONS_CRON_SECRET", SECRET)
  Object.assign(state, { admin: true, throws: false, calls: 0, result: { scanned: 1, expired: 1, repaired: 0, failed: 0, purgedRecords: 0 } })
})
afterEach(() => vi.unstubAllEnvs())

describe("POST /api/horizon/maintenance/pending-uploads/sweep", () => {
  it("is disabled (503) without a configured secret, never open", async () => {
    vi.stubEnv("NOTIFICATIONS_CRON_SECRET", "")
    expect((await post(SECRET)).status).toBe(503)
    expect(state.calls).toBe(0)
  })
  it("rejects a missing or wrong secret", async () => {
    expect((await post()).status).toBe(401)
    expect((await post("x".repeat(32))).status).toBe(401)
    expect(state.calls).toBe(0)
  })
  it("runs the sweep and returns counts only", async () => {
    const response = await post(SECRET)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual(state.result)
    expect(response.headers.get("cache-control")).toBe("no-store")
  })
  it("reports partial failure as 500 and an unavailable table as 503", async () => {
    state.result = { ...state.result, failed: 2 }
    expect((await post(SECRET)).status).toBe(500)
    state.throws = true
    expect((await post(SECRET)).status).toBe(503)
  })
})
