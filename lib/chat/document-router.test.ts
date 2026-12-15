import { afterEach, describe, expect, it, vi } from "vitest"
import { classifyDocumentText } from "./document-kind"
import { routeDocument, type AttachChatDocument } from "./document-router"

const CASE_ID = "22222222-2222-4222-8222-222222222222"
const DOC_ID = "33333333-3333-4333-8333-333333333333"

const letterResult = {
  kind: "letter_explanation",
  version: 1,
  locale: "bg",
  provider: "test",
  explanation: {
    senderType: "jobcenter",
    senderName: "Jobcenter",
    subject: "Mitwirkung",
    meaning: "Трябват документи.",
    deadline: null,
    deadlineEvidence: "",
    urgency: "medium",
    consequences: "",
    legalBasis: "",
    options: [],
    nextSteps: ["Изпрати документите"],
    replyDraftDe: null,
    confidence: 0.9,
  },
}

const schufaPlan = {
  entries: [],
  unreadable: [],
  empty: true,
  present: [],
  actions: [],
  notes: [],
  packVersion: "1.0.0",
  disclaimer: "Информация",
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })
}

function mockFetch(handler: (url: string, init?: RequestInit) => Response) {
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => handler(String(input), init))
  vi.stubGlobal("fetch", fn)
  return fn
}

const file = () => new File(["%PDF-1.7 synthetic"], "dokument.pdf", { type: "application/pdf" })
const okAttach = (): AttachChatDocument => vi.fn(async () => ({ ok: true, caseId: CASE_ID }))

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("classifyDocumentText", () => {
  it("recognises contracts, SCHUFA copies, invoices and official letters", () => {
    expect(classifyDocumentText("Vertragsnummer: 123\nKündigungsfrist: 3 Monate\nLaufzeit bis 2026")).toBe("contract")
    expect(classifyDocumentText("SCHUFA Datenkopie\nScore und Bonität")).toBe("schufa")
    expect(classifyDocumentText("Rechnung\nRechnungsnummer 2026-01\nBetrag fällig bis 15.01.2026")).toBe("invoice")
    expect(classifyDocumentText("Bescheid über Kindergeld\nAktenzeichen 123\nAufforderung innerhalb der Frist")).toBe("letter")
  })

  it("returns other for text without a known marker and for empty text", () => {
    expect(classifyDocumentText("Ein kurzer Text ohne Merkmale")).toBe("other")
    expect(classifyDocumentText("")).toBe("other")
  })
})

