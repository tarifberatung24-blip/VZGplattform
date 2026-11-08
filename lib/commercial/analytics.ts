/**
 * HORIZON business analytics.
 *
 * Pure aggregation over counts the caller supplies. This module reads no
 * database and calls no model; it turns a set of counters into the figures the
 * operator dashboard shows, and — where a figure cannot be computed honestly —
 * it says so instead of printing a number.
 *
 * The rule that matters: operational cost per active user needs both a cost and
 * a user count. When the cost is unknown the module returns `null` for that
 * figure and names why, rather than dividing by a guess. A dashboard that shows
 * "€0.00 per user" because the cost is missing is worse than one that shows "not
 * measured".
 */

export type AnalyticsInput = {
  /** Distinct users active in the window. */
  activeUsers: number
  /** Distinct users with a non-expired subscription. */
  activeSubscriptions: number
  /** Service requests started in the window. */
  serviceUsage: number
  /** Agent runs started in the window. */
  agentRuns: number
  /** Agent runs that reached `completed`. */
  agentRunsCompleted: number
  /** Workflows that finished with an owner-approved outcome. */
  completedWorkflows: number
  /** Documents processed in the window. */
  documentsProcessed: number
  /** Business workspaces with at least one action in the window. */
  engagedBusinessWorkspaces: number
  /**
   * Total operational cost in cents for the window, or `null` when it has not
   * been measured. `null` is not `0`: an unmeasured cost is not a free one.
   */
  operationalCostCents: number | null
}

export type AnalyticsFigure = {
  /** The raw value, or `null` when it could not be computed. */
  value: number | null
  /** A stable code explaining a `null`, or `null` when the value is present. */
  unavailableReason: string | null
}

export type AnalyticsReport = {
  activeUsers: AnalyticsFigure
  activeSubscriptions: AnalyticsFigure
  serviceUsage: AnalyticsFigure
  agentRuns: AnalyticsFigure
  agentRunSuccessRate: AnalyticsFigure
  completedWorkflows: AnalyticsFigure
  documentsProcessed: AnalyticsFigure
  engagedBusinessWorkspaces: AnalyticsFigure
  operationalCostPerActiveUserCents: AnalyticsFigure
}

function figure(value: number | null, reason: string | null = null): AnalyticsFigure {
  return { value, unavailableReason: value === null ? reason : null }
}

/** A ratio in [0,1], or `null` when the denominator is zero. Never `0/0`. */
function ratio(numerator: number, denominator: number): number | null {
  if (denominator <= 0) return null
  return numerator / denominator
}

/**
 * Builds the report. Every figure that has a denominator guards it, so the
 * module never divides by zero and never reports a rate it could not compute.
 */
export function buildAnalyticsReport(input: AnalyticsInput): AnalyticsReport {
  const successRate = ratio(input.agentRunsCompleted, input.agentRuns)
  const costPerUser =
    input.operationalCostCents === null
      ? null
      : input.activeUsers > 0
        ? input.operationalCostCents / input.activeUsers
        : null

  const costReason =
    input.operationalCostCents === null
      ? "COST_NOT_MEASURED"
      : input.activeUsers <= 0
        ? "NO_ACTIVE_USERS"
        : null

  return {
    activeUsers: figure(input.activeUsers),
    activeSubscriptions: figure(input.activeSubscriptions),
    serviceUsage: figure(input.serviceUsage),
    agentRuns: figure(input.agentRuns),
    agentRunSuccessRate: figure(successRate, input.agentRuns <= 0 ? "NO_RUNS" : null),
    completedWorkflows: figure(input.completedWorkflows),
    documentsProcessed: figure(input.documentsProcessed),
    engagedBusinessWorkspaces: figure(input.engagedBusinessWorkspaces),
    operationalCostPerActiveUserCents: figure(costPerUser, costReason),
  }
}

/** An empty input where nothing has been measured. Useful as an honest default. */
export const EMPTY_ANALYTICS_INPUT: AnalyticsInput = {
  activeUsers: 0,
  activeSubscriptions: 0,
  serviceUsage: 0,
  agentRuns: 0,
  agentRunsCompleted: 0,
  completedWorkflows: 0,
  documentsProcessed: 0,
  engagedBusinessWorkspaces: 0,
  operationalCostCents: null,
}
