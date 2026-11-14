import { describe, expect, it } from "vitest"
import { trustedClientIp } from "./ip-evidence"

describe("trusted signing IP extraction", () => {
  it("uses only hosting proxy headers and parses the client address", () => {
    expect(trustedClientIp(new Request("https://example.test", { headers: { "x-forwarded-for": "203.0.113.7, 10.0.0.1" } }))).toBe("203.0.113.7")
    expect(trustedClientIp(new Request("https://example.test", { headers: { "x-vercel-forwarded-for": "2001:db8::1" } }))).toBe("2001:db8::1")
  })

  it("ignores absent or invalid proxy headers", () => {
    expect(trustedClientIp(new Request("https://example.test"))).toBeNull()
    expect(trustedClientIp(new Request("https://example.test", { headers: { "x-forwarded-for": "not-an-ip" } }))).toBeNull()
  })
})
