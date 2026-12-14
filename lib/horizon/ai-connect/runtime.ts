import "server-only"

import { createClient } from "@supabase/supabase-js"
import { openAiCredential } from "@/lib/horizon/ai-connect/credentials"
import { listCustomProviders, listRemovedProviderIds } from "@/lib/horizon/ai-connect/provider-store"
import type { AiConnectProviderId } from "@/lib/horizon/ai-connect/providers"
import {
  consumeSseBuffer,
  flushSseBuffer,
  requestWithFallback,
  type ChatTarget,
  type StreamProtocol,
} from "@/lib/horizon/ai-connect/provider-resilience"
import { DEFAULT_TOOL_CALLING_PROVIDER, isToolCallingProviderId } from "@/lib/horizon/ai-connect/pricing"
import type { ToolCallingTarget } from "@/lib/horizon/ai-connect/tool-calling"
import { assertProviderMayReceiveData, providerMayReceiveData } from "@/lib/horizon/ai-connect/data-guard"

export type RuntimeProvider = {
  id: AiConnectProviderId | "groq"
  baseUrl: string
  apiKey: string
  model: string
  protocol: "openai" | "anthropic" | "ollama"
}

const defaults: Record<AiConnectProviderId | "groq", { baseUrl: string; model: string; protocol: RuntimeProvider["protocol"]; envKey: string; baseEnv: string }> = {
  ollama: { baseUrl: "http://127.0.0.1:11434", model: "llama3.1", protocol: "ollama", envKey: "HORIZON_OLLAMA_API_KEY", baseEnv: "HORIZON_OLLAMA_BASE_URL" },
  openai: { baseUrl: "https://api.openai.com/v1", model: "gpt-4.1-mini", protocol: "openai", envKey: "OPENAI_API_KEY", baseEnv: "HORIZON_OPENAI_BASE_URL" },
  anthropic: { baseUrl: "https://api.anthropic.com/v1", model: "claude-3-5-haiku-latest", protocol: "anthropic", envKey: "ANTHROPIC_API_KEY", baseEnv: "HORIZON_ANTHROPIC_BASE_URL" },
  openrouter: { baseUrl: "https://openrouter.ai/api/v1", model: "openai/gpt-oss-20b", protocol: "openai", envKey: "OPENROUTER_API_KEY", baseEnv: "OPENROUTER_BASE_URL" },
  hermes: { baseUrl: "", model: "hermes-4-14b", protocol: "openai", envKey: "HORIZON_HERMES_API_KEY", baseEnv: "HORIZON_HERMES_BASE_URL" },
  "lm-studio": { baseUrl: "", model: "local-model", protocol: "openai", envKey: "HORIZON_LM_STUDIO_API_KEY", baseEnv: "HORIZON_LM_STUDIO_BASE_URL" },
  vllm: { baseUrl: "", model: "openai/gpt-oss-20b", protocol: "openai", envKey: "HORIZON_VLLM_API_KEY", baseEnv: "HORIZON_VLLM_BASE_URL" },
  // Unchanged from main: the live case assistant keeps its previous Groq model.
  groq: { baseUrl: "https://api.groq.com/openai/v1", model: "openai/gpt-oss-20b", protocol: "openai", envKey: "GROQ_API_KEY", baseEnv: "HORIZON_GROQ_BASE_URL" },
  // gpt-oss-120b is in Cerebras' current catalogue (api.cerebras.ai/public/v1/models, 2026-12-14).
  cerebras: { baseUrl: "https://api.cerebras.ai/v1", model: "gpt-oss-120b", protocol: "openai", envKey: "CEREBRAS_API_KEY", baseEnv: "HORIZON_CEREBRAS_BASE_URL" },
  // `deepseek-chat` / `deepseek-reasoner` were retired on 2026-07-24; `deepseek-flash` is current
  // (api-docs.deepseek.com/quick_start/pricing, 2026-12-14).
  deepseek: { baseUrl: "https://api.deepseek.com/v1", model: "deepseek-flash", protocol: "openai", envKey: "DEEPSEEK_API_KEY", baseEnv: "HORIZON_DEEPSEEK_BASE_URL" },
  xai: { baseUrl: "https://api.x.ai/v1", model: "grok-4.7", protocol: "openai", envKey: "XAI_API_KEY", baseEnv: "HORIZON_XAI_BASE_URL" },
}

