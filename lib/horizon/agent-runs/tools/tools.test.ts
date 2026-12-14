import { beforeEach, describe, expect, it, vi } from "vitest"
import type { SupabaseClient } from "@supabase/supabase-js"
import { getProfile, DEFAULT_PROFILE_ID } from "@/lib/agent-core/profiles"
import { memoryStore, resetAgentMemoryForTests, seedMemoryClientProfile } from "@/lib/agent-core/store"
import { confirmAction, executeProposal, sandboxSwitchAdapter, toolSpecsFor, type ActionContext } from "./index"

const profile = getProfile(DEFAULT_PROFILE_ID)!

function deadlinesDb(rows: Array<{ due_at: string | null; status: string }>, error: unknown = null) {
  const chain = { select: () => chain, eq: () => chain, in: () => chain, limit: async () => ({ data: error ? null : rows, error }) }
  return { from: vi.fn(() => chain) } as unknown as SupabaseClient
}

async function makeCtx(db: SupabaseClient | null = null) {
  const conversation = await memoryStore.createConversation({ userId: "user-a", profileId: profile.id, locale: "de" })
  const audits: Array<{ action: string; metadata: Record<string, unknown> }> = []
  const ctx: ActionContext = {
    userId: "user-a",
    conversation,
    store: memoryStore,
    db,
    adapter: sandboxSwitchAdapter,
    audit: async (action, metadata) => { audits.push({ action, metadata }) },
    now: new Date("2026-12-14T12:00:00Z"),
  }
  return { ctx, audits }
}

const call = (name: string, args: unknown = {}) => ({ id: "c1", type: "function" as const, function: { name, arguments: typeof args === "string" ? args : JSON.stringify(args) } })

