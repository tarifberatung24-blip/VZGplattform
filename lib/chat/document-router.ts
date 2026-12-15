import type { StoredLetterExplanation } from "@/lib/letters/explanation"
import type { ContractExtractedData } from "@/lib/onboarding/contract-extraction"
import type { SchufaPlan } from "@/lib/schufa/plan"
import { classifyDocumentText, type DocumentKind } from "./document-kind"
import { classifyExplainResponse, type LetterFailure } from "./letter-turn"

type Json = Record<string, unknown>
const asJson = (value: unknown): Json => (value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {})
const textOrNull = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : null)

export type AttachChatDocument = (input: {
  file: File
  caseId: string | null
  kind: "pdf" | "photo"
  serviceId: string | null
  locale: "bg" | "de"
}) => Promise<{ ok: boolean; error?: string | null; caseId?: string }>

export type RoutedDocumentData =
  | { type: "letter"; explanation: StoredLetterExplanation; suggestedRecipient: string | null }
  | { type: "contract"; fields: ContractExtractedData; holderName: string | null; holderDiffers: boolean }
  | { type: "schufa"; plan: SchufaPlan }

export type DocumentRouteOutcome =
  | { ok: true; kind: DocumentKind; caseId: string | null; data: RoutedDocumentData }
  | { ok: false; kind: DocumentKind; caseId: string | null; code: string; failure?: LetterFailure }

export async function routeDocument(input: {
  file: File
  documentId: string
  locale: "bg" | "de"
  caseId?: string | null
  serviceId?: string | null
  kind?: DocumentKind
  attach?: AttachChatDocument
}): Promise<DocumentRouteOutcome> {
  let caseId = input.caseId ?? null
  if (input.attach && !input.kind) {
    try {
      const attached = await input.attach({
        file: input.file,
        caseId,
        kind: input.file.type === "application/pdf" ? "pdf" : "photo",
        serviceId: input.serviceId ?? null,
        locale: input.locale,
      })
      if (attached.ok && typeof attached.caseId === "string") caseId = attached.caseId
    } catch {
      // Attaching is part of the case history; a failure does not block reading the document.
    }
  }

  const kind = input.kind ?? classifyDocumentText(await previewText(input.documentId))
  if (kind === "contract") return routeContract(input.documentId, localeOf(input.locale), caseId)
  if (kind === "schufa") return routeSchufa(input.file, caseId)
  return routeExplain(input.documentId, localeOf(input.locale), kind, caseId)
}

function localeOf(locale: "bg" | "de"): "bg" | "de" {
  return locale === "de" ? "de" : "bg"
}

async function previewText(documentId: string): Promise<string> {
  try {
    const response = await fetch("/api/documents/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentId, preview: true }),
    })
    const payload = asJson(await response.json().catch(() => null))
    return response.ok && payload.status === "extracted" && typeof payload.text === "string" ? payload.text : ""
  } catch {
    return ""
  }
}

async function routeExplain(documentId: string, locale: "bg" | "de", kind: DocumentKind, caseId: string | null): Promise<DocumentRouteOutcome> {
  try {
    const response = await fetch("/api/documents/explain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentId, locale }),
    })
    const outcome = classifyExplainResponse(response.status, await response.json().catch(() => null))
    if (outcome.kind !== "ready") {
      return { ok: false, kind, caseId, code: outcome.failure, failure: outcome.failure }
    }
    let finalCaseId = caseId
    try {
      const filed = await fetch("/api/horizon/chat/letter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId, locale, ...(caseId ? { caseId } : {}) }),
      })
      const payload = asJson(await filed.json().catch(() => null))
      if (filed.ok && typeof payload.caseId === "string") finalCaseId = payload.caseId
    } catch {
      // The explanation is already on screen; filing it in the case is best effort.
    }
    return {
      ok: true,
      kind,
      caseId: finalCaseId,
      data: { type: "letter", explanation: outcome.result, suggestedRecipient: outcome.suggestedRecipient },
    }
  } catch {
    return { ok: false, kind, caseId, code: "unavailable", failure: "unavailable" }
  }
}

async function routeContract(documentId: string, locale: "bg" | "de", caseId: string | null): Promise<DocumentRouteOutcome> {
  try {
    const response = await fetch("/api/horizon/onboarding/contract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentId, locale, ...(caseId ? { caseId } : {}) }),
    })
    const payload = asJson(await response.json().catch(() => null))
    if (!response.ok || payload.status !== "ready") {
      return {
        ok: false,
        kind: "contract",
        caseId: typeof payload.caseId === "string" ? payload.caseId : caseId,
        code: typeof payload.code === "string" ? payload.code : "CONTRACT_EXTRACTION_FAILED",
      }
    }
    const fields = asJson(payload.fields)
    return {
      ok: true,
      kind: "contract",
      caseId: typeof payload.caseId === "string" ? payload.caseId : caseId,
      data: {
        type: "contract",
        fields: {
          provider: textOrNull(fields.provider),
          contractNumber: textOrNull(fields.contractNumber),
          customerName: textOrNull(fields.customerName),
          startDate: textOrNull(fields.startDate),
          endDate: textOrNull(fields.endDate),
          noticePeriod: textOrNull(fields.noticePeriod),
          cancellationDeadline: textOrNull(fields.cancellationDeadline),
        },
        holderName: textOrNull(payload.holderName),
        holderDiffers: payload.holderDiffers === true,
      },
    }
  } catch {
    return { ok: false, kind: "contract", caseId, code: "CONTRACT_EXTRACTION_FAILED" }
  }
}

async function routeSchufa(file: File, caseId: string | null): Promise<DocumentRouteOutcome> {
  try {
    const form = new FormData()
    form.append("file", file)
    const extractedResponse = await fetch("/api/schufa/extract", { method: "POST", body: form })
    const extracted = asJson(await extractedResponse.json().catch(() => null))
    if (!extractedResponse.ok || extracted.status !== "extracted" || typeof extracted.text !== "string" || !extracted.text.trim()) {
      const code = extracted.status === "ocr_required" ? "SCHUFA_OCR_REQUIRED"
        : typeof extracted.code === "string" ? extracted.code : "SCHUFA_EXTRACT_FAILED"
      return { ok: false, kind: "schufa", caseId, code }
    }
    const analyzedResponse = await fetch("/api/schufa/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: extracted.text }),
    })
    const analyzed = asJson(await analyzedResponse.json().catch(() => null))
    if (!analyzedResponse.ok || !analyzed.plan || typeof analyzed.plan !== "object") {
      return {
        ok: false,
        kind: "schufa",
        caseId,
        code: typeof analyzed.code === "string" ? analyzed.code : "SCHUFA_ANALYZE_FAILED",
      }
    }
    return { ok: true, kind: "schufa", caseId, data: { type: "schufa", plan: analyzed.plan as unknown as SchufaPlan } }
  } catch {
    return { ok: false, kind: "schufa", caseId, code: "SCHUFA_ANALYZE_FAILED" }
  }
}
