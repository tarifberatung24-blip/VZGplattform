import { describe, expect, it, vi } from "vitest"
import {
  CLIENT_WARMUP_BUDGET_MS,
  ProviderCallError,
  adminTestCode,
  classifyUpstream,
  consumeSseBuffer,
  decideAssistantAttempt,
  decideTransportFailure,
  flushSseBuffer,
  parseRetryAfterSeconds,
  requestProvider,
  requestWithFallback,
  warmupDelayMs,
  type ChatTarget,
} from "./provider-resilience"

function target(overrides: Partial<ChatTarget> = {}): ChatTarget {
  return {
    id: "hermes",
    warmup: true,
    endpoint: "https://hermes.example/v1/chat/completions",
    headers: { authorization: "Bearer test-key" },
    body: "{}",
    method: "POST",
    ...overrides,
  }
}

function jsonResponse(status: number, body: string, headers: Record<string, string> = {}) {
  return new Response(body, { status, headers })
}

function sse(text: string) {
  const payload = `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\ndata: [DONE]\n\n`
  return new Response(payload, { status: 200, headers: { "content-type": "text/event-stream" } })
}

describe("classifyUpstream", () => {
  it("treats a bare 503 as warming and a not-provisioned 503 as configuration", () => {
    expect(classifyUpstream(503, "")).toBe("warming")
    expect(classifyUpstream(503, "not provisioned")).toBe("not_provisioned")
    expect(classifyUpstream(503, '{"error":"Model is NOT_PROVISIONED"}')).toBe("not_provisioned")
    expect(classifyUpstream(503, "not-provisioned")).toBe("not_provisioned")
  })

  it("separates a bad key from other HTTP failures", () => {
    expect(classifyUpstream(401, "unauthorized")).toBe("unauthorized")
    expect(classifyUpstream(500, "boom")).toBe("http")
    expect(classifyUpstream(200, "")).toBe("ok")
  })
})

describe("retry timing", () => {
  it("uses Retry-After when it is a positive delay and caps it", () => {
    expect(parseRetryAfterSeconds("20")).toBe(20)
    expect(parseRetryAfterSeconds("90")).toBe(60)
    expect(parseRetryAfterSeconds("0")).toBeNull()
    const now = Date.parse("2026-11-17T00:00:00.000Z")
    expect(parseRetryAfterSeconds("Tue, 17 Nov 2026 00:00:30 GMT", now)).toBe(30)
  })

  it("waits the header value, and backs off only when the header is missing", () => {
    expect(warmupDelayMs(0, "20")).toBe(20_000)
    expect(warmupDelayMs(2, "20")).toBe(20_000)
    expect(warmupDelayMs(0, null)).toBe(20_000)
    expect(warmupDelayMs(1, null)).toBe(40_000)
    expect(warmupDelayMs(3, null)).toBe(60_000)
  })
})

describe("requestProvider", () => {
  it("retries a cold start once within the budget, then streams the answer", async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(jsonResponse(503, "starting", { "retry-after": "20" }))
      .mockResolvedValueOnce(sse("готов"))
    let clock = 1_000
    const waits: number[] = []
    const response = await requestProvider({
      target: target(),
      signal: new AbortController().signal,
      fetchImpl,
      now: () => clock,
      sleep: async (ms) => {
        waits.push(ms)
        clock += ms
      },
      budgetMs: 25_000,
    })

    expect(waits).toEqual([20_000])
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    expect(await response.text()).toContain("готов")
    const firstCall = fetchImpl.mock.calls[0]?.[1] as RequestInit
    expect(firstCall.method).toBe("POST")
    expect(response.ok).toBe(true)
  })

  it("stops at the budget and reports warming with Retry-After, without the response body", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(503, "secret-body-should-not-leak", { "retry-after": "20" }))
    let clock = 0
    await expect(requestProvider({
      target: target(),
      signal: new AbortController().signal,
      fetchImpl,
      now: () => clock,
      sleep: async (ms) => {
        clock += ms
      },
      budgetMs: 25_000,
    })).rejects.toMatchObject({ message: "AI_PROVIDER_WARMING", retryAfterSeconds: 20 })
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it("does not retry 401 or not-provisioned, and does not retry 503 for a provider that is not warming", async () => {
    const unauthorized = vi.fn().mockResolvedValue(jsonResponse(401, "bad key"))
    await expect(requestProvider({
      target: target(),
      signal: new AbortController().signal,
      fetchImpl: unauthorized,
      sleep: async () => { throw new Error("should not sleep") },
    })).rejects.toMatchObject({ message: "AI_PROVIDER_UNAUTHORIZED" })
    expect(unauthorized).toHaveBeenCalledTimes(1)

    const missing = vi.fn().mockResolvedValue(jsonResponse(503, "not provisioned", { "retry-after": "20" }))
    await expect(requestProvider({
      target: target(),
      signal: new AbortController().signal,
      fetchImpl: missing,
      sleep: async () => { throw new Error("should not sleep") },
    })).rejects.toMatchObject({ message: "AI_PROVIDER_NOT_PROVISIONED" })

    const other = vi.fn().mockResolvedValue(jsonResponse(503, "down"))
    await expect(requestProvider({
      target: target({ id: "groq", warmup: false }),
      signal: new AbortController().signal,
      fetchImpl: other,
      sleep: async () => { throw new Error("should not sleep") },
    })).rejects.toMatchObject({ message: "AI_PROVIDER_HTTP_503" })
  })
})

