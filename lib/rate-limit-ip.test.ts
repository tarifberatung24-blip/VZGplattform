import { describe, expect, it } from "vitest"
import { getClientIp, getRequestKey } from "./rate-limit"

const req = (headers: Record<string, string>) => new Request("https://horizon.test/", { headers })

describe("getClientIp (audit L2)", () => {
  it("prefers the edge-set CF-Connecting-IP over a forged X-Forwarded-For", () => {
    expect(getClientIp(req({ "x-forwarded-for": "192.0.2.44, 81.107.0.110", "cf-connecting-ip": "81.107.0.110" }))).toBe("81.107.0.110")
  })
  it("falls back to True-Client-IP, then X-Real-IP, then X-Forwarded-For", () => {
    expect(getClientIp(req({ "true-client-ip": "198.51.100.1", "x-forwarded-for": "192.0.2.1" }))).toBe("198.51.100.1")
    expect(getClientIp(req({ "x-real-ip": "198.51.100.2", "x-forwarded-for": "192.0.2.1" }))).toBe("198.51.100.2")
    expect(getClientIp(req({ "x-forwarded-for": "192.0.2.1, 10.0.0.1" }))).toBe("192.0.2.1")
    expect(getClientIp(req({}))).toBe("unknown")
  })
  it("builds the bucket key from the trusted IP", () => {
    expect(getRequestKey(req({ "cf-connecting-ip": "81.107.0.110", "x-forwarded-for": "1.2.3.4" }), "x")).toBe("x:81.107.0.110")
  })
})
