import { describe, expect, it } from "vitest"
import { readPlatformStatus } from "./status"

const EMPTY: Record<string, string | undefined> = {}

describe("platform status", () => {
  it("reports liveness even when nothing is configured", () => {
    const status = readPlatformStatus(EMPTY)
    expect(status.status).toBe("ok")
    expect(status.capabilities.send).toBe(false)
    expect(status.capabilities.automationHandoff).toBe(false)
    expect(status.integrations.awin).toBe(false)
  })

  it("reports send capability only when SMTP is fully configured", () => {
    const status = readPlatformStatus({
      HORIZON_SMTP_HOST: "smtp.example.com",
      HORIZON_SMTP_PORT: "465",
      HORIZON_SMTP_USER: "mailer",
      HORIZON_SMTP_PASSWORD: "secret",
      HORIZON_SMTP_FROM: "no-reply@example.com",
    })
    expect(status.capabilities.send).toBe(true)
  })

  it("never echoes a secret value, the SMTP host or the username", () => {
    const serialized = JSON.stringify(
      readPlatformStatus({
        HORIZON_SMTP_HOST: "smtp.example.com",
        HORIZON_SMTP_PORT: "465",
        HORIZON_SMTP_USER: "mailer",
        HORIZON_SMTP_PASSWORD: "secret-value",
        HORIZON_SMTP_FROM: "no-reply@example.com",
      }),
    )
    expect(serialized).not.toContain("secret-value")
    expect(serialized).not.toContain("smtp.example.com")
    expect(serialized).not.toContain("mailer")
  })

  it("accepts an https automation webhook and refuses a plain-http one", () => {
    expect(readPlatformStatus({ AUTOMATION_WEBHOOK_URL: "https://hooks.example.com/x" }).capabilities.automationHandoff).toBe(true)
    expect(readPlatformStatus({ AUTOMATION_WEBHOOK_URL: "http://hooks.example.com/x" }).capabilities.automationHandoff).toBe(false)
  })

  it("reports an unknown revision rather than guessing one", () => {
    expect(readPlatformStatus(EMPTY).revision).toBe("unknown")
    expect(readPlatformStatus({ RENDER_GIT_COMMIT: "abc123" }).revision).toBe("abc123")
    expect(readPlatformStatus({ FLY_IMAGE_REF: "registry.fly.io/app:deployment-1" }).revision).toBe("registry.fly.io/app:deployment-1")
    expect(readPlatformStatus({ GIT_SHA: "sha1", RENDER_GIT_COMMIT: "abc123", FLY_IMAGE_REF: "img" }).revision).toBe("sha1")
    expect(readPlatformStatus({ GIT_SHA: "  " }).revision).toBe("unknown")
  })

  it("names the environment as the send source when SMTP comes from variables", () => {
    const status = readPlatformStatus({
      HORIZON_SMTP_HOST: "smtp.example.com",
      HORIZON_SMTP_PORT: "465",
      HORIZON_SMTP_USER: "mailer",
      HORIZON_SMTP_PASSWORD: "secret",
      HORIZON_SMTP_FROM: "no-reply@example.com",
    })
    expect(status.capabilities.send).toBe(true)
    expect(status.sendSource).toBe("environment")
  })

  it("reports no source when nothing is configured", () => {
    expect(readPlatformStatus(EMPTY).sendSource).toBe("none")
  })

  it("surfaces e-mail delivery as unavailable until SMTP is configured", () => {
    expect(readPlatformStatus(EMPTY).emailDelivery).toBe("unavailable")
    expect(readPlatformStatus({
      HORIZON_SMTP_HOST: "smtp.example.com",
      HORIZON_SMTP_PORT: "465",
      HORIZON_SMTP_USER: "mailer",
      HORIZON_SMTP_PASSWORD: "secret",
      HORIZON_SMTP_FROM: "no-reply@example.com",
    }).emailDelivery).toBe("configured")
    // Legacy SMTP_* fallback resolves through the same helper.
    expect(readPlatformStatus({
      SMTP_HOST: "smtp.example.com",
      SMTP_PORT: "465",
      SMTP_USER: "mailer",
      SMTP_PASS: "secret",
      SMTP_FROM: "no-reply@example.com",
    }).emailDelivery).toBe("configured")
    expect(readPlatformStatus(EMPTY, { configured: true, source: "database" }).emailDelivery).toBe("configured")
  })

  it("lets a caller override the send capability with its resolved source", () => {
    // The live callers resolve the saved connector first and pass it in, so a
    // deployment configured only from the console still reports send: true.
    const status = readPlatformStatus(EMPTY, { configured: true, source: "database" })
    expect(status.capabilities.send).toBe(true)
    expect(status.sendSource).toBe("database")
  })
})
