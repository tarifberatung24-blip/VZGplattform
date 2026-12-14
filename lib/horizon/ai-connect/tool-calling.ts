import type { ToolCallingProviderId } from "./pricing"

/**
 * Provider-agnostic OpenAI-compatible chat client (plain fetch, no SDK, no new dependency).
 *
 * Non-streaming, tool-calling counterpart of `streamHorizonAssistant` (runtime.ts). The router
 * `resolveToolCallingProvider` in runtime.ts picks the target (DeepSeek by default, xAI Grok or
 * Cerebras) from env or the encrypted credential vault. Any OpenAI-compatible endpoint works
 * with the same code - including a self-hosted engine such as Colibri later (evaluated; it does
 * not fit the API-only plan today).
 *
 * The model is a PLANNER only: it answers text or proposes tool calls. It never executes
 * anything; the executor layer (`lib/agent-core/executor`) validates and runs proposals.
 *
 * Errors carry codes only, never the request or response body (it may contain user text).
 */
/** One message in the OpenAI-compatible chat format the provider client speaks. */
export type LlmMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: LlmToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string }

export type LlmToolCall = { id: string; type: "function"; function: { name: string; arguments: string } }

/** A tool as the provider sees it (JSON schema of its input). */
export type LlmToolSpec = {
  type: "function"
  function: { name: string; description: string; parameters: Record<string, unknown> }
}

/** Token usage of one provider call, read from the API `usage` field. */
export type TokenUsage = {
  promptTokens: number
  completionTokens: number
  /** Prompt tokens served from the provider's context cache (billed at the cache-hit price). */
  cacheHitTokens: number
}

export type CostedUsage = TokenUsage & { costUsd: number; costEur: number }

export type LlmCompletion = {
  content: string | null
  toolCalls: LlmToolCall[]
  usage: TokenUsage
  model: string
}

export type LlmRequest = { messages: LlmMessage[]; tools?: LlmToolSpec[]; maxTokens?: number }

/** Anything that can answer a chat request: the real HTTP client or the deterministic mock. */
export interface LlmProvider {
  /** Router id; prices are looked up per provider. */
  readonly providerId: ToolCallingProviderId | "mock"
  /** Stored with usage, e.g. `deepseek:deepseek-flash` or `mock`. */
  readonly label: string
  /** The model id used for pricing. */
  readonly model: string
  complete(request: LlmRequest): Promise<LlmCompletion>
}

export const ZERO_USAGE: CostedUsage = Object.freeze({ promptTokens: 0, completionTokens: 0, cacheHitTokens: 0, costUsd: 0, costEur: 0 })

export function addUsage(a: CostedUsage, b: CostedUsage): CostedUsage {
  return {
    promptTokens: a.promptTokens + b.promptTokens,
    completionTokens: a.completionTokens + b.completionTokens,
    cacheHitTokens: a.cacheHitTokens + b.cacheHitTokens,
    costUsd: roundMoney(a.costUsd + b.costUsd),
    costEur: roundMoney(a.costEur + b.costEur),
  }
}

/** Six decimals: one token of the cheapest model is far below a cent. */
export function roundMoney(value: number): number {
  return Math.round(value * 1e6) / 1e6
}

const TIMEOUT_MS = 30_000

type Fetch = typeof fetch

function int(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
}

/** DeepSeek reports `prompt_cache_hit_tokens`; OpenAI-style APIs report `prompt_tokens_details.cached_tokens`. */
export function readUsage(raw: unknown): TokenUsage {
  const usage = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>
  const details = (usage.prompt_tokens_details && typeof usage.prompt_tokens_details === "object" ? usage.prompt_tokens_details : {}) as Record<string, unknown>
  const promptTokens = int(usage.prompt_tokens)
  const cacheHitTokens = Math.min(promptTokens, int(usage.prompt_cache_hit_tokens) || int(details.cached_tokens))
  return { promptTokens, completionTokens: int(usage.completion_tokens), cacheHitTokens }
}

function readToolCalls(raw: unknown): LlmToolCall[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((call, index): LlmToolCall[] => {
    const fn = call && typeof call === "object" ? (call as { function?: { name?: unknown; arguments?: unknown } }).function : undefined
    if (!fn || typeof fn.name !== "string") return []
    const id = typeof (call as { id?: unknown }).id === "string" ? (call as { id: string }).id : `call_${index}`
    return [{ id, type: "function", function: { name: fn.name, arguments: typeof fn.arguments === "string" ? fn.arguments : "{}" } }]
  })
}

export type ToolCallingTarget = { providerId: ToolCallingProviderId; baseUrl: string; apiKey: string; model: string }

