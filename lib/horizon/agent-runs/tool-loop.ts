import { HISTORY_LIMIT } from "@/lib/agent-core/config"
import { agentChatCopy } from "@/lib/agent-core/copy"
import { systemPromptFor, type AgentProfile } from "@/lib/agent-core/profiles"
import { checkAgentOutput, redactForLlm } from "@/lib/agent-core/redact"
import type { AgentLocale } from "@/lib/agent-core/types"
import { costOf, usdEurRate } from "@/lib/horizon/ai-connect/pricing"
import { addUsage, ZERO_USAGE, type CostedUsage, type LlmMessage, type LlmProvider } from "@/lib/horizon/ai-connect/tool-calling"
import { MAX_STEPS_PER_RUN } from "./executor"
import { executeProposal, handOff, toolSpecsFor, type ActionContext, type HandoffReason } from "./tools"

/** Provider round trips per user message (tool calls included); bounded by the engine's step cap. */
export const MAX_TOOL_STEPS = Math.min(4, MAX_STEPS_PER_RUN)

/**
 * Agent Runs Engine — DeepSeek function-calling loop (planner -> executor -> escalation).
 *
 * One user turn: the LLM plans, the executor validates and executes, and the turn escalates
 * to a human when the planner cannot resolve it.
 *
 * Automatic escalation (handoff) happens when:
 * - the planner proposes an invalid / not allowed / denied action twice in one turn,
 * - the planner's reply fails the output guard (links, e-mails or numbers it invented),
 * - the planner has not answered after MAX_TOOL_STEPS round trips,
 * - the planner itself calls `request_human_handoff`.
 * The budget cap is checked before every provider call.
 */
export class BudgetExceededError extends Error {
  constructor() {
    super("AGENT_BUDGET_EXHAUSTED")
  }
}

export type PendingAction = { requestId: string; action: string; tariffId: string | null }
export type ToolTrace = { name: string; outcome: string }
export type TurnResult = {
  reply: string
  handedOff: boolean
  escalation: HandoffReason | null
  pendingActions: PendingAction[]
  toolCalls: ToolTrace[]
  usage: CostedUsage
  steps: number
}

export type TurnInput = {
  provider: LlmProvider
  profile: AgentProfile
  ctx: ActionContext
  userText: string
  locale: AgentLocale
  budgetEur: number
}

export async function assertBudget(ctx: ActionContext, budgetEur: number, pendingEur = 0): Promise<void> {
  const spent = await ctx.store.totalSpendEur()
  if (spent + pendingEur >= budgetEur) throw new BudgetExceededError()
}

export async function runAgentTurn({ provider, profile, ctx, userText, locale, budgetEur }: TurnInput): Promise<TurnResult> {
  const copy = agentChatCopy[locale]
  const rate = usdEurRate()
  const history = await ctx.store.listMessages(ctx.conversation.id, ctx.userId, HISTORY_LIMIT)
  // Minimise before anything is stored or sent: the stored text is the redacted one too.
  const redacted = redactForLlm(userText)
  await ctx.store.addMessage({ conversationId: ctx.conversation.id, userId: ctx.userId, role: "user", content: redacted })

  const messages: LlmMessage[] = [
    { role: "system", content: systemPromptFor(profile, locale) },
    ...history.map((message): LlmMessage => ({ role: message.role, content: message.content })),
    { role: "user", content: redacted },
  ]
  const tools = toolSpecsFor(profile)
  const pendingActions: PendingAction[] = []
  const toolCalls: ToolTrace[] = []
  let usage = ZERO_USAGE
  let invalid = 0
  let steps = 0

  const finish = async (reply: string, escalation: HandoffReason | null, handedOff: boolean): Promise<TurnResult> => {
    await ctx.store.addMessage({ conversationId: ctx.conversation.id, userId: ctx.userId, role: "assistant", content: reply })
    return { reply, handedOff, escalation, pendingActions, toolCalls, usage, steps }
  }
  const escalate = async (reason: HandoffReason) => {
    await handOff(ctx, reason)
    return finish(reason === "user_request" ? copy.handoffReply : copy.escalationReply, reason, true)
  }

  while (steps < MAX_TOOL_STEPS) {
    await assertBudget(ctx, budgetEur, 0)
    steps += 1
    const completion = await provider.complete({ messages, tools })
    const cost = costOf(completion.usage, provider.providerId, provider.model, rate)
    usage = addUsage(usage, cost)
    await ctx.store.recordUsage({ conversationId: ctx.conversation.id, userId: ctx.userId, model: provider.model, usage: cost })

    if (completion.toolCalls.length === 0) {
      const checked = checkAgentOutput(completion.content, userText)
      if (!checked.ok) return escalate("unsafe_output")
      return finish(checked.text, null, false)
    }

    messages.push({ role: "assistant", content: completion.content, tool_calls: completion.toolCalls })
    for (const call of completion.toolCalls) {
      const outcome = await executeProposal(call, profile, ctx)
      toolCalls.push({ name: call.function.name, outcome: outcome.type === "rejected" ? outcome.code : outcome.type })
      if (outcome.type === "handoff") return escalate(outcome.reason)
      if (outcome.type === "rejected") invalid += 1
      if (outcome.type === "needs_confirmation") {
        const tariffId = outcome.request.payload.tariff_id
        pendingActions.push({ requestId: outcome.request.id, action: outcome.request.action, tariffId: typeof tariffId === "string" ? tariffId : null })
      }
      messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(outcome.forModel) })
    }
    if (invalid >= 2) return escalate("validation_failed")
  }
  return escalate("max_steps")
}
