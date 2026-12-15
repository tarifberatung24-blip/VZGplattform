import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { PDFDocument, StandardFonts } from "pdf-lib"
vi.mock("server-only", () => ({}))

import { runCandidateDocumentExtraction, sha256HexBytes } from "./candidate-document-extraction"

async function samplePdf(text: string): Promise<Uint8Array> {
  const document = await PDFDocument.create()
  const page = document.addPage([595, 842])
  const font = await document.embedFont(StandardFonts.Helvetica)
  const pageText = text.length >= 220
    ? text
    : `${text} ${"Synthetic employment paperwork context for the extraction test. ".repeat(5)}`
  page.drawText(pageText, { x: 40, y: 780, size: 12, font })
  return new Uint8Array(await document.save())
}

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
    // These tests cover the production-like (gates closed) behaviour; build mode has its own tests.
    vi.stubEnv("HORIZON_BUILD_MODE", "off")
    vi.stubEnv("HORIZON_CHAT_AI_ALLOWED_HOSTS", "")
    vi.stubEnv("HORIZON_AI_PROVIDER_ORDER", "generic")
    vi.stubEnv("WELCOME_DESK_DOCUMENT_AI_ENABLED", "false")
    vi.stubEnv("WELCOME_DESK_DOCUMENT_AI_ALLOWED_HOSTS", "")
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it("extracts real PDF text and records content-derived provenance in the deterministic fallback", async () => {
    const bytes = await samplePdf("Nachweisgesetz Arbeitsvertrag Unterschrift")
    const sha256 = await sha256HexBytes(bytes)
    const result = await runCandidateDocumentExtraction({
      documentId: "doc-1",
      documentKind: "paper_signature",
      sourceProvenance: "nachwg_section_2_1_contract",
      sha256,
      mime: "application/pdf",
      sizeBytes: bytes.byteLength,
      contentBytes: bytes,
    })

    expect(result.source).toBe("deterministic_fallback")
    expect(result.model).toBeNull()
    expect(result.extractionMode).toBe("pdf_text_extraction")
    expect(result.provenance.documentId).toBe("doc-1")
    expect(result.provenance.sha256).toBe(sha256)
    expect(result.provenance.sourceProvenance).toBe("nachwg_section_2_1_contract")
    expect(result.provenance.extractionVersion).toBe("wd-doc-extract-v3")
    expect(result.provenance.verifiedMime).toBe("application/pdf")
    expect(result.provenance.verifiedSizeBytes).toBe(bytes.byteLength)
    expect(result.provenance.contentExcerptHash).toMatch(/^[a-f0-9]{64}$/)
    expect(result.extracted.hasNachwgContractSignal).toBe(true)
    expect(result.extracted.paperSignedDetected).toBe(true)
    expect((result as unknown as Record<string, unknown>).approval).toBeUndefined()
    expect((result as unknown as Record<string, unknown>).candidateStage).toBeUndefined()
  })

  it("uses the AI provider only after the explicit document-processing opt-in", async () => {
    const bytes = await samplePdf("SchwarzArbG Ausweispflicht Ausweis L01X00T47 IBAN DE89370400440532013000")
    const sha256 = await sha256HexBytes(bytes)
    vi.stubEnv("WELCOME_DESK_DOCUMENT_AI_ENABLED", "true")
    vi.stubEnv("HORIZON_CHAT_AI_ALLOWED_HOSTS", "ai.example.test")
    vi.stubEnv("AI_BASE_URL", "https://ai.example.test/v1")
    vi.stubEnv("AI_API_KEY", "test-key")
    vi.stubEnv("AI_MODEL", "test-model")
    vi.stubEnv("WELCOME_DESK_DOCUMENT_AI_ALLOWED_HOSTS", "ai.example.test")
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
      sha256,
      mime: "application/pdf",
      sizeBytes: bytes.byteLength,
      contentBytes: bytes,
    })

    expect(result.source).toBe("ai")
    expect(result.model).toBe("test-model")
    expect(result.confidence).toBe(0.91)
    expect(result.extracted.hasSchwarzArbGNoticeSignal).toBe(true)
    expect(result.provenance.extractionVersion).toBe("wd-doc-extract-v3")
    const body = JSON.parse((globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1].body as string)
    expect(body.messages[1].content).toContain("content_excerpt")
    expect(body.messages[1].content).not.toContain("file_name")
    expect(body.messages[1].content).toContain("[DOC_NUMBER]")
    expect(body.messages[1].content).not.toContain("L01X00T47")
    expect(body.messages[1].content).not.toContain("DE89370400440532013000")
  })

  it("requires an exact allow-listed HTTPS host even when external AI is explicitly enabled", async () => {
    const bytes = await samplePdf("Sensitive document content")
    vi.stubEnv("WELCOME_DESK_DOCUMENT_AI_ENABLED", "true")
    // Shared chain allows this host; the Welcome Desk-specific allow-list remains empty.
    vi.stubEnv("HORIZON_CHAT_AI_ALLOWED_HOSTS", "not-approved.example.test")
    vi.stubEnv("AI_BASE_URL", "https://not-approved.example.test/v1")
    vi.stubEnv("AI_API_KEY", "test-key")
    vi.stubEnv("AI_MODEL", "test-model")
    globalThis.fetch = vi.fn() as unknown as typeof fetch
    const result = await runCandidateDocumentExtraction({
      documentId: "doc-privacy-allowlist",
      documentKind: "cv",
      sourceProvenance: "cv",
      sha256: await sha256HexBytes(bytes),
      mime: "application/pdf",
      sizeBytes: bytes.byteLength,
      contentBytes: bytes,
    })
    expect(result.source).toBe("deterministic_fallback")
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it("does not forward candidate document text to a configured provider by default", async () => {
    const bytes = await samplePdf("Confidential candidate content")
    vi.stubEnv("AI_BASE_URL", "https://ai.example.test/v1")
    vi.stubEnv("AI_API_KEY", "test-key")
    vi.stubEnv("AI_MODEL", "test-model")
    globalThis.fetch = vi.fn() as unknown as typeof fetch
    const result = await runCandidateDocumentExtraction({
      documentId: "doc-privacy",
      documentKind: "cv",
      sourceProvenance: "cv",
      sha256: await sha256HexBytes(bytes),
      mime: "application/pdf",
      sizeBytes: bytes.byteLength,
      contentBytes: bytes,
    })
    expect(result.source).toBe("deterministic_fallback")
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it("rejects extraction without bytes, with a forged signature, or with a mismatched hash", async () => {
    const empty = new Uint8Array()
    await expect(runCandidateDocumentExtraction({
      documentId: "doc-3",
      documentKind: "cv",
      sourceProvenance: "cv",
      sha256: "c".repeat(64),
      mime: "application/pdf",
      sizeBytes: 0,
      contentBytes: empty,
    })).rejects.toThrow("CANDIDATE_DOCUMENT_CONTENT_REQUIRED")

    const forged = new TextEncoder().encode("not a PDF")
    await expect(runCandidateDocumentExtraction({
      documentId: "doc-4",
      documentKind: "cv",
      sourceProvenance: "cv",
      sha256: await sha256HexBytes(forged),
      mime: "application/pdf",
      sizeBytes: forged.byteLength,
      contentBytes: forged,
    })).rejects.toThrow("CANDIDATE_DOCUMENT_FILE_SIGNATURE_MISMATCH")

    const valid = await samplePdf("Some PDF text")
    await expect(runCandidateDocumentExtraction({
      documentId: "doc-5",
      documentKind: "cv",
      sourceProvenance: "cv",
      sha256: "c".repeat(64),
      mime: "application/pdf",
      sizeBytes: valid.byteLength,
      contentBytes: valid,
    })).rejects.toThrow("CANDIDATE_DOCUMENT_HASH_MISMATCH")
  })
})
