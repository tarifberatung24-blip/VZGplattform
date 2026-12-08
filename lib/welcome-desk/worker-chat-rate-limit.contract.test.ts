import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { checkRateLimit } from "@/lib/rate-limit"

const root = process.cwd()
const route = readFileSync(join(root, "app/api/horizon/welcome-desk/messages/route.ts"), "utf8")
const client = readFileSync(join(root, "components/welcome-desk/worker-join.tsx"), "utf8")

describe("worker chat rate limits (audit H2)", () => {
  it("uses separate buckets for worker reads and writes", () => {
    expect(route).toContain("welcome-desk-messages:worker-read:")
    expect(route).toContain("welcome-desk-messages:worker-write:")
    expect(route).not.toMatch(/welcome-desk-messages:worker:\$/)
  })

  it("polls no faster than every 10 s and pauses while the tab is hidden", () => {
    expect(client).toContain("CHAT_POLL_MS = 10_000")
    expect(client).toContain('document.visibilityState === "visible"')
  })

  it("a 60 minute session at the poll rate never hits the read limit", () => {
    const original = Date.now
    let now = 1_000_000
    Date.now = () => now
    try {
      for (let second = 0; second < 3600; second += 10) {
        now = 1_000_000 + second * 1000
        const read = checkRateLimit("test-h2:worker-read:case", { limit: 180, windowMs: 10 * 60_000 })
        expect(read.allowed).toBe(true)
      }
    } finally {
      Date.now = original
    }
  })
})
