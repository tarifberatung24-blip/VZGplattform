import { isBuildMode } from "@/lib/build-mode"

/**
 * HORIZON Agent Runs Engine — the OpenAI-compatible model call for chat answers.
 *
 * A chain of OpenAI-compatible `/chat/completions` providers, fetch only (no
 * vendor SDK). Providers without a key are skipped; the first one that answers
 * wins. A provider that is out of quota, unauthorised, missing, slow or failing
 * (401/402/403/404/408/429/5xx, a timeout or a network error) hands over to the
 * next one, so a free tier running dry does not stop the chat.
 *
 * Default order (override with `HORIZON_AI_PROVIDER_ORDER`, a comma list of ids):
 *   groq, gemini, nvidia, openrouter, gateway, mistral, cerebras, deepseek, generic
 *
 * | id         | key                | model env (default)                                       |
 * | groq       | GROQ_API_KEY       | GROQ_MODEL (openai/gpt-oss-120b)                          |
 * | gemini     | GEMINI_API_KEY     | GEMINI_MODEL (gemini-3.5-flash-lite)                      |
 * | nvidia     | NVIDIA_API_KEY     | NVIDIA_MODEL (mistralai/mistral-large-4-1t-a52b)|
 * | openrouter | OPENROUTER_API_KEY | OPENROUTER_MODEL (nvidia/nemotron-3-ultra-550b-a55b:free) |
 * | gateway    | AI_GATEWAY_API_KEY | AI_GATEWAY_MODEL (openai/gpt-4o-mini)                     |
 * | mistral    | MISTRAL_API_KEY    | MISTRAL_MODEL (mistral-small-latest)                      |
 * | cerebras   | CEREBRAS_API_KEY   | CEREBRAS_MODEL (gpt-oss-120b)                             |
 * | deepseek   | DEEPSEEK_API_KEY   | DEEPSEEK_MODEL (deepseek-chat)                            |
 * | generic    | AI_API_KEY + AI_BASE_URL + AI_MODEL, or OPENAI_API_KEY + HORIZON_OPENAI_BASE_URL (+ OPENAI_MODEL) |
 *
 * Case context and the user's message go to these providers, so every host is
 * checked like the other data-protection gates: a non-empty
 * `HORIZON_CHAT_AI_ALLOWED_HOSTS` (comma-separated hostnames) is always enforced;
 * an empty list is accepted only in build/test mode (no real user data, see
 * lib/build-mode.ts). HTTPS only; HTTP only for loopback. Redirects are refused.
 * Keys and response bodies are never logged or returned; only provider ids and
 * HTTP status codes are.
 */

export type ChatModelConfig = { id: string; baseUrl: string; apiKey: string; model: string }

export type ChatModelMessage = { role: "user" | "assistant"; content: string }

export type ChatModelAnswer = { text: string; provider: string; model: string }

type Env = Readonly<Record<string, string | undefined>>

type CatalogEntry = { id: string; keyEnv: string; baseUrl: string; baseEnv?: string; modelEnv: string; model: string }

