import { createHash } from "node:crypto"
import { z } from "zod"
import type { SupabaseClient } from "@supabase/supabase-js"
import type { ActionRequest, ActionPayload, AgentStore, StoredConversation } from "@/lib/agent-core/store"
import type { ModelSafe } from "@/lib/agent-core/redact"
import type { HorizonAgentOperation } from "../../agent/safety"
import { estimatedAnnualEur, SANDBOX_TARIFF_IDS, SANDBOX_TARIFFS, type SwitchAdapter } from "./switch-adapter"

/**
 * The execution tool layer of the Agent Runs Engine: every action the LLM planner may PROPOSE.
 *
 * Like the engine's step registry, every action names the safety-policy operation it performs
 * (`HORIZON_AGENT_OPERATIONS` in lib/horizon/agent/safety.ts); the executor asks
 * `evaluateHorizonAgentOperation` before running it, so the planner can never invent a capability.
 *
 * Each action has a JSON schema (what the model sees), a zod schema (what the executor
 * enforces), a permission check against the caller's session and conversation, and a
 * handler. Read actions return aggregates only. Write actions never act directly: they create
 * a request record that waits for the user's explicit confirmation (see `confirmAction`).
 */
export type ActionContext = {
  userId: string
  conversation: StoredConversation
  store: AgentStore
  /** The caller's own Supabase session (RLS), or null when Supabase is unavailable. */
  db: SupabaseClient | null
  adapter: SwitchAdapter
  /** Best-effort audit log (`audit_events`), ids and codes only. */
  audit: (action: string, metadata: Record<string, unknown>) => Promise<void>
  now?: Date
}

export type HandoffReason = "user_request" | "unresolved" | "validation_failed" | "unsafe_output" | "max_steps"

export type ActionOutcome =
  | { type: "result"; forModel: ModelSafe }
  | { type: "needs_confirmation"; request: ActionRequest; forModel: ModelSafe }
  | { type: "handoff"; reason: HandoffReason }

type Base<I> = {
  operation: HorizonAgentOperation
  description: string
  parameters: Record<string, unknown>
  input: z.ZodType<I>
  permitted: (ctx: ActionContext) => boolean
  run: (input: I, ctx: ActionContext) => Promise<ActionOutcome>
}
export type ActionDefinition<I = unknown> =
  | (Base<I> & { kind: "read" | "escalate" })
  | (Base<I> & { kind: "write"; commit: (request: ActionRequest, ctx: ActionContext) => Promise<{ reference: string }> })

const isActive = (ctx: ActionContext) => Boolean(ctx.userId) && ctx.conversation.userId === ctx.userId && ctx.conversation.status === "active"
const noInput = z.object({}).strict()
const NO_PARAMS = { type: "object", properties: {}, additionalProperties: false }
const DAY_MS = 86_400_000

/** Hands the conversation to human support: status + a staff-visible audit record. */
export async function handOff(ctx: ActionContext, reason: HandoffReason): Promise<void> {
  await ctx.store.setHandedOff(ctx.conversation.id, ctx.userId, reason)
  ctx.conversation = { ...ctx.conversation, status: "handed_off", handoffReason: reason }
  await ctx.audit("agent.handoff_requested", { entityType: "agent_conversation", entityId: ctx.conversation.id, reason })
}

const handoffReasons = ["user_request", "unresolved"] as const

/**
 * Hash of exactly what the user is asked to confirm. Stored with the draft and re-checked on
 * confirmation, so an approval binds to these bytes (same idea as the safety policy's
 * `CustomerApprovalEvidence`).
 */
export function draftContentHash(action: string, payload: ActionPayload): string {
  const canonical = JSON.stringify([action, ...Object.keys(payload).filter((key) => key !== "content_hash").sort().map((key) => [key, payload[key]])])
  return createHash("sha256").update(canonical).digest("hex")
}

