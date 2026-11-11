import { isAwinConfigured } from "@/lib/affiliate/awin"
import { readSmtpConfig } from "@/lib/horizon/send/smtp-config"

/**
 * The platform's own readiness, computed once and read by both `/api/health` and
 * the admin Platform screen.
 *
 * Two callers need the same answer, and a second implementation would eventually
 * disagree with the first — a console that says "send works" while the health
 * probe says it does not is worse than no console. Every value here is a boolean
 * or a name: no host, no username, no key and no token is ever read into it.
 *
 * This module is deliberately free of `server-only` so the pure tests can
 * exercise it directly.
 */

export type PlatformCapability = "send" | "automationHandoff"

export type PlatformStatus = {
  status: "ok"
  /** The deployed commit, when the host exposes it. `unknown` is honest, not a guess. */
  revision: string
  environment: string
  capabilities: Record<PlatformCapability, boolean>
  integrations: { awin: boolean }
}

/**
 * Whether a signed automation webhook is configured.
 *
 * Mirrors the check `app/api/service-requests/route.ts` makes before handing a
 * request off, so this probe reports the same truth the route acts on. An
 * `http://` URL is refused here exactly as it is there, because a request payload
 * carries customer data.
 */
export function isAutomationWebhookConfigured(env: Record<string, string | undefined> = process.env): boolean {
  const raw = env.AUTOMATION_WEBHOOK_URL?.trim()
  if (!raw) return false
  try {
    const url = new URL(raw)
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1"
    return url.protocol === "https:" || local
  } catch {
    return false
  }
}

/**
 * Liveness and capability are reported separately on purpose. `status` answers
 * "is this process serving?", which is what a restart probe needs, and must not
 * depend on an integration being configured. `capabilities` answers "what can
 * this deployment actually do?", so a missing SMTP credential is visible as
 * `send: false` instead of hiding behind an unqualified "ok".
 */
export function readPlatformStatus(env: Record<string, string | undefined> = process.env): PlatformStatus {
  const smtp = readSmtpConfig(env as NodeJS.ProcessEnv)
  return {
    status: "ok",
    revision: env.RENDER_GIT_COMMIT ?? "unknown",
    environment: env.NODE_ENV ?? "unknown",
    capabilities: {
      send: smtp.ok,
      automationHandoff: isAutomationWebhookConfigured(env),
    },
    integrations: { awin: isAwinConfigured(env) },
  }
}
