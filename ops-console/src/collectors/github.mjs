/**
 * GitHub collector — repository, branch, pull requests, workflow runs, security.
 *
 * Answers: is `main` healthy, is CI green, is the deploy behind main, are there
 * open PRs or Dependabot/CodeQL alerts? Read-only: only GET.
 */

import { opsFetch } from "../guard.mjs"

const API = "https://api.github.com"

function headers(token) {
  return {
    accept: "application/vnd.github+json",
    "x-github-api-version": "2022-11-28",
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  }
}

/** A source that is not configured is reported as such, never as an error. */
function unconfigured(reason = "not_configured") {
  return { configured: false, available: false, reason, findings: [], data: null }
}

function unreachable(reason) {
  return { configured: true, available: false, reason, findings: [], data: null }
}

async function get(path, token) {
  return opsFetch(`${API}${path}`, { json: true, headers: headers(token) })
}

/**
 * Collect repository and CI state.
 *
 * Returns findings in the same shape every collector uses, so the radar and the
 * panels treat them uniformly:
 *   { severity: "critical"|"warning"|"ok"|"unknown", code, title, detail, href }
 */
export async function collectGitHub(config) {
  const { token, repo, baseBranch } = config.github
  if (!token) return unconfigured("github_token_missing")

  const findings = []

  const repoResult = await get(`/repos/${repo}`, token)
  if (!repoResult.ok || !repoResult.data) {
    return unreachable(repoResult.error || `http_${repoResult.status}`)
  }
  const repository = repoResult.data

  const [mainCommit, pulls, runs, branch] = await Promise.all([
    get(`/repos/${repo}/commits/${baseBranch}`, token),
    get(`/repos/${repo}/pulls?state=open&per_page=30`, token),
    get(`/repos/${repo}/actions/runs?per_page=30`, token),
    get(`/repos/${repo}/branches/${baseBranch}`, token),
  ])

  const mainSha = mainCommit.data?.sha ?? null
  const mainDate = mainCommit.data?.commit?.committer?.date ?? null
  const mainMessage = mainCommit.data?.commit?.message?.split("\n")[0] ?? null

  const workflowRuns = Array.isArray(runs.data?.workflow_runs) ? runs.data.workflow_runs : []
  const latestByWorkflow = new Map()
  for (const run of workflowRuns) {
    const name = run.name || run.path || `run-${run.id}`
    if (!latestByWorkflow.has(name)) latestByWorkflow.set(name, run)
  }
  const workflowStates = [...latestByWorkflow.values()].map((run) => ({
    name: run.name || run.path,
    status: run.status,
    conclusion: run.conclusion,
    branch: run.head_branch,
    sha: (run.head_sha || "").slice(0, 8),
    createdAt: run.created_at,
    htmlUrl: run.html_url,
  }))

  for (const run of workflowStates) {
    if (run.status === "completed" && run.conclusion && run.conclusion !== "success" && run.conclusion !== "skipped") {
      findings.push({
        severity: "critical",
        code: "WORKFLOW_RUN_FAILED",
        title: `CI неуспешен: ${run.name}`,
        detail: `${run.branch} @ ${run.sha} — ${run.conclusion}`,
        href: run.htmlUrl,
      })
    } else if (run.status !== "completed") {
      findings.push({
        severity: "warning",
        code: "WORKFLOW_RUN_IN_PROGRESS",
        title: `CI тече: ${run.name}`,
        detail: `${run.branch} @ ${run.sha} — ${run.status}`,
        href: run.htmlUrl,
      })
    }
  }
  if (workflowStates.length === 0) {
    findings.push({
      severity: "unknown",
      code: "NO_WORKFLOW_RUNS",
      title: "Няма данни за CI",
      detail: "GitHub не върна нито един workflow run (възможно е липса на права или лимит).",
      href: null,
    })
  }

  const openPulls = Array.isArray(pulls.data) ? pulls.data : []
  const pullSummaries = openPulls.map((pr) => ({
    number: pr.number,
    title: pr.title,
    draft: Boolean(pr.draft),
    author: pr.user?.login ?? null,
    createdAt: pr.created_at,
    updatedAt: pr.updated_at,
    headSha: (pr.head?.sha || "").slice(0, 8),
    htmlUrl: pr.html_url,
  }))
  if (pullSummaries.length > 0) {
    findings.push({
      severity: "warning",
      code: "OPEN_PULL_REQUESTS",
      title: `${pullSummaries.length} отворени pull request(а)`,
      detail: pullSummaries.map((pr) => `#${pr.number} ${pr.title}`).join(" · "),
      href: `https://github.com/${repo}/pulls`,
    })
  }

  const branchCommit = branch.data?.commit?.sha ?? null
  const protectedBranch = Boolean(branch.data?.protected)
  if (branchCommit && mainSha && branchCommit !== mainSha) {
    findings.push({
      severity: "warning",
      code: "BRANCH_MOVED_DURING_READ",
      title: "main се промени по време на четенето",
      detail: `branch=${branchCommit.slice(0, 8)} commit=${mainSha.slice(0, 8)}`,
      href: null,
    })
  }

  return {
    configured: true,
    available: true,
    reason: null,
    findings,
    data: {
      repository: {
        fullName: repository.full_name,
        private: repository.private,
        defaultBranch: repository.default_branch,
        pushedAt: repository.pushed_at,
        openIssues: repository.open_issues_count,
        stars: repository.stargazers_count,
        htmlUrl: repository.html_url,
        archived: repository.archived,
        disabled: repository.disabled,
      },
      main: { sha: mainSha, shortSha: mainSha?.slice(0, 8) ?? null, date: mainDate, message: mainMessage },
      protectedBranch,
      workflows: workflowStates,
      pulls: pullSummaries,
    },
  }
}

