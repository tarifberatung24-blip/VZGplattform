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

/** Where the outbound-mail capability comes from, so "on" is never ambiguous. */
export type SendSource = "database" | "environment" | "none"

export type PlatformStatus = {
  status: "ok"
  /** The deployed commit, when the host exposes it. `unknown` is honest, not a guess. */
  revision: string
  environment: string
  capabilities: Record<PlatformCapability, boolean>
  /** Where `send` is configured: a console-saved connector, the environment, or nowhere. */
  sendSource: SendSource
  /**
   * Outbound e-mail delivery, spelled out for the admin status surface:
   * `"unavailable"` whenever no complete SMTP configuration exists (neither a
   * console-saved connector nor `HORIZON_SMTP_*`/`SMTP_*` in the environment),
   * so a silent no-op send is visible instead of looking configured.
   */
  emailDelivery: "configured" | "unavailable"
  integrations: { awin: boolean }
}

/**
 * The deployed revision. GIT_SHA is baked into the image by the Fly deploy
 * workflow (Docker build arg), the legacy Render name remains supported for
 * existing deployments, and FLY_IMAGE_REF (an image tag, not a commit) is the
 * last resort so a Fly machine never reports "unknown".
 */
export function readRevision(env: Record<string, string | undefined>): string {
  for (const name of ["GIT_SHA", "RENDER_GIT_COMMIT", "FLY_IMAGE_REF"]) {
    const value = env[name]?.trim()
    if (value) return value
  }
  return "unknown"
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
 *
 * This function is pure and reads only `env`, so the tests can exercise it without
 * a database. The live callers resolve the saved connector first and pass the
 * result in as `send`, which keeps the "is send on" answer in one place while
 * letting the console-saved configuration win over the environment.
 */
export function readPlatformStatus(
  env: Record<string, string | undefined> = process.env,
  send?: { configured: boolean; source: SendSource },
): PlatformStatus {
  const smtp = readSmtpConfig(env as NodeJS.ProcessEnv)
  return {
    status: "ok",
    revision: readRevision(env),
    environment: env.NODE_ENV ?? "unknown",
    capabilities: {
      send: send?.configured ?? smtp.ok,
      automationHandoff: isAutomationWebhookConfigured(env),
    },
    sendSource: send?.source ?? (smtp.ok ? "environment" : "none"),
    emailDelivery: (send?.configured ?? smtp.ok) ? "configured" : "unavailable",
    integrations: { awin: isAwinConfigured(env) },
  }
}
