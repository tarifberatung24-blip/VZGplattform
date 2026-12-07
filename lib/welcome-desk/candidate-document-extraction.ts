/**
 * Provider-agnostic AI document extraction/review runner (WD-06).
 *
 * Canonical env contract: AI_BASE_URL / AI_API_KEY / AI_MODEL.
 * Deterministic fallback when provider is unavailable (CI-safe).
 * Output is a proposal only; human approval is required before any decision.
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
  extracted: ExtractedComplianceFields
  provenance: {
    documentId: string
    sha256: string
    sourceProvenance: string
    extractionVersion: string
    extractedAt: string
  }
}

type Input = {
  documentId: string
  documentKind: CandidateDocumentKind
  sourceProvenance: string
  sha256: string
  fileName?: string | null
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

function deterministicExtraction(input: Input): ExtractedComplianceFields {
  const p = input.sourceProvenance.toLowerCase()
  const name = (input.fileName ?? "").toLowerCase()
  const isNachwg = p.includes("nachwg") || name.includes("nachwg") || name.includes("vertrag")
  const isSchwarz = p.includes("schwarzarb") || name.includes("schwarzarb") || name.includes("2a")
  const isIdentity = input.documentKind === "identity" || name.includes("passport") || name.includes("ausweis") || name.includes("id")
  const paperSignedDetected = input.documentKind === "paper_signature" ? true : null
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
    summary: `Deterministic extraction for ${input.documentKind} (${input.sourceProvenance}). Human review required.`,
  }
}

function clampConfidence(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1 ? value : 0.5
}

export async function runCandidateDocumentExtraction(input: Input): Promise<ExtractionResult> {
  const extractedAt = new Date().toISOString()
  const extractionVersion = "wd-doc-extract-v1"
  const base: Omit<ExtractionResult, "extracted" | "source" | "model" | "confidence"> = {
    ok: true,
    provenance: {
      documentId: input.documentId,
      sha256: input.sha256,
      sourceProvenance: input.sourceProvenance,
      extractionVersion,
      extractedAt,
    },
  }

  const cfg = resolveAiConfig()
  const fallback = (): ExtractionResult => ({
    ...base,
    source: "deterministic_fallback",
    model: null,
    confidence: 0.4,
    extracted: deterministicExtraction(input),
  })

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
              "You extract compliance metadata from workforce onboarding document descriptors. Return JSON only. Never make hiring decisions, never reject candidates, never rank candidates. Fields: paperSignedDetected (boolean|null), hasNachwgContractSignal (boolean), hasSchwarzArbGNoticeSignal (boolean), identitySignal (boolean), missingFields (string[]), summary (string), confidence (number 0..1).",
          },
          {
            role: "user",
            content: JSON.stringify({
              document_kind: input.documentKind,
              source_provenance: input.sourceProvenance,
              file_name: input.fileName ?? null,
              sha256: input.sha256,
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
      paperSignedDetected: typeof parsed.paperSignedDetected === "boolean" ? parsed.paperSignedDetected : deterministicExtraction(input).paperSignedDetected,
      hasNachwgContractSignal: parsed.hasNachwgContractSignal === true,
      hasSchwarzArbGNoticeSignal: parsed.hasSchwarzArbGNoticeSignal === true,
      identitySignal: parsed.identitySignal === true,
      missingFields: Array.isArray(parsed.missingFields) ? parsed.missingFields.filter((v): v is string => typeof v === "string").slice(0, 20) : [],
      summary: typeof parsed.summary === "string" ? parsed.summary.slice(0, 500) : deterministicExtraction(input).summary,
    }
    return {
      ...base,
      source: "ai",
      model: cfg.model,
      confidence: clampConfidence(parsed.confidence),
      extracted,
    }
  } catch {
    return fallback()
  }
}
