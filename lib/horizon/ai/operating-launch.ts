import "server-only"
import { createAgentRunService } from "../agent-runs/service"
import {
  buildOperatingObjective,
  selectOperatingAgent,
  type OperatingIntent,
} from "./operating-router"
import { resolveOperatingAgent, type OperatingProduct } from "./operating-agents"

/**
 * HORIZON AI — the shared launch path for both product surfaces.
 *
 * There is no second execution engine here. An operating-agent task is created
 * through the merged Agent Runs Engine (`lib/horizon/agent-runs`), which already
 * owns durable execution, retries, worker recovery, the P8 approval gate and the
 * audit trail. This module only translates a routed request into the engine's
 * `CreateRunRequest`:
 *
 *   - the operating agent is resolved against the Alpha Team registry and the
 *     safety gate first, so an unknown agent or an operation outside its SOP is
 *     refused before a run exists;
 *   - the objective names the selected agent, so the run is self-describing in the
 *     execution history and the operator sees which role was chosen;
 *   - ownership of the case and documents is proven by the engine itself
 *     (`createRun` loads the case context and refuses a foreign case or document),
 *     so tenant isolation is inherited, not re-implemented.
 *
 * A run that requires approval is still created — it is what the operator sees —
 * but the engine stops at `awaiting_approval` instead of executing. Nothing here
 * can send, sign, submit or pay: those operations are refused by the safety gate.
 */

export type OperatingLaunchResult = {
  runId: string
  traceId: string
  /** The registered operating agent that was selected. */
  agentId: string
  intent: OperatingIntent
  /** The Alpha Team agent whose SOP the selected agent is bound to. */
  alphaAgentId: string
  duplicate: boolean
}

export type OperatingLaunchOutcome = {
  data: OperatingLaunchResult | null
  error: string | null
  code: string | null
}

const fail = (error: string, code?: string | null): OperatingLaunchOutcome => ({
  data: null,
  error,
  code: code ?? error,
})

export async function launchOperatingAgentTask(input: {
  focus: string
  product?: OperatingProduct
  caseId?: string | null
  documentIds?: string[]
  locale?: "bg" | "de"
  /** Stable per request, so a repeated click returns the same run. */
  idempotencyKey?: string
}): Promise<OperatingLaunchOutcome> {
  const selection = selectOperatingAgent({ objective: input.focus, product: input.product })
  if (!selection.agent || selection.code) {
    return fail("NO_OPERATING_AGENT", selection.code ?? "NO_OPERATING_AGENT")
  }

  const resolved = resolveOperatingAgent(selection.agent.id)
  if (resolved.error || !resolved.data) {
    return fail(resolved.error ?? "OPERATING_AGENT_UNRESOLVED", resolved.code)
  }

  const objective = buildOperatingObjective({ agentId: resolved.data.id, focus: input.focus })

  const { service, userId, configured, schemaReady } = await createAgentRunService()
  if (!configured) return fail("ENGINE_NOT_CONFIGURED")
  if (!userId || !service) return fail("AUTHENTICATION_REQUIRED")
  if (!schemaReady) return fail("AGENT_RUNS_SCHEMA_NOT_READY")

  const created = await service.createRun({
    objective,
    caseId: input.caseId ?? null,
    documentIds: input.documentIds,
    locale: input.locale,
    idempotencyKey: input.idempotencyKey,
  })
  if (created.error || !created.data) {
    return fail(created.error ?? "RUN_CREATE_FAILED", created.code)
  }

  return {
    data: {
      runId: created.data.run.id,
      traceId: created.data.run.traceId,
      agentId: resolved.data.id,
      intent: selection.intent,
      alphaAgentId: resolved.data.alphaAgentId,
      duplicate: created.data.duplicate,
    },
    error: null,
    code: null,
  }
}