let adminOwnerCache: { id: string; expiresAt: number } | null = null

async function savedAdminCredential(providerId: AiConnectProviderId): Promise<{ apiKey: string; modelHint: string | null; enabled: boolean } | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
  const adminEmails = (process.env.EDITOR_ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean)
  if (!url || !serviceKey || !adminEmails.length) return null

  const db = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })
  let ownerId = adminOwnerCache && adminOwnerCache.expiresAt > Date.now() ? adminOwnerCache.id : null
  if (!ownerId) {
    const { data, error } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 })
    if (error) throw new Error("AI_PROVIDER_CREDENTIAL_LOOKUP_FAILED")
    const admin = data.users.find((user) => user.email && adminEmails.includes(user.email.toLowerCase()))
    if (!admin) return null
    ownerId = admin.id
    adminOwnerCache = { id: ownerId, expiresAt: Date.now() + 60_000 }
  }

  const { data, error } = await db.from("horizon_ai_provider_credentials")
    .select("encrypted_api_key, model_hint, enabled")
    .eq("owner_id", ownerId)
    .eq("provider_id", providerId)
    .maybeSingle()
  if (error) throw new Error("AI_PROVIDER_CREDENTIAL_LOOKUP_FAILED")
  if (!data?.encrypted_api_key || !data.enabled) return null
  return { apiKey: openAiCredential(data.encrypted_api_key), modelHint: data.model_hint, enabled: data.enabled }
}

function normalizeBaseUrl(value: string) {
  const url = new URL(value)
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.hash) {
    throw new Error("AI_PROVIDER_URL_INVALID")
  }
  return value.replace(/\/+$/, "")
}

export async function resolveAgentRunProvider(requestedRaw?: string): Promise<RuntimeProvider> {
  const requested = (requestedRaw ?? process.env.HORIZON_AI_ROUTING_PROVIDER ?? "deepseek").trim() as AiConnectProviderId | "groq"

  // A provider the owner removed from the console is refused before anything else, so
  // an env var pointing at a removed provider fails loudly instead of quietly calling
  // an endpoint the owner switched off.
  if ((await listRemovedProviderIds()).includes(requested)) throw new Error("AI_PROVIDER_REMOVED")

  // A provider the owner added from the console is not in the compiled `defaults`,
  // so it is resolved from the registry. Its definition (protocol, base URL, model)
  // is data; its key still comes from the encrypted vault, exactly like a built-in.
  if (!(requested in defaults)) {
    const custom = (await listCustomProviders()).find((provider) => provider.id === requested && provider.enabled)
    if (!custom) throw new Error("AI_PROVIDER_NOT_CONFIGURED")
    // `requested` is not "groq" here (groq is a built-in in `defaults`), so it is a
    // provider id for the credential lookup.
    const saved = await savedAdminCredential(requested as AiConnectProviderId)
    const apiKey = saved?.apiKey || ""
    const baseUrl = normalizeBaseUrl(custom.baseUrl)
    const model = saved?.modelHint || custom.modelHint || "gpt-4.1-mini"
    if (!apiKey && custom.protocol !== "ollama") throw new Error("AI_PROVIDER_NOT_CONFIGURED")
    return { id: requested as AiConnectProviderId, baseUrl, apiKey, model, protocol: custom.protocol }
  }

  const spec = defaults[requested]
  const saved = await savedAdminCredential(requested)
  const apiKey = saved?.apiKey || process.env[spec.envKey] || ""
  const rawBaseUrl = process.env[spec.baseEnv] || spec.baseUrl
  if (!rawBaseUrl) throw new Error("AI_PROVIDER_NOT_CONFIGURED")
  const baseUrl = normalizeBaseUrl(rawBaseUrl)
  const model = saved?.modelHint || process.env[`HORIZON_${requested.toUpperCase().replace("-", "_")}_MODEL`] || (requested === "openai" ? process.env.OPENAI_MODEL : requested === "anthropic" ? process.env.ANTHROPIC_MODEL : requested === "openrouter" ? process.env.OPENROUTER_MODEL : undefined) || spec.model
  if (!baseUrl || (!apiKey && requested !== "ollama" && requested !== "lm-studio" && requested !== "vllm" && requested !== "hermes")) {
    throw new Error("AI_PROVIDER_NOT_CONFIGURED")
  }
  return { id: requested, baseUrl, apiKey, model, protocol: spec.protocol }
}

