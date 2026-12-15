import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
const execute = vi.hoisted(() => vi.fn())
vi.mock("./execute-approved", () => ({ executeApprovedRun: execute }))

import { asksForExternalAction, autoApproveInformationalRun, isInformationalRun } from "./auto-approve"
import { planRun } from "./registry"
import type { AgentRun } from "./contract"
import type { AgentRunService } from "./service"

const CASE_ID = "a0000000-0000-4000-8000-0000000000c1"

function runFor(objective: string, overrides: Partial<AgentRun> = {}): AgentRun {
  const planned = planRun({ objective, caseId: CASE_ID, contextValidated: true })
  return { id: "r1", objective, caseId: CASE_ID, leadAgent: planned.plan.leadAgent.id, status: "awaiting_approval", traceId: "t1", ownerId: "o1", ...overrides } as AgentRun
}

describe("isInformationalRun", () => {
  it("accepts plain questions about a case", () => {
    for (const objective of ["Какво става, ако не изпратя документите навреме?", "Какви срокове имам в момента?", "Мога ли да прекратя договора си?", "Получих писмо от Jobcenter"]) {
      expect(isInformationalRun(runFor(objective))).toBe(true)
    }
  })

  it("keeps the approval for a request to act outside the conversation", () => {
    for (const objective of ["Изпрати писмото до Jobcenter", "Подай заявление за Kindergeld", "Bitte das Schreiben einreichen", "Sign the contract", "Плати сметката"]) {
      expect(asksForExternalAction(objective)).toBe(true)
      expect(isInformationalRun(runFor(objective))).toBe(false)
    }
  })

  it("only applies to a run that is waiting for a decision, with the plan the user was shown", () => {
    expect(isInformationalRun(runFor("Какви срокове имам?", { status: "completed" }))).toBe(false)
    expect(isInformationalRun(runFor("Какви срокове имам?", { leadAgent: "someone-else" }))).toBe(false)
  })
})

function fakeService(overrides: { duplicate?: boolean; status?: string; error?: boolean } = {}) {
  const decideRun = vi.fn(async () =>
    overrides.error
      ? { data: null, error: "x", code: "DECISION_FAILED" }
      : { data: { run: { id: "r1", status: overrides.status ?? "running" }, event: {}, duplicate: overrides.duplicate ?? false }, error: null },
  )
  return { service: { decideRun } as unknown as AgentRunService, decideRun }
}

describe("autoApproveInformationalRun", () => {
  const env = { HORIZON_CHAT_RUNS_ENABLED: "on" }

  it("approves through the decision path and answers the run at once", async () => {
    execute.mockReset().mockResolvedValue({ id: "r1", status: "completed" })
    const { service, decideRun } = fakeService()
    const result = await autoApproveInformationalRun(service, "o1", runFor("Какви срокове имам?"), env)
    expect(decideRun).toHaveBeenCalledWith({ runId: "r1", decision: "approve" })
    expect(execute).toHaveBeenCalledOnce()
    expect(result?.status).toBe("completed")
  })

  it("does nothing for an external action, a closed data-protection gate or the kill switch", async () => {
    execute.mockReset()
    const { service, decideRun } = fakeService()
    expect(await autoApproveInformationalRun(service, "o1", runFor("Изпрати писмото"), env)).toBeNull()
    expect(await autoApproveInformationalRun(service, "o1", runFor("Какви срокове имам?"), { HORIZON_CHAT_RUNS_ENABLED: "off" })).toBeNull()
    expect(await autoApproveInformationalRun(service, "o1", runFor("Какви срокове имам?"), { ...env, HORIZON_CHAT_AUTO_APPROVE: "off" })).toBeNull()
    expect(decideRun).not.toHaveBeenCalled()
    expect(execute).not.toHaveBeenCalled()
  })

  it("leaves the run waiting when the decision fails, and never re-runs a duplicate decision", async () => {
    execute.mockReset()
    expect(await autoApproveInformationalRun(fakeService({ error: true }).service, "o1", runFor("Какви срокове имам?"), env)).toBeNull()
    const duplicate = await autoApproveInformationalRun(fakeService({ duplicate: true }).service, "o1", runFor("Какви срокове имам?"), env)
    expect(duplicate?.status).toBe("running")
    expect(execute).not.toHaveBeenCalled()
  })
})
