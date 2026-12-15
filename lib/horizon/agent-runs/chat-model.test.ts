import { describe, expect, it, vi } from "vitest"
import { ChatModelError, chatCompletionChain, chatProviderOrder, resolveChatProviders, shouldFallThrough } from "./chat-model"

const ON = { HORIZON_BUILD_MODE: "on" }

describe("resolveChatProviders", () => {
  it("skips providers without a key and keeps the default order", () => {
    const providers = resolveChatProviders({ ...ON, MISTRAL_API_KEY: "m", GROQ_API_KEY: "g", NVIDIA_API_KEY: "n" })
    expect(providers.map((p) => p.id)).toEqual(["groq", "nvidia", "mistral"])
    expect(providers[0]).toEqual({ id: "groq", apiKey: "g", baseUrl: "https://api.groq.com/openai/v1", model: "openai/gpt-oss-120b" })
  })

  it("knows every provider's endpoint and default model", () => {
    const env = { ...ON, GROQ_API_KEY: "k", CEREBRAS_API_KEY: "k", NVIDIA_API_KEY: "k", GEMINI_API_KEY: "k", OPENROUTER_API_KEY: "k", AI_GATEWAY_API_KEY: "k", MISTRAL_API_KEY: "k", DEEPSEEK_API_KEY: "k" }
    expect(resolveChatProviders(env).map((p) => [p.id, p.baseUrl, p.model])).toEqual([
      ["groq", "https://api.groq.com/openai/v1", "openai/gpt-oss-120b"],
      ["gemini", "https://generativelanguage.googleapis.com/v1beta/openai", "gemini-3.5-flash-lite"],
      ["nvidia", "https://integrate.api.nvidia.com/v1", "mistralai/mistral-large-4-1t-a52b"],
      ["openrouter", "https://openrouter.ai/api/v1", "nvidia/nemotron-3-ultra-550b-a55b:free"],
      ["gateway", "https://ai-gateway.vercel.sh/v1", "openai/gpt-4o-mini"],
      ["mistral", "https://api.mistral.ai/v1", "mistral-small-latest"],
      ["cerebras", "https://api.cerebras.ai/v1", "gpt-oss-120b"],
      ["deepseek", "https://api.deepseek.com/v1", "deepseek-chat"],
    ])
  })

  it("takes a model override from the provider's own variable", () => {
    expect(resolveChatProviders({ ...ON, GROQ_API_KEY: "g", GROQ_MODEL: "llama-3.1-8b-instant" })[0].model).toBe("llama-3.1-8b-instant")
  })

  it("puts the generic AI_* (or OPENAI_*) provider last", () => {
    const a = resolveChatProviders({ ...ON, AI_BASE_URL: "https://x.example/v1/", AI_API_KEY: "k", AI_MODEL: "m", GROQ_API_KEY: "g" })
    expect(a.map((p) => p.id)).toEqual(["groq", "generic"])
    expect(a[1].baseUrl).toBe("https://x.example/v1")
    const b = resolveChatProviders({ ...ON, HORIZON_OPENAI_BASE_URL: "https://x.example/v1", OPENAI_API_KEY: "k", OPENAI_MODEL: "m2" })
    expect(b).toEqual([{ id: "generic", baseUrl: "https://x.example/v1", apiKey: "k", model: "m2" }])
  })

  it("honours HORIZON_AI_PROVIDER_ORDER and ignores unknown ids", () => {
    const env = { ...ON, GROQ_API_KEY: "g", MISTRAL_API_KEY: "m", DEEPSEEK_API_KEY: "d", HORIZON_AI_PROVIDER_ORDER: "deepseek, nope ,mistral,deepseek" }
    expect(chatProviderOrder(env)).toEqual(["deepseek", "mistral"])
    expect(resolveChatProviders(env).map((p) => p.id)).toEqual(["deepseek", "mistral"])
    expect(chatProviderOrder({ HORIZON_AI_PROVIDER_ORDER: "nope" })[0]).toBe("groq")
  })

  it("checks hosts: an unlisted host only in build mode, a non-empty list always", () => {
    const env = { GROQ_API_KEY: "g", MISTRAL_API_KEY: "m" }
    expect(resolveChatProviders({ ...env, HORIZON_BUILD_MODE: "off" })).toEqual([])
    expect(resolveChatProviders({ ...env, HORIZON_BUILD_MODE: "on" })).toHaveLength(2)
    expect(resolveChatProviders({ ...env, HORIZON_BUILD_MODE: "on", HORIZON_CHAT_AI_ALLOWED_HOSTS: "api.mistral.ai" }).map((p) => p.id)).toEqual(["mistral"])
    expect(resolveChatProviders({ ...env, HORIZON_BUILD_MODE: "off", HORIZON_CHAT_AI_ALLOWED_HOSTS: "API.GROQ.com" }).map((p) => p.id)).toEqual(["groq"])
  })

  it("refuses plain http except for loopback", () => {
    expect(resolveChatProviders({ ...ON, AI_BASE_URL: "http://api.example/v1", AI_API_KEY: "k", AI_MODEL: "m" })).toEqual([])
    expect(resolveChatProviders({ ...ON, AI_BASE_URL: "http://localhost:11434/v1", AI_API_KEY: "k", AI_MODEL: "m" })).toHaveLength(1)
  })
})

