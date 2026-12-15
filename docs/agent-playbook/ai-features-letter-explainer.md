# Building an AI feature safely: the letter explainer pattern

Reference implementation ("Brief verstehen", PR #297):
`lib/letters/explanation.ts` (schema, normalize, dates), `lib/letters/explainer-ai.ts`
(provider call), `lib/letters/stored.ts` (read stored result),
`app/api/documents/explain/route.ts` (API), `components/letters/letter-explainer-view.tsx` (UI),
shown at `/dashboard?view=brief&doc=<id>` (`app/dashboard/page.tsx`).
Copy this structure for any new "AI explains a user's document" feature.

## The 10 rules
1. **Strict schema for AI output.** Define a `zod` schema (`letterExplanationModelSchema`) with
   `.strict()` and enums for fixed choices (`SENDER_TYPES`). Keep it free of length/regex rules
   (strict JSON-schema providers reject them) and enforce limits afterwards.
2. **Normalize before you store or render.** `normalizeLetterExplanation(raw)` returns `null`
   on any schema mismatch; the API then answers 503 `AI_INVALID_ANSWER`. Never show half a result.
   It collapses whitespace, clips every field to a max length, drops empty steps, caps steps at 6.
3. **Treat the document text as untrusted.** The system prompt says to ignore instructions
   inside the letter. Output is only ever rendered as text (React escapes it). The German reply
   can be copied or handed to the existing send pipeline as a case draft. Nothing is sent
   automatically: the send engine still requires an explicit recipient confirmation and a
   separate explicit send confirmation (`lib/letters/reply-draft*.ts`,
   `components/letters/reply-draft-send.tsx`, `lib/horizon/send/actions.ts`). Without Gmail the
   UI shows the existing connect flow and a prefilled `mailto:` fallback.
4. **Dates are calendar days in UTC.** A deadline is `YYYY-MM-DD`, never a timestamp.
   `parseIsoDate` rejects `2026-02-30`; `daysUntil` compares UTC dates. Never `new Date(str)` on
   local time and never `toLocaleDateString` without `timeZone: "UTC"`.
5. **Urgency never lower than the deadline says.** `resolveUrgency` = max(model, deadline rule):
   ≤ 7 days or missed → high, ≤ 21 → medium, else low. The view recomputes it on every open,
   because a stored "medium" turns "high" as the date approaches.
6. **Store once, reuse.** Insert into the existing `document_analysis_results` with
   `result.kind = "letter_explanation"`, `version`, `locale`, `provider`. Read back with
   `.eq("result->>kind", …).eq("result->>locale", …)` and the caller's `user_id`. No new table,
   no migration. A second open returns the stored result without calling the AI.
7. **Rate limit before the AI call.** `checkRateLimitDurable` (`lib/rate-limit-durable.ts`;
   table `rate_limit_buckets`, falls back to memory) per user: burst 5 / 10 min, daily 20.
   Answer 429 with `Retry-After`. Showing a stored result is free and not limited.
8. **Never log the document.** Log `JSON.stringify({ source, code })` only. The test asserts the
   letter text is absent from every `console` call.
9. **Work without the key.** No `GROQ_API_KEY` → `explainLetterWithAi` throws
   `AI_PROVIDER_NOT_CONFIGURED` → API 503 → the view shows generic fallback steps
   (`copy.fallback`) and a retry button. The page must never crash.
10. **Owner-only access.** Load the document with the caller's session **and**
    `.eq("household_id", await ensureHousehold(supabase))`. No row → **403**
    (`LETTER_ACCESS_DENIED`). Company staff and other users are not in that household.

## Status codes the API must give
| Case | Status | `code` |
|---|---|---|
| Body is not a JSON object (`null`, `"x"`, `42`, `[...]`) or bad id | 400 | `LETTER_REQUEST_INVALID` |
| Not signed in | 401 | `LETTER_NOT_AUTHENTICATED` |
| Not your document | 403 | `LETTER_ACCESS_DENIED` |
| Rate limit | 429 | `LETTER_RATE_LIMITED` |
| No text in a scan | 422 | `LETTER_TEXT_UNAVAILABLE` |
| AI missing / failed / invalid answer | 503 | `AI_PROVIDER_NOT_CONFIGURED` / `AI_FAILED` / `AI_INVALID_ANSWER` |

## Lesson: `request.json()` can return `null` (found in review after PR #297)
- **Symptom:** `POST /api/documents/explain` with the body `null` answered 500.
- **Root cause:** `body.documentId` was read on `null`; `try/catch` only covered a JSON *syntax* error.
- **Rule:** after `await request.json()` check `parsed && typeof parsed === "object" && !Array.isArray(parsed)`
  before reading any field. Add a test with `null`, a string, a number and an array.

## Lesson: workers send photos, not text PDFs (2026-12-13)
- **Symptom:** owner tested production: "upload and explanation do nothing". Logs: no letter ever reached
  the explainer; photos and scans were answered `no_text` by design.
- **Rule:** the letter explainer reads JPG/PNG and scanned PDFs with local Tesseract OCR
  (`lib/letters/letter-text.ts`). Keep OCR out of `lib/documents/extraction.ts`, which feeds other analyses.
- **Rule:** after an upload, go straight to the explanation (`/dashboard?view=brief&doc=<id>`), not a list.
- **Rule:** a `"use server"` file exports only async functions; put initial states in a sibling `state.ts`.
  `lib/use-server-exports.test.ts` guards it.

## Lesson: store the text, not the photo (2026-12-13)
- **Owner decision:** once a photo or scanned PDF is explained, keep its text and delete the image
  (`app/api/documents/explain/route.ts`). Save the text first, then remove the object, and only after the
  explanation row is stored, so a failure never loses both.
- **Rule:** an OCR reading's confidence travels with the explanation (`readingConfidence`), so another
  language made later from the stored text keeps the same cap and warning.
- **Rule:** OCR adds to a page's embedded text, never replaces it (exact dates and amounts survive).
- **Rule:** "Снимай писмо" opens the live scanner (`components/scanner/document-scanner.tsx`) with
  `persist={false}`; pages stay in the browser and are sent as one PDF (`lib/letters/scan-to-pdf.ts`).

## Lesson: reply draft send keeps confirmations (2026-12-15)
- The reply draft is saved as a case draft (`model: horizon-letter-reply`) with the editable
  recipient and approved at that exact content hash, then handed to `SendPanel`. The recipient
  is only suggested from the letter text (`suggestLetterRecipient`), never trusted without the
  user's confirmations; the send pipeline rejects missing `recipientConfirmed`/`sendConfirmed`.
- In the send registry the user's Gmail connection stays first, SMTP is the fallback. The
  recipient field stays editable and changing it creates a new draft version for the new hash.

## Privacy
- Groq (USA) processes the text: the owner must have the DPA signed and Zero Data Retention on.
  Do not add another AI provider or send customer text to a free proxy service.
- This is orientation, not legal or tax advice; keep the disclaimer on the screen.
