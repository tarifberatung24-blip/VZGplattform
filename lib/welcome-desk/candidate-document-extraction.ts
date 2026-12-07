/**
 * Provider-agnostic AI document extraction/review runner (WD-06).
 *
 * Canonical env contract: AI_BASE_URL / AI_API_KEY / AI_MODEL.
 * Deterministic fallback when provider is unavailable (CI-safe).
 * Output is a proposal only; human approval is required before any decision.
 *
 * IMPORTANT: never emit a document_extracted compliance event from filename
 * metadata alone. Callers must pass actual file bytes read from Storage.
 */
import type { CandidateDocumentKind } from "./candidate-documents"

export type ExtractedComplianceFields = {
  documentKind: CandidateDocumentKind
  paperSignedDetected: boolean | null
  hasNachwgContractSignal: boolean
  hasSchwarzArbGNoticeSignal: boolean
  identitySignal: boolean
  missingFields: string[]
  summary: string
}

export type ExtractionResult = {
  ok: true
  source: "ai" | "deterministic_fallback"
  model: string | null
  confidence: number
  extractionMode: "content_verified_extraction" | "content_verified_metadata_classification"
  extracted: ExtractedComplianceFields
  provenance: {
    documentId: string
    sha256: string
    sourceProvenance: string
    extractionVersion: string
    extractedAt: string
    verifiedMime: string
    verifiedSizeBytes: number
    contentExcerptHash: string
  }
}

export type ExtractionInput = {
  documentId: string
  documentKind: CandidateDocumentKind
  sourceProvenance: string
  sha256: string
  mime: string
  sizeBytes: number
  contentBytes: Uint8Array
}

function env(name: string): string {
  return (process.env[name] ?? "").trim()
}

function resolveAiConfig(): { baseUrl: string; apiKey: string; model: string } | null {
  const baseUrl = env("AI_BASE_URL").replace(/\/+$/, "")
  const apiKey = env("AI_API_KEY")
  const model = env("AI_MODEL")
  if (baseUrl && apiKey && model) return { baseUrl, apiKey, model }
  const compatBase = env("HORIZON_OPENAI_BASE_URL").replace(/\/+$/, "") || env("OPENAI_BASE_URL").replace(/\/+$/, "")
  const compatKey = env("OPENAI_API_KEY")
  const compatModel = env("OPENAI_MODEL") || "gpt-4.1-mini"
  if (compatBase && compatKey) return { baseUrl: compatBase, apiKey: compatKey, model: compatModel }
  return null
}

function toHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes)).map((b) => b.toString(16).padStart(2, "0")).join("")
}

export async function sha256HexBytes(bytes: Uint8Array): Promise<string> {
  // Copy into a plain ArrayBuffer for WebCrypto typing/compat.
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return toHex(await crypto.subtle.digest("SHA-256", copy.buffer))
}

function extractTextExcerpt(bytes: Uint8Array, mime: string): string {
  // Bounded, deterministic excerpt for AI prompt. No filename metadata.
  const max = 6000
  if (mime === "application/pdf" || mime.startsWith("text/")) {
    const decoded = new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(0, 20000))
    // Keep readable text; drop most binary noise.
    const cleaned = decoded.replace(/[^\x09\x0A\x0D\x20-\x7E\u00A0-\u00FF]/g, " ").replace(/\s+/g, " ").trim()
    return cleaned.slice(0, max)
  }
  // Images/binary: no OCR in this runner; provide content-verified metadata only.
  return ""
}

function deterministicExtraction(input: ExtractionInput, excerpt: string): ExtractedComplianceFields {
  const p = input.sourceProvenance.toLowerCase()
  const text = excerpt.toLowerCase()
  // Classification uses verified source_provenance + verified content presence/signals, never filename.
  const isNachwg = p.includes("nachwg") || text.includes("nachwg") || text.includes("nachweisgesetz") || text.includes("arbeitsvertrag")
  const isSchwarz = p.includes("schwarzarb") || text.includes("schwarzarb") || text.includes("§ 2a") || text.includes("ausweispflicht")
  const isIdentity = input.documentKind === "identity" || text.includes("reisepass") || text.includes("personalausweis") || text.includes("passport")
  const paperSignedDetected = input.documentKind === "paper_signature" ? (text.includes("unterschrift") || text.includes("signature") || text.includes("signed") || p.includes("signature") ? true : null) : null
  const missingFields: string[] = []
  if (input.documentKind === "identity" && !isIdentity) missingFields.push("identity_document_signal")
  if (input.documentKind === "paper_signature" && !isNachwg && !isSchwarz) missingFields.push("paper_form_type_signal")
  return {
    documentKind: input.documentKind,
    paperSignedDetected,
    hasNachwgContractSignal: isNachwg,
    hasSchwarzArbGNoticeSignal: isSchwarz,
    identitySignal: isIdentity,
    missingFields,
    summary: `Content-verified deterministic classification for ${input.documentKind} (${input.sourceProvenance}). Human review required.`,
  }
}

