import { afterEach, describe, expect, it, vi } from "vitest"
import { notifyOwnerOfLead } from "./notify-owner"

const lead = { name: "Ivan\nBcc: x@evil.test", email: "ivan@example.com", message: "Hi", locale: "bg", origin: null }

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("notifyOwnerOfLead", () => {
  it("is a no-op without a recipient", async () => {
    vi.stubEnv("LEAD_NOTIFY_EMAIL", "")
    expect(await notifyOwnerOfLead(lead)).toBe("skipped")
  })

  it("is a no-op for an invalid recipient or without SMTP", async () => {
    vi.stubEnv("LEAD_NOTIFY_EMAIL", "a@b.de,c@d.de")
    expect(await notifyOwnerOfLead(lead)).toBe("skipped")
    vi.stubEnv("LEAD_NOTIFY_EMAIL", "owner@example.com")
    vi.stubEnv("HORIZON_SMTP_HOST", "")
    expect(await notifyOwnerOfLead(lead)).toBe("skipped")
  })
})
