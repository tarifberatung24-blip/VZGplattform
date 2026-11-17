/**
 * Cold-start and credential handling for the self-hosted Hermes endpoint.
 *
 * The GPU behind Hermes scales to zero. A cold start answers HTTP 503 with
 * `Retry-After` and becomes ready after a few minutes. A 503 whose body says
 * the model is not provisioned, and a 401, are configuration failures: they
 * are not retried, and the caller may switch to an explicitly configured
 * fallback provider. Warmup never switches provider — the case text stays on
 * the endpoint that is starting.
 *
 * The server retries inside one request only while the wait still fits in
 * `HERMES_WARMUP_BUDGET_MS` (about one `Retry-After: 20` cycle, so a 30s proxy
 * still receives a real warming response). The browser keeps showing the
 * warming state and retries until `CLIENT_WARMUP_BUDGET_MS`.
 */

export const HERMES_WARMUP_BUDGET_MS = 25_000
export const CLIENT_WARMUP_BUDGET_MS = 5 * 60_000
export const DEFAULT_RETRY_AFTER_SECONDS = 20
export const MAX_RETRY_AFTER_SECONDS = 60
export const MAX_WARMUP_ATTEMPTS = 4
export const ATTEMPT_TIMEOUT_MS = 30_000

export class ProviderCallError extends Error {
  readonly retryAfterSeconds: number | null

  constructor(code: string, retryAfterSeconds: number | null = null) {
    super(code)
    this.name = "ProviderCallError"
    this.retryAfterSeconds = retryAfterSeconds
  }
}

export type UpstreamKind = "ok" | "warming" | "unauthorized" | "not_provisioned" | "http"

const NOT_PROVISIONED = /not[\s_-]*provisioned/i

export function classifyUpstream(status: number, body: string): UpstreamKind {
  if (status >= 200 && status < 300) return "ok"
  if (status === 401) return "unauthorized"
  if (status === 503 && NOT_PROVISIONED.test(body)) return "not_provisioned"
  if (status === 503) return "warming"
  return "http"
}

export function isFallbackEligible(code: string): boolean {
  return code === "AI_PROVIDER_UNAUTHORIZED" || code === "AI_PROVIDER_NOT_PROVISIONED"
}

/** Positive Retry-After in seconds, capped. `null` when the header is absent or not a future delay. */
export function parseRetryAfterSeconds(header: string | null, now = Date.now()): number | null {
  if (header == null) return null
  const trimmed = header.trim()
  if (!trimmed) return null
  const asNumber = Number(trimmed)
  if (Number.isFinite(asNumber)) {
    if (asNumber <= 0) return null
    return Math.min(Math.ceil(asNumber), MAX_RETRY_AFTER_SECONDS)
  }
  const date = Date.parse(trimmed)
  if (Number.isNaN(date)) return null
  const seconds = Math.ceil((date - now) / 1000)
  if (seconds <= 0) return null
  return Math.min(seconds, MAX_RETRY_AFTER_SECONDS)
}

/**
 * Wait before the next warmup attempt.
 * A usable Retry-After is the wait. Without one, the delay doubles from 20s and stops at 60s.
 */
export function warmupDelayMs(attempt: number, retryAfterHeader: string | null, now = Date.now()): number {
  const headerSeconds = parseRetryAfterSeconds(retryAfterHeader, now)
  if (headerSeconds != null) return headerSeconds * 1000
  const exponent = Math.max(0, attempt)
  const seconds = Math.min(DEFAULT_RETRY_AFTER_SECONDS * 2 ** exponent, MAX_RETRY_AFTER_SECONDS)
  return seconds * 1000
}

export function adminTestCode(code: string): string {
  if (code === "AI_PROVIDER_UNAUTHORIZED") return "PROVIDER_UNAUTHORIZED"
  if (code === "AI_PROVIDER_NOT_PROVISIONED") return "PROVIDER_NOT_PROVISIONED"
  if (code === "AI_PROVIDER_WARMING") return "PROVIDER_WARMING"
  const http = /^AI_PROVIDER_HTTP_(\d{3})$/.exec(code)
  if (http) return `PROVIDER_HTTP_${http[1]}`
  return "PROVIDER_CONNECTION_FAILED"
}