export const ACTIONS = {
  count_open_deadlines: {
    kind: "read",
    operation: "read_case",
    description: "Count the user's own open deadlines and how many are due within 7 days. Returns numbers only.",
    parameters: NO_PARAMS,
    input: noInput,
    permitted: isActive,
    async run(_input, ctx): Promise<ActionOutcome> {
      if (!ctx.db) return { type: "result", forModel: { available: false } }
      const { data, error } = await ctx.db.from("deadlines").select("due_at,status").eq("user_id", ctx.userId).in("status", ["open", "due"]).limit(500)
      if (error || !data) return { type: "result", forModel: { available: false } }
      const now = (ctx.now ?? new Date()).getTime()
      const soon = (data as Array<{ due_at: string | null }>).filter((row) => {
        const due = row.due_at ? Date.parse(row.due_at) : Number.NaN
        return Number.isFinite(due) && due - now <= 7 * DAY_MS
      }).length
      return { type: "result", forModel: { available: true, open: data.length, due_within_7_days: soon } }
    },
  } satisfies ActionDefinition<Record<string, never>>,

  get_my_energy_profile: {
    kind: "read",
    operation: "read_case",
    description: "Read the user's synthetic energy profile: annual consumption (kWh), tariff preference and current price (cents/kWh).",
    parameters: NO_PARAMS,
    input: noInput,
    permitted: isActive,
    async run(_input, ctx): Promise<ActionOutcome> {
      const profile = await ctx.store.getClientProfile(ctx.userId)
      if (!profile) return { type: "result", forModel: { has_profile: false } }
      return {
        type: "result",
        forModel: {
          has_profile: true,
          annual_consumption_kwh: profile.annualConsumptionKwh,
          tariff_preference: profile.tariffPreference,
          current_price_cents_per_kwh: profile.currentPriceCentsPerKwh,
        },
      }
    },
  } satisfies ActionDefinition<Record<string, never>>,

  list_sandbox_tariffs: {
    kind: "read",
    operation: "read_case",
    description: "List the sandbox energy tariffs with price and an annual cost estimate for the user's consumption (2500 kWh when unknown). Sandbox data, not real offers.",
    parameters: NO_PARAMS,
    input: noInput,
    permitted: isActive,
    async run(_input, ctx): Promise<ActionOutcome> {
      const profile = await ctx.store.getClientProfile(ctx.userId)
      const kwh = profile?.annualConsumptionKwh && profile.annualConsumptionKwh > 0 ? profile.annualConsumptionKwh : 2500
      const tariffs = SANDBOX_TARIFFS.map((tariff) => ({ ...tariff, est_annual_eur: estimatedAnnualEur(tariff, kwh) }))
        .sort((a, b) => a.est_annual_eur - b.est_annual_eur)
      return { type: "result", forModel: { sandbox: true, consumption_kwh: kwh, tariffs } }
    },
  } satisfies ActionDefinition<Record<string, never>>,

  propose_provider_switch: {
    kind: "write",
    // Proposing only drafts; the switch itself needs the user's explicit, hash-bound confirmation.
    operation: "draft_content",
    description: "Propose switching the user's energy provider to one sandbox tariff. Creates a DRAFT that the user must confirm in the app; nothing is switched by this call.",
    parameters: { type: "object", properties: { tariff_id: { type: "string", enum: SANDBOX_TARIFF_IDS } }, required: ["tariff_id"], additionalProperties: false },
    input: z.object({ tariff_id: z.enum(SANDBOX_TARIFF_IDS) }).strict(),
    permitted: isActive,
    async run(input, ctx): Promise<ActionOutcome> {
      const payload: ActionPayload = { tariff_id: input.tariff_id }
      payload.content_hash = draftContentHash("propose_provider_switch", payload)
      const request = await ctx.store.createActionRequest({ userId: ctx.userId, conversationId: ctx.conversation.id, action: "propose_provider_switch", payload })
      await ctx.audit("agent.action_proposed", { entityType: "agent_action_request", entityId: request.id, action: "propose_provider_switch", tariffId: input.tariff_id })
      return { type: "needs_confirmation", request, forModel: { draft_created: true, awaiting_user_confirmation: true, tariff_id: input.tariff_id } }
    },
    async commit(request, ctx) {
      const tariffId = String(request.payload.tariff_id ?? "")
      if (!(SANDBOX_TARIFF_IDS as readonly string[]).includes(tariffId)) throw new Error("ACTION_INVALID_INPUT")
      return ctx.adapter.submit({ requestId: request.id, userId: ctx.userId, tariffId })
    },
  } satisfies ActionDefinition<{ tariff_id: (typeof SANDBOX_TARIFF_IDS)[number] }>,

  request_human_handoff: {
    kind: "escalate",
    operation: "request_human_review",
    description: "Hand the conversation to a human HORIZON support person. Use when the user asks for a human or you cannot resolve the request.",
    parameters: { type: "object", properties: { reason: { type: "string", enum: handoffReasons } }, required: ["reason"], additionalProperties: false },
    input: z.object({ reason: z.enum(handoffReasons) }).strict(),
    permitted: isActive,
    async run(input, ctx): Promise<ActionOutcome> {
      await handOff(ctx, input.reason)
      return { type: "handoff", reason: input.reason }
    },
  } satisfies ActionDefinition<{ reason: (typeof handoffReasons)[number] }>,
} as const

export type ActionName = keyof typeof ACTIONS
export const ACTION_NAMES = Object.keys(ACTIONS) as ActionName[]

export function getAction(name: string): ActionDefinition | null {
  return Object.hasOwn(ACTIONS, name) ? (ACTIONS[name as ActionName] as unknown as ActionDefinition) : null
}
