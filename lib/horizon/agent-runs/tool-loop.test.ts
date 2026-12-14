import { beforeEach, describe, expect, it } from "vitest"
import { DEFAULT_PROFILE_ID, getProfile } from "@/lib/agent-core/profiles"
import { memoryStore, resetAgentMemoryForTests, type AgentStore } from "@/lib/agent-core/store"
import { createMockProvider, type LlmCompletion, type LlmProvider, type LlmRequest } from "@/lib/horizon/ai-connect/tool-calling"
import { BudgetExceededError, MAX_TOOL_STEPS, runAgentTurn } from "./tool-loop"
import { sandboxSwitchAdapter, type ActionContext } from "./tools"

const profile = getProfile(DEFAULT_PROFILE_ID)!

function scripted(answers: Array<Partial<LlmCompletion>>): LlmProvider & { requests: LlmRequest[] } {
  const requests: LlmRequest[] = []
  return {
    providerId: "deepseek",
    label: "deepseek:deepseek-flash",
    model: "deepseek-flash",
    requests,
    async complete(request) {
      requests.push(structuredClone(request))
      const next = answers.shift() ?? { content: "done" }
      return { content: next.content ?? null, toolCalls: next.toolCalls ?? [], usage: next.usage ?? { promptTokens: 1000, completionTokens: 100, cacheHitTokens: 500 }, model: "deepseek-flash" }
    },
  }
}

const toolCall = (name: string, args: unknown = {}, id = "t1") => ({ id, type: "function" as const, function: { name, arguments: JSON.stringify(args) } })

async function makeCtx(store: AgentStore = memoryStore) {
  const conversation = await store.createConversation({ userId: "user-a", profileId: profile.id, locale: "de" })
  const audits: string[] = []
  const ctx: ActionContext = { userId: "user-a", conversation, store, db: null, adapter: sandboxSwitchAdapter, audit: async (action) => { audits.push(action) } }
  return { ctx, audits }
}

