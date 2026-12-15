import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

import { readSmtpConfig, describeSmtpConfig, buildSmtpConfig } from "./smtp-config"

/** A complete, valid configuration, used as the baseline for each test. */
const VALID = {
  HORIZON_SMTP_HOST: "smtp.example.test",
  HORIZON_SMTP_PORT: "587",
  HORIZON_SMTP_USER: "mailer@example.test",
  HORIZON_SMTP_PASSWORD: "not-a-real-password",
  HORIZON_SMTP_FROM: "no-reply@example.test",
}

function env(overrides: Record<string, string | undefined> = {}): NodeJS.ProcessEnv {
  return { ...VALID, ...overrides } as unknown as NodeJS.ProcessEnv
}

describe("smtp configuration", () => {
  it("accepts a complete configuration", () => {
    const result = readSmtpConfig(env())
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.config.port).toBe(587)
    // 587 is the STARTTLS port; choosing implicit TLS here would try to handshake
    // before the server has offered to.
    expect(result.config.secure).toBe(false)
  })

  it("defaults to implicit TLS on port 465", () => {
    const result = readSmtpConfig(env({ HORIZON_SMTP_PORT: "465" }))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.config.secure).toBe(true)
  })

  it("honours an explicit secure flag over the port default", () => {
    const result = readSmtpConfig(env({ HORIZON_SMTP_PORT: "465", HORIZON_SMTP_SECURE: "false" }))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.config.secure).toBe(false)
  })

  it("treats missing configuration as absent rather than partially usable", () => {
    const result = readSmtpConfig({} as NodeJS.ProcessEnv)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.missing).toContain("HORIZON_SMTP_HOST")
    expect(result.missing).toContain("HORIZON_SMTP_PORT")
    expect(result.missing).toContain("HORIZON_SMTP_USER")
    expect(result.missing).toContain("HORIZON_SMTP_PASSWORD")
    expect(result.missing).toContain("HORIZON_SMTP_FROM")
  })

  it("refuses a configuration missing only the password", () => {
    // The dangerous case: everything else is present, so a partially-configured
    // relay could look usable. An empty password is a mistake, not a credential.
    const result = readSmtpConfig(env({ HORIZON_SMTP_PASSWORD: undefined }))
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.missing).toEqual(["HORIZON_SMTP_PASSWORD"])
  })

  it("treats a blank password as absent", () => {
    const result = readSmtpConfig(env({ HORIZON_SMTP_PASSWORD: "" }))
    expect(result.ok).toBe(false)
  })

  it("rejects an out-of-range port", () => {
    for (const port of ["0", "70000", "-1", "not-a-port", "587.5"]) {
      const result = readSmtpConfig(env({ HORIZON_SMTP_PORT: port }))
      expect(result.ok, `port ${port} must be refused`).toBe(false)
      if (result.ok) continue
      expect(result.invalid).toContain("HORIZON_SMTP_PORT")
    }
  })

  it("rejects an unparseable secure flag instead of falling back", () => {
    // Falling back would risk sending in the clear because of a typo.
    const result = readSmtpConfig(env({ HORIZON_SMTP_SECURE: "maybe" }))
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.invalid).toContain("HORIZON_SMTP_SECURE")
  })

  it("accepts the documented secure spellings", () => {
    for (const value of ["true", "1", "yes"]) {
      const result = readSmtpConfig(env({ HORIZON_SMTP_SECURE: value }))
      expect(result.ok).toBe(true)
      if (!result.ok) continue
      expect(result.config.secure).toBe(true)
    }
    for (const value of ["false", "0", "no"]) {
      const result = readSmtpConfig(env({ HORIZON_SMTP_SECURE: value }))
      expect(result.ok).toBe(true)
      if (!result.ok) continue
      expect(result.config.secure).toBe(false)
    }
  })

  it("rejects a sender that is not an address", () => {
    for (const from of ["not-an-address", "a@b", "a b@c.de"]) {
      const result = readSmtpConfig(env({ HORIZON_SMTP_FROM: from }))
      expect(result.ok, `from ${from} must be refused`).toBe(false)
      if (result.ok) continue
      expect(result.invalid).toContain("HORIZON_SMTP_FROM")
    }
  })

  it("never exposes credentials or host in the description", () => {
    const ok = describeSmtpConfig(readSmtpConfig(env()))
    expect(ok).not.toContain("not-a-real-password")
    expect(ok).not.toContain("smtp.example.test")
    expect(ok).not.toContain("mailer@example.test")

    const bad = describeSmtpConfig(readSmtpConfig({} as NodeJS.ProcessEnv))
    // Variable names are safe to report; their values are not.
    expect(bad).toContain("HORIZON_SMTP_HOST")
    expect(bad).not.toContain("not-a-real-password")
  })

  it("carries an optional HELO name only when set", () => {
    const without = readSmtpConfig(env())
    expect(without.ok).toBe(true)
    if (without.ok) expect(without.config.heloName).toBeUndefined()

    const with_ = readSmtpConfig(env({ HORIZON_SMTP_HELO_NAME: "mail.example.test" }))
    expect(with_.ok).toBe(true)
    if (with_.ok) expect(with_.config.heloName).toBe("mail.example.test")
  })
})

