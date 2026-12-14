import { NextResponse } from "next/server"
import type { SupabaseClient } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/office/supabase/admin"
import { recordAuditEvent } from "@/lib/office/supabase/record-audit-event"
import { checkRateLimitDurable } from "@/lib/rate-limit-durable"
import { agentBudgetEur, isAgentCoreEnabled, MAX_MESSAGE_CHARS } from "@/lib/agent-core/config"
import { DEFAULT_PROFILE_ID, getProfile } from "@/lib/agent-core/profiles"
import { openAgentStore } from "@/lib/agent-core/store"
import { resolveToolCallingProvider } from "@/lib/horizon/ai-connect/runtime"
import { createHttpProvider, createMockProvider, type LlmProvider } from "@/lib/horizon/ai-connect/tool-calling"
import { providerMayReceiveData } from "@/lib/horizon/ai-connect/data-guard"
import { assertBudget, BudgetExceededError, runAgentTurn } from "@/lib/horizon/agent-runs/tool-loop"
import { confirmAction, handOff, sandboxSwitchAdapter, type ActionContext } from "@/lib/horizon/agent-runs/tools"

const json = (body: Record<string, unknown>, status: number, headers?: Record<string, string>) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } })

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const ACTIONS = new Set(["send", "handoff", "confirm", "reject"])
const BURST = { limit: 10, windowMs: 10 * 60_000 }
const DAILY = { limit: 60, windowMs: 24 * 60 * 60_000 }

type Body = { action?: unknown; message?: unknown; conversationId?: unknown; requestId?: unknown; locale?: unknown }

/**
 * POST /api/horizon/agent/chat — HORIZON AI Agent Core (AC-1).
 *
 * `send`: one user turn through the tool-calling loop (planner -> executor -> escalation).
 * `handoff`: the user asks for a human. `confirm` / `reject`: the user's explicit decision on a
 * pending state-changing action (sandbox provider switch).
 *
 * Off unless FEATURE_AGENT_CORE=1 (404). Session auth (401), own conversations only (403),
 * per-user rate limit (429), app-side budget cap AGENT_BUDGET_EUR (503). User text is never
 * logged; logs carry codes only.
 */
export async function POST(request: Request) {
  if (!isAgentCoreEnabled()) return json({ code: "AGENT_CORE_DISABLED" }, 404)

  let body: Body
  try {
    const parsed: unknown = await request.json()
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return json({ code: "AGENT_REQUEST_INVALID" }, 400)
    body = parsed
  } catch {
    return json({ code: "AGENT_REQUEST_INVALID" }, 400)
  }
  const action = body.action === undefined ? "send" : body.action
  if (typeof action !== "string" || !ACTIONS.has(action)) return json({ code: "AGENT_REQUEST_INVALID" }, 400)
  const locale = body.locale === "de" ? "de" : "bg"
  const conversationId = body.conversationId === undefined || body.conversationId === null ? null : body.conversationId
  if (conversationId !== null && (typeof conversationId !== "string" || !UUID.test(conversationId))) return json({ code: "AGENT_REQUEST_INVALID" }, 400)
  const message = typeof body.message === "string" ? body.message.trim() : ""
  if (action === "send" && (!message || message.length > MAX_MESSAGE_CHARS)) return json({ code: "AGENT_REQUEST_INVALID" }, 400)
  if (action !== "send" && !conversationId) return json({ code: "AGENT_REQUEST_INVALID" }, 400)
  const requestId = typeof body.requestId === "string" && UUID.test(body.requestId) ? body.requestId : null
  if ((action === "confirm" || action === "reject") && !requestId) return json({ code: "AGENT_REQUEST_INVALID" }, 400)

  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return json({ code: "AGENT_NOT_AUTHENTICATED" }, 401)

    for (const [name, options] of [["burst", BURST], ["daily", DAILY]] as const) {
      const rate = await checkRateLimitDurable(`agent-chat:${name}:user:${user.id}`, options)
      if (!rate.allowed) return json({ code: "AGENT_RATE_LIMITED", retryAfter: rate.retryAfter }, 429, { "Retry-After": String(rate.retryAfter) })
    }

    const db = supabase as unknown as SupabaseClient
    const store = await openAgentStore(db, createAdminClient() as unknown as SupabaseClient | null)
    const profile = getProfile(DEFAULT_PROFILE_ID)!
    const conversation = conversationId
      ? await store.getConversation(conversationId, user.id)
      : await store.createConversation({ userId: user.id, profileId: profile.id, locale })
    if (!conversation) return json({ code: "AGENT_CONVERSATION_DENIED" }, 403)

    const ctx: ActionContext = {
      userId: user.id,
      conversation,
      store,
      db,
      adapter: sandboxSwitchAdapter,
      audit: async (auditAction, metadata) => {
        await recordAuditEvent(supabase, { actorId: user.id, action: auditAction, metadata: { ...metadata, source: "agent-core" } })
      },
    }
    const budgetEur = agentBudgetEur()
    const state = async () => ({
      conversationId: conversation.id,
      handedOff: ctx.conversation.status === "handed_off",
      persistence: store.persistence,
      conversationUsage: await store.conversationUsage(conversation.id, user.id),
      budget: { capEur: budgetEur, spentEur: await store.totalSpendEur() },
    })

    if (action === "handoff") {
      if (ctx.conversation.status === "active") await handOff(ctx, "user_request")
      return json({ status: "handed_off", ...(await state()) }, 200)
    }

    if (action === "confirm" || action === "reject") {
      const result = await confirmAction(requestId!, action, ctx)
      if (!result.ok) {
        const status = result.code === "ACTION_ALREADY_DECIDED" ? 409 : result.code === "ACTION_FAILED" ? 503 : 403
        return json({ code: result.code, ...(await state()) }, status)
      }
      return json({ status: result.status, reference: result.status === "submitted_sandbox" ? result.reference : null, ...(await state()) }, 200)
    }

    if (ctx.conversation.status !== "active") return json({ code: "AGENT_HANDED_OFF", ...(await state()) }, 409)

    let provider: LlmProvider
    try {
      const selection = await resolveToolCallingProvider()
      // DeepSeek / xAI / Cerebras only in a synthetic-data environment (no DPA + ZDR yet).
      if (selection.kind === "http" && !providerMayReceiveData(selection.target.providerId)) return json({ code: "AGENT_LLM_SYNTHETIC_ONLY" }, 503)
      provider = selection.kind === "mock" ? createMockProvider() : createHttpProvider(selection.target)
    } catch {
      return json({ code: "AGENT_LLM_NOT_CONFIGURED" }, 503)
    }

    try {
      await assertBudget(ctx, budgetEur)
      const turn = await runAgentTurn({ provider, profile, ctx, userText: message, locale, budgetEur })
      return json({
        status: "ok",
        reply: turn.reply,
        escalation: turn.escalation,
        pendingActions: turn.pendingActions,
        toolCalls: turn.toolCalls,
        steps: turn.steps,
        usage: turn.usage,
        provider: provider.label,
        ...(await state()),
      }, 200)
    } catch (error) {
      if (error instanceof BudgetExceededError) return json({ code: "AGENT_BUDGET_EXHAUSTED", ...(await state()) }, 503)
      const code = error instanceof Error && /^AGENT_LLM_/.test(error.message) ? error.message : "AGENT_LLM_FAILED"
      console.error(JSON.stringify({ source: "agent-core", code }))
      return json({ code: "AGENT_LLM_FAILED" }, 503)
    }
  } catch {
    return json({ code: "AGENT_CHAT_FAILED" }, 503)
  }
}
