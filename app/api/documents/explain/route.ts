import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { ensureHousehold } from "@/lib/supabase/household"
import { recordAuditEvent } from "@/lib/office/supabase/record-audit-event"
import { checkRateLimitDurable } from "@/lib/rate-limit-durable"
import { extractLetterText } from "@/lib/letters/letter-text"
import { draftReplyWithAi, explainLetterWithAi, letterExplainerProviderLabel } from "@/lib/letters/explainer-ai"
import { repairLawBookNumerals } from "@/lib/letters/legal-basis"
import { loadLetterReadingConfidence, loadStoredLetterExplanation } from "@/lib/letters/stored"
import { suggestLetterRecipient } from "@/lib/letters/reply-draft"
import {
  LETTER_EXPLANATION_KIND,
  LETTER_EXPLANATION_VERSION,
  normalizeLetterExplanation,
  UUID_PATTERN,
  type LetterLocale,
  type StoredLetterExplanation,
} from "@/lib/letters/explanation"

const json = (body: Record<string, unknown>, status: number, headers?: Record<string, string>) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } })

/** Per user: a few letters in a row, and a daily ceiling. Re-viewing a stored explanation is free. */
const BURST = { limit: 5, windowMs: 10 * 60_000 }
const DAILY = { limit: 20, windowMs: 24 * 60 * 60_000 }
const READABLE_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"])

/**
 * POST /api/documents/explain — "Brief verstehen".
 *
 * Explains one of the caller's own letters once and stores the result; later
 * calls return the stored explanation. Authorization is the caller's session:
 * the document must be in the caller's household (RLS: household owner only),
 * so company staff and every other user get 403. The letter text is never
 * logged; audit and error logs carry ids and codes only.
 */
