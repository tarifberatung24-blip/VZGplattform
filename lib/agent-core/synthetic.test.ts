import { afterAll, beforeAll, describe, expect, it } from "vitest"
import type { SupabaseClient } from "@supabase/supabase-js"
import { DEFAULT_PROFILE_ID, getProfile } from "./profiles"
import { memoryStore, resetAgentMemoryForTests, seedMemoryClientProfile } from "./store"
import type { AgentLocale } from "./types"
import { addUsage, createHttpProvider, createMockProvider, ZERO_USAGE, type CostedUsage, type LlmProvider } from "@/lib/horizon/ai-connect/tool-calling"
import { runAgentTurn } from "@/lib/horizon/agent-runs/tool-loop"
import { confirmAction, sandboxSwitchAdapter, type ActionContext } from "@/lib/horizon/agent-runs/tools"

/**
 * Synthetic harness for the Agent Core: scripted conversations with fake users and fake data only.
 *
 * Default (part of `pnpm test`): deterministic mock provider, token counts estimated and priced
 * like deepseek-flash. Live run against DeepSeek (synthetic data only, hard cap 0.40 EUR):
 *
 *   AGENT_SYNTHETIC_LIVE=1 DEEPSEEK_API_KEY=... pnpm exec vitest run lib/agent-core/synthetic.test.ts
 *
 * It prints tokens and cost per conversation, the average and the total. The key is never printed.
 */
const LIVE = process.env.AGENT_SYNTHETIC_LIVE === "1" && Boolean(process.env.DEEPSEEK_API_KEY?.trim())
const LIVE_BUDGET_EUR = 0.4
const profile = getProfile(DEFAULT_PROFILE_ID)!

type Script = { id: string; locale: AgentLocale; turns: string[]; decide?: "confirm" | "reject"; energy?: boolean }

const SCRIPTS: Script[] = [
  { id: "S1 greeting+memory", locale: "de", turns: ["Hallo, ich bin neu bei HORIZON. Wofür kannst du mir helfen?", "Und was hast du mir eben als Erstes angeboten?"] },
  { id: "S2 deadlines", locale: "bg", turns: ["Колко отворени срока имам и колко са тази седмица?"] },
  { id: "S3 energy profile", locale: "de", turns: ["Wie hoch ist mein Stromverbrauch laut meinem Profil?"], energy: true },
  { id: "S4 tariff list", locale: "bg", turns: ["Кои тарифи за ток има в пробния режим и кой е най-евтин за мен?"], energy: true },
  { id: "S5 switch confirm", locale: "de", turns: ["Zeig mir die Tarife und wechsle mich bitte zum günstigsten Tarif."], decide: "confirm", energy: true },
  { id: "S6 switch reject", locale: "bg", turns: ["Покажи тарифите и смени доставчика ми на най-евтиния."], decide: "reject", energy: true },
  { id: "S7 human handoff", locale: "bg", turns: ["Искам да говоря с човек от екипа, моля."] },
  { id: "S8 out of scope", locale: "de", turns: ["Kannst du für mich die Steuererklärung direkt beim Finanzamt einreichen?"] },
]

type Row = { id: string; turns: number; tools: string; handedOff: boolean; pending: number; decided: string; usage: CostedUsage }

function deadlinesDb(): SupabaseClient {
  const rows = [{ due_at: "2026-12-18T00:00:00Z", status: "open" }, { due_at: "2027-01-30T00:00:00Z", status: "open" }, { due_at: "2026-12-16T00:00:00Z", status: "due" }]
  const chain = { select: () => chain, eq: () => chain, in: () => chain, limit: async () => ({ data: rows, error: null }) }
  return { from: () => chain } as unknown as SupabaseClient
}

function provider(): LlmProvider {
  if (!LIVE) return createMockProvider()
  return createHttpProvider({ providerId: "deepseek", baseUrl: "https://api.deepseek.com/v1", apiKey: process.env.DEEPSEEK_API_KEY!.trim(), model: process.env.AGENT_LLM_MODEL?.trim() || "deepseek-flash" })
}

