import { beforeEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({
  user: null as null | { id: string },
  displayName: "Test User",
  fetch: vi.fn(),
  repository: { getMine: vi.fn(), createCase: vi.fn(), addMessage: vi.fn() },
}))

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    from: () => {
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: async () => ({ data: { display_name: state.displayName } }),
      }
      return query
    },
  }),
}))

vi.mock("@/lib/horizon/case", () => ({
  createCaseEngine: async () => ({
    userId: state.user ? "owner-1" : null,
    repository: state.user ? state.repository : null,
    configured: true,
  }),
}))

vi.stubGlobal("fetch", state.fetch)

import { POST } from "./route"

function request(body: unknown) {
  return new Request("http://localhost/api/generate-letter", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })
}

const validRequest = {
  description: "Моля за удължаване на срока.",
  recipient: "Finanzamt",
  userLanguage: "bg",
}

beforeEach(() => {
  vi.clearAllMocks()
  for (const key of [
    "GROQ_API_KEY",
    "GEMINI_API_KEY",
    "NVIDIA_API_KEY",
    "OPENROUTER_API_KEY",
    "AI_GATEWAY_API_KEY",
    "MISTRAL_API_KEY",
    "CEREBRAS_API_KEY",
    "DEEPSEEK_API_KEY",
    "AI_API_KEY",
    "OPENAI_API_KEY",
  ]) vi.stubEnv(key, "")
  vi.stubEnv("HORIZON_BUILD_MODE", "on")
  vi.stubEnv("HORIZON_AI_PROVIDER_ORDER", "")
  vi.stubEnv("HORIZON_CHAT_AI_ALLOWED_HOSTS", "")
  state.user = { id: crypto.randomUUID() }
  state.displayName = "Test User"
  state.repository.getMine.mockReset().mockResolvedValue({ data: { id: CASE_ID }, error: null })
  state.repository.createCase.mockReset().mockResolvedValue({ data: { id: CASE_ID }, error: null })
  state.repository.addMessage.mockReset().mockResolvedValue({ data: { id: "m-1" }, error: null })
})

const CASE_ID = "22222222-2222-4222-8222-222222222222"