const KNOWN_PROVIDER_IDS = new Set(["groq", "cerebras", "deepseek", "xai", "ollama", "openai", "anthropic", "openrouter", "hermes", "lm-studio", "vllm"])

/** Opt-in only. Empty, the same provider, or a value that is not a provider id means no fallback. */
function configuredFallbackId(primaryId: string): string | null {
  const raw = process.env.HORIZON_AI_FALLBACK_PROVIDER?.trim() ?? ""
  if (!raw || raw === primaryId) return null
  if (KNOWN_PROVIDER_IDS.has(raw) || /^[a-z0-9][a-z0-9-]{1,31}$/.test(raw)) return raw
  return null
}

/** Resolves the selected Agent Runs provider and its explicitly configured fallback. */
export async function resolveAgentRunProviderChain(): Promise<RuntimeProvider[]> {
  const primary = await resolveAgentRunProvider()
  const fallbackId = configuredFallbackId(primary.id)
  if (!fallbackId) return [primary]
  try {
    const fallback = await resolveAgentRunProvider(fallbackId)
    return [primary, fallback]
  } catch {
    return [primary]
  }
}

function chatTarget(
  provider: RuntimeProvider,
  input: { system: string; messages: Array<{ role: "user" | "assistant"; content: string }> },
): ChatTarget {
  const endpoint = provider.protocol === "ollama"
    ? `${provider.baseUrl}/api/chat`
    : provider.protocol === "anthropic"
      ? `${provider.baseUrl}/messages`
      : `${provider.baseUrl}/chat/completions`
  const headers: Record<string, string> = { "content-type": "application/json", accept: "text/event-stream" }
  if (provider.apiKey) headers.authorization = `Bearer ${provider.apiKey}`
  if (provider.protocol === "anthropic") {
    delete headers.authorization
    headers["x-api-key"] = provider.apiKey
    headers["anthropic-version"] = "2023-06-01"
  }
  const body = provider.protocol === "anthropic"
    ? { model: provider.model, max_tokens: 700, system: input.system, messages: input.messages, stream: true, temperature: 0.2 }
    : provider.protocol === "ollama"
      ? { model: provider.model, messages: [{ role: "system", content: input.system }, ...input.messages], stream: true, options: { temperature: 0.2, num_predict: 700 } }
      : { model: provider.model, messages: [{ role: "system", content: input.system }, ...input.messages], stream: true, max_tokens: 700, temperature: 0.2 }
  return {
    id: provider.id,
    warmup: provider.id === "hermes",
    endpoint,
    headers,
    body: JSON.stringify(body),
    method: "POST",
  }
}

function decodeProviderStream(protocol: StreamProtocol, response: Response): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = response.body!.getReader()
      const decoder = new TextDecoder()
      const encoder = new TextEncoder()
      let pending = ""
      const emit = (token: string) => controller.enqueue(encoder.encode(token))
      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          pending = consumeSseBuffer(protocol, pending, decoder.decode(value, { stream: true }), emit)
        }
        pending = consumeSseBuffer(protocol, pending, decoder.decode(), emit)
        flushSseBuffer(protocol, pending, emit)
        controller.close()
      } catch (error) {
        controller.error(error)
      } finally {
        reader.releaseLock()
      }
    },
    cancel() { /* stream cancellation is propagated by the request AbortSignal */ },
  })
}

