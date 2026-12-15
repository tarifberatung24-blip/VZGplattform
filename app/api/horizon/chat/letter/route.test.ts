import { beforeEach, describe, expect, it, vi } from "vitest"

/**
 * The route files an explanation the existing explainer already stored. Session,
 * case repository and the stored-explanation read are mocked; the layout is
 * covered in `lib/chat/letter-message.test.ts`.
 */

const state = vi.hoisted(() => ({
  signedIn: true,
  repository: { getMine: vi.fn(), createCase: vi.fn(), addMessage: vi.fn(), addFacts: vi.fn() },
  stored: vi.fn(),
}))

vi.mock("@/lib/horizon/case", () => ({
  createCaseEngine: async () => ({
    userId: state.signedIn ? "owner-1" : null,
    repository: state.signedIn ? state.repository : null,
    configured: true,
  }),
}))
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }))
vi.mock("@/lib/letters/stored", () => ({
  CASE_LETTER_FACT_KEY: "letter_document_id",
  loadStoredLetterExplanation: (...args: unknown[]) => state.stored(...args),
}))

import { POST } from "./route"

const CASE_ID = "22222222-2222-4222-8222-222222222222"
const DOC_ID = "33333333-3333-4333-8333-333333333333"
const explanation = {
  senderType: "jobcenter", senderName: "Jobcenter", subject: "Unterlagen", meaning: "Те искат документи.", deadline: null,
  deadlineEvidence: "", urgency: "low", consequences: "", legalBasis: "", options: [], nextSteps: ["Изпратете ги"], replyDraftDe: null, confidence: 0.9,
}

const post = (body: unknown) => POST(new Request("http://localhost/api/horizon/chat/letter", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }))

beforeEach(() => {
  state.signedIn = true
  state.repository.getMine.mockReset().mockResolvedValue({ data: { id: CASE_ID }, error: null })
  state.repository.createCase.mockReset().mockResolvedValue({ data: { id: CASE_ID }, error: null })
  state.repository.addMessage.mockReset().mockResolvedValue({ data: { id: "m-1" }, error: null })
  state.repository.addFacts.mockReset().mockResolvedValue({ data: [], error: null })
  state.stored.mockReset().mockResolvedValue({ data: { explanation }, error: false })
})

describe("POST /api/horizon/chat/letter", () => {
  it("requires a session and touches nothing without one", async () => {
    state.signedIn = false
    expect((await post({ documentId: DOC_ID })).status).toBe(401)
    expect(state.repository.addMessage).not.toHaveBeenCalled()
  })

  it("rejects bodies that are not a request object", async () => {
    for (const body of ["null", "42", "[]", { documentId: "nope" }, { documentId: DOC_ID, extra: 1 }]) {
      expect((await post(body)).status).toBe(400)
    }
  })

  it("opens a case and files the explanation as one assistant message", async () => {
    const response = await post({ documentId: DOC_ID, locale: "bg" })
    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({ caseId: CASE_ID, messageId: "m-1" })
    expect(state.repository.createCase).toHaveBeenCalledOnce()
    const [caseId, message] = state.repository.addMessage.mock.calls[0]
    expect(caseId).toBe(CASE_ID)
    expect(message).toMatchObject({ role: "assistant", locale: "bg" })
    expect(message.idempotencyKey).toMatch(new RegExp(`^letter:${DOC_ID}:bg:[0-9a-z]+$`))
    // The letter is linked to the case, so the case assistant can read it.
    expect(state.repository.addFacts).toHaveBeenCalledWith(CASE_ID, [
      expect.objectContaining({ key: "letter_document_id", value: DOC_ID }),
    ])
    expect(message.content).toContain("Подател: Jobcenter")
  })

  it("continues the caller's own case and reports a foreign one as missing", async () => {
    expect((await post({ documentId: DOC_ID, caseId: CASE_ID })).status).toBe(201)
    expect(state.repository.createCase).not.toHaveBeenCalled()
    state.repository.getMine.mockResolvedValue({ data: null, error: "nope" })
    expect((await post({ documentId: DOC_ID, caseId: CASE_ID })).status).toBe(404)
  })

  it("answers 404 when no explanation is stored for the caller's document", async () => {
    state.stored.mockResolvedValue({ data: null, error: false })
    expect((await post({ documentId: DOC_ID })).status).toBe(404)
    expect(state.repository.addMessage).not.toHaveBeenCalled()
  })
})