describe("execution tool layer", () => {
  beforeEach(() => resetAgentMemoryForTests())

  it("exposes JSON schemas for exactly the profile's actions", () => {
    expect(toolSpecsFor(profile).map((tool) => tool.function.name)).toEqual([...profile.allowedActions])
  })

  it("runs a read action on the caller's own data and returns aggregates only", async () => {
    const { ctx, audits } = await makeCtx(deadlinesDb([{ due_at: "2026-12-16T00:00:00Z", status: "open" }, { due_at: "2027-02-01T00:00:00Z", status: "open" }]))
    const outcome = await executeProposal(call("count_open_deadlines"), profile, ctx)
    expect(outcome).toEqual({ type: "result", forModel: { available: true, open: 2, due_within_7_days: 1 } })
    expect(audits[0]).toMatchObject({ action: "agent.action_executed", metadata: { action: "count_open_deadlines", policy: "agent_policy.read_or_draft_allowed" } })
  })

  it("reports a data source as unavailable instead of failing", async () => {
    const { ctx } = await makeCtx(deadlinesDb([], { code: "42P01" }))
    expect(await executeProposal(call("count_open_deadlines"), profile, ctx)).toEqual({ type: "result", forModel: { available: false } })
  })

  it("rejects unknown tools, bad JSON and schema violations", async () => {
    const { ctx } = await makeCtx()
    expect(await executeProposal(call("delete_everything"), profile, ctx)).toMatchObject({ type: "rejected", code: "ACTION_NOT_ALLOWED" })
    expect(await executeProposal(call("toString"), profile, ctx)).toMatchObject({ type: "rejected", code: "ACTION_NOT_ALLOWED" })
    expect(await executeProposal(call("count_open_deadlines", "{oops"), profile, ctx)).toMatchObject({ type: "rejected", code: "ACTION_INVALID_INPUT" })
    expect(await executeProposal(call("count_open_deadlines", { extra: 1 }), profile, ctx)).toMatchObject({ type: "rejected", code: "ACTION_INVALID_INPUT" })
    expect(await executeProposal(call("propose_provider_switch", { tariff_id: "real_provider" }), profile, ctx)).toMatchObject({ type: "rejected", code: "ACTION_INVALID_INPUT" })
  })

  it("denies actions in a conversation that is not active", async () => {
    const { ctx } = await makeCtx()
    ctx.conversation = { ...ctx.conversation, status: "handed_off" }
    expect(await executeProposal(call("list_sandbox_tariffs"), profile, ctx)).toMatchObject({ type: "rejected", code: "ACTION_DENIED" })
  })

  it("uses the synthetic client profile for the tariff estimate", async () => {
    const { ctx } = await makeCtx()
    seedMemoryClientProfile("user-a", { annualConsumptionKwh: 2000, tariffPreference: "green", currentPriceCentsPerKwh: 38 })
    const profileOutcome = await executeProposal(call("get_my_energy_profile"), profile, ctx)
    expect(profileOutcome).toEqual({ type: "result", forModel: { has_profile: true, annual_consumption_kwh: 2000, tariff_preference: "green", current_price_cents_per_kwh: 38 } })
    const list = await executeProposal(call("list_sandbox_tariffs"), profile, ctx)
    expect(list.type === "result" && list.forModel.consumption_kwh).toBe(2000)
  })

  it("turns a switch into a draft that needs explicit confirmation, then submits only to the sandbox", async () => {
    const { ctx, audits } = await makeCtx()
    const outcome = await executeProposal(call("propose_provider_switch", { tariff_id: "sbx_fix_24" }), profile, ctx)
    expect(outcome.type).toBe("needs_confirmation")
    if (outcome.type !== "needs_confirmation") return
    expect(outcome.forModel).toEqual({ draft_created: true, awaiting_user_confirmation: true, tariff_id: "sbx_fix_24" })
    expect(outcome.request.status).toBe("pending_confirmation")

    const confirmed = await confirmAction(outcome.request.id, "confirm", ctx)
    expect(confirmed).toMatchObject({ ok: true, status: "submitted_sandbox", reference: expect.stringMatching(/^SANDBOX-/) })
    expect(await confirmAction(outcome.request.id, "confirm", ctx)).toEqual({ ok: false, code: "ACTION_ALREADY_DECIDED" })
    expect(audits.map((entry) => entry.action)).toEqual(["agent.action_proposed", "agent.action_confirmed"])
  })

  it("lets the user reject a draft, and refuses a draft whose content changed", async () => {
    const { ctx } = await makeCtx()
    const first = await executeProposal(call("propose_provider_switch", { tariff_id: "sbx_green_12" }), profile, ctx)
    if (first.type !== "needs_confirmation") throw new Error("expected draft")
    expect(await confirmAction(first.request.id, "reject", ctx)).toMatchObject({ ok: true, status: "rejected" })

    const second = await executeProposal(call("propose_provider_switch", { tariff_id: "sbx_green_12" }), profile, ctx)
    if (second.type !== "needs_confirmation") throw new Error("expected draft")
    const tampered = { ...ctx, store: { ...memoryStore, getActionRequest: async () => ({ ...second.request, payload: { ...second.request.payload, tariff_id: "sbx_flex_1" } }) } }
    expect(await confirmAction(second.request.id, "confirm", tampered)).toEqual({ ok: false, code: "ACTION_DENIED" })
  })

  it("never confirms someone else's draft", async () => {
    const { ctx } = await makeCtx()
    const outcome = await executeProposal(call("propose_provider_switch", { tariff_id: "sbx_fix_24" }), profile, ctx)
    if (outcome.type !== "needs_confirmation") throw new Error("expected draft")
    const other = await memoryStore.createConversation({ userId: "user-b", profileId: profile.id, locale: "bg" })
    expect(await confirmAction(outcome.request.id, "confirm", { ...ctx, userId: "user-b", conversation: other })).toEqual({ ok: false, code: "ACTION_NOT_FOUND" })
  })

  it("hands off to a human with a staff-visible audit record", async () => {
    const { ctx, audits } = await makeCtx()
    expect(await executeProposal(call("request_human_handoff", { reason: "user_request" }), profile, ctx)).toEqual({ type: "handoff", reason: "user_request" })
    expect((await memoryStore.getConversation(ctx.conversation.id, "user-a"))?.status).toBe("handed_off")
    expect(audits).toContainEqual(expect.objectContaining({ action: "agent.handoff_requested" }))
  })
})
