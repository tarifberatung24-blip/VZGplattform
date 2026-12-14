import "server-only"

import { adminTestCode, ProviderCallError, requestProvider } from "./provider-resilience"
import { listRemovedProviderIds } from "./provider-store"
import type { CustomAiProvider } from "./provider-types"

export type AiConnectProviderId =
  | "ollama"
  | "openai"
  | "anthropic"
  | "openrouter"
  | "hermes"
  | "lm-studio"
  | "vllm"
  | "groq"
  | "cerebras"
  | "deepseek"
  | "xai"

type ProviderConfig = {
  id: AiConnectProviderId
  label: string
  kind: "ollama" | "openai-compatible" | "anthropic"
  baseUrl: string
  apiKey: string
  configured: boolean
  local: boolean
  modelHint: string
}

export type ProviderStatus = {
  id: AiConnectProviderId
  label: string
  configured: boolean
  local: boolean
  protocol: string
  baseUrlConfigured: boolean
  credentialConfigured: boolean
  modelHint: string | null
}

const DEFAULT_OLLAMA_URL = "http://127.0.0.1:11434"
const DEFAULT_OPENAI_URL = "https://api.openai.com/v1"
const DEFAULT_ANTHROPIC_URL = "https://api.anthropic.com/v1"
const DEFAULT_OPENROUTER_URL = "https://openrouter.ai/api/v1"
const DEFAULT_GROQ_URL = "https://api.groq.com/openai/v1"
const DEFAULT_CEREBRAS_URL = "https://api.cerebras.ai/v1"
const DEFAULT_DEEPSEEK_URL = "https://api.deepseek.com/v1"
const DEFAULT_XAI_URL = "https://api.x.ai/v1"

function env(name: string, fallback = ""): string {
  return (process.env[name] || fallback).trim()
}

function normalizeBaseUrl(value: string): string {
  return value.replace(/\/+$/, "")
}

