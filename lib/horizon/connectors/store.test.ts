import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

/**
 * A minimal in-memory stand-in for the one table the connector store touches.
 *
 * The store uses a narrow slice of the query builder — `select().eq().maybeSingle()`,
 * `upsert(..., { onConflict })` and `delete().eq()` — so a faithful fake of just
 * that slice exercises the *real* store code, including the encryption, the
 * database-wins-over-environment precedence, and the "blank password keeps the
 * stored one" rule. It does not prove Postgres enforces RLS; that is a separate
 * concern and is asserted by the migration itself.
 */

type Row = Record<string, unknown>

let rows: Row[] = []

function matches(row: Row, filters: Array<[string, unknown]>): boolean {
  return filters.every(([key, value]) => row[key] === value)
}

function builder() {
  let filters: Array<[string, unknown]> = []
  const api = {
    select() {
      return api
    },
    eq(key: string, value: unknown) {
      filters = [...filters, [key, value]]
      return api
    },
    async maybeSingle() {
      const found = rows.find((row) => matches(row, filters))
      return { data: found ?? null, error: null }
    },
    async upsert(row: Row) {
      const index = rows.findIndex((existing) => existing.connector_key === row.connector_key)
      if (index >= 0) rows[index] = { ...rows[index], ...row }
      else rows.push({ id: `row-${rows.length + 1}`, ...row })
      return { error: null }
    },
    delete() {
      return {
        async eq(key: string, value: unknown) {
          rows = rows.filter((row) => row[key] !== value)
          return { error: null }
        },
      }
    },
  }
  return api
}

vi.mock("@/lib/journey/db", () => ({
  createJourneyDb: () => ({ from: () => builder() }),
}))

import {
  clearSmtpConnector,
  loadSmtpConnector,
  resolveSmtpConfig,
  saveSmtpConnector,
} from "./store"

const FIELDS = {
  host: "smtp.example.test",
  port: "587",
  secure: "",
  from: "no-reply@example.test",
  user: "mailer@example.test",
  heloName: "",
}

beforeEach(() => {
  rows = []
  vi.stubEnv("SUPABASE_SECRET_KEY", "service-role-key-for-derivation-only")
  vi.stubEnv("HORIZON_CONNECTOR_KEYRING", "")
  vi.stubEnv("HORIZON_AI_CREDENTIAL_KEYRING", "")
  vi.stubEnv("HORIZON_SMTP_HOST", "")
  vi.stubEnv("HORIZON_SMTP_PORT", "")
  vi.stubEnv("HORIZON_SMTP_USER", "")
  vi.stubEnv("HORIZON_SMTP_PASSWORD", "")
  vi.stubEnv("HORIZON_SMTP_FROM", "")
})

describe("smtp connector store", () => {
  it("reports nothing when the owner has not configured a connector", async () => {
    expect(await loadSmtpConnector()).toBeNull()
  })

  it("saves a connector, sealing the password and never storing it in plaintext", async () => {
    const result = await saveSmtpConnector("admin-1", FIELDS, "smtp-password")
    expect(result.ok).toBe(true)
    const raw = rows[0].encrypted_secret as string
    expect(raw).not.toContain("smtp-password")
    expect(raw.startsWith("v1.")).toBe(true)

    const state = await loadSmtpConnector()
    expect(state?.config.ok).toBe(true)
    expect(state?.hasSecret).toBe(true)
    // The password is never returned in the fields the form sees.
    expect(Object.values(state?.fields ?? {})).not.toContain("smtp-password")
  })

  it("keeps the stored password when the new one is blank", async () => {
    await saveSmtpConnector("admin-1", FIELDS, "original-password")
    const first = rows[0].encrypted_secret
    await saveSmtpConnector("admin-1", { ...FIELDS, host: "smtp.changed.test" }, "")
    expect(rows[0].encrypted_secret).toBe(first)
    expect(rows[0].connector_key).toBe("smtp")
  })

  it("reports an incomplete configuration when a required field is missing", async () => {
    const result = await saveSmtpConnector("admin-1", { ...FIELDS, host: "" }, "pw")
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.config.ok).toBe(false)
    if (result.state.config.ok) return
    expect(result.state.config.missing).toContain("HORIZON_SMTP_HOST")
  })

  it("prefers a saved connector over the environment", async () => {
    await saveSmtpConnector("admin-1", FIELDS, "pw")
    vi.stubEnv("HORIZON_SMTP_HOST", "env.example.test")
    vi.stubEnv("HORIZON_SMTP_PORT", "465")
    vi.stubEnv("HORIZON_SMTP_USER", "envuser")
    vi.stubEnv("HORIZON_SMTP_PASSWORD", "envpass")
    vi.stubEnv("HORIZON_SMTP_FROM", "env@example.test")

    const resolved = await resolveSmtpConfig()
    expect(resolved.source).toBe("database")
    if (!resolved.config.ok) return
    expect(resolved.config.config.host).toBe("smtp.example.test")
  })

  it("falls back to the environment when no connector is saved", async () => {
    vi.stubEnv("HORIZON_SMTP_HOST", "env.example.test")
    vi.stubEnv("HORIZON_SMTP_PORT", "465")
    vi.stubEnv("HORIZON_SMTP_USER", "envuser")
    vi.stubEnv("HORIZON_SMTP_PASSWORD", "envpass")
    vi.stubEnv("HORIZON_SMTP_FROM", "env@example.test")

    const resolved = await resolveSmtpConfig()
    expect(resolved.source).toBe("environment")
    expect(resolved.config.ok).toBe(true)
  })

  it("reports no source when neither the database nor the environment has a configuration", async () => {
    const resolved = await resolveSmtpConfig()
    expect(resolved.source).toBe("none")
    expect(resolved.config.ok).toBe(false)
  })

  it("clears the saved connector so the environment takes over", async () => {
    await saveSmtpConnector("admin-1", FIELDS, "pw")
    expect(rows.length).toBe(1)
    const cleared = await clearSmtpConnector()
    expect(cleared.ok).toBe(true)
    expect(rows.length).toBe(0)
    expect(await loadSmtpConnector()).toBeNull()
  })
})
