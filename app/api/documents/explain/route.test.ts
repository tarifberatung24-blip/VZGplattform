import { beforeEach, describe, expect, it, vi } from "vitest"

const DOC = "6f1c1c5e-8d0b-4c53-9a53-0d4c2c1d9a11"

const validAnswer = {
  senderType: "tax_office",
  senderName: "Finanzamt Saarlouis",
  subject: "Steuerbescheid 2025",
  meaning: "Обяснение на писмото.",
  deadline: "2026-12-20",
  deadlineEvidence: "innerhalb eines Monats",
  urgency: "medium",
  consequences: "Нищо не се случва.",
  legalBasis: "§ 60 SGB |, § 66 SGB",
  options: [],
  nextSteps: ["Провери сумата."],
  replyNeeded: false,
  replyDraftDe: "Sehr geehrte Damen und Herren, ...",
  confidence: 0.9,
}

const state = vi.hoisted(() => ({
  user: { id: "user-1" } as null | { id: string },
  /** Document rows by `${id}|${household}`; RLS + household filter decide what a user sees. */
  documents: new Map<string, { id: string; mime_type: string; storage_path: string; extracted_text: string | null }>(),
  household: "household-1",
  stored: [] as Array<{ result: unknown; created_at: string }>,
  inserts: [] as Array<Record<string, unknown>>,
  aiCalls: [] as string[],
  aiError: null as null | Error,
  draft: "Sehr geehrte Damen und Herren,\n\nich reiche die Unterlagen nach." as string | null,
  draftCalls: [] as string[],
  aiAnswer: null as unknown,
  rateAllowed: true,
  errors: [] as string[],
  extractCalls: [] as string[],
  ocrText: "" as string,
  file: null as null | Blob,
  ocrConfidence: 0.9,
  ocrComplete: true,
  tooManyPages: false,
  updates: [] as Array<Record<string, unknown>>,
  removed: [] as string[],
}))

function builder(table: string) {
  const filters: Record<string, unknown> = {}
  const chain: Record<string, unknown> = {}
  const self = () => chain
  Object.assign(chain, {
    select: self,
    order: self,
    is: self,
    update: (row: Record<string, unknown>) => { if (table === "documents") state.updates.push(row); return chain },
    eq: (column: string, value: unknown) => { filters[column] = value; return chain },
    maybeSingle: async () => {
      if (table !== "documents") return { data: null, error: null }
      return { data: state.documents.get(`${filters.id}|${filters.household_id}`) ?? null, error: null }
    },
    limit: async () => ({
      data: filters.user_id === state.user?.id
        ? state.stored.filter((row) => !filters["result->>locale"] || (row.result as { locale?: string }).locale === filters["result->>locale"])
        : [],
      error: null,
    }),
    insert: async (row: Record<string, unknown>) => { if (table === "document_analysis_results") state.inserts.push(row); return { error: null } },
  })
  return chain
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    from: (table: string) => builder(table),
    storage: {
      from: () => ({
        download: async () => (state.file ? { data: state.file, error: null } : { data: null, error: { message: "none" } }),
        remove: async (paths: string[]) => { state.removed.push(...paths); return { data: [], error: null } },
      }),
    },
  }),
}))
vi.mock("@/lib/supabase/household", () => ({ ensureHousehold: async () => state.household }))
vi.mock("@/lib/office/supabase/record-audit-event", () => ({ recordAuditEvent: async () => true }))
vi.mock("@/lib/rate-limit-durable", () => ({
  checkRateLimitDurable: async () => (state.rateAllowed ? { allowed: true, remaining: 1, retryAfter: 0 } : { allowed: false, remaining: 0, retryAfter: 60 }),
}))
vi.mock("@/lib/letters/letter-text", () => ({
  LOW_OCR_CONFIDENCE: 0.6,
  extractLetterText: async (_bytes: Uint8Array, mime: string) => {
    state.extractCalls.push(mime)
    if (state.tooManyPages) return { status: "too_many_pages", scannedPages: 12 }
    return state.ocrText ? { status: "extracted", text: state.ocrText, source: "ocr", ocrConfidence: state.ocrConfidence, complete: state.ocrComplete } : { status: "no_text" }
  },
}))
vi.mock("@/lib/letters/explainer-ai", () => ({
  letterExplainerProviderLabel: () => "groq:test",
  draftReplyWithAi: async (text: string) => {
    state.draftCalls.push(text)
    return state.draft
  },
  explainLetterWithAi: async (text: string) => {
    state.aiCalls.push(text)
    if (state.aiError) throw state.aiError
    return state.aiAnswer
  },
}))

import { POST } from "./route"

const call = (body: unknown) => POST(new Request("https://test.local/api/documents/explain", { method: "POST", body: JSON.stringify(body) }))