function config(): ProviderConfig[] {
  const ollamaUrl = normalizeBaseUrl(env("HORIZON_OLLAMA_BASE_URL", DEFAULT_OLLAMA_URL))
  const openaiUrl = normalizeBaseUrl(env("HORIZON_OPENAI_BASE_URL", DEFAULT_OPENAI_URL))
  const anthropicUrl = normalizeBaseUrl(env("HORIZON_ANTHROPIC_BASE_URL", DEFAULT_ANTHROPIC_URL))
  const openrouterUrl = normalizeBaseUrl(env("OPENROUTER_BASE_URL", DEFAULT_OPENROUTER_URL))
  const hermesUrl = normalizeBaseUrl(env("HORIZON_HERMES_BASE_URL"))
  const lmStudioUrl = normalizeBaseUrl(env("HORIZON_LM_STUDIO_BASE_URL"))
  const vllmUrl = normalizeBaseUrl(env("HORIZON_VLLM_BASE_URL"))
  const groqUrl = normalizeBaseUrl(env("HORIZON_GROQ_BASE_URL", DEFAULT_GROQ_URL))
  const cerebrasUrl = normalizeBaseUrl(env("HORIZON_CEREBRAS_BASE_URL", DEFAULT_CEREBRAS_URL))
  const deepseekUrl = normalizeBaseUrl(env("HORIZON_DEEPSEEK_BASE_URL", DEFAULT_DEEPSEEK_URL))
  const xaiUrl = normalizeBaseUrl(env("HORIZON_XAI_BASE_URL", DEFAULT_XAI_URL))

  return [
    { id: "ollama", label: "Ollama", kind: "ollama", baseUrl: ollamaUrl, apiKey: env("HORIZON_OLLAMA_API_KEY"), configured: Boolean(ollamaUrl), local: true, modelHint: env("HORIZON_OLLAMA_MODEL") },
    { id: "openai", label: "OpenAI", kind: "openai-compatible", baseUrl: openaiUrl, apiKey: env("OPENAI_API_KEY"), configured: Boolean(env("OPENAI_API_KEY")), local: false, modelHint: env("OPENAI_MODEL") },
    { id: "anthropic", label: "Anthropic Claude", kind: "anthropic", baseUrl: anthropicUrl, apiKey: env("ANTHROPIC_API_KEY"), configured: Boolean(env("ANTHROPIC_API_KEY")), local: false, modelHint: env("ANTHROPIC_MODEL") },
    { id: "openrouter", label: "OpenRouter", kind: "openai-compatible", baseUrl: openrouterUrl, apiKey: env("OPENROUTER_API_KEY"), configured: Boolean(env("OPENROUTER_API_KEY")), local: false, modelHint: env("OPENROUTER_MODEL") },
    { id: "hermes", label: "Hermes Agent", kind: "openai-compatible", baseUrl: hermesUrl, apiKey: env("HORIZON_HERMES_API_KEY"), configured: Boolean(hermesUrl), local: true, modelHint: env("HORIZON_HERMES_MODEL") },
    { id: "lm-studio", label: "LM Studio", kind: "openai-compatible", baseUrl: lmStudioUrl, apiKey: env("HORIZON_LM_STUDIO_API_KEY"), configured: Boolean(lmStudioUrl), local: true, modelHint: env("HORIZON_LM_STUDIO_MODEL") },
    { id: "vllm", label: "vLLM", kind: "openai-compatible", baseUrl: vllmUrl, apiKey: env("HORIZON_VLLM_API_KEY"), configured: Boolean(vllmUrl), local: true, modelHint: env("HORIZON_VLLM_MODEL") },
    { id: "groq", label: "Groq", kind: "openai-compatible", baseUrl: groqUrl, apiKey: env("GROQ_API_KEY"), configured: Boolean(env("GROQ_API_KEY")), local: false, modelHint: env("HORIZON_GROQ_MODEL") },
    { id: "cerebras", label: "Cerebras", kind: "openai-compatible", baseUrl: cerebrasUrl, apiKey: env("CEREBRAS_API_KEY"), configured: Boolean(env("CEREBRAS_API_KEY")), local: false, modelHint: env("HORIZON_CEREBRAS_MODEL") },
    { id: "deepseek", label: "DeepSeek", kind: "openai-compatible", baseUrl: deepseekUrl, apiKey: env("DEEPSEEK_API_KEY"), configured: Boolean(env("DEEPSEEK_API_KEY")), local: false, modelHint: env("HORIZON_DEEPSEEK_MODEL") },
    { id: "xai", label: "xAI Grok", kind: "openai-compatible", baseUrl: xaiUrl, apiKey: env("XAI_API_KEY"), configured: Boolean(env("XAI_API_KEY")), local: false, modelHint: env("HORIZON_XAI_MODEL") },
  ]
}

export async function listProviderStatuses(): Promise<ProviderStatus[]> {
  const removed = new Set(await listRemovedProviderIds())
  return config()
    .filter((provider) => !removed.has(provider.id))
    .map((provider) => ({
      id: provider.id,
      label: provider.label,
      configured: provider.configured,
      local: provider.local,
      protocol: provider.kind === "ollama" ? "Ollama REST" : provider.kind === "anthropic" ? "Anthropic Messages" : "OpenAI-compatible",
      baseUrlConfigured: Boolean(provider.baseUrl),
      credentialConfigured: Boolean(provider.apiKey),
      modelHint: provider.modelHint || null,
    }))
}

function headersFor(provider: ProviderConfig): Record<string, string> {
  if (provider.kind === "anthropic") {
    return {
      "x-api-key": provider.apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    }
  }
  return {
    ...(provider.apiKey ? { authorization: `Bearer ${provider.apiKey}` } : {}),
    "content-type": "application/json",
  }
}

