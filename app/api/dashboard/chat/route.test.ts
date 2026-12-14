import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

/**
 * Chat-first dashboard API: authentication, file validation, silent storage
 * under the client's account, agent-run creation, the inline missing-fields
 * prompt and the gated-off fallback.
 *
 * The session boundaries (`createCaseEngine`, `createAgentRunService`, the
 * admin storage client) are mocked; the real case document intake
 * (`saveDocumentIntake`, byte-signature validation, storage path) runs for
 * real, so the storage path asserted here is the one production would write.
 * All fixtures are synthetic.
 */

vi.mock("server-only", () => ({}))

const CASE_ID = "22222222-2222-4222-8222-222222222222"
const RUN_ID = "11111111-1111-4111-8111-111111111111"
const MESSAGE_ID = "55555555-5555-4555-8555-555555555555"

const state = vi.hoisted(() => ({
  signedIn: true,
  schemaReady: true,
  missing: [] as string[],
  uploads: [] as string[],
  repository: {
    getMine: vi.fn(),
    createCase: vi.fn(),
    addMessage: vi.fn(),
    addFacts: vi.fn(),
    getMissingInformation: vi.fn(),
    attachSourceDocument: vi.fn(),
    appendAudit: vi.fn(),
    listMessages: vi.fn(),
  },
  service: {
    createRun: vi.fn(),
    getRunHistory: vi.fn(),
    dispatch: vi.fn(),
    cases: { listMessages: vi.fn() },
  },
}))

vi.mock("@/lib/horizon/case", () => ({
  createCaseEngine: async () => ({
    repository: state.signedIn ? state.repository : null,
    userId: state.signedIn ? "user-1" : null,
    configured: true,
  }),
}))

vi.mock("@/lib/horizon/agent-runs", () => ({
  createAgentRunService: async () => ({
    service: state.signedIn ? state.service : null,
    userId: state.signedIn ? "user-1" : null,
    configured: true,
    schemaReady: state.signedIn ? state.schemaReady : false,
  }),
}))

vi.mock("@/lib/office/supabase/admin", () => ({
  createAdminClient: () => ({
    storage: {
      from: () => ({
        upload: async (path: string) => {
          state.uploads.push(path)
          return { error: null }
        },
        remove: async () => ({ error: null }),
      }),
    },
    from: () => ({ delete: () => ({ eq: () => ({ eq: async () => ({ error: null }) }) }) }),
  }),
}))

vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: () => ({ allowed: true, retryAfter: 0 }) }))

import { GET, POST } from "./route"

const pdfBytes = new TextEncoder().encode("%PDF-1.7\n% synthetic chat fixture\n")
const pdf = (name = "bescheid.pdf") => new File([pdfBytes], name, { type: "application/pdf" })

function post(fields: Record<string, string | File>) {
  const form = new FormData()
  for (const [key, value] of Object.entries(fields)) form.set(key, value)
  return POST(new Request("https://test.local/api/dashboard/chat", { method: "POST", body: form }))
}

const poll = (runId = RUN_ID, locale = "de") => GET(new Request(`https://test.local/api/dashboard/chat?runId=${runId}&locale=${locale}`))

