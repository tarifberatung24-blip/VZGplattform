import { describe, expect, it, vi } from "vitest"
import { CaseEngineRepository } from "../repository"

const CASE_ID = "a0000000-0000-4000-8000-0000000000c1"
const DOC = "d0000000-0000-4000-8000-0000000000d1"
const OTHER = "d0000000-0000-4000-8000-0000000000d2"

const stored = {
  kind: "letter_explanation",
  version: 1,
  locale: "bg",
  provider: "test",
  explanation: {
    senderType: "jobcenter", senderName: "Jobcenter", subject: "Mitwirkung", meaning: "Искат документи.", deadline: "2027-01-05",
    deadlineEvidence: "", urgency: "medium", consequences: "", nextSteps: ["Съберете документите"], replyDraftDe: null, confidence: 0.9,
  },
}

/** A client whose tables return what the test sets; the filters it receives are recorded. */
function fakeClient(tables: { analysis: Record<string, unknown[]>; documents: Record<string, string | null> }, seen: Array<[string, string, unknown]>) {
  return {
    from(table: string) {
      const filters: Record<string, unknown> = {}
      const chain: Record<string, unknown> = {}
      Object.assign(chain, {
        select: () => chain,
        order: () => chain,
        eq: (column: string, value: unknown) => { filters[column] = value; seen.push([table, column, value]); return chain },
        limit: async () => ({ data: (tables.analysis[String(filters.document_id)] ?? []).map((result) => ({ result, created_at: "x" })), error: null }),
        maybeSingle: async () => ({ data: String(filters.id) in tables.documents ? { extracted_text: tables.documents[String(filters.id)] } : null, error: null }),
      })
      return chain
    },
  }
}

function repository(client: unknown, facts: Array<{ key: string; value: string }>) {
  const repo = new CaseEngineRepository(client as never, "owner-1")
  vi.spyOn(repo, "getMine").mockResolvedValue({ data: { id: CASE_ID } as never, error: null })
  vi.spyOn(repo, "listFacts").mockResolvedValue({ data: facts as never, error: null })
  return repo
}

describe("CaseEngineRepository.loadLetterMaterial", () => {
  it("returns the explanation and the kept text of the letters linked to the case, own rows only", async () => {
    const seen: Array<[string, string, unknown]> = []
    const client = fakeClient({ analysis: { [DOC]: [stored] }, documents: { [DOC]: "Text des Schreibens § 66 SGB I" } }, seen)
    const result = await repository(client, [
      { key: "letter_document_id", value: DOC },
      { key: "recipient_institution", value: "Jobcenter" },
    ]).loadLetterMaterial(CASE_ID)
    expect(result.error).toBeNull()
    expect(result.data).toEqual([{ documentId: DOC, locale: "bg", explanation: expect.objectContaining({ senderName: "Jobcenter", deadline: "2027-01-05" }), text: "Text des Schreibens § 66 SGB I" }])
    expect(seen).toContainEqual(["document_analysis_results", "user_id", "owner-1"])
  })

  it("skips a link without a stored explanation, ignores non-ids, and returns nothing without links", async () => {
    const client = fakeClient({ analysis: { [DOC]: [stored] }, documents: { [DOC]: null } }, [])
    const material = await repository(client, [
      { key: "letter_document_id", value: OTHER },
      { key: "letter_document_id", value: "not-a-uuid" },
      { key: "letter_document_id", value: DOC },
    ]).loadLetterMaterial(CASE_ID)
    expect(material.data?.map((item) => item.documentId)).toEqual([DOC])
    expect(material.data?.[0].text).toBe("")
    expect((await repository(client, []).loadLetterMaterial(CASE_ID)).data).toEqual([])
  })
})