function endpoint(provider: ProviderConfig): string {
  const base = new URL(provider.baseUrl)
  if (!["http:", "https:"].includes(base.protocol) || base.username || base.password) {
    throw new Error("INVALID_PROVIDER_URL")
  }
  if (provider.kind === "ollama") return `${provider.baseUrl}/api/tags`
  if (provider.kind === "anthropic") return `${provider.baseUrl}/models`
  return `${provider.baseUrl}/models`
}

async function testProviderConfig(provider: ProviderConfig): Promise<{ ok: boolean; models: string[]; latencyMs: number }> {
  const started = Date.now()
  const warming = provider.id === "hermes"
  let response: Response
  try {
    response = await requestProvider({
      target: {
        id: provider.id,
        warmup: warming,
        endpoint: endpoint(provider),
        headers: headersFor(provider),
        body: "",
        method: "GET",
      },
      signal: AbortSignal.timeout(warming ? 90_000 : 8_000),
      timeoutMs: 8_000,
    })
  } catch (error) {
    if (error instanceof ProviderCallError) throw new Error(adminTestCode(error.message))
    throw error
  }
  if (!response.ok) throw new Error(`PROVIDER_HTTP_${response.status}`)
  const payload = await response.json() as {
    models?: Array<{ name?: string; id?: string }>
    data?: Array<{ id?: string }>
  }
  const models = provider.kind === "ollama"
    ? (payload.models || []).map((item) => item.name).filter((value): value is string => Boolean(value))
    : (payload.data || []).map((item) => item.id).filter((value): value is string => Boolean(value))
  return { ok: true, models: models.slice(0, 100), latencyMs: Date.now() - started }
}

export async function testProvider(providerId: AiConnectProviderId): Promise<{ ok: boolean; models: string[]; latencyMs: number }> {
  const provider = config().find((item) => item.id === providerId)
  if (!provider || !provider.configured) throw new Error("PROVIDER_NOT_CONFIGURED")
  return testProviderConfig(provider)
}

export async function testProviderWithCredential(
  providerId: AiConnectProviderId,
  apiKey: string,
): Promise<{ ok: boolean; models: string[]; latencyMs: number }> {
  if (!apiKey || apiKey.length > 8192) throw new Error("PROVIDER_CREDENTIAL_INVALID")
  const provider = config().find((item) => item.id === providerId)
  if (!provider || !provider.baseUrl) throw new Error("PROVIDER_NOT_CONFIGURED")
  return testProviderConfig({ ...provider, apiKey, configured: true })
}

export function isAiConnectProviderId(value: unknown): value is AiConnectProviderId {
  return typeof value === "string" && ["ollama", "openai", "anthropic", "openrouter", "hermes", "lm-studio", "vllm", "groq", "cerebras", "deepseek", "xai"].includes(value)
}

/**
 * Builds the same runtime-facing config shape for a provider the owner added, so a
 * custom endpoint is tested by exactly the code that tests a built-in one. The
 * protocol selects the auth header and the discovery path; nothing else differs.
 */
export function customProviderConfig(custom: CustomAiProvider): ProviderConfig {
  return {
    id: custom.id as AiConnectProviderId,
    label: custom.label,
    kind: custom.protocol === "anthropic" ? "anthropic" : custom.protocol === "ollama" ? "ollama" : "openai-compatible",
    baseUrl: custom.baseUrl,
    apiKey: "",
    configured: Boolean(custom.baseUrl),
    local: false,
    modelHint: custom.modelHint ?? "",
  }
}

export async function testCustomProviderWithCredential(
  custom: CustomAiProvider,
  apiKey: string,
): Promise<{ ok: boolean; models: string[]; latencyMs: number }> {
  if (!apiKey || apiKey.length > 8192) throw new Error("PROVIDER_CREDENTIAL_INVALID")
  const provider = customProviderConfig(custom)
  if (!provider.baseUrl) throw new Error("PROVIDER_NOT_CONFIGURED")
  return testProviderConfig({ ...provider, apiKey, configured: true })
}
