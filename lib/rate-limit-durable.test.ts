import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
const rpc = vi.fn()
let admin: { rpc: typeof rpc } | null = { rpc }
vi.mock("@/lib/office/supabase/admin", () => ({ createAdminClient: () => admin }))

import { checkRateLimitDurable, resetDurableRateLimitStateForTests } from "./rate-limit-durable"

let n = 0
const key = () => `durable-test:${++n}`

describe("checkRateLimitDurable (audit L4)", () => {
  beforeEach(() => {
    rpc.mockReset()
    admin = { rpc }
    resetDurableRateLimitStateForTests()
  })

  it("uses the database answer when the RPC exists", async () => {
    rpc.mockResolvedValue({ data: [{ allowed: false, remaining: 0, retry_after: 42 }], error: null })
    expect(await checkRateLimitDurable(key(), { limit: 5, windowMs: 60_000 })).toEqual({ allowed: false, remaining: 0, retryAfter: 42 })
    expect(rpc).toHaveBeenCalledWith("check_rate_limit", expect.objectContaining({ p_limit: 5, p_window_seconds: 60 }))
  })

  it("falls back to the in-memory limiter when the RPC is missing, and stops asking for a while", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "Could not find the function public.check_rate_limit" } })
    const k = key()
    expect((await checkRateLimitDurable(k, { limit: 2, windowMs: 60_000 })).allowed).toBe(true)
    expect((await checkRateLimitDurable(k, { limit: 2, windowMs: 60_000 })).allowed).toBe(true)
    expect((await checkRateLimitDurable(k, { limit: 2, windowMs: 60_000 })).allowed).toBe(false)
    expect(rpc).toHaveBeenCalledTimes(1)
  })

  it("falls back when the service role is not configured or the call throws", async () => {
    admin = null
    expect((await checkRateLimitDurable(key(), { limit: 1, windowMs: 1000 })).allowed).toBe(true)
    admin = { rpc }
    rpc.mockRejectedValue(new Error("network"))
    expect((await checkRateLimitDurable(key(), { limit: 1, windowMs: 1000 })).allowed).toBe(true)
  })

  it("keeps the in-memory block even if the database would allow", async () => {
    rpc.mockResolvedValue({ data: [{ allowed: true, remaining: 9, retry_after: 0 }], error: null })
    const k = key()
    await checkRateLimitDurable(k, { limit: 1, windowMs: 60_000 })
    expect((await checkRateLimitDurable(k, { limit: 1, windowMs: 60_000 })).allowed).toBe(false)
  })
})
