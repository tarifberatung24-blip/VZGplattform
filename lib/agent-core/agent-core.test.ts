import { beforeEach, describe, expect, it } from "vitest"
import { agentBudgetEur, isAgentCoreEnabled } from "./config"
import { agentChatCopy } from "./copy"
import { AGENT_PROFILES, DEFAULT_PROFILE_ID, getProfile, systemPromptFor } from "./profiles"
import { checkAgentOutput, redactForLlm, sanitizeForModel } from "./redact"
import { isMissingRelation, memoryStore, openAgentStore, resetAgentMemoryForTests } from "./store"
import { ACTION_NAMES } from "@/lib/horizon/agent-runs/tools"
import type { SupabaseClient } from "@supabase/supabase-js"

describe("config", () => {
  it("is off unless FEATURE_AGENT_CORE is exactly 1", () => {
    expect(isAgentCoreEnabled({})).toBe(false)
    expect(isAgentCoreEnabled({ FEATURE_AGENT_CORE: "true" })).toBe(false)
    expect(isAgentCoreEnabled({ FEATURE_AGENT_CORE: "1" })).toBe(true)
  })
  it("caps the budget at 10 EUR by default", () => {
    expect(agentBudgetEur({})).toBe(10)
    expect(agentBudgetEur({ AGENT_BUDGET_EUR: "2.5" })).toBe(2.5)
    expect(agentBudgetEur({ AGENT_BUDGET_EUR: "0" })).toBe(0)
    expect(agentBudgetEur({ AGENT_BUDGET_EUR: "-1" })).toBe(10)
  })
})

describe("profiles", () => {
  it("ships one generic HORIZON assistant whose actions all exist", () => {
    const profile = getProfile(DEFAULT_PROFILE_ID)!
    expect(profile.id).toBe("horizon_assistant")
    expect(Object.keys(AGENT_PROFILES)).toEqual(["horizon_assistant"])
    for (const action of profile.allowedActions) expect(ACTION_NAMES).toContain(action)
  })
  it("rejects unknown and prototype ids", () => {
    expect(getProfile("toString")).toBeNull()
    expect(getProfile("real_estate")).toBeNull()
    expect(getProfile(42)).toBeNull()
  })
  it("adds the answer language and the planner-only rule", () => {
    const prompt = systemPromptFor(getProfile(DEFAULT_PROFILE_ID)!, "bg")
    expect(prompt).toMatch(/Bulgarian/)
    expect(prompt).toMatch(/PLANNER/)
  })
})

describe("GDPR boundaries", () => {
  it("redacts e-mails, links, IBANs and long numbers but keeps dates", () => {
    const text = redactForLlm("Mail max@example.de, IBAN DE89 3704 0044 0532 0130 00, Tel +49 151 2345 6789, https://x.de am 2026-12-20")
    expect(text).not.toMatch(/max@example|3704|2345|https/)
    expect(text).toContain("[email]")
    expect(text).toContain("[iban]")
    expect(text).toContain("2026-12-20")
  })
  it("passes only aggregates and enum tokens to the model", () => {
    const safe = sanitizeForModel({ open: 3, green: true, tariff_id: "sbx_fix_24", name: "Ivan Petrov", contract_text: "Vertrag über...", tariffs: [{ id: "sbx_green_12", note: "free text here" }], Bad: 1 })
    expect(safe).toEqual({ open: 3, green: true, tariff_id: "sbx_fix_24", tariffs: [{ id: "sbx_green_12" }] })
  })
  it("blocks replies that introduce links, e-mails or numbers", () => {
    expect(checkAgentOutput("Call 0151 23456789", "hi")).toEqual({ ok: false, reason: "new_number" })
    expect(checkAgentOutput("See https://pay.example", "hi")).toEqual({ ok: false, reason: "new_link" })
    expect(checkAgentOutput("Write to a@b.de", "hi")).toEqual({ ok: false, reason: "new_email" })
    expect(checkAgentOutput("", "hi")).toEqual({ ok: false, reason: "empty" })
    expect(checkAgentOutput("You have 2 deadlines, next on 2026-12-20.", "hi")).toEqual({ ok: true, text: "You have 2 deadlines, next on 2026-12-20." })
  })
})

describe("memory store", () => {
  beforeEach(() => resetAgentMemoryForTests())

  it("keeps conversations, messages and usage per owner", async () => {
    const conversation = await memoryStore.createConversation({ userId: "u1", profileId: "horizon_assistant", locale: "de" })
    await memoryStore.addMessage({ conversationId: conversation.id, userId: "u1", role: "user", content: "hallo" })
    await memoryStore.addMessage({ conversationId: conversation.id, userId: "u2", role: "user", content: "fremd" })
    expect(await memoryStore.listMessages(conversation.id, "u1", 10)).toEqual([{ role: "user", content: "hallo" }])
    expect(await memoryStore.getConversation(conversation.id, "u2")).toBeNull()
    await memoryStore.recordUsage({ conversationId: conversation.id, userId: "u1", model: "mock", usage: { promptTokens: 10, completionTokens: 2, cacheHitTokens: 0, costUsd: 0.001, costEur: 0.00095 } })
    expect((await memoryStore.conversationUsage(conversation.id, "u1")).promptTokens).toBe(10)
    expect(await memoryStore.totalSpendEur()).toBeCloseTo(0.00095)
  })

  it("falls back to memory when the migration is not applied", async () => {
    const missing = { from: () => ({ select: () => ({ limit: async () => ({ data: null, error: { code: "PGRST205", message: "Could not find the table" } }) }) }) } as unknown as SupabaseClient
    expect((await openAgentStore(missing, null)).persistence).toBe("memory")
    expect((await openAgentStore(null, null)).persistence).toBe("memory")
    const present = { from: () => ({ select: () => ({ limit: async () => ({ data: [], error: null }) }) }) } as unknown as SupabaseClient
    expect((await openAgentStore(present, null)).persistence).toBe("database")
    expect(isMissingRelation({ code: "42P01" })).toBe(true)
    expect(isMissingRelation({ code: "23505" })).toBe(false)
  })
})

describe("copy", () => {
  it("has the same keys in Bulgarian and German, without German on the Bulgarian side", () => {
    expect(Object.keys(agentChatCopy.bg).sort()).toEqual(Object.keys(agentChatCopy.de).sort())
    const bgText = Object.values(agentChatCopy.bg).filter((value): value is string => typeof value === "string").join(" ")
    expect(bgText).not.toMatch(/\b(Nachricht|Frist|Assistent|Tarif)\b/)
  })
})