/**
 * GitHub security posture: Dependabot, code scanning and secret scanning.
 *
 * A repo without those features enabled answers 404 — that is a real finding
 * ("не е включено"), not an error, so it is reported as a warning.
 */
export async function collectGitHubSecurity(config) {
  const { token, repo } = config.github
  if (!token) return unconfigured("github_token_missing")

  const findings = []
  const [dependabot, codeScanning, secretScanning] = await Promise.all([
    get(`/repos/${repo}/dependabot/alerts?state=open&per_page=50`, token),
    get(`/repos/${repo}/code-scanning/alerts?state=open&per_page=50`, token),
    get(`/repos/${repo}/secret-scanning/alerts?state=open&per_page=50`, token),
  ])

  const read = (result, feature, severityWhenPresent) => {
    if (result.status === 404) {
      findings.push({
        severity: "warning",
        code: `${feature.toUpperCase()}_DISABLED`,
        title: `${feature} не е включен`,
        detail: "GitHub върна 404 — функцията не е активирана или токенът няма права за нея.",
        href: `https://github.com/${repo}/security`,
      })
      return { configured: false, alerts: [] }
    }
    if (!result.ok || !Array.isArray(result.data)) {
      return { configured: true, alerts: [], error: result.error || `http_${result.status}` }
    }
    const alerts = result.data.map((alert) => ({
      number: alert.number,
      state: alert.state,
      severity: alert.security_advisory?.severity || alert.rule?.security_severity_level || alert.rule?.severity || null,
      title:
        alert.security_advisory?.summary ||
        alert.rule?.description ||
        alert.secret_type_display_name ||
        alert.secret_type ||
        "(без заглавие)",
      package: alert.dependency?.package?.name || null,
      manifest: alert.dependency?.manifest_path || null,
      htmlUrl: alert.html_url,
      createdAt: alert.created_at,
    }))
    if (alerts.length > 0) {
      findings.push({
        severity: severityWhenPresent,
        code: `${feature.toUpperCase()}_ALERTS`,
        title: `${alerts.length} отворени ${feature} аларми`,
        detail: alerts.slice(0, 5).map((a) => `${a.severity || "?"}: ${a.title}`).join(" · "),
        href: `https://github.com/${repo}/security`,
      })
    }
    return { configured: true, alerts }
  }

  const dependabotResult = read(dependabot, "dependabot", "warning")
  const codeScanningResult = read(codeScanning, "code-scanning", "critical")
  const secretScanningResult = read(secretScanning, "secret-scanning", "critical")

  return {
    configured: true,
    available: true,
    reason: null,
    findings,
    data: {
      dependabot: dependabotResult,
      codeScanning: codeScanningResult,
      secretScanning: secretScanningResult,
    },
  }
}