export type ChatTarget = {
  id: string
  /** When true, HTTP 503 (except "not provisioned") is a cold start and is retried. */
  warmup: boolean
  endpoint: string
  headers: Record<string, string>
  body: string
  method?: "GET" | "POST"
}

export function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason instanceof Error ? signal.reason : new Error("ABORT"))
      return
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(signal.reason instanceof Error ? signal.reason : new Error("ABORT"))
    }
    signal.addEventListener("abort", onAbort, { once: true })
  })
}

async function readErrorBody(response: Response): Promise<string> {
  try {
    const text = await response.text()
    return text.slice(0, 4096)
  } catch {
    return ""
  }
}

async function sendOnce(
  target: ChatTarget,
  signal: AbortSignal,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const onAbort = () => controller.abort()
  signal.addEventListener("abort", onAbort, { once: true })
  try {
    // The timer covers time-to-headers only. Clearing it here leaves the body
    // stream open, so a long answer is not cut off at the connect timeout.
    const response = await fetchImpl(target.endpoint, {
      method: target.method ?? "POST",
      headers: target.headers,
      body: (target.method ?? "POST") === "GET" ? undefined : target.body,
      cache: "no-store",
      redirect: "manual",
      signal: controller.signal,
    })
    clearTimeout(timer)
    return response
  } finally {
    clearTimeout(timer)
    signal.removeEventListener("abort", onAbort)
  }
}

export async function requestProvider(input: {
  target: ChatTarget
  signal: AbortSignal
  fetchImpl?: typeof fetch
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>
  now?: () => number
  budgetMs?: number
  timeoutMs?: number
}): Promise<Response> {
  const fetchImpl = input.fetchImpl ?? fetch
  const sleep = input.sleep ?? delay
  const now = input.now ?? Date.now
  const budgetMs = input.budgetMs ?? (input.target.warmup ? HERMES_WARMUP_BUDGET_MS : 0)
  const timeoutMs = input.timeoutMs ?? ATTEMPT_TIMEOUT_MS
  const started = now()
  let failures = 0

  for (;;) {
    let response: Response
    try {
      response = await sendOnce(input.target, input.signal, fetchImpl, timeoutMs)
    } catch (error) {
      if (input.signal.aborted) throw error
      throw new ProviderCallError("AI_PROVIDER_REQUEST_FAILED")
    }

    if (response.ok && response.body) return response
    const body = await readErrorBody(response)
    const kind = classifyUpstream(response.status, body)
    const retryAfterHeader = response.headers.get("retry-after")

    if (kind === "warming" && input.target.warmup) {
      const wait = warmupDelayMs(failures, retryAfterHeader, now())
      failures += 1
      const elapsed = now() - started
      if (failures >= MAX_WARMUP_ATTEMPTS || elapsed + wait > budgetMs) {
        const seconds = parseRetryAfterSeconds(retryAfterHeader, now()) ?? DEFAULT_RETRY_AFTER_SECONDS
        throw new ProviderCallError("AI_PROVIDER_WARMING", seconds)
      }
      await sleep(wait, input.signal)
      continue
    }

    if (kind === "unauthorized") throw new ProviderCallError("AI_PROVIDER_UNAUTHORIZED")
    if (kind === "not_provisioned") throw new ProviderCallError("AI_PROVIDER_NOT_PROVISIONED")
    throw new ProviderCallError(`AI_PROVIDER_HTTP_${response.status}`)
  }
}

export async function requestWithFallback(input: {
  primary: ChatTarget
  resolveFallback: () => Promise<ChatTarget | null>
  signal: AbortSignal
  fetchImpl?: typeof fetch
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>
  now?: () => number
  budgetMs?: number
  onAdminNotice?: (notice: { code: string; providerId: string; fallbackId: string | null }) => void
}): Promise<{ response: Response; providerId: string; notice: string | null }> {
  try {
    const response = await requestProvider({
      target: input.primary,
      signal: input.signal,
      fetchImpl: input.fetchImpl,
      sleep: input.sleep,
      now: input.now,
      budgetMs: input.budgetMs,
    })
    return { response, providerId: input.primary.id, notice: null }
  } catch (error) {
    if (!(error instanceof ProviderCallError) || !isFallbackEligible(error.message)) throw error
    const fallback = await input.resolveFallback()
    input.onAdminNotice?.({
      code: error.message,
      providerId: input.primary.id,
      fallbackId: fallback?.id ?? null,
    })
    if (!fallback) throw error
    try {
      const response = await requestProvider({
        target: fallback,
        signal: input.signal,
        fetchImpl: input.fetchImpl,
        sleep: input.sleep,
        now: input.now,
        budgetMs: input.budgetMs,
      })
      return { response, providerId: fallback.id, notice: error.message }
    } catch {
      throw error
    }
  }
}

