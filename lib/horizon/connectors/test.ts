import "server-only"

import nodemailer from "nodemailer"
import type { SmtpConfig } from "@/lib/horizon/send/smtp-config"

/**
 * Verifies an SMTP configuration by actually connecting and authenticating, without
 * sending a message.
 *
 * The owner needs to know a connector works before trusting it with real
 * correspondence, and "all fields are present" is not the same as "the server
 * accepts these credentials". `verify()` performs the handshake and the AUTH
 * exchange and sends nothing, so a test never delivers mail to a customer.
 *
 * Certificate verification stays at its secure default and is not configurable
 * here: a test that passed by waiving the certificate would be worthless.
 */

const TEST_TIMEOUT_MS = 15_000

export type SmtpTestResult =
  | { ok: true; latencyMs: number }
  | { ok: false; reason: string }

function classify(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code
  if (typeof code === "string") {
    if (code === "EAUTH") return "auth_failed"
    if (code === "ETIMEDOUT" || code === "ESOCKET" || code === "ECONNECTION") return "timeout"
    if (code === "ECONNREFUSED" || code === "EDNS" || code === "ENOTFOUND") return "unreachable"
  }
  return "connection_failed"
}

export async function testSmtpConnection(config: SmtpConfig): Promise<SmtpTestResult> {
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: config.auth,
    ...(config.heloName ? { name: config.heloName } : {}),
    connectionTimeout: TEST_TIMEOUT_MS,
    greetingTimeout: TEST_TIMEOUT_MS,
    socketTimeout: TEST_TIMEOUT_MS,
    requireTLS: !config.secure,
  })

  const started = Date.now()
  try {
    await transporter.verify()
    return { ok: true, latencyMs: Date.now() - started }
  } catch (error) {
    // A coarse reason only: raw SMTP responses can echo the envelope or the host.
    return { ok: false, reason: classify(error) }
  } finally {
    transporter.close()
  }
}
