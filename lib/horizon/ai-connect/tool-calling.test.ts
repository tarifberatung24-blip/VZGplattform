import { describe, expect, it, vi } from "vitest"
import { createHttpProvider, createMockProvider, readUsage } from "./tool-calling"

describe("readUsage", () => {
  it("reads DeepSeek cache-hit tokens", () => {
    expect(readUsage({ prompt_tokens: 120, completion_tokens: 30, prompt_cache_hit_tokens: 64, prompt_cache_miss_tokens: 56 })).toEqual({ promptTokens: 120, completionTokens: 30, cacheHitTokens: 64 })
  })
  it("reads OpenAI-style cached tokens (xAI, Cerebras)", () => {
    expect(readUsage({ prompt_tokens: 50, completion_tokens: 5, prompt_tokens_details: { cached_tokens: 20 } })).toEqual({ promptTokens: 50, completionTokens: 5, cacheHitTokens: 20 })
  })
  it("treats a missing or broken usage field as zero", () => {
    expect(readUsage(undefined)).toEqual({ promptTokens: 0, completionTokens: 0, cacheHitTokens: 0 })
    expect(readUsage({ prompt_tokens: -3, completion_tokens: "x" })).toEqual({ promptTokens: 0, completionTokens: 0, cacheHitTokens: 0 })
  })
})

function okResponse(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } })
}

describe("createHttpProvider", () => {
  it("sends an OpenAI-compatible request with tools and DeepSeek non-thinking mode", async () => {
    const fetcher = vi.fn(async () => okResponse({
      choices: [{ message: { content: null, tool_calls: [{ id: "c1", type: "function", function: { name: "count_open_deadlines", arguments: "{}" } }] } }],
      usage: { prompt_tokens: 10, completion_tokens: 2, prompt_cache_hit_tokens: 4 },
    }))
    const provider = createHttpProvider({ providerId: "deepseek", baseUrl: "https://api.deepseek.com/v1", apiKey: "sk-test-secret", model: "deepseek-flash" }, fetcher as unknown as typeof fetch)
    const result = await provider.complete({ messages: [{ role: "user", content: "hi" }], tools: [{ type: "function", function: { name: "count_open_deadlines", description: "d", parameters: {} } }] })
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe("https://api.deepseek.com/v1/chat/completions")
    const body = JSON.parse(String(init.body))
    expect(body.model).toBe("deepseek-flash")
    expect(body.thinking).toEqual({ type: "disabled" })
    expect(body.tools).toHaveLength(1)
    expect(result.toolCalls[0].function.name).toBe("count_open_deadlines")
    expect(result.usage).toEqual({ promptTokens: 10, completionTokens: 2, cacheHitTokens: 4 })
    expect(provider.label).toBe("deepseek:deepseek-flash")
  })

  it("does not send the DeepSeek-only thinking flag to other providers", async () => {
    for (const providerId of ["xai", "cerebras"] as const) {
      const fetcher = vi.fn(async () => okResponse({ choices: [{ message: { content: "ok" } }], usage: {} }))
      await createHttpProvider({ providerId, baseUrl: "https://example.test/v1", apiKey: "k", model: "m" }, fetcher as unknown as typeof fetch).complete({ messages: [] })
      const body = JSON.parse(String((fetcher.mock.calls[0] as unknown as [string, RequestInit])[1].body))
      expect(body.thinking).toBeUndefined()
    }
  })

  it("fails with a code only, never with the key or the response body", async () => {
    const fetcher = vi.fn(async () => new Response("secret user text", { status: 401 }))
    const provider = createHttpProvider({ providerId: "deepseek", baseUrl: "https://api.deepseek.com/v1", apiKey: "sk-test-secret", model: "deepseek-flash" }, fetcher as unknown as typeof fetch)
    await expect(provider.complete({ messages: [] })).rejects.toThrow(/^AGENT_LLM_FAILED_401$/)
  })
})

describe("createMockProvider", () => {
  it("plans a tool call by keyword and answers after the tool result", async () => {
    const mock = createMockProvider()
    const tools = [{ type: "function" as const, function: { name: "count_open_deadlines", description: "", parameters: {} } }]
    const first = await mock.complete({ messages: [{ role: "user", content: "Колко срока имам?" }], tools })
    expect(first.toolCalls[0].function.name).toBe("count_open_deadlines")
    expect(first.usage.promptTokens).toBeGreaterThan(0)
    const second = await mock.complete({
      messages: [
        { role: "user", content: "Колко срока имам?" },
        { role: "assistant", content: null, tool_calls: first.toolCalls },
        { role: "tool", tool_call_id: first.toolCalls[0].id, content: "{\"open\":2}" },
      ],
      tools,
    })
    expect(second.content).toContain("count_open_deadlines")
  })
})