export type AssistantAttempt =
  | { action: "stream" }
  | { action: "warm"; waitMs: number }
  | { action: "fail"; reason: "unauthorized" | "not_provisioned" | "failed" | "warming_timeout"; code: string | null }

export function clientWarmupDelayMs(elapsedMs: number, retryAfterHeader: string | null, now = Date.now()): number | null {
  if (elapsedMs >= CLIENT_WARMUP_BUDGET_MS) return null
  const wait = warmupDelayMs(0, retryAfterHeader, now)
  if (elapsedMs + wait > CLIENT_WARMUP_BUDGET_MS) return null
  return wait
}

export function decideAssistantAttempt(input: {
  status: number
  code: string | null
  retryAfterHeader: string | null
  elapsedMs: number
  sawWarming?: boolean
  now?: number
}): AssistantAttempt {
  if (input.status >= 200 && input.status < 300) return { action: "stream" }
  const now = input.now ?? Date.now()
  const warming = input.code === "AI_PROVIDER_WARMING" || (input.sawWarming === true && input.status === 429)
  if (warming) {
    const wait = clientWarmupDelayMs(input.elapsedMs, input.retryAfterHeader, now)
    if (wait == null) return { action: "fail", reason: "warming_timeout", code: input.code }
    return { action: "warm", waitMs: wait }
  }
  if (input.code === "AI_PROVIDER_UNAUTHORIZED") return { action: "fail", reason: "unauthorized", code: input.code }
  if (input.code === "AI_PROVIDER_NOT_PROVISIONED") return { action: "fail", reason: "not_provisioned", code: input.code }
  return { action: "fail", reason: "failed", code: input.code }
}

export function decideTransportFailure(elapsedMs: number, sawWarming: boolean, now = Date.now()): AssistantAttempt {
  if (!sawWarming) return { action: "fail", reason: "failed", code: null }
  const wait = clientWarmupDelayMs(elapsedMs, null, now)
  if (wait == null) return { action: "fail", reason: "warming_timeout", code: "AI_PROVIDER_WARMING" }
  return { action: "warm", waitMs: wait }
}

type ProviderPayload = {
  type?: string
  delta?: { text?: string }
  message?: { content?: string }
  choices?: Array<{ delta?: { content?: string | Array<{ text?: string }> } }>
}

export type StreamProtocol = "openai" | "anthropic" | "ollama"

export function extractProviderToken(protocol: StreamProtocol, payload: ProviderPayload): string {
  if (protocol === "anthropic") return payload.type === "content_block_delta" ? payload.delta?.text || "" : ""
  if (protocol === "ollama") return payload.message?.content || ""
  const content = payload.choices?.[0]?.delta?.content
  return typeof content === "string" ? content : Array.isArray(content) ? content.map((part) => part.text || "").join("") : ""
}

/** Fold one decoded chunk into the SSE buffer and emit complete tokens. Returns the leftover line. */
export function consumeSseBuffer(
  protocol: StreamProtocol,
  pending: string,
  chunk: string,
  emit: (token: string) => void,
): string {
  const lines = (pending + chunk).split(/\r?\n/)
  const rest = lines.pop() || ""
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith(":")) continue
    const data = protocol === "ollama" ? trimmed : trimmed.startsWith("data:") ? trimmed.slice(5).trim() : ""
    if (!data || data === "[DONE]") continue
    try {
      const token = extractProviderToken(protocol, JSON.parse(data) as ProviderPayload)
      if (token) emit(token)
    } catch {
      // Ignore provider keepalives and non-JSON framing lines.
    }
  }
  return rest
}

export function flushSseBuffer(protocol: StreamProtocol, pending: string, emit: (token: string) => void): void {
  if (!pending.startsWith("{")) return
  try {
    const token = extractProviderToken(protocol, JSON.parse(pending) as ProviderPayload)
    if (token) emit(token)
  } catch {
    // Incomplete final frame.
  }
}
