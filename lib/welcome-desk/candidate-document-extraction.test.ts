import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { runCandidateDocumentExtraction } from "./candidate-document-extraction"

describe("candidate document extraction runner (WD-06)", () => {
  const originalFetch = globalThis.fetch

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

  it("returns deterministic fallback with auditable provenance when no provider is configured", async () => {
    const result = await runCandidateDocumentExtraction({
      documentId: "doc-1",
      documentKind: "paper_signature",
      sourceProvenance: "nachwg_section_2_1_contract",
      sha256: "a".repeat(64),
      fileName: "nachwg.pdf",
    })

    expect(result.source).toBe("deterministic_fallback")
    expect(result.model).toBeNull()
    expect(result.provenance.documentId).toBe("doc-1")
    expect(result.provenance.sha256).toBe("a".repeat(64))
    expect(result.provenance.sourceProvenance).toBe("nachwg_section_2_1_contract")
    expect(result.provenance.extractionVersion).toBe("wd-doc-extract-v1")
    expect(result.extracted.hasNachwgContractSignal).toBe(true)
    expect(result.extracted.paperSignedDetected).toBe(true)
    // No auto-approval / no stage decision in output.
    expect((result as unknown as Record<string, unknown>).approval).toBeUndefined()
    expect((result as unknown as Record<string, unknown>).candidateStage).toBeUndefined()
  })

  it("uses canonical AI provider when configured and keeps extraction as proposal data", async () => {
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
      fileName: "notice.pdf",
    })

    expect(result.source).toBe("ai")
    expect(result.model).toBe("test-model")
    expect(result.confidence).toBe(0.91)
    expect(result.extracted.hasSchwarzArbGNoticeSignal).toBe(true)
    expect(result.provenance.extractionVersion).toBe("wd-doc-extract-v1")
  })
})