function clampConfidence(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1 ? value : 0.5
}

export async function runCandidateDocumentExtraction(input: ExtractionInput): Promise<ExtractionResult> {
  if (!(input.contentBytes instanceof Uint8Array) || input.contentBytes.byteLength === 0) {
    throw new Error("CANDIDATE_DOCUMENT_CONTENT_REQUIRED")
  }

  const extractedAt = new Date().toISOString()
  const extractionVersion = "wd-doc-extract-v2"
  const excerpt = extractTextExcerpt(input.contentBytes, input.mime)
  const excerptHash = await sha256HexBytes(new TextEncoder().encode(excerpt))
  const base: Omit<ExtractionResult, "extracted" | "source" | "model" | "confidence" | "extractionMode"> = {
    ok: true,
    provenance: {
      documentId: input.documentId,
      sha256: input.sha256,
      sourceProvenance: input.sourceProvenance,
      extractionVersion,
      extractedAt,
      verifiedMime: input.mime,
      verifiedSizeBytes: input.sizeBytes,
      contentExcerptHash: excerptHash,
    },
  }

  const fallback = (): ExtractionResult => ({
    ...base,
    source: "deterministic_fallback",
    model: null,
    confidence: 0.4,
    extractionMode: excerpt ? "content_verified_extraction" : "content_verified_metadata_classification",
    extracted: deterministicExtraction(input, excerpt),
  })

  const cfg = resolveAiConfig()
  if (!cfg) return fallback()

  try {
    const response = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${cfg.apiKey}` },
      body: JSON.stringify({
        model: cfg.model,
        temperature: 0,
        max_tokens: 500,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You extract compliance metadata from workforce onboarding document content. Return JSON only. Never make hiring decisions, never reject candidates, never rank candidates. Use only the provided content excerpt and verified metadata. Fields: paperSignedDetected (boolean|null), hasNachwgContractSignal (boolean), hasSchwarzArbGNoticeSignal (boolean), identitySignal (boolean), missingFields (string[]), summary (string), confidence (number 0..1).",
          },
          {
            role: "user",
            content: JSON.stringify({
              document_kind: input.documentKind,
              source_provenance: input.sourceProvenance,
              mime: input.mime,
              size_bytes: input.sizeBytes,
              sha256: input.sha256,
              content_excerpt: excerpt || null,
              content_verified: true,
            }),
          },
        ],
      }),
      signal: AbortSignal.timeout(15_000),
    })
    if (!response.ok) return fallback()
    const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> }
    const raw = payload.choices?.[0]?.message?.content?.trim()
    if (!raw) return fallback()
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const extracted: ExtractedComplianceFields = {
      documentKind: input.documentKind,
      paperSignedDetected: typeof parsed.paperSignedDetected === "boolean" ? parsed.paperSignedDetected : deterministicExtraction(input, excerpt).paperSignedDetected,
      hasNachwgContractSignal: parsed.hasNachwgContractSignal === true,
      hasSchwarzArbGNoticeSignal: parsed.hasSchwarzArbGNoticeSignal === true,
      identitySignal: parsed.identitySignal === true,
      missingFields: Array.isArray(parsed.missingFields) ? parsed.missingFields.filter((v): v is string => typeof v === "string").slice(0, 20) : [],
      summary: typeof parsed.summary === "string" ? parsed.summary.slice(0, 500) : deterministicExtraction(input, excerpt).summary,
    }
    return {
      ...base,
      source: "ai",
      model: cfg.model,
      confidence: clampConfidence(parsed.confidence),
      extractionMode: excerpt ? "content_verified_extraction" : "content_verified_metadata_classification",
      extracted,
    }
  } catch {
    return fallback()
  }
}
