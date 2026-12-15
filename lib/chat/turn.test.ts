import { describe, expect, it, vi } from "vitest"

import { CHAT_MESSAGE_MAX, chatCaseTitle, chatIdempotencyKey, chatTurnSchema, startChatTurn, type ChatTurnDeps } from "./turn"

const CASE_ID = "22222222-2222-4222-8222-222222222222"
const TURN_ID = "55555555-5555-4555-8555-555555555555"
const run = { id: "11111111-1111-4111-8111-111111111111", status: "awaiting_approval", traceId: "t-1" }

function deps(
  overrides: Partial<{ createCase: unknown; addMessage: unknown; createRun: unknown; getMine: unknown; addFacts: unknown; getMissingInformation: unknown }> = {},
) {
  const createCase = vi.fn(async () => ({ data: { id: CASE_ID }, error: null }))
  const addMessage = vi.fn(async () => ({ data: { id: "m-1" }, error: null }))
  const createRun = vi.fn(async () => ({ data: { run, duplicate: false }, error: null }))
  const getMine = vi.fn(async () => ({ data: { id: CASE_ID }, error: null }))
  const addFacts = vi.fn(async () => ({ data: [], error: null }))
  const getMissingInformation = vi.fn(async () => ({ data: { missingFactKeys: [] }, error: null }))
  const value = {
    cases: {
      createCase: overrides.createCase ?? createCase,
      addMessage: overrides.addMessage ?? addMessage,
      getMine: overrides.getMine ?? getMine,
      addFacts: overrides.addFacts ?? addFacts,
      getMissingInformation: overrides.getMissingInformation ?? getMissingInformation,
    },
    runs: { createRun: overrides.createRun ?? createRun },
  } as unknown as ChatTurnDeps
  return { value, createCase, addMessage, createRun, getMine, addFacts, getMissingInformation }
}

describe("chatTurnSchema", () => {
  it("accepts a plain message and trims it", () => {
    expect(chatTurnSchema.parse({ message: "  Hallo  " }).message).toBe("Hallo")
  })

  it.each([null, "x", 42, [], {}, { message: "" }, { message: "   " }, { message: "x".repeat(CHAT_MESSAGE_MAX + 1) }])(
    "rejects %j",
    (body) => {
      expect(chatTurnSchema.safeParse(body).success).toBe(false)
    },
  )

  it("rejects unknown fields, so an owner id or document id cannot be smuggled in", () => {
    expect(chatTurnSchema.safeParse({ message: "x", ownerId: "someone" }).success).toBe(false)
    expect(chatTurnSchema.safeParse({ message: "x", documentIds: [CASE_ID] }).success).toBe(false)
  })

  it("rejects a case id that is not a uuid", () => {
    expect(chatTurnSchema.safeParse({ message: "x", caseId: "../../etc" }).success).toBe(false)
  })

  it("keeps a known onboarding service id and ignores an unknown one", () => {
    expect(chatTurnSchema.parse({ message: "x", serviceId: "documents" }).serviceId).toBe("documents")
    expect(chatTurnSchema.parse({ message: "x", serviceId: "nope" }).serviceId).toBeUndefined()
    expect(chatTurnSchema.safeParse({ message: "x", serviceId: "x".repeat(41) }).success).toBe(false)
  })
})

describe("chat helpers", () => {
  it("titles a conversation with the first words, never more than 60 characters", () => {
    expect(chatCaseTitle("  Welche   Frist\nläuft? ")).toBe("Welche Frist läuft?")
    const title = chatCaseTitle("a".repeat(200))
    expect(title.length).toBeLessThanOrEqual(60)
    expect(title.endsWith("…")).toBe(true)
  })

  it("derives the idempotency key only from the client turn id", () => {
    expect(chatIdempotencyKey(TURN_ID)).toBe(`chat:${TURN_ID}`)
    expect(chatIdempotencyKey(undefined)).toBeNull()
  })
})

