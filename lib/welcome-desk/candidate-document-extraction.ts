/**
 * Provider-agnostic candidate document extraction/review runner (WD-06).
 *
 * PDFs are parsed with PDF.js. Image and scanned-PDF OCR uses the same local
 * Tesseract setup as the letter scanner (lib/letters/letter-text.ts →
 * lib/office/workflow/{ocr-provider,pdf-ocr}.ts) by default, so it works with
 * no extra environment. `WELCOME_DESK_OCR_LANG_PATH` /
 * `WELCOME_DESK_OCR_LANGUAGES` remain optional overrides for deployments with
 * pre-provisioned local language data. AI forwarding is separately opt-in.
 *
 * Output is proposal data only; human approval is required before any decision.
 */
import { extractLetterText } from "@/lib/letters/letter-text"
import type { CandidateDocumentKind, CandidateDocumentMime } from "./candidate-documents"
import { gateEnabled, isBuildMode } from "@/lib/build-mode"
import { chatCompletionChain, resolveChatProviders, type ChatModelConfig } from "@/lib/horizon/agent-runs/chat-model"
import { detectCandidateDocumentMime } from "./candidate-documents"
import { redactIdentifiers } from "./redact-identifiers"

export type ExtractedComplianceFields = {
  documentKind: CandidateDocumentKind
  paperSignedDetected: boolean | null
  hasNachwgContractSignal: boolean
  hasSchwarzArbGNoticeSignal: boolean
  identitySignal: boolean
  missingFields: string[]
  summary: string
}

export type ExtractionMode = "pdf_text_extraction" | "image_ocr" | "metadata_classification"

export type ExtractionResult = {
  ok: true
  source: "ai" | "deterministic_fallback"
  model: string | null
  confidence: number
  extractionMode: ExtractionMode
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
  mime: CandidateDocumentMime
  sizeBytes: number
  contentBytes: Uint8Array
}

const MAX_EXCERPT_CHARS = 6000

function env(name: string): string {
  return (process.env[name] ?? "").trim()
}

type EnvLike = Readonly<Record<string, string | undefined>>

function hostAllowedForWelcomeDesk(baseUrl: string, allowedHostsRaw: string | undefined, envLike: EnvLike): boolean {
  let hostname: string
  let protocol: string
  try {
    const parsed = new URL(baseUrl)
    hostname = parsed.hostname.toLowerCase()
    protocol = parsed.protocol
  } catch {
    return false
  }
  const allowedHosts = (allowedHostsRaw ?? "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean)
  const isLoopback = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1"
  // Build/test mode: an empty allow-list does not block; a non-empty list is still enforced.
  const hostAllowed = allowedHosts.includes(hostname) || (allowedHosts.length === 0 && isBuildMode(envLike))
  return hostAllowed && (protocol === "https:" || isLoopback)
}

/**
 * Chain providers candidate document content may be forwarded to: the shared
 * provider chain (any configured key, generic AI_* last), further restricted
 * by the document-AI flag and allow-list. Empty means deterministic fallback.
 */
export function resolveDocumentAiProviders(envLike: EnvLike = process.env): ChatModelConfig[] {
  // Candidate CV/identity data must not leave the configured environment unless
  // an operator explicitly enables this processor after privacy/vendor review.
  // Build/test mode (lib/build-mode.ts, no real user data) opens this gate outside
  // production unless the flag is explicitly set to false.
  if (!gateEnabled(envLike.WELCOME_DESK_DOCUMENT_AI_ENABLED, envLike)) return []
  return resolveChatProviders(envLike).filter((provider) =>
    hostAllowedForWelcomeDesk(provider.baseUrl, envLike.WELCOME_DESK_DOCUMENT_AI_ALLOWED_HOSTS, envLike),
  )
}

export function resolveDocumentAiConfig(envLike: EnvLike = process.env): { baseUrl: string; apiKey: string; model: string } | null {
  const [first] = resolveDocumentAiProviders(envLike)
  return first ? { baseUrl: first.baseUrl, apiKey: first.apiKey, model: first.model } : null
}

function toHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes)).map((b) => b.toString(16).padStart(2, "0")).join("")
}

export async function sha256HexBytes(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return toHex(await crypto.subtle.digest("SHA-256", copy.buffer))
}

function cleanExcerpt(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_EXCERPT_CHARS)
}

/**
 * Candidate-document OCR deliberately uses the same extraction path as
 * "Brief verstehen". This keeps PDF text layers, scan detection, Tesseract
 * language setup, confidence and page-completeness handling in one place.
 */
function stripMarkdownCodeFences(text: string): string {
  const trimmed = text.trim()
  const whole = trimmed.match(/^\x60\x60\x60[^\n\x60]*\n([\s\S]*?)\n?\x60\x60\x60$/)
  if (whole) return (whole[1] ?? "").trim()
  const embedded = trimmed.match(/\x60\x60\x60(?:json)?\\s*\n([\s\S]*?)\n?\x60\x60\x60/i)
  return embedded ? (embedded[1] ?? "").trim() : trimmed
}

async function extractDocumentContent(
  bytes: Uint8Array,
  mime: CandidateDocumentMime,
): Promise<{ excerpt: string; mode: ExtractionMode }> {
  try {
    const extracted = await extractLetterText(bytes, mime)
    if (extracted.status !== "extracted" || !extracted.complete) {
      // Never send an incomplete multi-page candidate document to the model.
      return { excerpt: "", mode: "metadata_classification" }
    }
    return {
      excerpt: cleanExcerpt(extracted.text),
      mode: extracted.source === "pdf_text" ? "pdf_text_extraction" : "image_ocr",
    }
  } catch {
    return { excerpt: "", mode: "metadata_classification" }
  }
}