beforeEach(() => {
  vi.stubEnv("HORIZON_CHAT_RUNS_ENABLED", "true")
  state.signedIn = true
  state.schemaReady = true
  state.uploads = []
  for (const fn of Object.values(state.repository)) fn.mockReset()
  state.service.createRun.mockReset()
  state.service.getRunHistory.mockReset()
  state.service.dispatch.mockReset()
  state.service.cases.listMessages.mockReset()

  state.repository.getMine.mockResolvedValue({ data: { id: CASE_ID, module: "unterlagen_erklaeren" }, error: null })
  state.repository.createCase.mockResolvedValue({ data: { id: CASE_ID }, error: null })
  state.repository.addMessage.mockResolvedValue({ data: { id: "m1" }, error: null })
  state.repository.addFacts.mockResolvedValue({ data: [], error: null })
  state.repository.getMissingInformation.mockImplementation(async () => ({
    data: { missingFactKeys: state.missing, unconfirmedCriticalFactKeys: [], complete: state.missing.length === 0 },
    error: null,
  }))
  state.missing = []
  state.repository.attachSourceDocument.mockImplementation(async (input: { path: string }) => ({
    data: { id: "33333333-3333-4333-8333-333333333333", path: input.path, sha256: "abc" },
    error: null,
  }))
  state.repository.appendAudit.mockResolvedValue({ data: {}, error: null })
  state.service.createRun.mockResolvedValue({ data: { run: { id: RUN_ID }, duplicate: false }, error: null })
  state.service.dispatch.mockResolvedValue({})
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("POST /api/dashboard/chat", () => {
  it("requires a session and writes nothing without one", async () => {
    state.signedIn = false
    const response = await post({ file: pdf() })
    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ code: "AUTHENTICATION_REQUIRED" })
    expect(state.uploads).toHaveLength(0)
    expect(state.repository.createCase).not.toHaveBeenCalled()
  })

  it("rejects an empty turn", async () => {
    const response = await post({ locale: "bg" })
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ code: "CHAT_EMPTY" })
  })

  it("rejects a file type outside the bucket allowlist before anything is written", async () => {
    const response = await post({ file: new File(["hello"], "notes.txt", { type: "text/plain" }) })
    expect(response.status).toBe(415)
    expect(await response.json()).toEqual({ code: "FILE_TYPE_NOT_ALLOWED" })
    expect(state.repository.createCase).not.toHaveBeenCalled()
    expect(state.uploads).toHaveLength(0)
  })

  it("rejects a file whose bytes do not match its type", async () => {
    const response = await post({ file: new File(["not a pdf"], "fake.pdf", { type: "application/pdf" }) })
    expect(response.status).toBe(415)
    expect(await response.json()).toEqual({ code: "FILE_INVALID_SIGNATURE" })
  })

  it("rejects a file over the size limit", async () => {
    const big = new Uint8Array(10 * 1024 * 1024 + 1)
    big.set(pdfBytes)
    const response = await post({ file: new File([big], "big.pdf", { type: "application/pdf" }) })
    expect(response.status).toBe(413)
    expect(await response.json()).toEqual({ code: "FILE_TOO_LARGE" })
  })

  it("stores the upload under the client's user id and case, then creates an agent run", async () => {
    const response = await post({ file: pdf(), locale: "de" })
    expect(response.status).toBe(202)
    expect(await response.json()).toEqual({ status: "processing", caseId: CASE_ID, runId: RUN_ID })

    expect(state.uploads).toHaveLength(1)
    expect(state.uploads[0]?.startsWith(`user-1/${CASE_ID}/`)).toBe(true)
    expect(state.repository.createCase).toHaveBeenCalledWith(expect.objectContaining({ module: "unterlagen_erklaeren", intent: "explanation", uiLocale: "de" }))
    expect(state.service.createRun).toHaveBeenCalledWith(expect.objectContaining({
      caseId: CASE_ID,
      documentIds: ["33333333-3333-4333-8333-333333333333"],
      locale: "de",
      idempotencyKey: "dashboard-chat:33333333-3333-4333-8333-333333333333",
    }))
  })

  it("reuses the caller's existing case and refuses a foreign one", async () => {
    await post({ message: "Was bedeutet das?", caseId: CASE_ID })
    expect(state.repository.createCase).not.toHaveBeenCalled()
    expect(state.repository.addMessage).toHaveBeenCalledWith(CASE_ID, expect.objectContaining({ role: "user", content: "Was bedeutet das?" }))

    state.repository.getMine.mockResolvedValueOnce({ data: null, error: "Case not found" })
    const foreign = await post({ message: "x", caseId: "99999999-9999-4999-8999-999999999999" })
    expect(foreign.status).toBe(404)
  })

  it("asks inline for missing required data instead of starting a run", async () => {
    state.missing = ["tax_year"]
    const response = await post({ file: pdf() })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: "missing_fields", caseId: CASE_ID, fields: [{ key: "tax_year" }] })
    expect(state.service.createRun).not.toHaveBeenCalled()
  })

  it("stores only known inline answers as facts", async () => {
    await post({ caseId: CASE_ID, fields: JSON.stringify({ tax_year: "2025", owner_id: "evil" }) })
    expect(state.repository.addFacts).toHaveBeenCalledWith(CASE_ID, [{ key: "tax_year", value: "2025" }])
  })

  it("falls back in-chat, with the document stored, when chat runs are gated off", async () => {
    vi.stubEnv("HORIZON_CHAT_RUNS_ENABLED", "")
    const response = await post({ file: pdf() })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: "fallback", caseId: CASE_ID, reason: "CHAT_RUNS_DISABLED" })
    expect(state.uploads).toHaveLength(1)
    expect(state.service.createRun).not.toHaveBeenCalled()
  })

  it("falls back in-chat when the agent-runs migration is not applied", async () => {
    state.schemaReady = false
    const response = await post({ file: pdf() })
    expect(await response.json()).toEqual({ status: "fallback", caseId: CASE_ID, reason: "ENGINE_MIGRATION_NOT_APPLIED" })
  })
})

