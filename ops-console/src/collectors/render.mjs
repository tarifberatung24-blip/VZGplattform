/**
 * Render collector — service status, latest deploy, deploy events, incidents.
 *
 * Answers: is production up, which commit is live, did the last deploy succeed,
 * is the deployed revision behind `main`? Read-only: only GET.
 */

import { opsFetch } from "../guard.mjs"

const API = "https://api.render.com/v1"

function headers(token) {
  return { authorization: `Bearer ${token}`, accept: "application/json" }
}

function unconfigured(reason = "render_token_missing") {
  return { configured: false, available: false, reason, findings: [], data: null }
}

function unreachable(reason) {
  return { configured: true, available: false, reason, findings: [], data: null }
}

export async function collectRender(config, mainSha = null) {
  const { token, serviceId } = config.render
  if (!token) return unconfigured("render_token_missing")
  if (!serviceId) return unconfigured("render_service_id_missing")

  const findings = []

  const serviceResult = await opsFetch(`${API}/services/${serviceId}`, { json: true, headers: headers(token) })
  if (serviceResult.status === 401 || serviceResult.status === 403) return unreachable(`render_auth_${serviceResult.status}`)
  if (!serviceResult.ok || !serviceResult.data) return unreachable(serviceResult.error || `http_${serviceResult.status}`)
  const service = serviceResult.data

  const [deploysResult, eventsResult] = await Promise.all([
    opsFetch(`${API}/services/${serviceId}/deploys?limit=10`, { json: true, headers: headers(token) }),
    opsFetch(`${API}/services/${serviceId}/events?limit=20`, { json: true, headers: headers(token) }),
  ])

  const deploys = (Array.isArray(deploysResult.data) ? deploysResult.data : []).map((entry) => {
    const deploy = entry.deploy || entry
    return {
      id: deploy.id,
      status: deploy.status,
      commit: deploy.commit ? { id: (deploy.commit.id || "").slice(0, 8), message: deploy.commit.message } : null,
      createdAt: deploy.createdAt,
      finishedAt: deploy.finishedAt,
      trigger: deploy.trigger,
    }
  })
  const latest = deploys[0] || null

  if (latest) {
    if (["build_failed", "update_failed", "canceled", "pre_deploy_failed"].includes(latest.status)) {
      findings.push({
        severity: "critical",
        code: "RENDER_DEPLOY_FAILED",
        title: `Render deploy неуспешен: ${latest.status}`,
        detail: `${latest.commit?.id || "?"} — ${latest.commit?.message?.split("\n")[0] || ""}`,
        href: `https://dashboard.render.com/web/${serviceId}/deploys`,
      })
    } else if (["build_in_progress", "update_in_progress", "created"].includes(latest.status)) {
      findings.push({
        severity: "warning",
        code: "RENDER_DEPLOY_IN_PROGRESS",
        title: `Render deploy тече: ${latest.status}`,
        detail: latest.commit?.id || "",
        href: `https://dashboard.render.com/web/${serviceId}/deploys`,
      })
    }
  }

  if (mainSha && latest?.commit?.id) {
    const deployed = latest.commit.id.slice(0, 7)
    const target = mainSha.slice(0, 7)
    if (deployed !== target) {
      findings.push({
        severity: "warning",
        code: "DEPLOYED_REVISION_BEHIND_MAIN",
        title: "Production изостава от main",
        detail: `deployed=${deployed} main=${target}`,
        href: `https://dashboard.render.com/web/${serviceId}/deploys`,
      })
    }
  }

  const suspended = service.suspended === "suspended"
  if (suspended) {
    findings.push({
      severity: "critical",
      code: "RENDER_SERVICE_SUSPENDED",
      title: "Render услугата е спряна",
      detail: "suspended",
      href: `https://dashboard.render.com/web/${serviceId}`,
    })
  }

  const events = (Array.isArray(eventsResult.data) ? eventsResult.data : []).map((entry) => {
    const event = entry.event || entry
    return {
      id: event.id,
      type: event.type,
      timestamp: event.timestamp,
      details: event.details,
    }
  })

  return {
    configured: true,
    available: true,
    reason: null,
    findings,
    data: {
      service: {
        id: service.id,
        name: service.name,
        type: service.type,
        suspended: service.suspended,
        url: service.serviceDetails?.url || null,
        repo: service.repo || null,
        branch: service.branch || null,
        autoDeploy: service.autoDeploy,
        dashboardUrl: `https://dashboard.render.com/web/${serviceId}`,
      },
      latestDeploy: latest,
      deploys,
      events,
    },
  }
}