describe("requestWithFallback", () => {
  it("falls back after 401 and not provisioned, and keeps the original error when fallback fails", async () => {
    const notices: Array<{ code: string; providerId: string; fallbackId: string | null }> = []
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(jsonResponse(401, "no"))
      .mockResolvedValueOnce(sse("от резервния"))
    const opened = await requestWithFallback({
      primary: target(),
      resolveFallback: async () => target({ id: "groq", warmup: false, endpoint: "https://groq.example/v1/chat/completions" }),
      signal: new AbortController().signal,
      fetchImpl,
      onAdminNotice: (notice) => notices.push(notice),
    })
    expect(opened.providerId).toBe("groq")
    expect(opened.notice).toBe("AI_PROVIDER_UNAUTHORIZED")
    expect(notices).toEqual([{ code: "AI_PROVIDER_UNAUTHORIZED", providerId: "hermes", fallbackId: "groq" }])
    expect(String(fetchImpl.mock.calls[1]?.[0])).toBe("https://groq.example/v1/chat/completions")

    const noFallback = vi.fn().mockResolvedValue(jsonResponse(503, "not provisioned"))
    await expect(requestWithFallback({
      primary: target(),
      resolveFallback: async () => null,
      signal: new AbortController().signal,
      fetchImpl: noFallback,
    })).rejects.toBeInstanceOf(ProviderCallError)

    const fallbackDown = vi.fn()
      .mockResolvedValueOnce(jsonResponse(401, "no"))
      .mockResolvedValueOnce(jsonResponse(502, "fallback down"))
    await expect(requestWithFallback({
      primary: target(),
      resolveFallback: async () => target({ id: "groq", warmup: false }),
      signal: new AbortController().signal,
      fetchImpl: fallbackDown,
    })).rejects.toMatchObject({ message: "AI_PROVIDER_UNAUTHORIZED" })
  })

  it("does not send the case to the fallback while Hermes is only warming up", async () => {
    const resolveFallback = vi.fn(async () => target({ id: "groq", warmup: false }))
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(503, "starting", { "retry-after": "20" }))
    await expect(requestWithFallback({
      primary: target(),
      resolveFallback,
      signal: new AbortController().signal,
      fetchImpl,
      budgetMs: 0,
    })).rejects.toMatchObject({ message: "AI_PROVIDER_WARMING" })
    expect(resolveFallback).not.toHaveBeenCalled()
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })
})

describe("assistant attempt decisions", () => {
  it("keeps the client in the warming state until the five-minute budget", () => {
    expect(decideAssistantAttempt({
      status: 503,
      code: "AI_PROVIDER_WARMING",
      retryAfterHeader: "20",
      elapsedMs: 0,
    })).toEqual({ action: "warm", waitMs: 20_000 })

    expect(decideAssistantAttempt({
      status: 503,
      code: "AI_PROVIDER_WARMING",
      retryAfterHeader: "20",
      elapsedMs: CLIENT_WARMUP_BUDGET_MS - 5_000,
    }).action).toBe("fail")

    expect(decideAssistantAttempt({
      status: 429,
      code: "RATE_LIMITED",
      retryAfterHeader: "20",
      elapsedMs: 30_000,
      sawWarming: true,
    })).toEqual({ action: "warm", waitMs: 20_000 })

    expect(decideAssistantAttempt({
      status: 502,
      code: "AI_PROVIDER_UNAUTHORIZED",
      retryAfterHeader: null,
      elapsedMs: 0,
    })).toMatchObject({ action: "fail", reason: "unauthorized", code: "AI_PROVIDER_UNAUTHORIZED" })

    expect(decideAssistantAttempt({
      status: 503,
      code: "AI_PROVIDER_NOT_PROVISIONED",
      retryAfterHeader: null,
      elapsedMs: 0,
    })).toMatchObject({ action: "fail", reason: "not_provisioned" })

    expect(decideAssistantAttempt({ status: 200, code: null, retryAfterHeader: null, elapsedMs: 0 })).toEqual({ action: "stream" })
  })

  it("treats a dropped connection as warming only after a warming response was seen", () => {
    expect(decideTransportFailure(0, false).action).toBe("fail")
    expect(decideTransportFailure(0, true)).toEqual({ action: "warm", waitMs: 20_000 })
  })
})

describe("admin test codes and streaming frames", () => {
  it("maps provider failures to stable admin codes", () => {
    expect(adminTestCode("AI_PROVIDER_UNAUTHORIZED")).toBe("PROVIDER_UNAUTHORIZED")
    expect(adminTestCode("AI_PROVIDER_NOT_PROVISIONED")).toBe("PROVIDER_NOT_PROVISIONED")
    expect(adminTestCode("AI_PROVIDER_WARMING")).toBe("PROVIDER_WARMING")
    expect(adminTestCode("AI_PROVIDER_HTTP_503")).toBe("PROVIDER_HTTP_503")
    expect(adminTestCode("AI_PROVIDER_REQUEST_FAILED")).toBe("PROVIDER_CONNECTION_FAILED")
  })

  it("keeps OpenAI-compatible streaming tokens across split chunks", () => {
    const first = `data: ${JSON.stringify({ choices: [{ delta: { content: "Здра" } }] })}\n\ndata: ${JSON.stringify({ choices: [{ delta: { content: "вей" } }] }).slice(0, 12)}`
    const tokens: string[] = []
    const rest = consumeSseBuffer("openai", "", first, (token) => tokens.push(token))
    const rest2 = consumeSseBuffer("openai", rest, `${JSON.stringify({ choices: [{ delta: { content: "вей" } }] }).slice(12)}\n\ndata: [DONE]\n\n: keepalive\n\n`, (token) => tokens.push(token))
    flushSseBuffer("openai", rest2, (token) => tokens.push(token))
    expect(tokens.join("")).toBe("Здравей")
  })
})
