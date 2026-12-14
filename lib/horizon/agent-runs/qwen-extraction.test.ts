import { describe, expect, it, vi } from "vitest"
import { extractFactsWithQwen, QwenExtractionError } from "./qwen-extraction"
import type { DocumentPageText } from "../case/contract"

const pages: DocumentPageText[] = [
  { documentId: "a0000000-0000-4000-8000-000000000001", pageNo: 0, text: "Jahresverbrauch: 3.500 kWh", confidence: 0.99 },
]

function response(content: string): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
    status: 200,
    headers: { "content-type": "application/json" },
  })
}

const valid = {
  facts: [{
    key: "annual_consumption",
    value: "3.500 kWh",
    evidence: "Jahresverbrauch: 3.500 kWh",
    documentId: "a0000000-0000-4000-8000-000000000001",
    pageNo: 0,
    confidence: 0.98,
    critical: true,
  }],
}

describe("Qwen extraction contract", () => {
  it("accepts valid JSON and keeps only facts with exact page evidence", async () => {
    const fetchImpl = vi.fn(async () => response(JSON.stringify(valid)))
    const result = await extractFactsWithQwen(pages, new AbortController().signal, {
      endpoint: "https://extractor.example/v1/chat/completions",
      apiKey: "test-only",
      fetchImpl,
    })
    expect(result).toHaveLength(1)
    expect(result[0].key).toBe("annual_consumption")
    expect(fetchImpl).toHaveBeenCalledWith(
      "https://extractor.example/v1/chat/completions",
      expect.objectContaining({ headers: expect.objectContaining({ authorization: "Bearer test-only" }) }),
    )
  })

  it("rejects malformed JSON", async () => {
    await expect(extractFactsWithQwen(pages, new AbortController().signal, {
      endpoint: "https://extractor.example/v1/chat/completions",
      apiKey: "test-only",
      fetchImpl: vi.fn(async () => response("{broken")),
    })).rejects.toMatchObject({ code: "INVALID_JSON" })
  })

  it("rejects missing required fields", async () => {
    await expect(extractFactsWithQwen(pages, new AbortController().signal, {
      endpoint: "https://extractor.example/v1/chat/completions",
      apiKey: "test-only",
      fetchImpl: vi.fn(async () => response(JSON.stringify({ facts: [{ key: "x", value: "y" }] }))),
    })).rejects.toMatchObject({ code: "INVALID_SCHEMA" })
  })

  it("discards facts whose evidence is not present on the claimed document page", async () => {
    const result = await extractFactsWithQwen(pages, new AbortController().signal, {
      endpoint: "https://extractor.example/v1/chat/completions",
      apiKey: "test-only",
      fetchImpl: vi.fn(async () => response(JSON.stringify({
        facts: [{ ...valid.facts[0], evidence: "Vertragslaufzeit: 24 Monate" }],
      }))),
    })
    expect(result).toEqual([])
  })

  it("classifies an interrupted request without leaking upstream details", async () => {
    const controller = new AbortController()
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      controller.abort()
      const error = new Error("aborted")
      error.name = "AbortError"
      if (init?.signal?.aborted) throw error
      return response('{"facts":[]}')
    })
    await expect(extractFactsWithQwen(pages, controller.signal, {
      endpoint: "https://extractor.example/v1/chat/completions",
      apiKey: "test-only",
      fetchImpl,
    })).rejects.toBeInstanceOf(QwenExtractionError)
  })

  it("fails closed when the endpoint or key is missing", async () => {
    await expect(extractFactsWithQwen(pages, new AbortController().signal, {
      endpoint: "",
      apiKey: "",
    })).rejects.toMatchObject({ code: "NOT_CONFIGURED" })
  })
})
