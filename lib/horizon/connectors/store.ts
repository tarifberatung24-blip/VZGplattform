import "server-only"

import { createJourneyDb } from "@/lib/journey/db"
import { openSecret, resolveSecretKeyRing, sealSecret } from "@/lib/horizon/crypto/envelope"
import { buildSmtpConfig, readSmtpConfig, type SmtpConfigInput, type SmtpConfigResult } from "@/lib/horizon/send/smtp-config"
import { testSmtpConnection, type SmtpTestResult } from "./test"
import type { ConnectorSource, SmtpConnectorFields } from "./types"

/**
 * Connector credentials the owner configures from the admin console, stored
 * encrypted in `horizon_connector_credentials` and read by the send engine.
 *
 * Why this exists: the deployment could already send mail, but only if SMTP
 * variables were edited on the host and the service restarted. That put a working
 * capability behind a manual operation the owner could not perform from the
 * product. Here the same configuration is a row the owner saves in the console,
 * encrypted with the same envelope the AI vault uses.
 *
 * Precedence is deliberate and stated in one place: a saved connector wins over
 * the environment, and the environment is the fallback so an existing deployment
 * keeps working unchanged. The resolved result names its source so the console and
 * the health probe can say *where* a capability comes from, not just whether it is
 * on.
 */

export const SMTP_CONNECTOR_KEY = "smtp"

export type { ConnectorSource, SmtpConnectorFields }

export type SmtpConnectorState = {
  /** The validated configuration from the stored row, or a refusal naming what is missing. */
  config: SmtpConfigResult
  enabled: boolean
  /** Non-secret fields, for the edit form. The password is never included. */
  fields: SmtpConnectorFields
  hasSecret: boolean
  updatedAt: string | null
}

export type ResolvedSmtp = {
  config: SmtpConfigResult
  source: ConnectorSource
}

type StoredRow = {
  config: Record<string, unknown> | null
  encrypted_secret: string | null
  enabled: boolean
  updated_at: string | null
}

function stringField(config: Record<string, unknown> | null, key: string): string {
  const value = config?.[key]
  return typeof value === "string" ? value : ""
}

/** Decrypts the stored password, or returns undefined when absent or unreadable. */
function openStoredSecret(encrypted: string | null): string | undefined {
  if (!encrypted) return undefined
  try {
    return openSecret(encrypted, resolveSecretKeyRing())
  } catch {
    // An unreadable secret is reported as absent, never as a guess. The console
    // then shows the password as still needed rather than implying it works.
    return undefined
  }
}

/** The raw stored SMTP row, or null when the owner has not configured one. */
async function readSmtpRow(): Promise<StoredRow | null> {
  const db = createJourneyDb()
  if (!db) return null
  const { data, error } = await db
    .from("horizon_connector_credentials")
    .select("config, encrypted_secret, enabled, updated_at")
    .eq("connector_key", SMTP_CONNECTOR_KEY)
    .maybeSingle<StoredRow>()
  return error || !data ? null : data
}

/**
 * The stored SMTP password in plaintext, for the test path only. Never returned to
 * a client: only the connection test and the send engine use it.
 */
async function loadStoredSecret(): Promise<string | undefined> {
  const row = await readSmtpRow()
  return row ? openStoredSecret(row.encrypted_secret) : undefined
}

/** The saved SMTP connector, or null when the owner has not configured one. */
export async function loadSmtpConnector(): Promise<SmtpConnectorState | null> {
  const data = await readSmtpRow()
  if (!data) return null

  const secret = openStoredSecret(data.encrypted_secret)
  const input: SmtpConfigInput = {
    host: stringField(data.config, "host"),
    port: stringField(data.config, "port"),
    user: stringField(data.config, "user"),
    pass: secret,
    from: stringField(data.config, "from"),
    secure: stringField(data.config, "secure"),
    heloName: stringField(data.config, "heloName"),
  }

  return {
    config: buildSmtpConfig(input),
    enabled: data.enabled,
    fields: {
      host: input.host ?? "",
      port: input.port ?? "",
      secure: input.secure ?? "",
      from: input.from ?? "",
      user: input.user ?? "",
      heloName: input.heloName ?? "",
    },
    hasSecret: Boolean(secret),
    updatedAt: data.updated_at,
  }
}

