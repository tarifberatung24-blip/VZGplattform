import type { SupabaseClient } from "@supabase/supabase-js"
import { addUsage, roundMoney, ZERO_USAGE, type AgentLocale, type CostedUsage } from "./types"

/**
 * Agent memory: conversations, messages, usage/cost, action requests and client profiles.
 *
 * Two implementations behind one interface:
 * - `database`: Supabase tables from migration 20261214230000_agent_core.sql, read and written
 *   with the caller's session (RLS: own rows only). Usage rows are written with the service
 *   role only, so a user can never lower (or inflate) the recorded spend.
 * - `memory`: process-local fallback while the migration is not applied (or Supabase is
 *   unavailable). Nothing crashes; the API reports `persistence: "memory"`.
 */

export type ConversationStatus = "active" | "handed_off" | "closed"
export type StoredConversation = { id: string; userId: string; profileId: string; locale: AgentLocale; status: ConversationStatus; handoffReason: string | null }
export type StoredMessage = { role: "user" | "assistant"; content: string }
export type TariffPreference = "green" | "fixed_price" | "cheapest" | "none"
export type ClientProfile = { annualConsumptionKwh: number | null; tariffPreference: TariffPreference; currentPriceCentsPerKwh: number | null }
export type ActionStatus = "pending_confirmation" | "rejected" | "submitted_sandbox"
export type ActionPayload = Record<string, string | number | boolean>
export type ActionRequest = { id: string; userId: string; conversationId: string; action: string; payload: ActionPayload; status: ActionStatus; reference: string | null }

export interface AgentStore {
  readonly persistence: "database" | "memory"
  getConversation(id: string, userId: string): Promise<StoredConversation | null>
  createConversation(input: { userId: string; profileId: string; locale: AgentLocale }): Promise<StoredConversation>
  listMessages(conversationId: string, userId: string, limit: number): Promise<StoredMessage[]>
  addMessage(input: { conversationId: string; userId: string; role: "user" | "assistant"; content: string }): Promise<void>
  setHandedOff(conversationId: string, userId: string, reason: string): Promise<void>
  recordUsage(input: { conversationId: string; userId: string; model: string; usage: CostedUsage }): Promise<void>
  conversationUsage(conversationId: string, userId: string): Promise<CostedUsage>
  /** Cumulative LLM spend of the whole app in EUR (for the budget cap). */
  totalSpendEur(): Promise<number>
  createActionRequest(input: { userId: string; conversationId: string; action: string; payload: ActionPayload }): Promise<ActionRequest>
  getActionRequest(id: string, userId: string): Promise<ActionRequest | null>
  updateActionRequest(id: string, userId: string, patch: { status: ActionStatus; reference?: string | null }): Promise<void>
  getClientProfile(userId: string): Promise<ClientProfile | null>
}

// ---------------------------------------------------------------------------
// Process-wide spend counter: the budget never trusts only one source.
let processSpendEur = 0
export function processSpend(): number {
  return processSpendEur
}
function countSpend(usage: CostedUsage) {
  processSpendEur = roundMoney(processSpendEur + Math.max(0, usage.costEur))
}

// ---------------------------------------------------------------------------
// Memory implementation
const MAX_CONVERSATIONS = 2000
const MAX_MESSAGES_PER_CONVERSATION = 200

type MemoryState = {
  conversations: Map<string, StoredConversation>
  messages: Map<string, StoredMessage[]>
  usage: Map<string, CostedUsage>
  actions: Map<string, ActionRequest>
  profiles: Map<string, ClientProfile>
}

const memory: MemoryState = { conversations: new Map(), messages: new Map(), usage: new Map(), actions: new Map(), profiles: new Map() }

export function resetAgentMemoryForTests() {
  for (const map of Object.values(memory)) (map as Map<string, unknown>).clear()
  processSpendEur = 0
}

/** Tests and the synthetic harness seed synthetic client profiles here. */
export function seedMemoryClientProfile(userId: string, profile: ClientProfile) {
  memory.profiles.set(userId, profile)
}

function evictOldest<T>(map: Map<string, T>, max: number) {
  while (map.size >= max) map.delete(map.keys().next().value as string)
}

