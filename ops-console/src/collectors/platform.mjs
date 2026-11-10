/**
 * Platform health collector — the live production endpoint.
 *
 * This is the one source that needs no credential and therefore works in every
 * environment, including this sandbox. It reads `/api/health`, which the app
 * serves with `revision`, `integrations` and `capabilities` (booleans only).
 */

import { opsFetch } from "../guard.mjs"

/** A production URL is not allowlisted by default; it is added per run from config. */
export function platformHosts(config) {
  const url = config.platform.productionUrl
  try {
    return { [new URL(url).hostname.toLowerCase()]: "HORIZON production deployment" }
  } catch {
    return {}
  }
}

export async function collectPlatformHealth(config, mainSha = null) {
  const { healthUrl, productionUrl } = config.platform
  const allowedHosts = platformHosts(config)
  const findings = []

  const result = await opsFetch(healthUrl, { json: true, timeoutMs: 20_000, allowedHosts })

  if (!result.ok) {
    findings.push({
      severity: "critical",
      code: "HEALTH_ENDPOINT_UNREACHABLE",
      title: "Production не отговаря",
      detail: `${healthUrl} — ${result.error || `http_${result.status}`}`,
      href: productionUrl,
    })
    return {
      configured: true,
      available: false,
      reason: result.error || `http_${result.status}`,
      findings,
      data: { productionUrl, healthUrl, reachable: false, checkedAt: new Date().toISOString() },
    }
  }

  const health = result.data || {}
  if (health.status !== "ok") {
    findings.push({
      severity: "warning",
      code: "HEALTH_STATUS_NOT_OK",
      title: `Health статус: ${health.status}`,
      detail: healthUrl,
      href: healthUrl,
    })
  }

  const capabilities = health.capabilities || {}
  if (capabilities.send === false) {
    findings.push({
      severity: "warning",
      code: "SEND_CAPABILITY_DISABLED",
      title: "Изпращането на имейли е изключено",
      detail: "capabilities.send = false",
      href: null,
    })
  }

  const revision = health.revision || null
  if (!revision || revision === "unknown") {
    findings.push({
      severity: "warning",
      code: "DEPLOYED_REVISION_UNKNOWN",
      title: "Live ревизията е неизвестна",
      detail: "RENDER_GIT_COMMIT липсва в health отговора.",
      href: null,
    })
  } else if (mainSha && !mainSha.startsWith(revision) && !revision.startsWith(mainSha.slice(0, 7))) {
    findings.push({
      severity: "warning",
      code: "DEPLOYED_REVISION_BEHIND_MAIN",
      title: "Production изостава от main",
      detail: `live=${revision.slice(0, 7)} main=${mainSha.slice(0, 7)}`,
      href: productionUrl,
    })
  }

  return {
    configured: true,
    available: true,
    reason: null,
    findings,
    data: {
      productionUrl,
      healthUrl,
      reachable: true,
      status: health.status,
      revision,
      integrations: health.integrations || {},
      capabilities,
      latencyMs: result.elapsedMs,
      checkedAt: new Date().toISOString(),
    },
  }
}