/**
 * Saves the SMTP connector. The password is sealed on write and never stored or
 * returned in plaintext. An omitted or blank password keeps the stored one, so the
 * owner can change the host without re-entering the secret.
 */
export async function saveSmtpConnector(
  adminId: string,
  fields: SmtpConnectorFields,
  password: string | undefined,
): Promise<{ ok: true; state: SmtpConnectorState } | { ok: false; code: string }> {
  const db = createJourneyDb()
  if (!db) return { ok: false, code: "CONNECTOR_STORE_UNAVAILABLE" }

  let encrypted: string | null | undefined
  if (password !== undefined && password.trim() !== "") {
    try {
      encrypted = sealSecret(password, resolveSecretKeyRing())
    } catch (error) {
      const code = error instanceof Error && /^(ENCRYPTION_NOT_CONFIGURED|KEYRING_INVALID|KEY_LENGTH_INVALID|ACTIVE_KEY_MISSING|SECRET_INVALID)$/.test(error.message)
        ? error.message
        : "SECRET_SEAL_FAILED"
      return { ok: false, code }
    }
  }

  const row: Record<string, unknown> = {
    connector_key: SMTP_CONNECTOR_KEY,
    config: {
      host: fields.host.trim(),
      port: fields.port.trim(),
      secure: fields.secure.trim(),
      from: fields.from.trim(),
      user: fields.user.trim(),
      heloName: fields.heloName.trim(),
    },
    enabled: true,
    updated_by: adminId,
    updated_at: new Date().toISOString(),
  }
  // Only touch the secret when a new one was supplied; otherwise the existing
  // envelope is left in place.
  if (encrypted !== undefined) row.encrypted_secret = encrypted

  const { error } = await db
    .from("horizon_connector_credentials")
    .upsert(row, { onConflict: "connector_key" })
  if (error) return { ok: false, code: "CONNECTOR_SAVE_FAILED" }

  const state = await loadSmtpConnector()
  if (!state) return { ok: false, code: "CONNECTOR_SAVE_FAILED" }
  return { ok: true, state }
}

/**
 * Tests an SMTP configuration without sending mail.
 *
 * The password is the one typed in the form when present; otherwise the stored
 * one is used, so the owner can re-test an unchanged connector. When neither
 * exists the configuration is refused before any connection is attempted.
 */
export async function testSmtpConnector(
  fields: SmtpConnectorFields,
  password: string | undefined,
): Promise<SmtpTestResult> {
  const secret = password?.trim() || (await loadStoredSecret())
  if (!secret) return { ok: false, reason: "password_missing" }

  const config = buildSmtpConfig({
    host: fields.host,
    port: fields.port,
    secure: fields.secure,
    from: fields.from,
    user: fields.user,
    heloName: fields.heloName,
    pass: secret,
  })
  if (!config.ok) return { ok: false, reason: "incomplete_configuration" }
  return testSmtpConnection(config.config)
}

/** Removes the saved SMTP connector, so the environment (if any) takes over again. */
export async function clearSmtpConnector(): Promise<{ ok: boolean; code?: string }> {
  const db = createJourneyDb()
  if (!db) return { ok: false, code: "CONNECTOR_STORE_UNAVAILABLE" }
  const { error } = await db
    .from("horizon_connector_credentials")
    .delete()
    .eq("connector_key", SMTP_CONNECTOR_KEY)
  return error ? { ok: false, code: "CONNECTOR_DELETE_FAILED" } : { ok: true }
}

/**
 * The effective SMTP configuration: the saved connector when it is present and
 * enabled, otherwise the environment. The source is reported so a caller can show
 * where the capability comes from.
 */
export async function resolveSmtpConfig(env: NodeJS.ProcessEnv = process.env): Promise<ResolvedSmtp> {
  const saved = await loadSmtpConnector()
  if (saved && saved.enabled && saved.config.ok) {
    return { config: saved.config, source: "database" }
  }

  const fromEnv = readSmtpConfig(env)
  if (fromEnv.ok) return { config: fromEnv, source: "environment" }

  // Nothing usable: report the most informative refusal. A saved-but-incomplete
  // connector is more relevant to the owner than the environment it fell back to.
  if (saved && saved.enabled) return { config: saved.config, source: "database" }
  return { config: fromEnv, source: "none" }
}