describe("startChatTurn", () => {
  it("opens a general case for the first message, then asks the engine for a run on it", async () => {
    const d = deps()
    const result = await startChatTurn({ message: "Welche Fristen habe ich?", locale: "de", clientTurnId: TURN_ID }, d.value)

    expect(d.createCase).toHaveBeenCalledWith(expect.objectContaining({ module: "general", intent: "explanation", uiLocale: "de", conversationLocale: "de" }))
    expect(d.createRun).toHaveBeenCalledWith({
      objective: "Welche Fristen habe ich?",
      caseId: CASE_ID,
      locale: "de",
      idempotencyKey: `chat:${TURN_ID}`,
    })
    expect(d.addMessage).toHaveBeenCalledWith(CASE_ID, expect.objectContaining({ role: "user", content: "Welche Fristen habe ich?", idempotencyKey: `chat:${TURN_ID}` }))
    expect(result).toMatchObject({ ok: true, status: "run", caseId: CASE_ID, duplicate: false, messageFiled: true })
  })

  it("maps an onboarding service to its case module when opening the conversation", async () => {
    const d = deps()
    await startChatTurn({ message: "Meine Steuer", serviceId: "steuer" }, d.value)
    expect(d.createCase).toHaveBeenCalledWith(expect.objectContaining({ module: "steuererklaerung", intent: "explanation" }))
  })

  it("falls back to general for an unknown service id", async () => {
    const d = deps()
    await startChatTurn({ message: "Hallo", serviceId: "not-a-service" }, d.value)
    expect(d.createCase).toHaveBeenCalledWith(expect.objectContaining({ module: "general", intent: "explanation" }))
  })

  it("continues an existing conversation without opening a second case", async () => {
    const d = deps()
    const result = await startChatTurn({ message: "Und danach?", caseId: CASE_ID }, d.value)
    expect(d.getMine).toHaveBeenCalledWith(CASE_ID)
    expect(d.createCase).not.toHaveBeenCalled()
    expect(d.createRun).toHaveBeenCalledWith(expect.objectContaining({ caseId: CASE_ID, locale: "bg" }))
    expect(result).toMatchObject({ ok: true, caseId: CASE_ID })
  })

  it("ignores serviceId when continuing an existing case", async () => {
    const d = deps()
    await startChatTurn({ message: "Weiter", caseId: CASE_ID, serviceId: "documents" }, d.value)
    expect(d.createCase).not.toHaveBeenCalled()
    expect(d.createRun).toHaveBeenCalledWith(expect.objectContaining({ caseId: CASE_ID }))
  })

  it("reports a foreign or missing case as CASE_NOT_FOUND and files nothing", async () => {
    const getMine = vi.fn(async () => ({ data: null, error: "not found" }))
    const d = deps({ getMine })
    const result = await startChatTurn({ message: "x", caseId: CASE_ID, fields: { tax_year: "2024" } }, d.value)
    expect(result).toEqual({ ok: false, code: "CASE_NOT_FOUND" })
    expect(d.addMessage).not.toHaveBeenCalled()
    expect(d.addFacts).not.toHaveBeenCalled()
    expect(d.createRun).not.toHaveBeenCalled()
  })

  it("asks for the missing data first and creates no run yet", async () => {
    const getMissingInformation = vi.fn(async () => ({ data: { missingFactKeys: ["tax_year"] }, error: null }))
    const d = deps({ getMissingInformation })
    const result = await startChatTurn({ message: "Steuer", caseId: CASE_ID }, d.value)
    expect(result).toEqual({ ok: true, status: "missing_fields", caseId: CASE_ID, fields: [{ key: "tax_year" }] })
    expect(d.createRun).not.toHaveBeenCalled()
  })

  it("stores the answers, then continues to the run once nothing is missing", async () => {
    const d = deps()
    const result = await startChatTurn({ message: "Steuer", caseId: CASE_ID, clientTurnId: TURN_ID, fields: { tax_year: " 2024 " } }, d.value)
    expect(d.addFacts).toHaveBeenCalledWith(CASE_ID, [expect.objectContaining({ key: "tax_year", value: "2024" })])
    expect(result).toMatchObject({ ok: true, status: "run" })
  })

  it("drops answers for keys no module asks for, so nothing arbitrary is written", async () => {
    const d = deps()
    await startChatTurn({ message: "x", caseId: CASE_ID, fields: { is_admin: "true" } }, d.value)
    expect(d.addFacts).not.toHaveBeenCalled()
  })

  it("stops with FIELDS_NOT_SAVED when the answers cannot be stored", async () => {
    const addFacts = vi.fn(async () => ({ data: null, error: "rls" }))
    const d = deps({ addFacts })
    expect(await startChatTurn({ message: "x", caseId: CASE_ID, fields: { tax_year: "2024" } }, d.value)).toEqual({ ok: false, code: "FIELDS_NOT_SAVED" })
    expect(d.createRun).not.toHaveBeenCalled()
  })

  it("still reports a case the engine rejects as CASE_NOT_FOUND", async () => {
    const createRun = vi.fn(async () => ({ data: null, error: "x", code: "CASE_NOT_FOUND" }))
    const d = deps({ createRun })
    expect(await startChatTurn({ message: "x", caseId: CASE_ID }, d.value)).toEqual({ ok: false, code: "CASE_NOT_FOUND" })
  })

  it("never opens a case or a run for an empty message", async () => {
    const d = deps()
    expect(await startChatTurn({ message: "   " }, d.value)).toEqual({ ok: false, code: "INVALID_CHAT_REQUEST" })
    expect(d.createCase).not.toHaveBeenCalled()
    expect(d.createRun).not.toHaveBeenCalled()
  })

  it("stops when the case cannot be opened, without creating a run", async () => {
    const createCase = vi.fn(async () => ({ data: null, error: "down" }))
    const d = deps({ createCase })
    expect(await startChatTurn({ message: "x" }, d.value)).toEqual({ ok: false, code: "CASE_UNAVAILABLE" })
    expect(d.createRun).not.toHaveBeenCalled()
  })

  it("maps an engine failure to RUN_UNAVAILABLE", async () => {
    const createRun = vi.fn(async () => ({ data: null, error: "boom", code: "ENGINE_UNAVAILABLE" }))
    const d = deps({ createRun })
    expect(await startChatTurn({ message: "x" }, d.value)).toMatchObject({
      ok: false,
      code: "RUN_UNAVAILABLE",
      engineCode: "ENGINE_UNAVAILABLE",
    })
  })

  it("keeps the conversation when the engine refuses the run", async () => {
    const createRun = vi.fn(async () => ({ data: null, error: "permission denied for table agent_runs", code: "42501" }))
    const d = deps({ createRun })
    const turn = await startChatTurn({ message: "x" }, d.value)
    expect(turn.ok).toBe(false)
    if (turn.ok) return
    expect(turn.code).toBe("RUN_UNAVAILABLE")
    expect(typeof turn.caseId).toBe("string")
    expect(turn.messageFiled).toBe(true)
    expect(turn.engineCode).toBe("42501")
  })

  it("keeps the turn when only the message could not be filed", async () => {
    const addMessage = vi.fn(async () => ({ data: null, error: "rls" }))
    const d = deps({ addMessage })
    expect(await startChatTurn({ message: "x" }, d.value)).toMatchObject({ ok: true, messageFiled: false })
  })

  it("passes a duplicate send through as a duplicate, not a second run", async () => {
    const createRun = vi.fn(async () => ({ data: { run, duplicate: true }, error: null }))
    const d = deps({ createRun })
    expect(await startChatTurn({ message: "x", caseId: CASE_ID, clientTurnId: TURN_ID }, d.value)).toMatchObject({ ok: true, duplicate: true })
  })
})