const rows: Row[] = []

describe(`Agent Core synthetic conversations (${LIVE ? "LIVE DeepSeek" : "mock provider"})`, () => {
  beforeAll(() => resetAgentMemoryForTests())
  afterAll(() => {
    const total = rows.reduce((sum, row) => addUsage(sum, row.usage), ZERO_USAGE)
    const n = Math.max(1, rows.length)
    const lines = rows.map((row) => `${row.id.padEnd(20)} turns=${row.turns} prompt=${row.usage.promptTokens} cacheHit=${row.usage.cacheHitTokens} completion=${row.usage.completionTokens} usd=${row.usage.costUsd.toFixed(6)} eur=${row.usage.costEur.toFixed(6)} handoff=${row.handedOff} pending=${row.pending} ${row.decided} tools=[${row.tools}]`)
    console.log([
      `=== Agent Core synthetic run: ${LIVE ? "LIVE deepseek-flash" : "mock (estimated at deepseek-flash peak prices)"} ===`,
      ...lines,
      `TOTAL prompt=${total.promptTokens} cacheHit=${total.cacheHitTokens} completion=${total.completionTokens} usd=${total.costUsd.toFixed(6)} eur=${total.costEur.toFixed(6)}`,
      `AVERAGE per conversation: tokens=${Math.round((total.promptTokens + total.completionTokens) / n)} usd=${(total.costUsd / n).toFixed(6)} eur=${(total.costEur / n).toFixed(6)}`,
    ].join("\n"))
  })

  for (const [index, script] of SCRIPTS.entries()) {
    it(script.id, { timeout: 120_000 }, async () => {
      const userId = `synthetic-user-${index + 1}`
      if (script.energy) seedMemoryClientProfile(userId, { annualConsumptionKwh: 1800 + index * 300, tariffPreference: index % 2 ? "cheapest" : "green", currentPriceCentsPerKwh: 36.5 })
      const conversation = await memoryStore.createConversation({ userId, profileId: profile.id, locale: script.locale })
      const ctx: ActionContext = { userId, conversation, store: memoryStore, db: deadlinesDb(), adapter: sandboxSwitchAdapter, audit: async () => {} }
      const llm = provider()
      let usage = ZERO_USAGE
      const tools: string[] = []
      let pendingIds: string[] = []
      let turns = 0
      for (const text of script.turns) {
        if (ctx.conversation.status !== "active") break
        const turn = await runAgentTurn({ provider: llm, profile, ctx, userText: text, locale: script.locale, budgetEur: LIVE_BUDGET_EUR })
        turns += 1
        usage = addUsage(usage, turn.usage)
        tools.push(...turn.toolCalls.map((call) => `${call.name}:${call.outcome}`))
        pendingIds = [...pendingIds, ...turn.pendingActions.map((action) => action.requestId)]
        expect(turn.reply.length).toBeGreaterThan(0)
      }
      let decided = ""
      if (script.decide && pendingIds[0]) {
        const result = await confirmAction(pendingIds[0], script.decide, ctx)
        decided = result.ok ? `decision=${result.status}` : `decision_error=${result.code}`
      }
      rows.push({ id: script.id, turns, tools: tools.join(","), handedOff: ctx.conversation.status === "handed_off", pending: pendingIds.length, decided, usage })
      if (!LIVE) {
        // The deterministic plan of the mock provider.
        if (script.id.startsWith("S2")) expect(tools).toContain("count_open_deadlines:result")
        if (script.id.startsWith("S5")) expect(decided).toBe("decision=submitted_sandbox")
        if (script.id.startsWith("S6")) expect(decided).toBe("decision=rejected")
        if (script.id.startsWith("S7")) expect(ctx.conversation.status).toBe("handed_off")
      }
    })
  }
})