export async function streamHorizonAssistant(input: {
  system: string
  messages: Array<{ role: "user" | "assistant"; content: string }>
  signal: AbortSignal
}): Promise<{ stream: ReadableStream<Uint8Array>; provider: string; model: string; notice: string | null }> {
  // The live case assistant keeps main's default (groq); only HORIZON_AI_ROUTING_PROVIDER changes it.
  const primary = await resolveAgentRunProvider(process.env.HORIZON_AI_ROUTING_PROVIDER?.trim() || "groq")
  // Case text is real data: never to a synthetic-only provider (DeepSeek, xAI, Cerebras).
  assertProviderMayReceiveData(primary.id)
  const resolved = new Map<string, RuntimeProvider>([[primary.id, primary]])
  const opened = await requestWithFallback({
    primary: chatTarget(primary, input),
    resolveFallback: async () => {
      const fallbackId = configuredFallbackId(primary.id)
      if (!fallbackId) return null
      try {
        const fallback = await resolveAgentRunProvider(fallbackId)
        if (!providerMayReceiveData(fallback.id)) return null
        resolved.set(fallback.id, fallback)
        return chatTarget(fallback, input)
      } catch {
        return null
      }
    },
    signal: input.signal,
    onAdminNotice: (notice) => {
      console.error(JSON.stringify({ source: "horizon-ai", code: notice.code, provider: notice.providerId, fallback: notice.fallbackId }))
    },
  })
  const winner = resolved.get(opened.providerId)
  if (!winner || !opened.response.body) throw new Error("AI_PROVIDER_REQUEST_FAILED")
  return {
    stream: decodeProviderStream(winner.protocol, opened.response),
    provider: winner.id,
    model: winner.model,
    notice: opened.notice,
  }
}

export type ToolCallingSelection =
  | { kind: "mock" }
  | { kind: "http"; target: ToolCallingTarget; keySource: "agent_env" | "registry" }

/**
 * Provider router for the Agent Core tool-calling loop: DeepSeek (default), xAI Grok, Cerebras.
 * Built on `resolveAgentRunProvider`, so it shares the registry, the removed-provider check and
 * the encrypted credential vault with Agent Runs.
 *
 * - Provider: `AGENT_LLM_PROVIDER` (`deepseek` | `xai` | `cerebras` | `mock`); else
 *   `HORIZON_AI_ROUTING_PROVIDER` when it names one of the three; else `deepseek`.
 * - Key: `AGENT_LLM_API_KEY`, else the registry (vault, then `DEEPSEEK_API_KEY` /
 *   `XAI_API_KEY` / `CEREBRAS_API_KEY`). The key is never logged or returned to a client.
 * - Base URL / model: `AGENT_LLM_BASE_URL` / `AGENT_LLM_MODEL`, else the registry values.
 */
export async function resolveToolCallingProvider(env: Readonly<Record<string, string | undefined>> = process.env): Promise<ToolCallingSelection> {
  const routing = env.HORIZON_AI_ROUTING_PROVIDER?.trim()
  const requested = (env.AGENT_LLM_PROVIDER?.trim() || (isToolCallingProviderId(routing) ? routing : DEFAULT_TOOL_CALLING_PROVIDER))
  if (requested === "mock") return { kind: "mock" }
  if (!isToolCallingProviderId(requested)) throw new Error("AI_PROVIDER_NOT_CONFIGURED")
  const agentKey = (env.AGENT_LLM_API_KEY ?? "").trim()
  let resolved: RuntimeProvider | null = null
  try {
    resolved = await resolveAgentRunProvider(requested)
  } catch (error) {
    // Only a missing key may be covered by AGENT_LLM_API_KEY; a removed provider stays refused.
    if (!agentKey || !(error instanceof Error) || error.message !== "AI_PROVIDER_NOT_CONFIGURED") throw error
  }
  const spec = defaults[requested]
  const apiKey = agentKey || resolved?.apiKey || ""
  if (!apiKey) throw new Error("AI_PROVIDER_NOT_CONFIGURED")
  const baseUrl = normalizeBaseUrl((env.AGENT_LLM_BASE_URL?.trim() || resolved?.baseUrl || spec.baseUrl))
  if (!baseUrl.startsWith("https://") && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(baseUrl)) throw new Error("AI_PROVIDER_URL_INVALID")
  const model = (env.AGENT_LLM_MODEL?.trim() || resolved?.model || spec.model)
  return { kind: "http", target: { providerId: requested, baseUrl, apiKey, model }, keySource: agentKey ? "agent_env" : "registry" }
}