export const memoryStore: AgentStore = {
  persistence: "memory",
  async getConversation(id, userId) {
    const found = memory.conversations.get(id)
    return found && found.userId === userId ? { ...found } : null
  },
  async createConversation({ userId, profileId, locale }) {
    evictOldest(memory.conversations, MAX_CONVERSATIONS)
    const conversation: StoredConversation = { id: crypto.randomUUID(), userId, profileId, locale, status: "active", handoffReason: null }
    memory.conversations.set(conversation.id, conversation)
    return { ...conversation }
  },
  async listMessages(conversationId, userId, limit) {
    if (memory.conversations.get(conversationId)?.userId !== userId) return []
    return (memory.messages.get(conversationId) ?? []).slice(-limit)
  },
  async addMessage({ conversationId, userId, role, content }) {
    if (memory.conversations.get(conversationId)?.userId !== userId) return
    const list = memory.messages.get(conversationId) ?? []
    list.push({ role, content })
    memory.messages.set(conversationId, list.slice(-MAX_MESSAGES_PER_CONVERSATION))
  },
  async setHandedOff(conversationId, userId, reason) {
    const found = memory.conversations.get(conversationId)
    if (found && found.userId === userId) memory.conversations.set(conversationId, { ...found, status: "handed_off", handoffReason: reason })
  },
  async recordUsage({ conversationId, usage }) {
    countSpend(usage)
    memory.usage.set(conversationId, addUsage(memory.usage.get(conversationId) ?? ZERO_USAGE, usage))
  },
  async conversationUsage(conversationId, userId) {
    if (memory.conversations.get(conversationId)?.userId !== userId) return ZERO_USAGE
    return memory.usage.get(conversationId) ?? ZERO_USAGE
  },
  async totalSpendEur() {
    return processSpendEur
  },
  async createActionRequest({ userId, conversationId, action, payload }) {
    evictOldest(memory.actions, MAX_CONVERSATIONS)
    const request: ActionRequest = { id: crypto.randomUUID(), userId, conversationId, action, payload, status: "pending_confirmation", reference: null }
    memory.actions.set(request.id, request)
    return { ...request }
  },
  async getActionRequest(id, userId) {
    const found = memory.actions.get(id)
    return found && found.userId === userId ? { ...found } : null
  },
  async updateActionRequest(id, userId, patch) {
    const found = memory.actions.get(id)
    if (found && found.userId === userId) memory.actions.set(id, { ...found, status: patch.status, reference: patch.reference ?? found.reference })
  },
  async getClientProfile(userId) {
    return memory.profiles.get(userId) ?? null
  },
}

// ---------------------------------------------------------------------------
// Supabase implementation
type DbError = { code?: string | null; message?: string | null } | null

export function isMissingRelation(error: DbError): boolean {
  if (!error) return false
  return error.code === "42P01" || error.code === "PGRST205" || error.code === "PGRST202" || error.code === "42883" ||
    /does not exist|could not find the (table|function)|schema cache/i.test(error.message ?? "")
}

function fail(source: string, error: DbError): never {
  throw new Error(`AGENT_STORE_${source}_${error?.code ?? "FAILED"}`)
}

const PREFERENCES = new Set<TariffPreference>(["green", "fixed_price", "cheapest", "none"])
const num = (value: unknown) => (typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)) ? Number(value) : null)

type Row = Record<string, unknown>

function toConversation(row: Row): StoredConversation {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    profileId: String(row.profile_id),
    locale: row.locale === "de" ? "de" : "bg",
    status: row.status === "handed_off" || row.status === "closed" ? row.status : "active",
    handoffReason: typeof row.handoff_reason === "string" ? row.handoff_reason : null,
  }
}

function toAction(row: Row): ActionRequest {
  const status = row.status === "rejected" || row.status === "submitted_sandbox" ? row.status : "pending_confirmation"
  return {
    id: String(row.id),
    userId: String(row.user_id),
    conversationId: String(row.conversation_id),
    action: String(row.action),
    payload: (row.payload && typeof row.payload === "object" ? row.payload : {}) as ActionPayload,
    status,
    reference: typeof row.reference === "string" ? row.reference : null,
  }
}