describe("POST /api/generate-letter", () => {
  it("rejects a signed-out visitor before contacting the provider", async () => {
    state.user = null
    const response = await POST(request(validRequest))
    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ code: "AUTHENTICATION_REQUIRED" })
    expect(state.fetch).not.toHaveBeenCalled()
  })

  it("reports missing provider configuration without contacting it", async () => {
    const response = await POST(request(validRequest))
    expect(response.status).toBe(503)
    expect((await response.json()).code).toBe("AI_PROVIDER_NOT_CONFIGURED")
    expect(state.fetch).not.toHaveBeenCalled()
  })

  it("rejects an invalid request before contacting the provider", async () => {
    const response = await POST(request({ description: "", recipient: "Unknown" }))
    expect(response.status).toBe(400)
    expect(state.fetch).not.toHaveBeenCalled()
  })

  it("returns a validated German letter and Bulgarian translation", async () => {
    vi.stubEnv("GROQ_API_KEY", "test-key")
    state.fetch.mockResolvedValueOnce(new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({ german: "Sehr geehrte Damen und Herren", bulgarian: "Уважаеми госпожи и господа" }) } }],
    }), { status: 200 }))

    const response = await POST(request(validRequest))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual(expect.objectContaining({
      german: "Sehr geehrte Damen und Herren",
      bulgarian: "Уважаеми госпожи и господа",
      placeholders: expect.objectContaining({ name: "Test User" }),
    }))
    expect(state.fetch.mock.calls[0][0]).toBe("https://api.groq.com/openai/v1/chat/completions")
    const providerRequest = JSON.parse(String(state.fetch.mock.calls[0][1]?.body))
    expect(providerRequest.messages[0].role).toBe("system")
    expect(providerRequest.max_tokens).toBe(1500)
  })

  it("stores the description and German letter on the caller's case", async () => {
    vi.stubEnv("GROQ_API_KEY", "test-key")
    state.fetch.mockResolvedValueOnce(new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({ german: "Sehr geehrte Damen und Herren", bulgarian: "Уважаеми госпожи и господа" }) } }],
    }), { status: 200 }))

    const response = await POST(request({ ...validRequest, caseId: CASE_ID }))
    expect(response.status).toBe(200)
    expect((await response.json()).caseId).toBe(CASE_ID)
    expect(state.repository.getMine).toHaveBeenCalledWith(CASE_ID)
    expect(state.repository.createCase).not.toHaveBeenCalled()
    expect(state.repository.addMessage).toHaveBeenCalledWith(CASE_ID, expect.objectContaining({ role: "user", content: validRequest.description }))
    expect(state.repository.addMessage).toHaveBeenCalledWith(CASE_ID, expect.objectContaining({ role: "assistant", content: "Sehr geehrte Damen und Herren" }))
  })

  it("reports a foreign case as missing before contacting the provider", async () => {
    vi.stubEnv("GROQ_API_KEY", "test-key")
    state.repository.getMine.mockResolvedValue({ data: null, error: "nope" })
    const response = await POST(request({ ...validRequest, caseId: CASE_ID }))
    expect(response.status).toBe(404)
    expect(state.fetch).not.toHaveBeenCalled()
  })

  it("uses Cerebras as a provider only when its key is configured", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-key")
    state.fetch.mockResolvedValueOnce(new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({ german: "Sehr geehrte Damen und Herren", bulgarian: "Уважаеми госпожи и господа" }) } }],
    }), { status: 200 }))

    const response = await POST(request(validRequest))
    expect(response.status).toBe(200)
    expect(state.fetch.mock.calls[0][0]).toBe("https://api.cerebras.ai/v1/chat/completions")
  })

  it("accepts provider output wrapped in Markdown code fences", async () => {
    vi.stubEnv("GROQ_API_KEY", "test-key")
    const letter = JSON.stringify({ german: "Sehr geehrte Damen und Herren", bulgarian: "Уважаеми госпожи и господа" })
    state.fetch.mockResolvedValueOnce(new Response(JSON.stringify({
      choices: [{ message: { content: "```json\n" + letter + "\n```" } }],
    }), { status: 200 }))

    const response = await POST(request(validRequest))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual(expect.objectContaining({
      german: "Sehr geehrte Damen und Herren",
      bulgarian: "Уважаеми госпожи и господа",
    }))
  })

  it("accepts provider output in plain fences and in a fence embedded in prose", async () => {
    vi.stubEnv("GROQ_API_KEY", "test-key")
    const letter = JSON.stringify({ german: "Sehr geehrte Damen und Herren", bulgarian: "Уважаеми госпожи и господа" })
    for (const content of ["```\n" + letter + "\n```", "Here is the letter:\n```json\n" + letter + "\n```\nDone."]) {
      state.fetch.mockResolvedValueOnce(new Response(JSON.stringify({
        choices: [{ message: { content } }],
      }), { status: 200 }))
      const response = await POST(request(validRequest))
      expect(response.status).toBe(200)
    }
  })

  it("still rejects fenced output that is not a valid letter", async () => {
    vi.stubEnv("GROQ_API_KEY", "test-key")
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined)
    state.fetch.mockResolvedValueOnce(new Response(JSON.stringify({
      choices: [{ message: { content: "```json\nnot-json\n```" } }],
    }), { status: 200 }))

    const response = await POST(request(validRequest))
    expect(response.status).toBe(502)
    expect(await response.json()).toMatchObject({ code: "LETTER_OUTPUT_INVALID" })
    errorSpy.mockRestore()
  })

  it("never returns malformed provider output as a letter", async () => {
    vi.stubEnv("GROQ_API_KEY", "test-key")
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined)
    state.fetch.mockResolvedValueOnce(new Response(JSON.stringify({
      choices: [{ message: { content: "not-json" } }],
    }), { status: 200 }))

    const response = await POST(request(validRequest))
    expect(response.status).toBe(502)
    expect(await response.json()).toMatchObject({ code: "LETTER_OUTPUT_INVALID" })
    errorSpy.mockRestore()
  })

  it("rejects provider output that introduces a link and does not expose it", async () => {
    vi.stubEnv("GROQ_API_KEY", "test-key")
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined)
    state.fetch.mockResolvedValueOnce(new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({
        german: "Bitte besuchen Sie https://evil.example/login",
        bulgarian: "Посетете https://evil.example/login",
      }) } }],
    }), { status: 200 }))

    const response = await POST(request(validRequest))
    const body = await response.json()
    expect(response.status).toBe(502)
    expect(body.code).toBe("LETTER_OUTPUT_REJECTED")
    expect(JSON.stringify(body)).not.toContain("evil.example")
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain("evil.example")
    errorSpy.mockRestore()
  })
})