describe("tool-calling loop (planner -> executor -> escalation)", () => {
  beforeEach(() => resetAgentMemoryForTests())

  it("answers in text and records usage and cost per call", async () => {
    const { ctx } = await makeCtx()
    const provider = scripted([{ content: "Hallo! Wie kann ich helfen?" }])
    const turn = await runAgentTurn({ provider, profile, ctx, userText: "Hallo", locale: "de", budgetEur: 10 })
    expect(turn).toMatchObject({ reply: "Hallo! Wie kann ich helfen?", handedOff: false, escalation: null, steps: 1 })
    // 500 cache-hit + 500 miss prompt tokens, 100 output tokens at the DeepSeek Flash peak price.
    expect(turn.usage.costUsd).toBeCloseTo((500 * 0.006 + 500 * 0.3 + 100 * 1.2) / 1e6, 9)
    expect((await memoryStore.conversationUsage(ctx.conversation.id, "user-a")).promptTokens).toBe(1000)
  })

  it("sends the redacted history back as memory", async () => {
    const { ctx } = await makeCtx()
    await runAgentTurn({ provider: scripted([{ content: "Ok." }]), profile, ctx, userText: "Meine Mail ist max@example.de", locale: "de", budgetEur: 10 })
    const provider = scripted([{ content: "Ja." }])
    await runAgentTurn({ provider, profile, ctx, userText: "Noch da?", locale: "de", budgetEur: 10 })
    const sent = provider.requests[0].messages
    expect(sent.map((message) => message.role)).toEqual(["system", "user", "assistant", "user"])
    expect(JSON.stringify(sent)).not.toContain("max@example.de")
    expect(JSON.stringify(sent)).toContain("[email]")
  })

  it("executes a proposed read tool and lets the planner answer with the aggregate", async () => {
    const { ctx } = await makeCtx()
    const provider = scripted([{ toolCalls: [toolCall("list_sandbox_tariffs")] }, { content: "Der günstigste Sandbox-Tarif ist sbx_fix_24." }])
    const turn = await runAgentTurn({ provider, profile, ctx, userText: "Welcher Tarif ist günstig?", locale: "de", budgetEur: 10 })
    expect(turn.toolCalls).toEqual([{ name: "list_sandbox_tariffs", outcome: "result" }])
    expect(turn.steps).toBe(2)
    const toolMessage = provider.requests[1].messages.at(-1)
    expect(toolMessage?.role).toBe("tool")
    expect(JSON.parse((toolMessage as { content: string }).content).tariffs[0].id).toBe("sbx_fix_24")
  })

  it("returns a pending action for a state-changing proposal instead of executing it", async () => {
    const { ctx } = await makeCtx()
    const provider = scripted([{ toolCalls: [toolCall("propose_provider_switch", { tariff_id: "sbx_fix_24" })] }, { content: "Bitte bestätige den Wechsel in der App." }])
    const turn = await runAgentTurn({ provider, profile, ctx, userText: "Wechsle bitte", locale: "de", budgetEur: 10 })
    expect(turn.pendingActions).toEqual([{ requestId: expect.any(String), action: "propose_provider_switch", tariffId: "sbx_fix_24" }])
    expect((await memoryStore.getActionRequest(turn.pendingActions[0].requestId, "user-a"))?.status).toBe("pending_confirmation")
  })

  it("hands off when the planner asks for a human", async () => {
    const { ctx, audits } = await makeCtx()
    const turn = await runAgentTurn({ provider: scripted([{ toolCalls: [toolCall("request_human_handoff", { reason: "user_request" })] }]), profile, ctx, userText: "Ich will einen Menschen", locale: "de", budgetEur: 10 })
    expect(turn).toMatchObject({ handedOff: true, escalation: "user_request" })
    expect(audits).toContain("agent.handoff_requested")
  })

  it("escalates automatically after two invalid proposals", async () => {
    const { ctx } = await makeCtx()
    const provider = scripted([{ toolCalls: [toolCall("drop_tables"), toolCall("propose_provider_switch", { tariff_id: "x" }, "t2")] }])
    const turn = await runAgentTurn({ provider, profile, ctx, userText: "x", locale: "bg", budgetEur: 10 })
    expect(turn).toMatchObject({ handedOff: true, escalation: "validation_failed" })
    expect(turn.reply).toMatch(/служител/)
  })

  it("escalates when the reply fails the output guard", async () => {
    const { ctx } = await makeCtx()
    const turn = await runAgentTurn({ provider: scripted([{ content: "Ruf 0151 23456789 an oder geh auf https://cheap.example" }]), profile, ctx, userText: "Hilfe", locale: "de", budgetEur: 10 })
    expect(turn).toMatchObject({ handedOff: true, escalation: "unsafe_output" })
    expect(turn.reply).not.toContain("0151")
  })

  it("escalates after the maximum number of steps", async () => {
    const { ctx } = await makeCtx()
    const loop = Array.from({ length: MAX_TOOL_STEPS + 1 }, (_, index) => ({ toolCalls: [toolCall("list_sandbox_tariffs", {}, `t${index}`)] }))
    const provider = scripted(loop)
    const turn = await runAgentTurn({ provider, profile, ctx, userText: "loop", locale: "de", budgetEur: 10 })
    expect(turn).toMatchObject({ handedOff: true, escalation: "max_steps", steps: MAX_TOOL_STEPS })
    expect(provider.requests).toHaveLength(MAX_TOOL_STEPS)
  })

  it("refuses LLM calls once cumulative spend reaches the budget cap", async () => {
    const { ctx } = await makeCtx()
    const provider = scripted([{ toolCalls: [toolCall("list_sandbox_tariffs")], usage: { promptTokens: 1_000_000, completionTokens: 1_000_000, cacheHitTokens: 0 } }, { content: "never" }])
    // One expensive call costs about 1.42 EUR; a 1 EUR cap stops the second call.
    await expect(runAgentTurn({ provider, profile, ctx, userText: "teuer", locale: "de", budgetEur: 1 })).rejects.toBeInstanceOf(BudgetExceededError)
    expect(provider.requests).toHaveLength(1)
    await expect(runAgentTurn({ provider: scripted([{ content: "x" }]), profile, ctx, userText: "noch", locale: "de", budgetEur: 1 })).rejects.toBeInstanceOf(BudgetExceededError)
  })

  it("works end to end with the deterministic mock provider", async () => {
    const { ctx } = await makeCtx()
    const turn = await runAgentTurn({ provider: createMockProvider(), profile, ctx, userText: "Колко срока имам?", locale: "bg", budgetEur: 10 })
    expect(turn.toolCalls).toEqual([{ name: "count_open_deadlines", outcome: "result" }])
    expect(turn.usage.costEur).toBeGreaterThan(0)
  })
})