describe("shouldFallThrough", () => {
  it("falls through on quota, auth, missing, timeout and server errors only", () => {
    for (const status of [401, 402, 403, 404, 408, 429, 500, 502, 503]) expect(shouldFallThrough(status)).toBe(true)
    for (const status of [400, 422]) expect(shouldFallThrough(status)).toBe(false)
  })
})

const a = { id: "groq", baseUrl: "https://api.groq.com/openai/v1", apiKey: "secret-a", model: "ma" }
const b = { id: "cerebras", baseUrl: "https://api.cerebras.ai/v1", apiKey: "secret-b", model: "mb" }
const answer = (text: string) => new Response(JSON.stringify({ choices: [{ message: { content: text } }] }), { status: 200 })
const input = { system: "sys", messages: [{ role: "user" as const, content: "hi" }] }
const asFetch = (fn: unknown) => fn as unknown as typeof fetch

describe("chatCompletionChain", () => {
  it("posts an OpenAI-compatible request to the first provider and reports who answered", async () => {
    const fetchImpl = vi.fn(async () => answer("  Hallo  "))
    const result = await chatCompletionChain([a, b], input, asFetch(fetchImpl))
    expect(result).toEqual({ text: "Hallo", provider: "groq", model: "ma" })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions")
    expect(init.redirect).toBe("error")
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer secret-a")
    const body = JSON.parse(String(init.body))
    expect(body).toMatchObject({ model: "ma", max_tokens: 1500 })
    expect(body.messages[0]).toEqual({ role: "system", content: "sys" })
  })

  it("falls through to the next provider on 402, 429, 5xx, a network error and an empty answer", async () => {
    for (const first of [402, 429, 503, "network", "empty"] as const) {
      const fetchImpl = vi.fn(async (url: string) => {
        if (String(url).includes("groq")) {
          if (first === "network") throw new TypeError("fetch failed")
          if (first === "empty") return answer(" ")
          return new Response("quota", { status: first })
        }
        return answer("von cerebras")
      })
      const result = await chatCompletionChain([a, b], input, asFetch(fetchImpl))
      expect(result).toMatchObject({ text: "von cerebras", provider: "cerebras", model: "mb" })
    }
  })

  it("falls through on a timeout", async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      if (String(url).includes("groq")) throw Object.assign(new Error("timed out"), { name: "TimeoutError" })
      return answer("ok")
    })
    expect((await chatCompletionChain([a, b], input, asFetch(fetchImpl))).provider).toBe("cerebras")
  })

  it("stops on a 400, which every provider would refuse the same way", async () => {
    const fetchImpl = vi.fn(async () => new Response("bad", { status: 400 }))
    const error = (await chatCompletionChain([a, b], input, asFetch(fetchImpl)).catch((e: unknown) => e)) as ChatModelError
    expect(error).toBeInstanceOf(ChatModelError)
    expect(error.attempts).toEqual(["groq:400"])
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it("reports every attempt when all fail, without keys or bodies", async () => {
    const fetchImpl = vi.fn(async () => new Response("echo secret-a prompt", { status: 429 }))
    const error = (await chatCompletionChain([a, b], input, asFetch(fetchImpl)).catch((e: unknown) => e)) as ChatModelError
    expect(error.code).toBe("CHAT_MODEL_FAILED")
    expect(error.attempts).toEqual(["groq:429", "cerebras:429"])
    expect(JSON.stringify([error.message, error.attempts])).not.toContain("secret")
  })

  it("uses only the answer: reasoning in think tags is dropped", async () => {
    const fetchImpl = vi.fn(async () => answer("<think>hmm\nlet me see</think>Der Termin ist wichtig."))
    expect((await chatCompletionChain([a], input, asFetch(fetchImpl))).text).toBe("Der Termin ist wichtig.")
  })

  it("is not configured without providers", async () => {
    const error = (await chatCompletionChain([], input).catch((e: unknown) => e)) as ChatModelError
    expect(error.code).toBe("CHAT_MODEL_NOT_CONFIGURED")
  })
})
