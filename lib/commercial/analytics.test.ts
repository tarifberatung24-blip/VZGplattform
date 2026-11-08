import { describe, expect, it } from "vitest"
import { buildAnalyticsReport, EMPTY_ANALYTICS_INPUT, type AnalyticsInput } from "./analytics"

/**
 * Analytics must never print a figure it could not compute. Cost per user is the
 * case that matters: without a measured cost it is `null` with a reason, never
 * zero.
 */

const base: AnalyticsInput = {
  activeUsers: 100,
  activeSubscriptions: 40,
  serviceUsage: 300,
  agentRuns: 200,
  agentRunsCompleted: 150,
  completedWorkflows: 90,
  documentsProcessed: 500,
  engagedBusinessWorkspaces: 12,
  operationalCostCents: 250_000,
}

describe("buildAnalyticsReport", () => {
  it("reports the counts as given", () => {
    const report = buildAnalyticsReport(base)
    expect(report.activeUsers.value).toBe(100)
    expect(report.activeSubscriptions.value).toBe(40)
    expect(report.serviceUsage.value).toBe(300)
    expect(report.documentsProcessed.value).toBe(500)
  })

  it("computes the agent run success rate", () => {
    expect(buildAnalyticsReport(base).agentRunSuccessRate.value).toBeCloseTo(0.75)
  })

  it("computes cost per active user in cents", () => {
    expect(buildAnalyticsReport(base).operationalCostPerActiveUserCents.value).toBe(2500)
  })

  it("returns null cost per user when the cost is not measured, never zero", () => {
    const report = buildAnalyticsReport({ ...base, operationalCostCents: null })
    expect(report.operationalCostPerActiveUserCents.value).toBeNull()
    expect(report.operationalCostPerActiveUserCents.unavailableReason).toBe("COST_NOT_MEASURED")
  })

  it("returns null cost per user when there are no active users", () => {
    const report = buildAnalyticsReport({ ...base, activeUsers: 0 })
    expect(report.operationalCostPerActiveUserCents.value).toBeNull()
    expect(report.operationalCostPerActiveUserCents.unavailableReason).toBe("NO_ACTIVE_USERS")
  })

  it("returns a null success rate rather than 0/0", () => {
    const report = buildAnalyticsReport({ ...base, agentRuns: 0, agentRunsCompleted: 0 })
    expect(report.agentRunSuccessRate.value).toBeNull()
    expect(report.agentRunSuccessRate.unavailableReason).toBe("NO_RUNS")
  })

  it("marks a present figure as available", () => {
    expect(buildAnalyticsReport(base).activeUsers.unavailableReason).toBeNull()
  })

  it("reports the empty input without dividing by zero", () => {
    const report = buildAnalyticsReport(EMPTY_ANALYTICS_INPUT)
    expect(report.operationalCostPerActiveUserCents.value).toBeNull()
    expect(report.agentRunSuccessRate.value).toBeNull()
  })
})
