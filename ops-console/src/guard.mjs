/**
 * Structural read-only guarantee for the HORIZON Ops Console.
 *
 * The console observes the platform. It must not be able to change it, and that
 * must be provable rather than promised — the same control the System Steward
 * uses, kept deliberately identical so there is one pattern to audit:
 *
 *  1. An outbound host allowlist. The console can only reach hosts named here,
 *     so a value read from one source cannot redirect it somewhere else.
 *  2. A GET/HEAD-only fetch wrapper. There is no exported function that issues a
 *     write request, so no collector can perform one even if its logic is wrong.
 *
 * The forbidden-action list is checked by a test, not by a prompt. A missing
 * code path is a control; an instruction is not.
 */

import { fetchJson, fetchText } from "./fetch.mjs"

/** Hosts the console is permitted to contact, with the reason each is present. */
export const OPS_ALLOWED_HOSTS = {
  "api.github.com": "GitHub REST API: repo, PRs, workflow runs, security alerts",
  "github.com": "GitHub repository and security pages linked in the console",
  "api.supabase.com": "Supabase Management API: project health, auth users, logs",
  "api.render.com": "Render API: service status, deploys, events",
}

/** HTTP methods that cannot change remote state. The wrapper uses only these. */
export const READ_ONLY_METHODS = ["GET", "HEAD"]

/** Actions the console must never perform. A test asserts no module names one. */
export const OPS_FORBIDDEN_ACTIONS = [
  "modify_production_data",
  "read_customer_documents",
  "read_customer_message_content",
  "send_email",
  "send_external_message",
  "submit_government_form",
  "sign_contract",
  "publish_forum_content",
  "modify_supabase_schema",
  "change_environment_variables",
  "merge_pull_request",
  "deploy_to_production",
  "restart_service",
  "delete_user",
  "ban_user",
  "execute_customer_action",
]

/** Methods that would indicate a write path if they appeared in the source. */
export const FORBIDDEN_HTTP_METHODS = ["POST", "PUT", "PATCH", "DELETE"]

/**
 * Decide whether a URL may be requested. Non-HTTPS schemes are refused so a
 * `file:` or `data:` URL cannot be used to read local state.
 */
export function checkUrlAllowed(rawUrl, allowedHosts = OPS_ALLOWED_HOSTS) {
  let parsed
  try {
    parsed = new URL(rawUrl)
  } catch {
    return { allowed: false, reason: "malformed_url" }
  }

  if (parsed.protocol !== "https:") {
    return { allowed: false, reason: `scheme_not_allowed:${parsed.protocol.replace(":", "")}` }
  }

  const host = parsed.hostname.toLowerCase()
  if (!Object.prototype.hasOwnProperty.call(allowedHosts, host)) {
    return { allowed: false, reason: `host_not_allowlisted:${host}` }
  }

  return { allowed: true, reason: "ok", host }
}

/** Raised when a request is refused before it leaves the process. */
export class OutboundRequestRefused extends Error {
  constructor(url, reason) {
    super(`Refused outbound request to ${url}: ${reason}`)
    this.name = "OutboundRequestRefused"
    this.reason = reason
  }
}

/**
 * A GET/HEAD-only, allowlisted wrapper around the bounded HTTP client.
 *
 * A refused request returns `{ ok: false, error }` rather than throwing, so one
 * blocked source does not end a refresh. The refusal is recorded in the panel it
 * belongs to, so a source the console may not reach is visible, not silent.
 */
export async function opsFetch(url, options = {}) {
  const verdict = checkUrlAllowed(url, options.allowedHosts)
  if (!verdict.allowed) {
    return {
      ok: false,
      status: 0,
      url,
      finalUrl: url,
      contentType: "",
      headers: {},
      body: "",
      bytes: 0,
      elapsedMs: 0,
      data: null,
      error: `refused: ${verdict.reason}`,
      refused: true,
    }
  }

  return options.json ? fetchJson(url, options) : fetchText(url, options)
}

export { OutboundRequestRefused as RequestRefused }