export const CHAT_PROVIDER_CATALOG: readonly CatalogEntry[] = [
  { id: "groq", keyEnv: "GROQ_API_KEY", baseUrl: "https://api.groq.com/openai/v1", baseEnv: "HORIZON_GROQ_BASE_URL", modelEnv: "GROQ_MODEL", model: "openai/gpt-oss-120b" },
  { id: "gemini", keyEnv: "GEMINI_API_KEY", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", modelEnv: "GEMINI_MODEL", model: "gemini-3.5-flash-lite" },
  { id: "nvidia", keyEnv: "NVIDIA_API_KEY", baseUrl: "https://integrate.api.nvidia.com/v1", modelEnv: "NVIDIA_MODEL", model: "mistralai/mistral-large-4-1t-a52b" },
  { id: "openrouter", keyEnv: "OPENROUTER_API_KEY", baseUrl: "https://openrouter.ai/api/v1", baseEnv: "OPENROUTER_BASE_URL", modelEnv: "OPENROUTER_MODEL", model: "nvidia/nemotron-3-ultra-550b-a55b:free" },
  { id: "gateway", keyEnv: "AI_GATEWAY_API_KEY", baseUrl: "https://ai-gateway.vercel.sh/v1", baseEnv: "AI_GATEWAY_BASE_URL", modelEnv: "AI_GATEWAY_MODEL", model: "openai/gpt-4o-mini" },
  { id: "mistral", keyEnv: "MISTRAL_API_KEY", baseUrl: "https://api.mistral.ai/v1", modelEnv: "MISTRAL_MODEL", model: "mistral-small-latest" },
  { id: "cerebras", keyEnv: "CEREBRAS_API_KEY", baseUrl: "https://api.cerebras.ai/v1", modelEnv: "CEREBRAS_MODEL", model: "gpt-oss-120b" },
  { id: "deepseek", keyEnv: "DEEPSEEK_API_KEY", baseUrl: "https://api.deepseek.com/v1", modelEnv: "DEEPSEEK_MODEL", model: "deepseek-chat" },
]

export const CHAT_PROVIDER_IDS: readonly string[] = [...CHAT_PROVIDER_CATALOG.map((entry) => entry.id), "generic"]

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]", "::1"])
export const CHAT_MODEL_PROVIDER_TIMEOUT_MS = 20_000
/** The whole chain stops here, so one answer never holds a request longer than this. */
export const CHAT_MODEL_TOTAL_BUDGET_MS = 50_000
export const CHAT_MODEL_MAX_TOKENS = 1500

/** Statuses after which the next provider is tried. Anything else (e.g. 400) is our request's fault and ends the chain. */
export function shouldFallThrough(status: number): boolean {
  return [401, 402, 403, 404, 408, 429].includes(status) || status >= 500
}

function clean(value: string | undefined): string {
  return (value ?? "").trim()
}

function hostAllowed(baseUrl: string, env: Env): boolean {
  let hostname: string
  let protocol: string
  try {
    const parsed = new URL(baseUrl)
    hostname = parsed.hostname.toLowerCase()
    protocol = parsed.protocol
  } catch {
    return false
  }
  const allowed = clean(env.HORIZON_CHAT_AI_ALLOWED_HOSTS)
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean)
  const listed = allowed.includes(hostname) || (allowed.length === 0 && isBuildMode(env))
  if (!listed) return false
  return protocol === "https:" || (protocol === "http:" && LOOPBACK.has(hostname))
}

function genericProvider(env: Env): ChatModelConfig | null {
  const baseUrl = clean(env.AI_BASE_URL).replace(/\/+$/, "")
  const apiKey = clean(env.AI_API_KEY)
  const model = clean(env.AI_MODEL)
  if (baseUrl && apiKey && model) return { id: "generic", baseUrl, apiKey, model }
  const compatBase = clean(env.HORIZON_OPENAI_BASE_URL).replace(/\/+$/, "") || clean(env.OPENAI_BASE_URL).replace(/\/+$/, "")
  const compatKey = clean(env.OPENAI_API_KEY)
  if (compatBase && compatKey) return { id: "generic", baseUrl: compatBase, apiKey: compatKey, model: clean(env.OPENAI_MODEL) || "gpt-4.1-mini" }
  return null
}

/** The ids to try, in order: `HORIZON_AI_PROVIDER_ORDER` when it names a known provider, else the default order. */
export function chatProviderOrder(env: Env = process.env): string[] {
  const requested = clean(env.HORIZON_AI_PROVIDER_ORDER)
    .split(",")
    .map((id) => id.trim().toLowerCase())
    .filter((id, index, all) => CHAT_PROVIDER_IDS.includes(id) && all.indexOf(id) === index)
  return requested.length > 0 ? requested : [...CHAT_PROVIDER_IDS]
}