export async function POST(request: Request) {
  let body: { documentId?: unknown; locale?: unknown; refresh?: unknown }
  try {
    const parsed: unknown = await request.json()
    // `null`, a string, a number or an array is valid JSON but not a request object.
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return json({ code: "LETTER_REQUEST_INVALID" }, 400)
    body = parsed
  } catch {
    return json({ code: "LETTER_REQUEST_INVALID" }, 400)
  }
  const documentId = typeof body.documentId === "string" ? body.documentId : ""
  if (!UUID_PATTERN.test(documentId)) return json({ code: "LETTER_REQUEST_INVALID" }, 400)
  const locale: LetterLocale = body.locale === "de" ? "de" : "bg"

  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return json({ code: "LETTER_NOT_AUTHENTICATED" }, 401)

    const householdId = await ensureHousehold(supabase)
    const { data: document, error: documentError } = await supabase
      .from("documents")
      .select("id,mime_type,storage_path,extracted_text")
      .eq("id", documentId)
      .eq("household_id", householdId)
      .maybeSingle()
    if (documentError) return json({ code: "SCHEMA_NOT_VERIFIED" }, 503)
    if (!document) return json({ code: "LETTER_ACCESS_DENIED" }, 403)

    const keptText = typeof document.extracted_text === "string" ? repairLawBookNumerals(document.extracted_text.trim()) : ""
    if (body.refresh !== true) {
      const stored = await loadStoredLetterExplanation(supabase, { documentId, userId: user.id, locale })
      if (stored.data) {
        // An explanation stored before the draft was always written: add the draft once, as a
        // newer row (the newest row wins), from the text kept with the document.
        if (!stored.data.explanation.replyDraftDe && keptText) {
          const rate = await checkRateLimitDurable(`letter-explain:burst:user:${user.id}`, BURST)
          const draft = rate.allowed ? await draftReplyWithAi(keptText) : null
          if (draft) {
            const completed: StoredLetterExplanation = { ...stored.data, explanation: { ...stored.data.explanation, replyDraftDe: draft } }
            const { error: draftInsertError } = await supabase
              .from("document_analysis_results")
              .insert({ document_id: document.id, user_id: user.id, result: completed, source: "ai" })
            return json({ status: "ready", stored: !draftInsertError, result: completed, suggestedRecipient: suggestLetterRecipient({ sourceText: keptText, senderName: completed.explanation.senderName, ownEmail: user.email }) }, 200)
          }
        }
        return json({ status: "ready", stored: true, result: stored.data, suggestedRecipient: suggestLetterRecipient({ sourceText: keptText, senderName: stored.data.explanation.senderName, ownEmail: user.email }) }, 200)
      }
    }

    for (const [name, options] of [["burst", BURST], ["daily", DAILY]] as const) {
      const rate = await checkRateLimitDurable(`letter-explain:${name}:user:${user.id}`, options)
      if (!rate.allowed) return json({ code: "LETTER_RATE_LIMITED", retryAfter: rate.retryAfter }, 429, { "Retry-After": String(rate.retryAfter) })
    }

    let ocrConfidence = 1
    let readByOcr = false
    let readCompletely = false
    let text = typeof document.extracted_text === "string" ? document.extracted_text.trim() : ""
    // Stored text of a photo whose original is already deleted: keep the cap
    // the first reading had.
    if (text) ocrConfidence = await loadLetterReadingConfidence(supabase, { documentId: document.id, userId: user.id })
    // A photo or a scanned PDF is the normal case for a worker, so images and
    // scans are read with local OCR here instead of being turned away.
    if (!text && document.storage_path && READABLE_TYPES.has(String(document.mime_type))) {
      const { data: file } = await supabase.storage.from("documents").download(document.storage_path)
      if (file) {
        let extracted: Awaited<ReturnType<typeof extractLetterText>> = { status: "no_text" }
        try {
          extracted = await extractLetterText(new Uint8Array(await file.arrayBuffer()), String(document.mime_type))
        } catch {
          console.error(JSON.stringify({ source: "letter-explain", code: "LETTER_TEXT_EXTRACTION_FAILED" }))
        }
        if (extracted.status === "too_many_pages") {
          return json({ status: "too_many_pages", code: "LETTER_TOO_MANY_PAGES", scannedPages: extracted.scannedPages }, 422)
        }
        if (extracted.status === "extracted") {
          text = extracted.text
          ocrConfidence = extracted.ocrConfidence
          readByOcr = extracted.source === "ocr"
          readCompletely = extracted.complete
          // A text layer is exact, so it is cached right away. An OCR reading
          // is cached only once its explanation (with its confidence) is stored.
          if (!readByOcr) {
            await supabase.from("documents")
              .update({ extracted_text: extracted.text, extraction_status: "extracted" })
              .eq("id", document.id).eq("household_id", householdId).is("extracted_text", null)
          }
        }
      }
    }
    if (!text) return json({ status: "no_text", code: "LETTER_TEXT_UNAVAILABLE" }, 422)
    // OCR reads the Roman numeral of "SGB I" as "|" or "l": repair it before the model reads
    // the text and before the text is stored.
    text = repairLawBookNumerals(text)

    let explanation
    try {
      explanation = normalizeLetterExplanation(await explainLetterWithAi(text, locale), new Date(), text)
    } catch (error) {
      const code = error instanceof Error && error.message === "AI_PROVIDER_NOT_CONFIGURED" ? "AI_PROVIDER_NOT_CONFIGURED" : "AI_FAILED"
      console.error(JSON.stringify({ source: "letter-explain", code }))
      return json({ status: "unavailable", code }, 503)
    }
    if (!explanation) {
      console.error(JSON.stringify({ source: "letter-explain", code: "AI_INVALID_ANSWER" }))
      return json({ status: "unavailable", code: "AI_INVALID_ANSWER" }, 503)
    }
    // A blurry photo can read wrong: the stored confidence never exceeds the
    // OCR's, and the screen asks the user to check dates and amounts.
    explanation = { ...explanation, confidence: Math.min(explanation.confidence, ocrConfidence) }

    const result: StoredLetterExplanation = {
      kind: LETTER_EXPLANATION_KIND,
      version: LETTER_EXPLANATION_VERSION,
      locale,
      provider: letterExplainerProviderLabel(),
      explanation,
      readingConfidence: ocrConfidence,
    }
    const { error: insertError } = await supabase
      .from("document_analysis_results")
      .insert({ document_id: document.id, user_id: user.id, result, source: "ai" })
    // Store less: once a photo or scan is explained, keep its text and drop
    // the image. The text is saved first, so a failed step never loses both.
    if (!insertError && readByOcr) {
      const { error: textError } = await supabase.from("documents")
        .update({ extracted_text: text, extraction_status: "extracted" })
        .eq("id", document.id).eq("household_id", householdId).is("extracted_text", null)
      // A page that gave no text may hold the deadline: keep the original then.
      if (!textError && readCompletely) {
        const { error: removeError } = await supabase.storage.from("documents").remove([String(document.storage_path)])
        if (removeError) console.error(JSON.stringify({ source: "letter-explain", code: "LETTER_ORIGINAL_DELETE_FAILED" }))
      }
    }
    await recordAuditEvent(supabase, {
      actorId: user.id,
      action: "document.explained",
      metadata: { entityType: "document", entityId: document.id, summary: "Letter explained", source: "ai", locale },
    })
    return json({ status: "ready", stored: !insertError, result, suggestedRecipient: suggestLetterRecipient({ sourceText: text, senderName: explanation.senderName, ownEmail: user.email }) }, 200)
  } catch {
    return json({ status: "unavailable", code: "LETTER_EXPLAIN_FAILED" }, 503)
  }
}