describe("GET /api/dashboard/chat", () => {
  const history = (run: Record<string, unknown>, steps: unknown[] = []) => ({
    data: { run: { id: RUN_ID, caseId: CASE_ID, status: "completed", errorCode: null, objective: "x", ...run }, steps, events: [] },
    error: null,
  })

  it("requires a session", async () => {
    state.signedIn = false
    expect((await poll()).status).toBe(401)
  })

  it("returns the explanation with exactly three next steps", async () => {
    state.service.getRunHistory.mockResolvedValue(history({}, [{ status: "completed", outputReference: { kind: "assistant_message", messageId: MESSAGE_ID } }]))
    state.service.cases.listMessages.mockResolvedValue({
      data: [{ id: MESSAGE_ID, content: "Eine Mahnung.\n1. Zahlen\n2. Prüfen\n3. Aufbewahren\n4. Extra" }],
      error: null,
    })
    const body = await (await poll()).json()
    expect(body.status).toBe("answered")
    expect(body.answer.explanation).toBe("Eine Mahnung.")
    expect(body.answer.nextSteps).toEqual(["Zahlen", "Prüfen", "Aufbewahren"])
  })

  it("starts one bounded dispatch pass for a queued run when the flag is on", async () => {
    state.service.getRunHistory.mockResolvedValue(history({ status: "queued" }))
    const body = await (await poll()).json()
    expect(state.service.dispatch).toHaveBeenCalledWith({ runLimit: 1, eventLimit: 5 })
    expect(body).toEqual({ status: "processing", runId: RUN_ID })
  })

  it("shows a fallback when the assistant step is not configured", async () => {
    state.service.getRunHistory.mockResolvedValue(history({ status: "failed" }, [{ status: "failed", errorCode: "ENGINE_NOT_CONFIGURED" }]))
    expect(await (await poll()).json()).toEqual({ status: "fallback", runId: RUN_ID, reason: "ENGINE_NOT_CONFIGURED" })
  })

  it("reports a run that waits for the client's decision", async () => {
    state.service.getRunHistory.mockResolvedValue(history({ status: "awaiting_approval" }))
    expect(await (await poll()).json()).toEqual({ status: "awaiting_approval", runId: RUN_ID })
  })

  it("treats an unknown or malformed run id as missing", async () => {
    expect((await poll("not-a-uuid")).status).toBe(404)
    state.service.getRunHistory.mockResolvedValue({ data: null, error: "Run not found" })
    expect((await poll()).status).toBe(404)
  })
})
