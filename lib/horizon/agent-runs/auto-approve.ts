import "server-only"
import { gateEnabled } from "@/lib/build-mode"
import { evaluateHorizonAgentOperation, type HorizonAgentOperation } from "../agent/safety"
import type { AgentRun } from "./contract"
import { defaultResolveSteps } from "./dispatcher"
import { executeApprovedRun } from "./execute-approved"
import { planRun } from "./registry"
import type { AgentRunService } from "./service"

/**
 * HORIZON Agent Runs Engine — a question is answered without a button.
 *
 * Every plan starts `awaiting_approval` (the Conductor requires it for all work). For a
 * chat question that only reads the case and explains, that stop adds nothing: the answer
 * is text in the user's own conversation and nothing leaves HORIZON. Such a run is
 * approved on the user's behalf and answered at once, through the SAME decision and
 * dispatcher paths a click would use (`decideRun`, `executeApprovedRun`), so the event
 * trail, the transition table, the safety policy and the data-protection gate are unchanged.
 *
 * What keeps the approval button: a run whose plan has any blocker other than the generic
 * human-review marker (a denied or unknown operation, an external action, an account
 * login), any step outside the read/explain/draft set, or an objective that asks HORIZON
 * to send, submit, sign or pay. `HORIZON_CHAT_AUTO_APPROVE=off` turns the shortcut off.
 */

/** Operations that only read the case or write text into the conversation. */
const INFORMATIONAL_OPERATIONS: readonly HorizonAgentOperation[] = [
  "read_case",
  "analyse_user_document",
  "extract_proposed_facts",
  "draft_content",
  "propose_next_step",
  "browse_public_information",
]

/** The only blocker a plain question may carry: the generic "a person reviews before handoff" marker. */
const ALLOWED_BLOCKERS: readonly string[] = ["HUMAN_REVIEW_REQUIRED"]

/** Imperatives that ask HORIZON to act outside the conversation (bg / de / en). */
const EXTERNAL_ACTION = /(^|[^\p{L}])(изпрати|изпратете|подай|подайте|подпиши|подпишете|плати|платете|send|submit|sign|pay|abschicken|absenden|einreichen|unterschreib\p{L}*|bezahl\p{L}*)(?![\p{L}])/iu

export function asksForExternalAction(objective: string): boolean {
  return EXTERNAL_ACTION.test(objective)
}

/** True when the run is a pure question: nothing in its plan acts outside the conversation. */
export function isInformationalRun(run: Pick<AgentRun, "objective" | "caseId" | "leadAgent" | "status">): boolean {
  if (run.status !== "awaiting_approval") return false
  if (asksForExternalAction(run.objective)) return false
  try {
    const planned = planRun({ objective: run.objective, caseId: run.caseId, contextValidated: Boolean(run.caseId) })
    // The stored lead agent is what the user was shown; a different plan now is not auto-approved.
    if (planned.plan.leadAgent.id !== run.leadAgent) return false
    if (planned.blockers.some((blocker) => !ALLOWED_BLOCKERS.includes(blocker))) return false
    if (planned.steps.length === 0) return false
    return planned.steps.every(
      (step) =>
        (INFORMATIONAL_OPERATIONS as readonly string[]).includes(step.operation) &&
        evaluateHorizonAgentOperation({ operation: step.operation as HorizonAgentOperation }).allowed,
    )
  } catch {
    return false
  }
}

/**
 * Approves and answers a fresh informational run. Returns the run as it stands, or `null`
 * when the shortcut did not apply (the run then waits for the button, as before).
 */
export async function autoApproveInformationalRun(
  service: AgentRunService,
  userId: string,
  run: AgentRun,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<AgentRun | null> {
  if ((env.HORIZON_CHAT_AUTO_APPROVE ?? "").trim().toLowerCase() === "off") return null
  // Answering sends the case to the AI provider: the same data-protection gate as an approval.
  if (!gateEnabled(env.HORIZON_CHAT_RUNS_ENABLED)) return null
  if (!isInformationalRun(run)) return null
  // Keep the steps the answer will take in line with the plan that was checked.
  if (defaultResolveSteps(run).length === 0) return null

  const decided = await service.decideRun({ runId: run.id, decision: "approve" })
  if (decided.error || !decided.data) return null
  const approved = decided.data.run
  if (decided.data.duplicate || approved.status !== "running") return approved
  return (await executeApprovedRun(service, userId, run.id, env)) ?? approved
}