function deterministicExtraction(input: ExtractionInput, excerpt: string): ExtractedComplianceFields {
  const text = excerpt.toLowerCase()
  const isNachwg = text.includes("nachwg") || text.includes("nachweisgesetz") || text.includes("arbeitsvertrag")
  const isSchwarz = text.includes("schwarzarb") || text.includes("§ 2a") || text.includes("ausweispflicht")
  const isIdentity = input.documentKind === "identity" || text.includes("reisepass") || text.includes("personalausweis") || text.includes("passport")
  const paperSignedDetected = input.documentKind === "paper_signature"
    ? (text.includes("unterschrift") || text.includes("signature") || text.includes("signed") ? true : null)
    : null
  const missingFields: string[] = []
  if (!excerpt) missingFields.push("document_text_not_extractable")
  if (input.documentKind === "identity" && !isIdentity) missingFields.push("identity_document_signal")
  if (input.documentKind === "paper_signature" && !isNachwg && !isSchwarz) missingFields.push("paper_form_type_signal")
  return {
    documentKind: input.documentKind,
    paperSignedDetected,
    hasNachwgContractSignal: isNachwg,
    hasSchwarzArbGNoticeSignal: isSchwarz,
    identitySignal: isIdentity,
    missingFields,
    summary: excerpt
      ? `Content-derived classification for ${input.documentKind}. Human review required.`
      : `Metadata-only classification for ${input.documentKind}; document text was not extracted. Human review required.`,
  }
}

function clampConfidence(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1 ? value : 0.5
}

export async function runCandidateDocumentExtraction(input: ExtractionInput): Promise<ExtractionResult> {
  if (!(input.contentBytes instanceof Uint8Array) || input.contentBytes.byteLength === 0) {
    throw new Error("CANDIDATE_DOCUMENT_CONTENT_REQUIRED")
  }
  if (input.contentBytes.byteLength !== input.sizeBytes) {
    throw new Error("CANDIDATE_DOCUMENT_SIZE_MISMATCH")
  }
  const detectedMime = detectCandidateDocumentMime(input.contentBytes)
  if (detectedMime !== input.mime) {
    throw new Error("CANDIDATE_DOCUMENT_FILE_SIGNATURE_MISMATCH")
  }
  const actualSha = await sha256HexBytes(input.contentBytes)
  if (actualSha.toLowerCase() !== input.sha256.toLowerCase()) {
    throw new Error("CANDIDATE_DOCUMENT_HASH_MISMATCH")
  }

  const extractedAt = new Date().toISOString()
  const extractionVersion = "wd-doc-extract-v3"
  const { excerpt, mode } = await extractDocumentContent(input.contentBytes, input.mime)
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
    confidence: excerpt ? 0.4 : 0.2,
    extractionMode: mode,
    extracted: deterministicExtraction(input, excerpt),
  })

  const providers = resolveDocumentAiProviders()
  if (providers.length === 0 || !excerpt) return fallback()

  try {
    // Shared provider chain (lib/horizon/agent-runs/chat-model.ts): redirect
    // refusal and per-provider fall-through come with it. The chain has no
    // response_format knob, so the JSON-only instruction stays in the prompt
    // and fenced output is unwrapped before parsing below.
    const completion = await chatCompletionChain(providers, {
      system:
        "You extract compliance metadata from workforce onboarding document content. Return JSON only. Never make hiring decisions, never reject candidates, never rank candidates. Use only the provided content excerpt and verified metadata. Fields: paperSignedDetected (boolean|null), hasNachwgContractSignal (boolean), hasSchwarzArbGNoticeSignal (boolean), identitySignal (boolean), missingFields (string[]), summary (string), confidence (number 0..1).",
      messages: [
        {
          role: "user",
          content: JSON.stringify({
            document_kind: input.documentKind,
            source_provenance: input.sourceProvenance,
            mime: input.mime,
            size_bytes: input.sizeBytes,
            sha256: input.sha256,
            // ID, IBAN and MRZ numbers are masked before the excerpt leaves the platform (audit M3).
            content_excerpt: redactIdentifiers(excerpt),
            content_verified: true,
          }),
        },
      ],
    })
    const raw = stripMarkdownCodeFences(completion.text)
    if (!raw) return fallback()
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const deterministic = deterministicExtraction(input, excerpt)
    const extracted: ExtractedComplianceFields = {
      documentKind: input.documentKind,
      paperSignedDetected: typeof parsed.paperSignedDetected === "boolean" ? parsed.paperSignedDetected : deterministic.paperSignedDetected,
      hasNachwgContractSignal: parsed.hasNachwgContractSignal === true,
      hasSchwarzArbGNoticeSignal: parsed.hasSchwarzArbGNoticeSignal === true,
      identitySignal: parsed.identitySignal === true,
      missingFields: Array.isArray(parsed.missingFields) ? parsed.missingFields.filter((v): v is string => typeof v === "string").slice(0, 20) : [],
      summary: typeof parsed.summary === "string" ? parsed.summary.slice(0, 500) : deterministic.summary,
    }
    return {
      ...base,
      source: "ai",
      model: completion.model,
      confidence: clampConfidence(parsed.confidence),
      extractionMode: mode,
      extracted,
    }
  } catch {
    return fallback()
  }
}