describe("routeDocument", () => {
  it("routes letter text through the existing explain flow and files it in the case", async () => {
    const attach = okAttach()
    const fetchMock = mockFetch((url) => {
      if (url === "/api/documents/extract") return json({ status: "extracted", text: "Bescheid mit Frist" })
      if (url === "/api/documents/explain") return json({ status: "ready", result: letterResult, suggestedRecipient: "team@example.de" })
      if (url === "/api/horizon/chat/letter") return json({ caseId: CASE_ID, messageId: "m-1" }, 201)
      throw new Error(`unexpected ${url}`)
    })

    const outcome = await routeDocument({
      file: file(),
      documentId: DOC_ID,
      locale: "bg",
      serviceId: "documents",
      attach,
    })

    expect(attach).toHaveBeenCalledWith(expect.objectContaining({ kind: "pdf", serviceId: "documents", locale: "bg", caseId: null }))
    expect(outcome).toMatchObject({ ok: true, kind: "letter", caseId: CASE_ID, data: { type: "letter", suggestedRecipient: "team@example.de" } })
    const urls = fetchMock.mock.calls.map(([url]) => String(url))
    expect(urls).toEqual(["/api/documents/extract", "/api/documents/explain", "/api/horizon/chat/letter"])
    const extractBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body))
    expect(extractBody).toEqual({ documentId: DOC_ID, preview: true })
    const filedBody = JSON.parse(String(fetchMock.mock.calls[2][1]?.body))
    expect(filedBody).toEqual({ documentId: DOC_ID, locale: "bg", caseId: CASE_ID })
  })

  it("routes invoices and other documents through the same explain flow", async () => {
    for (const [text, expectedKind] of [["Rechnung Rechnungsnummer 1", "invoice"], ["Sonstiges Schreiben", "other"]] as const) {
      const fetchMock = mockFetch((url) => {
        if (url === "/api/documents/extract") return json({ status: "extracted", text })
        if (url === "/api/documents/explain") return json({ status: "ready", result: letterResult, suggestedRecipient: null })
        if (url === "/api/horizon/chat/letter") return json({ caseId: CASE_ID, messageId: "m-1" }, 201)
        throw new Error(`unexpected ${url}`)
      })
      const outcome = await routeDocument({ file: file(), documentId: DOC_ID, locale: "de", attach: okAttach() })
      expect(outcome).toMatchObject({ ok: true, kind: expectedKind, data: { type: "letter" } })
      expect(fetchMock.mock.calls.map(([url]) => String(url))).toContain("/api/documents/explain")
    }
  })

  it("routes contract text through the existing contract extraction in the same case", async () => {
    const fetchMock = mockFetch((url) => {
      if (url === "/api/documents/extract") return json({ status: "extracted", text: "Vertragsnummer 7 Kündigungsfrist 3 Monate Laufzeit" })
      if (url === "/api/horizon/onboarding/contract") {
        return json({
          status: "ready",
          caseId: CASE_ID,
          fields: { provider: "Stadtwerke", contractNumber: "V-7", customerName: "Ana", startDate: null, endDate: null, noticePeriod: "3 Monate", cancellationDeadline: null },
          holderName: "Ana",
          holderDiffers: true,
        })
      }
      throw new Error(`unexpected ${url}`)
    })

    const outcome = await routeDocument({ file: file(), documentId: DOC_ID, locale: "de", attach: okAttach() })

    expect(outcome).toMatchObject({
      ok: true,
      kind: "contract",
      caseId: CASE_ID,
      data: { type: "contract", holderName: "Ana", holderDiffers: true, fields: { provider: "Stadtwerke", contractNumber: "V-7" } },
    })
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual(["/api/documents/extract", "/api/horizon/onboarding/contract"])
    const contractBody = JSON.parse(String(fetchMock.mock.calls[1][1]?.body))
    expect(contractBody).toEqual({ documentId: DOC_ID, locale: "de", caseId: CASE_ID })
  })

  it("routes SCHUFA text through the existing in-memory extract + analyze endpoints", async () => {
    const attach = okAttach()
    const fetchMock = mockFetch((url) => {
      if (url === "/api/documents/extract") return json({ status: "extracted", text: "SCHUFA Datenkopie Score" })
      if (url === "/api/schufa/extract") return json({ status: "extracted", text: "SCHUFA Datenkopie\nNegativmerkmale: Eintrag" })
      if (url === "/api/schufa/analyze") return json({ plan: schufaPlan })
      throw new Error(`unexpected ${url}`)
    })

    const outcome = await routeDocument({ file: file(), documentId: DOC_ID, locale: "bg", attach })

    expect(outcome).toMatchObject({ ok: true, kind: "schufa", caseId: CASE_ID, data: { type: "schufa", plan: schufaPlan } })
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      "/api/documents/extract",
      "/api/schufa/extract",
      "/api/schufa/analyze",
    ])
    expect(String(fetchMock.mock.calls[1][1]?.body)).toBe("[object FormData]")
    const analyzeBody = JSON.parse(String(fetchMock.mock.calls[2][1]?.body))
    expect(analyzeBody).toEqual({ text: "SCHUFA Datenkopie\nNegativmerkmale: Eintrag" })
    const attachInput = (attach as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0]
    expect(JSON.stringify(attachInput)).not.toContain("Negativmerkmale")
  })

  it("re-routes on a manual kind choice without extracting or attaching again", async () => {
    const attach = vi.fn(async () => ({ ok: true, caseId: CASE_ID }))
    const fetchMock = mockFetch((url) => {
      if (url === "/api/horizon/onboarding/contract") {
        return json({
          status: "ready",
          caseId: CASE_ID,
          fields: { provider: "Stadtwerke", contractNumber: "V-7" },
          holderName: null,
          holderDiffers: false,
        })
      }
      throw new Error(`unexpected ${url}`)
    })

    const outcome = await routeDocument({
      file: file(),
      documentId: DOC_ID,
      locale: "bg",
      caseId: CASE_ID,
      kind: "contract",
      attach,
    })

    expect(outcome).toMatchObject({ ok: true, kind: "contract", data: { type: "contract" } })
    expect(attach).not.toHaveBeenCalled()
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual(["/api/horizon/onboarding/contract"])
  })
})