export function createSupabaseStore(db: SupabaseClient, admin: SupabaseClient | null): AgentStore {
  return {
    persistence: "database",
    async getConversation(id, userId) {
      const { data, error } = await db.from("agent_conversations").select("id,user_id,profile_id,locale,status,handoff_reason").eq("id", id).eq("user_id", userId).maybeSingle()
      if (error) fail("CONVERSATION", error)
      return data ? toConversation(data as Row) : null
    },
    async createConversation({ userId, profileId, locale }) {
      const { data, error } = await db.from("agent_conversations").insert({ user_id: userId, profile_id: profileId, locale }).select("id,user_id,profile_id,locale,status,handoff_reason").single()
      if (error || !data) fail("CONVERSATION_CREATE", error)
      return toConversation(data as Row)
    },
    async listMessages(conversationId, userId, limit) {
      const { data, error } = await db.from("agent_messages").select("role,content,created_at").eq("conversation_id", conversationId).eq("user_id", userId).order("created_at", { ascending: false }).limit(limit)
      if (error) fail("MESSAGES", error)
      return ((data ?? []) as Row[]).reverse().map((row) => ({ role: row.role === "assistant" ? "assistant" : "user", content: String(row.content ?? "") }))
    },
    async addMessage({ conversationId, userId, role, content }) {
      const { error } = await db.from("agent_messages").insert({ conversation_id: conversationId, user_id: userId, role, content })
      if (error) fail("MESSAGE_CREATE", error)
    },
    async setHandedOff(conversationId, userId, reason) {
      const { error } = await db.from("agent_conversations").update({ status: "handed_off", handoff_reason: reason, handed_off_at: new Date().toISOString() }).eq("id", conversationId).eq("user_id", userId)
      if (error) fail("HANDOFF", error)
    },
    async recordUsage({ conversationId, userId, model, usage }) {
      countSpend(usage)
      if (!admin) return memoryStore.recordUsage({ conversationId, userId, model, usage })
      // Service role only; a trigger adds the row to agent_conversations' totals.
      const { error } = await admin.from("agent_usage").insert({
        conversation_id: conversationId,
        user_id: userId,
        model,
        prompt_tokens: usage.promptTokens,
        completion_tokens: usage.completionTokens,
        cache_hit_tokens: usage.cacheHitTokens,
        cost_usd: usage.costUsd,
        cost_eur: usage.costEur,
      })
      if (error) console.error(JSON.stringify({ source: "agent-core", code: "AGENT_USAGE_WRITE_FAILED" }))
    },
    async conversationUsage(conversationId, userId) {
      const { data, error } = await db.from("agent_conversations").select("prompt_tokens,completion_tokens,cache_hit_tokens,cost_usd,cost_eur").eq("id", conversationId).eq("user_id", userId).maybeSingle()
      if (error || !data) return ZERO_USAGE
      const row = data as Row
      return {
        promptTokens: num(row.prompt_tokens) ?? 0,
        completionTokens: num(row.completion_tokens) ?? 0,
        cacheHitTokens: num(row.cache_hit_tokens) ?? 0,
        costUsd: num(row.cost_usd) ?? 0,
        costEur: num(row.cost_eur) ?? 0,
      }
    },
    async totalSpendEur() {
      if (!admin) return processSpendEur
      const { data, error } = await admin.rpc("agent_core_total_spend_eur")
      const total = error ? null : num(data)
      return Math.max(processSpendEur, total ?? 0)
    },
    async createActionRequest({ userId, conversationId, action, payload }) {
      const { data, error } = await db.from("agent_action_requests").insert({ user_id: userId, conversation_id: conversationId, action, payload }).select("id,user_id,conversation_id,action,payload,status,reference").single()
      if (error || !data) fail("ACTION_CREATE", error)
      return toAction(data as Row)
    },
    async getActionRequest(id, userId) {
      const { data, error } = await db.from("agent_action_requests").select("id,user_id,conversation_id,action,payload,status,reference").eq("id", id).eq("user_id", userId).maybeSingle()
      if (error) fail("ACTION", error)
      return data ? toAction(data as Row) : null
    },
    async updateActionRequest(id, userId, patch) {
      const { error } = await db.from("agent_action_requests").update({ status: patch.status, reference: patch.reference ?? null, decided_at: new Date().toISOString() }).eq("id", id).eq("user_id", userId).eq("status", "pending_confirmation")
      if (error) fail("ACTION_UPDATE", error)
    },
    async getClientProfile(userId) {
      const { data, error } = await db.from("agent_client_profiles").select("annual_consumption_kwh,tariff_preference,current_price_cents_per_kwh").eq("user_id", userId).maybeSingle()
      if (error || !data) return null
      const row = data as Row
      const preference = PREFERENCES.has(row.tariff_preference as TariffPreference) ? (row.tariff_preference as TariffPreference) : "none"
      return { annualConsumptionKwh: num(row.annual_consumption_kwh), tariffPreference: preference, currentPriceCentsPerKwh: num(row.current_price_cents_per_kwh) }
    },
  }
}

/**
 * Picks the store for this request: the database when the migration is applied, otherwise
 * the memory fallback. Never throws.
 */
export async function openAgentStore(db: SupabaseClient | null, admin: SupabaseClient | null): Promise<AgentStore> {
  if (!db) return memoryStore
  try {
    const { error } = await db.from("agent_conversations").select("id").limit(1)
    if (error) {
      if (!isMissingRelation(error)) console.error(JSON.stringify({ source: "agent-core", code: "AGENT_STORE_PROBE_FAILED" }))
      return memoryStore
    }
    return createSupabaseStore(db, admin)
  } catch {
    return memoryStore
  }
}