/**
 * `buildSmtpConfig` is the single validator. `readSmtpConfig` maps environment
 * variables onto it, and the admin console maps a saved row onto it, so the two
 * sources cannot disagree about what "complete" means.
 */
describe("buildSmtpConfig", () => {
  const RAW = {
    host: "smtp.example.test",
    port: "587",
    user: "mailer@example.test",
    pass: "not-a-real-password",
    from: "no-reply@example.test",
    secure: "",
    heloName: "",
  }

  it("accepts a complete set of raw values", () => {
    const result = buildSmtpConfig(RAW)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.config.host).toBe("smtp.example.test")
    expect(result.config.port).toBe(587)
    expect(result.config.secure).toBe(false)
  })

  it("infers secure from the port when not stated", () => {
    const implicit = buildSmtpConfig({ ...RAW, port: "465" })
    expect(implicit.ok).toBe(true)
    if (implicit.ok) expect(implicit.config.secure).toBe(true)
  })

  it("honours an explicit secure flag over the port", () => {
    const explicit = buildSmtpConfig({ ...RAW, port: "465", secure: "false" })
    expect(explicit.ok).toBe(true)
    if (explicit.ok) expect(explicit.config.secure).toBe(false)
  })

  it("names the missing fields and never the values", () => {
    const result = buildSmtpConfig({ ...RAW, host: "", pass: undefined })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.missing).toContain("HORIZON_SMTP_HOST")
    expect(result.missing).toContain("HORIZON_SMTP_PASSWORD")
    expect(JSON.stringify(result)).not.toContain("not-a-real-password")
  })

  it("rejects a port that is not a number in range", () => {
    const result = buildSmtpConfig({ ...RAW, port: "99999" })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.invalid).toContain("HORIZON_SMTP_PORT")
  })
})

/**
 * `HORIZON_SMTP_*` is canonical; the legacy `SMTP_*` set Welcome Desk used to
 * read directly is a per-field fallback in the same helper.
 */
describe("readSmtpConfig legacy SMTP_* fallback", () => {
  const LEGACY = {
    SMTP_HOST: "legacy.example.test",
    SMTP_PORT: "465",
    SMTP_USER: "legacy@example.test",
    SMTP_PASS: "legacy-password",
    SMTP_FROM: "legacy-from@example.test",
  }

  it("accepts a complete legacy SMTP_* set on its own", () => {
    const result = readSmtpConfig({ ...LEGACY } as unknown as NodeJS.ProcessEnv)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.config.host).toBe("legacy.example.test")
    expect(result.config.port).toBe(465)
    expect(result.config.secure).toBe(true)
    expect(result.config.auth).toEqual({ user: "legacy@example.test", pass: "legacy-password" })
    expect(result.config.from).toBe("legacy-from@example.test")
  })

  it("also accepts SMTP_PASSWORD for the password", () => {
    const { SMTP_PASS: _pass, ...rest } = LEGACY
    const result = readSmtpConfig({ ...rest, SMTP_PASSWORD: "legacy-password-2" } as unknown as NodeJS.ProcessEnv)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.config.auth.pass).toBe("legacy-password-2")
  })

  it("prefers the canonical HORIZON_SMTP_* value per field over the legacy twin", () => {
    const result = readSmtpConfig({
      ...LEGACY,
      HORIZON_SMTP_HOST: "canonical.example.test",
    } as unknown as NodeJS.ProcessEnv)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.config.host).toBe("canonical.example.test")
    expect(result.config.auth.user).toBe("legacy@example.test")
  })

  it("fills only the missing canonical fields from the legacy set", () => {
    const result = readSmtpConfig({
      HORIZON_SMTP_HOST: "canonical.example.test",
      HORIZON_SMTP_PORT: "587",
      ...LEGACY,
    } as unknown as NodeJS.ProcessEnv)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.config.host).toBe("canonical.example.test")
    expect(result.config.port).toBe(587)
  })

  it("treats a blank canonical value as unset and falls back to the legacy twin", () => {
    const result = readSmtpConfig({
      ...LEGACY,
      HORIZON_SMTP_HOST: "   ",
    } as unknown as NodeJS.ProcessEnv)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.config.host).toBe("legacy.example.test")
  })

  it("still names the canonical variables when neither set is complete", () => {
    const result = readSmtpConfig({ SMTP_HOST: "legacy.example.test" } as unknown as NodeJS.ProcessEnv)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.missing).not.toContain("HORIZON_SMTP_HOST")
    expect(result.missing).toEqual(expect.arrayContaining(["HORIZON_SMTP_PORT", "HORIZON_SMTP_USER", "HORIZON_SMTP_PASSWORD", "HORIZON_SMTP_FROM"]))
    expect(JSON.stringify(result)).not.toContain("legacy.example.test")
  })
})