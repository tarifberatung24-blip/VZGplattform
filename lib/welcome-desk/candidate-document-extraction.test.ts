import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { runCandidateDocumentExtraction } from "./candidate-document-extraction"

describe("candidate document extraction runner (WD-06)", () => {
  const originalFetch = globalThis.fetch
  const bytes = new TextEncoder().encode("%PDF-1.4 NachwG Arbeitsvertrag Unterschrift")

  beforeEach(() => {
    vi.stubEnv("AI_BASE_URL", "")
    vi.stubEnv("AI_API_KEY", "")
    vi.stubEnv("AI_MODEL", "")
    vi.stubEnv("HORIZON_OPENAI_BASE_URL", "")
    vi.stubEnv("OPENAI_BASE_URL", "")
    vi.stubEnv("OPENAI_API_KEY", "")
    vi.stubEnv("OPENAI_MODEL", "")
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it("returns deterministic content-verified fallback with auditable provenance when no provider is configured", async () => {
    const result = await runCandidateDocumentExtraction({
      documentId: "doc-1",
      documentKind: "paper_signature",
      sourceProvenance: "nachwg_section_2_1_contract",
      sha256: "a".repeat(64),
      mime: "application/pdf",
      sizeBytes: bytes.byteLength,
      contentBytes: bytes,
    })

    expect(result.source).toBe("deterministic_fallback")
    expect(result.model).toBeNull()
    expect(result.extractionMode).toBe("content_verified_extraction")
    expect(result.provenance.documentId).toBe("doc-1")
    expect(result.provenance.sha256).toBe("a".repeat(64))
    expect(result.provenance.sourceProvenance).toBe("nachwg_section_2_1_contract")
    expect(result.provenance.extractionVersion).toBe("wd-doc-extract-v2")
    expect(result.provenance.verifiedMime).toBe("application/pdf")
    expect(result.provenance.verifiedSizeBytes).toBe(bytes.byteLength)
    expect(result.provenance.contentExcerptHash).toMatch(/^[a-f0-9]{64}$/)
    expect(result.extracted.hasNachwgContractSignal).toBe(true)
    // No auto-approval / no stage decision in output.
    expect((result as unknown as Record<string, unknown>).approval).toBeUndefined()
    expect((result as unknown as Record<string, unknown>).candidateStage).toBeUndefined()
  })

  it("uses canonical AI provider with verified content and keeps extraction as proposal data", async () => {
    vi.stubEnv("AI_BASE_URL", "https://ai.example.test/v1")
    vi.stubEnv("AI_API_KEY", "test-key")
    vi.stubEnv("AI_MODEL", "test-model")
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify({ paperSignedDetected: true, hasNachwgContractSignal: false, hasSchwarzArbGNoticeSignal: true, identitySignal: false, missingFields: [], summary: "SchwarzArbG notice detected.", confidence: 0.91 }) } }],
      }),
    }) as unknown as typeof fetch

    const result = await runCandidateDocumentExtraction({
      documentId: "doc-2",
      documentKind: "paper_signature",
      sourceProvenance: "schwarzarb_section_2a_notice",
      sha256: "b".repeat(64),
      mime: "application/pdf",
      sizeBytes: bytes.byteLength,
      contentBytes: bytes,
    })

    expect(result.source).toBe("ai")
    expect(result.model).toBe("test-model")
    expect(result.confidence).toBe(0.91)
    expect(result.extracted.hasSchwarzArbGNoticeSignal).toBe(true)
    expect(result.provenance.extractionVersion).toBe("wd-doc-extract-v2")
    const body = JSON.parse((globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1].body as string)
    expect(body.messages[1].content).toContain("content_excerpt")
    expect(body.messages[1].content).not.toContain("file_name")
  })

  it("refuses extraction without actual content bytes", async () => {
    await expect(runCandidateDocumentExtraction({
      documentId: "doc-3",
      documentKind: "cv",
      sourceProvenance: "cv",
      sha256: "c".repeat(64),
      mime: "application/pdf",
      sizeBytes: 0,
      contentBytes: new Uint8Array(),
    })).rejects.toThrow("CANDIDATE_DOCUMENT_CONTENT_REQUIRED")
  })
})
