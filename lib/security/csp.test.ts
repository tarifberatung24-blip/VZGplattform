import { describe, expect, it } from "vitest"
import { buildCsp, createNonce } from "./csp"

describe("buildCsp", () => {
  it("allows scripts only with the nonce in production", () => {
    const csp = buildCsp("abc123")
    expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'")
    expect(csp).not.toContain("unsafe-eval")
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/)
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("frame-ancestors 'self'")
    expect(csp).toContain("base-uri 'self'")
    expect(csp).toContain("upgrade-insecure-requests")
  })

  it("keeps Supabase REST and Realtime reachable", () => {
    expect(buildCsp("n")).toMatch(/connect-src 'self' https: wss:/)
  })

  it("adds eval and local websockets only in dev", () => {
    const csp = buildCsp("n", { dev: true })
    expect(csp).toContain("'unsafe-eval'")
    expect(csp).toContain("ws:")
    expect(csp).not.toContain("upgrade-insecure-requests")
  })
})

describe("createNonce", () => {
  it("returns a fresh base64 value of 128 bits", () => {
    const a = createNonce()
    const b = createNonce()
    expect(a).not.toBe(b)
    expect(a).toMatch(/^[A-Za-z0-9+/]{22}==$/)
  })
})