beforeEach(() => {
  state.user = { id: "user-1" }
  state.household = "household-1"
  state.documents = new Map([[`${DOC}|household-1`, { id: DOC, mime_type: "application/pdf", storage_path: "p", extracted_text: "SECRET LETTER TEXT" }]])
  state.stored = []
  state.inserts = []
  state.aiCalls = []
  state.aiError = null
  state.draft = "Sehr geehrte Damen und Herren,\n\nich reiche die Unterlagen nach."
  state.draftCalls = []
  state.aiAnswer = validAnswer
  state.rateAllowed = true
  state.errors = []
  state.extractCalls = []
  state.ocrText = ""
  state.file = null
  state.ocrConfidence = 0.9
  state.ocrComplete = true
  state.tooManyPages = false
  state.updates = []
  state.removed = []
  vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => { state.errors.push(args.map(String).join(" ")) })
  vi.spyOn(console, "log").mockImplementation((...args: unknown[]) => { state.errors.push(args.map(String).join(" ")) })
})

describe("POST /api/documents/explain", () => {
  it("explains the owner's letter once, stores it, and never logs the text", async () => {
    const response = await call({ documentId: DOC, locale: "bg" })
    expect(response.status).toBe(200)
    const payload = await response.json()
    expect(payload.status).toBe("ready")
    expect(payload.result.kind).toBe("letter_explanation")
    expect(payload.result.locale).toBe("bg")
    expect(payload.result.explanation.senderType).toBe("tax_office")
    expect(state.inserts).toHaveLength(1)
    expect(state.inserts[0]).toMatchObject({ document_id: DOC, user_id: "user-1", source: "ai" })
    expect(state.errors.join("\n")).not.toContain("SECRET LETTER TEXT")
  })

  it("keeps the book of a quoted law: OCR reads SGB I as SGB | and the model may cut it", async () => {
    state.documents = new Map([[`${DOC}|household-1`, { id: DOC, mime_type: "image/jpeg", storage_path: "p", extracted_text: null }]])
    state.file = new Blob(["x"])
    state.ocrText = "Mitwirkung nach § 60 SGB | und § 66 SGB | ganz versagt."
    const payload = await (await call({ documentId: DOC, locale: "bg" })).json()
    expect(state.aiCalls[0]).toContain("§ 60 SGB I und § 66 SGB I")
    expect(payload.result.explanation.legalBasis).toBe("§ 60 SGB I, § 66 SGB I")
  })

  it("adds the missing German draft to an explanation stored without one, once", async () => {
    await call({ documentId: DOC, locale: "de" })
    const stored = JSON.parse(JSON.stringify(state.inserts[0].result))
    stored.explanation.replyDraftDe = null
    state.stored = [{ result: stored, created_at: "2026-12-11T00:00:00Z" }]
    state.inserts = []
    state.aiCalls = []
    const payload = await (await call({ documentId: DOC, locale: "de" })).json()
    expect(payload.result.explanation.replyDraftDe).toContain("ich reiche die Unterlagen nach")
    expect(state.draftCalls).toEqual(["SECRET LETTER TEXT"])
    expect(state.aiCalls).toHaveLength(0)
    expect(state.inserts).toHaveLength(1)
    // A model that gives no draft leaves the stored explanation as it was.
    state.draft = null
    state.inserts = []
    const again = await (await call({ documentId: DOC, locale: "de" })).json()
    expect(again.result.explanation.replyDraftDe).toBeNull()
    expect(state.inserts).toHaveLength(0)
  })

  it("returns the stored explanation without calling the AI again", async () => {
    await call({ documentId: DOC, locale: "de" })
    state.stored = [{ result: state.inserts[0].result, created_at: "2026-12-11T00:00:00Z" }]
    state.aiCalls = []
    const response = await call({ documentId: DOC, locale: "de" })
    expect(response.status).toBe(200)
    expect((await response.json()).stored).toBe(true)
    expect(state.aiCalls).toHaveLength(0)
  })

  it("answers 403 for another user's letter (company staff included) and never reads it", async () => {
    state.user = { id: "staff-1" }
    state.household = "household-of-staff"
    const response = await call({ documentId: DOC, locale: "de" })
    expect(response.status).toBe(403)
    expect(state.aiCalls).toHaveLength(0)
    expect(state.inserts).toHaveLength(0)
  })

  it("needs a signed-in user and a valid id", async () => {
    expect((await call({ documentId: "nope" })).status).toBe(400)
    state.user = null
    expect((await call({ documentId: DOC })).status).toBe(401)
  })

  it("answers 400, not 500, for a JSON body that is not an object", async () => {
    for (const body of [null, "text", 42, [DOC]]) {
      const response = await call(body)
      expect(response.status).toBe(400)
      expect(await response.json()).toMatchObject({ code: "LETTER_REQUEST_INVALID" })
    }
  })

  it("rate limits generation per user", async () => {
    state.rateAllowed = false
    const response = await call({ documentId: DOC, locale: "bg" })
    expect(response.status).toBe(429)
    expect(response.headers.get("Retry-After")).toBe("60")
    expect(state.aiCalls).toHaveLength(0)
  })

  it("degrades gracefully without an AI key or with an invalid answer", async () => {
    state.aiError = new Error("AI_PROVIDER_NOT_CONFIGURED")
    let response = await call({ documentId: DOC, locale: "bg" })
    expect(response.status).toBe(503)
    expect(await response.json()).toMatchObject({ status: "unavailable", code: "AI_PROVIDER_NOT_CONFIGURED" })
    state.aiError = null
    state.aiAnswer = { senderType: "alien" }
    response = await call({ documentId: DOC, locale: "bg" })
    expect(await response.json()).toMatchObject({ status: "unavailable", code: "AI_INVALID_ANSWER" })
    expect(state.inserts).toHaveLength(0)
  })

  it("reports a scan without text instead of guessing", async () => {
    state.documents = new Map([[`${DOC}|household-1`, { id: DOC, mime_type: "image/jpeg", storage_path: "p", extracted_text: null }]])
    const response = await call({ documentId: DOC, locale: "bg" })
    expect(response.status).toBe(422)
    expect((await response.json()).status).toBe("no_text")
    expect(state.aiCalls).toHaveLength(0)
  })

  it("reads a phone photo of a letter with OCR and explains it", async () => {
    state.documents = new Map([[`${DOC}|household-1`, { id: DOC, mime_type: "image/jpeg", storage_path: "p", extracted_text: null }]])
    state.file = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: "image/jpeg" })
    state.ocrText = "Sehr geehrte Damen und Herren, bitte zahlen Sie bis zum 20.12.2026."
    const response = await call({ documentId: DOC, locale: "bg" })
    expect(response.status).toBe(200)
    expect((await response.json()).status).toBe("ready")
    expect(state.extractCalls).toEqual(["image/jpeg"])
    expect(state.aiCalls).toEqual([state.ocrText])
    expect(state.errors.join("\n")).not.toContain("Sehr geehrte")
    // Once explained, the text is kept and the photo itself is deleted.
    expect(state.inserts[0].result).toMatchObject({ readingConfidence: 0.9 })
    expect(state.updates).toEqual([{ extracted_text: state.ocrText, extraction_status: "extracted" }])
    expect(state.removed).toEqual(["p"])
  })

  it("keeps the original when a scanned page gave no text", async () => {
    state.documents = new Map([[`${DOC}|household-1`, { id: DOC, mime_type: "application/pdf", storage_path: "p", extracted_text: null }]])
    state.file = new Blob([new Uint8Array([0x25])], { type: "application/pdf" })
    state.ocrText = "Sehr geehrte Damen und Herren, bitte zahlen Sie bis zum 20.12.2026."
    state.ocrComplete = false
    const response = await call({ documentId: DOC, locale: "bg" })
    expect(response.status).toBe(200)
    expect(state.updates).toHaveLength(1)
    expect(state.removed).toHaveLength(0)
  })

  it("keeps the photo when the explanation fails, so the user can try again", async () => {
    state.documents = new Map([[`${DOC}|household-1`, { id: DOC, mime_type: "image/jpeg", storage_path: "p", extracted_text: null }]])
    state.file = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: "image/jpeg" })
    state.ocrText = "Sehr geehrte Damen und Herren, bitte zahlen Sie bis zum 20.12.2026."
    state.aiError = new Error("boom")
    const response = await call({ documentId: DOC, locale: "bg" })
    expect(response.status).toBe(503)
    expect(state.updates).toHaveLength(0)
    expect(state.removed).toHaveLength(0)
  })

  it("keeps the first reading's confidence cap for another language once the photo is gone", async () => {
    await call({ documentId: DOC, locale: "de" })
    state.stored = [{ result: { ...(state.inserts[0].result as object), readingConfidence: 0.4 }, created_at: "2026-12-13T10:00:00Z" }]
    const response = await call({ documentId: DOC, locale: "bg" })
    expect(response.status).toBe(200)
    expect((await response.json()).result.explanation.confidence).toBe(0.4)
    expect(state.removed).toHaveLength(0)
  })

  it("caps the stored confidence at the OCR's and records it with the explanation", async () => {
    state.documents = new Map([[`${DOC}|household-1`, { id: DOC, mime_type: "image/png", storage_path: "p", extracted_text: null }]])
    state.file = new Blob([new Uint8Array([0x89])], { type: "image/png" })
    state.ocrText = "Bitte zahlen Sie den offenen Betrag von 120 Euro bis zum 20.12.2026."
    state.ocrConfidence = 0.4
    const response = await call({ documentId: DOC, locale: "bg" })
    expect(response.status).toBe(200)
    expect((await response.json()).result.explanation.confidence).toBe(0.4)
    expect(state.inserts[0].result).toMatchObject({ readingConfidence: 0.4 })
  })

  it("asks for fewer pages instead of explaining part of a long scan", async () => {
    state.documents = new Map([[`${DOC}|household-1`, { id: DOC, mime_type: "application/pdf", storage_path: "p", extracted_text: null }]])
    state.file = new Blob([new Uint8Array([0x25])], { type: "application/pdf" })
    state.tooManyPages = true
    const response = await call({ documentId: DOC, locale: "bg" })
    expect(response.status).toBe(422)
    expect(await response.json()).toMatchObject({ status: "too_many_pages", code: "LETTER_TOO_MANY_PAGES" })
    expect(state.aiCalls).toHaveLength(0)
  })
})
