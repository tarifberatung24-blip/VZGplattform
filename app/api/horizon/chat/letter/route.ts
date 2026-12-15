import { NextResponse } from "next/server"
import { z } from "zod"
import { createCaseEngine } from "@/lib/horizon/case"
import { createClient } from "@/lib/supabase/server"
import { checkRateLimit } from "@/lib/rate-limit"
import { CASE_LETTER_FACT_KEY, loadStoredLetterExplanation } from "@/lib/letters/stored"
import { formatLetterMessage } from "@/lib/chat/letter-message"
import { chatCaseTitle } from "@/lib/chat/turn"

export const runtime = "nodejs"

const requestSchema = z
  .object({
    documentId: z.string().trim().uuid(),
    // Continue an existing conversation. Validated against the owner's own cases.
    caseId: z.string().trim().uuid().optional(),
    locale: z.enum(["bg", "de"]).optional(),
  })
  .strict()

/**
 * POST /api/horizon/chat/letter — files an already explained letter in the chat's case.
 *
 * The letter is read and explained by the existing explainer
 * (`/api/documents/explain`); this route calls no model and does no OCR. It reads
 * that stored explanation with the caller's own session (own-row RLS), lays it out
 * as the chat answer and stores it as the conversation's assistant message, in the
 * caller's own case (a new one when none is given). That is what keeps the answer
 * after a reload and lets the case assistant see the letter in a follow-up.
 *
 * Owner-scoped: a foreign case or document is reported exactly like a missing one.
 * Neither the letter text nor the answer is logged.
 */
/** Short stable fingerprint (djb2) of the filed text, only to tell one version of an answer from another. */
function contentFingerprint(text: string): string {
  let hash = 5381
  for (let index = 0; index < text.length; index += 1) hash = ((hash * 33) ^ text.charCodeAt(index)) >>> 0
  return hash.toString(36)
}

export async function POST(request: Request) {
  const engine = await createCaseEngine()
  if (!engine.userId || !engine.repository) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const rate = checkRateLimit(`chat:letter:user:${engine.userId}`, { limit: 20, windowMs: 10 * 60_000 })
  if (!rate.allowed) {
    return NextResponse.json({ code: "RATE_LIMITED", retryAfter: rate.retryAfter }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } })
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ code: "INVALID_CHAT_REQUEST" }, { status: 400 })
  const { documentId } = parsed.data
  const locale = parsed.data.locale ?? "bg"

  const supabase = await createClient()
  const stored = await loadStoredLetterExplanation(supabase, { documentId, userId: engine.userId, locale })
  if (stored.error) return NextResponse.json({ code: "CASE_UNAVAILABLE" }, { status: 502 })
  if (!stored.data) return NextResponse.json({ code: "CASE_NOT_FOUND" }, { status: 404 })
  const explanation = stored.data.explanation

  let caseId: string
  if (parsed.data.caseId) {
    const owned = await engine.repository.getMine(parsed.data.caseId)
    if (owned.error || !owned.data) return NextResponse.json({ code: "CASE_NOT_FOUND" }, { status: 404 })
    caseId = owned.data.id
  } else {
    const created = await engine.repository.createCase({
      title: chatCaseTitle(explanation.subject || explanation.senderName || "Brief"),
      module: "general",
      intent: "explanation",
      uiLocale: locale,
      conversationLocale: locale,
    })
    if (created.error || !created.data) return NextResponse.json({ code: "CASE_UNAVAILABLE" }, { status: 502 })
    caseId = created.data.id
  }

  // Link the letter to the conversation: the case assistant reads the explanation and the
  // text through this fact (a one-row, owner-scoped link; the same letter is linked once).
  const linked = await engine.repository.addFacts(caseId, [
    { key: CASE_LETTER_FACT_KEY, value: documentId, idempotencyKey: `letter-link:${caseId}:${documentId}` },
  ])
  if (linked.error) console.error("[horizon/chat/letter] link_failed")

  // One letter answer per conversation: a repeated call returns the stored one. The key
  // follows the content, so an explanation that gained a draft is filed again.
  const content = formatLetterMessage(explanation, locale)
  const message = await engine.repository.addMessage(caseId, {
    role: "assistant",
    locale,
    content,
    idempotencyKey: `letter:${documentId}:${locale}:${contentFingerprint(content)}`,
  })
  if (message.error || !message.data) return NextResponse.json({ code: "CASE_UNAVAILABLE", caseId }, { status: 502 })

  return NextResponse.json({ caseId, messageId: message.data.id }, { status: 201, headers: { "Cache-Control": "no-store" } })
}
