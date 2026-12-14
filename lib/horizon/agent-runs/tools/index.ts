import type { LlmToolCall, LlmToolSpec } from "@/lib/horizon/ai-connect/tool-calling"
import type { AgentProfile } from "@/lib/agent-core/profiles"
import { sanitizeForModel, type ModelSafe } from "@/lib/agent-core/redact"
import type { ActionRequest } from "@/lib/agent-core/store"
import { evaluateHorizonAgentOperation } from "../../agent/safety"
import { draftContentHash, getAction, type ActionContext, type ActionOutcome } from "./actions"

export { draftContentHash, handOff, ACTIONS, ACTION_NAMES, type ActionContext, type ActionName, type HandoffReason } from "./actions"
export { sandboxSwitchAdapter, SANDBOX_TARIFFS, type SwitchAdapter } from "./switch-adapter"

export type RejectionCode = "ACTION_NOT_ALLOWED" | "ACTION_INVALID_INPUT" | "ACTION_DENIED" | "ACTION_FAILED"
export type ExecutorOutcome = ActionOutcome | { type: "rejected"; code: RejectionCode; forModel: ModelSafe }

/** The tools the planner may see under a profile (JSON schemas only). */
export function toolSpecsFor(profile: AgentProfile): LlmToolSpec[] {
  return profile.allowedActions.flatMap((name) => {
    const action = getAction(name)
    return action ? [{ type: "function" as const, function: { name, description: action.description, parameters: action.parameters } }] : []
  })
}

function reject(code: RejectionCode): ExecutorOutcome {
  return { type: "rejected", code, forModel: { error: code.toLowerCase() } }
}

/**
 * Validates one proposal from the planner and runs it when it is safe to.
 * Order: profile allow-list -> JSON -> schema -> safety policy (`evaluateHorizonAgentOperation`)
 * -> permission (session + conversation) -> handler.
 * Write actions only create a pending request here.
 */
export async function executeProposal(call: LlmToolCall, profile: AgentProfile, ctx: ActionContext): Promise<ExecutorOutcome> {
  const name = call.function.name
  const action = (profile.allowedActions as readonly string[]).includes(name) ? getAction(name) : null
  if (!action) return reject("ACTION_NOT_ALLOWED")
  let raw: unknown
  try {
    raw = call.function.arguments.trim() ? JSON.parse(call.function.arguments) : {}
  } catch {
    return reject("ACTION_INVALID_INPUT")
  }
  const parsed = action.input.safeParse(raw)
  if (!parsed.success) return reject("ACTION_INVALID_INPUT")
  const decision = evaluateHorizonAgentOperation({ operation: action.operation })
  if (!decision.allowed) return reject("ACTION_DENIED")
  if (!action.permitted(ctx)) return reject("ACTION_DENIED")
  try {
    const outcome = await action.run(parsed.data, ctx)
    if (action.kind === "read") await ctx.audit("agent.action_executed", { entityType: "agent_conversation", entityId: ctx.conversation.id, action: name, policy: decision.auditAction })
    if (outcome.type === "handoff") return outcome
    // Defence in depth: whatever a handler returned, only aggregates reach the model.
    return { ...outcome, forModel: sanitizeForModel(outcome.forModel) }
  } catch {
    return reject("ACTION_FAILED")
  }
}

export type ConfirmResult =
  | { ok: true; status: "submitted_sandbox"; reference: string; request: ActionRequest }
  | { ok: true; status: "rejected"; request: ActionRequest }
  | { ok: false; code: "ACTION_NOT_FOUND" | "ACTION_ALREADY_DECIDED" | "ACTION_DENIED" | "ACTION_FAILED" }

/**
 * The user's explicit decision on a pending write action. Only the request's owner, in the
 * same active conversation, can decide, and only once. Every decision is audit-logged.
 */
export async function confirmAction(requestId: string, decision: "confirm" | "reject", ctx: ActionContext): Promise<ConfirmResult> {
  const request = await ctx.store.getActionRequest(requestId, ctx.userId)
  if (!request || request.conversationId !== ctx.conversation.id) return { ok: false, code: "ACTION_NOT_FOUND" }
  if (request.status !== "pending_confirmation") return { ok: false, code: "ACTION_ALREADY_DECIDED" }
  const action = getAction(request.action)
  if (!action || action.kind !== "write" || !action.permitted(ctx)) return { ok: false, code: "ACTION_DENIED" }
  // The approval binds to the exact draft: a changed payload is never confirmed.
  if (request.payload.content_hash !== draftContentHash(request.action, request.payload)) return { ok: false, code: "ACTION_DENIED" }
  if (decision === "reject") {
    await ctx.store.updateActionRequest(request.id, ctx.userId, { status: "rejected" })
    await ctx.audit("agent.action_rejected", { entityType: "agent_action_request", entityId: request.id, action: request.action })
    return { ok: true, status: "rejected", request: { ...request, status: "rejected" } }
  }
  try {
    const { reference } = await action.commit(request, ctx)
    await ctx.store.updateActionRequest(request.id, ctx.userId, { status: "submitted_sandbox", reference })
    await ctx.audit("agent.action_confirmed", { entityType: "agent_action_request", entityId: request.id, action: request.action, adapter: ctx.adapter.kind, reference })
    return { ok: true, status: "submitted_sandbox", reference, request: { ...request, status: "submitted_sandbox", reference } }
  } catch {
    return { ok: false, code: "ACTION_FAILED" }
  }
}
