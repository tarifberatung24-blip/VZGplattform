import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

import { dispatchWelcomeDeskNotification } from "./notifications"

/**
 * Welcome Desk e-mail goes through the one shared SMTP helper
 * (HORIZON_SMTP_* canonical, legacy SMTP_* fallback). With no complete
 * configuration the delivery result says e-mail is unavailable and the fact
 * is logged once per process — never a silent no-op.
 */
const SMTP_KEYS = [
  "HORIZON_SMTP_HOST", "HORIZON_SMTP_PORT", "HORIZON_SMTP_USER", "HORIZON_SMTP_PASSWORD", "HORIZON_SMTP_FROM", "HORIZON_SMTP_SECURE", "HORIZON_SMTP_HELO_NAME",
  "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_PASSWORD", "SMTP_FROM", "SMTP_SECURE", "SMTP_HELO_NAME",
  "WELCOME_DESK_WEBHOOK_URL", "WELCOME_DESK_WEBHOOK_SECRET",
]

function clearSmtpEnv() {
  for (const key of SMTP_KEYS) vi.stubEnv(key, "")
}

beforeEach(clearSmtpEnv)
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

const input = {
  organizationId: "org-1",
  recipientUserIds: [] as string[],
  kind: "document_status" as const,
  title: "Document update",
  body: "A document changed.",
  dedupeKey: "test-1",
}

describe("Welcome Desk notification e-mail delivery", () => {
  it("reports e-mail delivery unavailable and logs it once when SMTP is not configured", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const first = await dispatchWelcomeDeskNotification(input)
    const second = await dispatchWelcomeDeskNotification({ ...input, dedupeKey: "test-2" })
    for (const delivery of [first, second]) {
      expect(delivery.email.sent).toBe(0)
      expect(delivery.email.skipped).toBe(true)
      expect(delivery.email.unavailable).toBe(true)
    }
    const unavailableLogs = warn.mock.calls.filter(([message]) => String(message).includes("email delivery unavailable"))
    expect(unavailableLogs).toHaveLength(1)
    // Names only: no configured value (there is none here) and no secret shape.
    expect(JSON.stringify(unavailableLogs)).not.toContain("legacy-password")
  })

  it("uses the canonical HORIZON_SMTP_* configuration when complete", async () => {
    vi.stubEnv("HORIZON_SMTP_HOST", "smtp.example.test")
    vi.stubEnv("HORIZON_SMTP_PORT", "587")
    vi.stubEnv("HORIZON_SMTP_USER", "mailer@example.test")
    vi.stubEnv("HORIZON_SMTP_PASSWORD", "canonical-password")
    vi.stubEnv("HORIZON_SMTP_FROM", "no-reply@example.test")
    const delivery = await dispatchWelcomeDeskNotification(input)
    expect(delivery.email.unavailable).toBe(false)
    expect(delivery.email.skipped).toBe(false)
    expect(delivery.email.sent).toBe(0)
  })

  it("falls back to the legacy SMTP_* configuration", async () => {
    vi.stubEnv("SMTP_HOST", "legacy.example.test")
    vi.stubEnv("SMTP_PORT", "465")
    vi.stubEnv("SMTP_USER", "legacy@example.test")
    vi.stubEnv("SMTP_PASS", "legacy-password")
    vi.stubEnv("SMTP_FROM", "legacy-from@example.test")
    const delivery = await dispatchWelcomeDeskNotification(input)
    expect(delivery.email.unavailable).toBe(false)
    expect(delivery.email.skipped).toBe(false)
  })

  it("does not mark e-mail unavailable when the caller supplies its own adapter", async () => {
    const delivery = await dispatchWelcomeDeskNotification(input, {
      email: { async send() { return 0 } },
    })
    expect(delivery.email.unavailable).toBe(false)
  })
})