/** The configured providers with an allowed host, in the order they are tried. */
export function resolveChatProviders(env: Env = process.env): ChatModelConfig[] {
  const providers: ChatModelConfig[] = []
  for (const id of chatProviderOrder(env)) {
    let config: ChatModelConfig | null = null
    if (id === "generic") {
      config = genericProvider(env)
    } else {
      const entry = CHAT_PROVIDER_CATALOG.find((item) => item.id === id)
      const apiKey = entry ? clean(env[entry.keyEnv]) : ""
      if (entry && apiKey) {
        config = {
          id,
          apiKey,
          baseUrl: (entry.baseEnv ? clean(env[entry.baseEnv]) : "").replace(/\/+$/, "") || entry.baseUrl,
          model: clean(env[entry.modelEnv]) || entry.model,
        }
      }
    }
    if (config && hostAllowed(config.baseUrl, env)) providers.push(config)
  }
  return providers
}

async function requestOne(
  config: ChatModelConfig,
  input: { system: string; messages: ChatModelMessage[] },
  signal: AbortSignal,
  fetchImpl: typeof fetch,
): Promise<{ ok: true; text: string } | { ok: false; status: number | "timeout" | "network" | "empty" }> {
  let response: Response
  try {
    response = await fetchImpl(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${config.apiKey}` },
      body: JSON.stringify({
        model: config.model,
        messages: [{ role: "system", content: input.system }, ...input.messages],
        temperature: 0.2,
        max_tokens: CHAT_MODEL_MAX_TOKENS,
      }),
      redirect: "error",
      signal,
    })
  } catch (error) {
    return { ok: false, status: error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError") ? "timeout" : "network" }
  }
  if (!response.ok) return { ok: false, status: response.status }
  try {
    const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string | null } }> }
    // Reasoning models return their reasoning separately (or inline in think tags): only the answer is used.
    const text = payload.choices?.[0]?.message?.content?.replace(/<think>[\s\S]*?<\/think>/gi, "").trim()
    return text ? { ok: true, text: text.slice(0, 4000) } : { ok: false, status: "empty" }
  } catch {
    return { ok: false, status: "empty" }
  }
}

export class ChatModelError extends Error {
  constructor(
    readonly code: "CHAT_MODEL_NOT_CONFIGURED" | "CHAT_MODEL_FAILED",
    /** `provider:status` for every attempt, safe to log. */
    readonly attempts: string[],
  ) {
    super(code)
  }
}

/**
 * One answer from the first provider that gives one. Throws `ChatModelError`;
 * its `attempts` name each provider tried and the status it ended with.
 */
export async function chatCompletionChain(
  providers: readonly ChatModelConfig[],
  input: { system: string; messages: ChatModelMessage[]; signal?: AbortSignal },
  fetchImpl: typeof fetch = fetch,
): Promise<ChatModelAnswer> {
  if (providers.length === 0) throw new ChatModelError("CHAT_MODEL_NOT_CONFIGURED", [])
  const startedAt = Date.now()
  const attempts: string[] = []
  for (const provider of providers) {
    const remaining = CHAT_MODEL_TOTAL_BUDGET_MS - (Date.now() - startedAt)
    if (remaining <= 1_000 || input.signal?.aborted) {
      attempts.push(`${provider.id}:skipped`)
      break
    }
    const timeout = AbortSignal.timeout(Math.min(CHAT_MODEL_PROVIDER_TIMEOUT_MS, remaining))
    const result = await requestOne(provider, input, input.signal ? AbortSignal.any([input.signal, timeout]) : timeout, fetchImpl)
    if (result.ok) return { text: result.text, provider: provider.id, model: provider.model }
    attempts.push(`${provider.id}:${result.status}`)
    const retryable = typeof result.status === "number" ? shouldFallThrough(result.status) : true
    if (!retryable) break
  }
  throw new ChatModelError("CHAT_MODEL_FAILED", attempts)
}