export function createHttpProvider(config: ToolCallingTarget, fetchImpl: Fetch = fetch): LlmProvider {
  const isDeepSeek = config.providerId === "deepseek"
  return {
    providerId: config.providerId,
    label: `${config.providerId}:${config.model}`,
    model: config.model,
    async complete(request: LlmRequest): Promise<LlmCompletion> {
      const body: Record<string, unknown> = {
        model: config.model,
        messages: request.messages,
        max_tokens: request.maxTokens ?? 700,
        temperature: 0.2,
        stream: false,
      }
      if (request.tools && request.tools.length > 0) body.tools = request.tools
      // Non-thinking mode: cheaper, faster, and no reasoning_content to pass back with tools.
      if (isDeepSeek) body.thinking = { type: "disabled" }
      let response: Response
      try {
        response = await fetchImpl(`${config.baseUrl}/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(TIMEOUT_MS),
          cache: "no-store",
        })
      } catch {
        throw new Error("AGENT_LLM_UNREACHABLE")
      }
      if (!response.ok) throw new Error(`AGENT_LLM_FAILED_${response.status}`)
      const data = (await response.json().catch(() => null)) as { choices?: Array<{ message?: { content?: unknown; tool_calls?: unknown } }>; usage?: unknown; model?: unknown } | null
      const message = data?.choices?.[0]?.message
      if (!message) throw new Error("AGENT_LLM_INVALID_ANSWER")
      return {
        content: typeof message.content === "string" ? message.content : null,
        toolCalls: readToolCalls(message.tool_calls),
        usage: readUsage(data?.usage),
        model: config.model,
      }
    },
  }
}

/** Rough token estimate for the mock (about 4 characters per token). */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4)
}

function lastOf<T extends LlmMessage["role"]>(messages: LlmMessage[], role: T) {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === role) return messages[index] as Extract<LlmMessage, { role: T }>
  }
  return null
}

const WANTS_HUMAN = /\b(human|person|mensch|mitarbeiter|support)\b|човек|служител|оператор|консултант/i
const WANTS_DEADLINES = /\b(deadline|frist|fristen)\b|срок/i
const WANTS_PROFILE = /\b(verbrauch|profil|consumption)\b|потребление|профил/i
const WANTS_TARIFFS = /\b(tarif|tarife|tariff|tariffs|anbieter)\b|тариф|доставчик/i
const WANTS_SWITCH = /\b(wechsel|wechseln|wechsle|switch)\b|смени|смяна|премини/i

/**
 * Deterministic provider for tests, local development and the synthetic harness without a key.
 * It plans like a small model would: one tool per user turn by keyword, then a short answer
 * built from the tool result. Usage is estimated from the characters it sees.
 */
export function createMockProvider(): LlmProvider {
  return {
    providerId: "mock",
    label: "mock",
    model: "mock",
    async complete(request: LlmRequest): Promise<LlmCompletion> {
      const seen = JSON.stringify(request.messages) + JSON.stringify(request.tools ?? [])
      const tools = new Set((request.tools ?? []).map((tool) => tool.function.name))
      const last = request.messages[request.messages.length - 1]
      const user = lastOf(request.messages, "user")
      const earlierUsers = request.messages.filter((message) => message.role === "user").length - 1
      let content: string | null = null
      let toolCalls: LlmToolCall[] = []
      const call = (name: string, args: Record<string, unknown> = {}) => {
        toolCalls = [{ id: `mock_${name}_${request.messages.length}`, type: "function", function: { name, arguments: JSON.stringify(args) } }]
      }
      if (last?.role === "tool") {
        // After a tool result: chain list -> switch proposal when the user asked to switch.
        const lastAssistant = lastOf(request.messages, "assistant")
        const prior = lastAssistant?.tool_calls?.[0]?.function.name
        if (prior === "list_sandbox_tariffs" && user && WANTS_SWITCH.test(user.content) && tools.has("propose_provider_switch")) {
          const parsed = JSON.parse(last.content) as { tariffs?: Array<{ id?: string }> }
          call("propose_provider_switch", { tariff_id: parsed.tariffs?.[0]?.id ?? "unknown" })
        } else {
          content = `[mock] ${prior ?? "tool"} result: ${last.content}`
        }
      } else if (user && WANTS_HUMAN.test(user.content) && tools.has("request_human_handoff")) {
        call("request_human_handoff", { reason: "user_request" })
      } else if (user && WANTS_DEADLINES.test(user.content) && tools.has("count_open_deadlines")) {
        call("count_open_deadlines")
      } else if (user && (WANTS_TARIFFS.test(user.content) || WANTS_SWITCH.test(user.content)) && tools.has("list_sandbox_tariffs")) {
        call("list_sandbox_tariffs")
      } else if (user && WANTS_PROFILE.test(user.content) && tools.has("get_my_energy_profile")) {
        call("get_my_energy_profile")
      } else {
        content = `[mock] Reply to message ${earlierUsers + 1} (${earlierUsers} earlier in memory).`
      }
      const out = content ?? JSON.stringify(toolCalls)
      return {
        content,
        toolCalls,
        usage: { promptTokens: estimateTokens(seen), completionTokens: estimateTokens(out), cacheHitTokens: 0 },
        model: "mock",
      }
    },
  }
}

