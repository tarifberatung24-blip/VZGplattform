/**
 * Security radar — one place that turns every collector's findings into a single
 * ranked alert list and a headline status.
 *
 * The radar does not invent signals. It reads findings that collectors derived
 * from real data (GitHub security alerts, Supabase auth bursts, Render failures,
 * the production health endpoint) and:
 *   - ranks them by severity,
 *   - de-duplicates them by code+title so a repeated refresh does not stack,
 *   - compares against the previous snapshot so an alert is flagged NEW once,
 *   - produces the counts the console header and the Settings panel show.
 *
 * Severity order is fixed: critical > warning > unknown > ok.
 */

export const SEVERITIES = ["critical", "warning", "unknown", "ok"]

const RANK = { critical: 0, warning: 1, unknown: 2, ok: 3 }

/** Order findings worst-first, then by code, so the list is stable across runs. */
export function rankFindings(findings) {
  return [...findings].sort((a, b) => {
    const bySeverity = (RANK[a.severity] ?? 9) - (RANK[b.severity] ?? 9)
    if (bySeverity !== 0) return bySeverity
    return String(a.code).localeCompare(String(b.code))
  })
}

/** The overall status is the worst severity present, or "ok" when there are none. */
export function overallStatus(findings) {
  if (findings.length === 0) return "ok"
  const worst = findings.reduce((acc, item) => ((RANK[item.severity] ?? 9) < (RANK[acc] ?? 9) ? item.severity : acc), "ok")
  return worst
}

export function countBySeverity(findings) {
  const counts = { critical: 0, warning: 0, unknown: 0, ok: 0 }
  for (const finding of findings) {
    if (finding.severity in counts) counts[finding.severity] += 1
  }
  return counts
}

function keyOf(finding) {
  return `${finding.severity}|${finding.code}|${finding.title}`
}

/**
 * Build the radar from a map of section name -> collector result.
 *
 * `previous` is the alert list from the last snapshot; an alert whose key was not
 * in it is marked `isNew`. A key that disappears is simply gone — the radar shows
 * the current state, not a history.
 */
export function buildRadar(sections, previous = []) {
  const previousKeys = new Set((previous || []).map(keyOf))

  const alerts = []
  for (const [section, result] of Object.entries(sections)) {
    if (!result || !Array.isArray(result.findings)) continue
    for (const finding of result.findings) {
      const key = keyOf(finding)
      alerts.push({
        section,
        severity: finding.severity,
        code: finding.code,
        title: finding.title,
        detail: finding.detail || null,
        href: finding.href || null,
        isNew: !previousKeys.has(key),
        key,
      })
    }
  }

  // De-duplicate by key, keeping the first (already ranked later).
  const seen = new Set()
  const unique = alerts.filter((alert) => {
    if (seen.has(alert.key)) return false
    seen.add(alert.key)
    return true
  })

  const ranked = rankFindings(unique)
  return {
    status: overallStatus(ranked),
    counts: countBySeverity(ranked),
    newCount: ranked.filter((alert) => alert.isNew).length,
    alerts: ranked,
    generatedAt: new Date().toISOString(),
  }
}

/**
 * Sources the console expected but could not read. A missing source is reported,
 * never hidden, so the radar never implies coverage it did not have.
 */
export function unavailableSources(sections) {
  return Object.entries(sections)
    .filter(([, result]) => result && result.configured === true && result.available === false)
    .map(([name, result]) => ({ name, reason: result.reason || "unavailable" }))
}

export function unconfiguredSources(sections) {
  return Object.entries(sections)
    .filter(([, result]) => result && result.configured === false)
    .map(([name, result]) => ({ name, reason: result.reason || "not_configured" }))
}
