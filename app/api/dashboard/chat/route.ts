import { NextResponse } from "next/server"
import { randomUUID } from "node:crypto"
import { z } from "zod"
import { createCaseEngine } from "@/lib/horizon/case"
import { createAgentRunService } from "@/lib/horizon/agent-runs"
import { saveDocumentIntake } from "@/lib/horizon/intake/document-service"
import { validateCaseDocumentFile } from "@/lib/horizon/intake/document"
import { checkRateLimit } from "@/lib/rate-limit"
import {
  buildChatObjective,
  chatRunsEnabled,
  CHAT_MESSAGE_MAX_LENGTH,
  parseChatAnswer,
  type ChatLocale,
  type ChatPollResponse,
  type ChatTurnResponse,
} from "@/lib/horizon/chat-dashboard/contract"
import { sanitizeFieldAnswers } from "@/lib/horizon/chat-dashboard/fields"

export const runtime = "nodejs"
export const maxDuration = 60

/**
 * Chat-first consumer dashboard — one turn of the chat.
 *
 * POST (multipart): an optional document (`file`), an optional text `message`,
 * optional inline answers (`fields`, a JSON object) and an optional `caseId`.
 *
 *   upload → create or reuse the caller's case → store the file silently in the
 *   private `source-documents` bucket at `{userId}/{caseId}/…` (the existing
 *   case intake, unchanged) → ask for missing required data only when the case
 *   module needs it → create an agent run on the existing engine.
 *
 * GET ?runId=…: polls the run and returns the explanation with exactly three
 * next steps once the existing case assistant step has answered.
 *
 * No new model call is added here. The only model link stays the agent-runs
 * assistant step runner, behind its own GROQ_API_KEY gate, and run creation from
 * the chat is additionally behind `HORIZON_CHAT_RUNS_ENABLED` (off by default).
 * With either gate closed the chat answers with a calm fallback message.
 */

const json = <T,>(body: T, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })
const error = (code: string, status: number) => json({ code }, status)

const UUID = z.string().uuid()

function readLocale(value: FormDataEntryValue | string | null): ChatLocale {
  return value === "de" ? "de" : "bg"
}

function parseFields(raw: FormDataEntryValue | null) {
  if (typeof raw !== "string" || !raw) return []
  try {
    return sanitizeFieldAnswers(JSON.parse(raw))
  } catch {
    return []
  }
}

const UPLOAD_STATUS: Record<string, number> = {
  FILE_EMPTY: 400,
  FILE_TOO_LARGE: 413,
  FILE_TYPE_NOT_ALLOWED: 415,
  FILE_INVALID_SIGNATURE: 415,
  FILE_NAME_INVALID: 400,
  CASE_NOT_FOUND: 404,
  UNAUTHORIZED: 401,
  STORAGE_NOT_CONFIGURED: 503,
  UPLOAD_FAILED: 502,
}

export async function POST(request: Request) {
  const engine = await createCaseEngine()
  if (!engine.repository || !engine.userId) return error("AUTHENTICATION_REQUIRED", 401)
  const repository = engine.repository

  const rate = checkRateLimit(`dashboard-chat:user:${engine.userId}`, { limit: 20, windowMs: 10 * 60_000 })
  if (!rate.allowed) return json({ code: "RATE_LIMITED", retryAfter: rate.retryAfter }, 429)

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return error("CHAT_REQUEST_INVALID", 400)
  }

  const locale = readLocale(form.get("locale"))
  const rawFile = form.get("file")
  const file = rawFile instanceof File && rawFile.size > 0 ? rawFile : null
  const rawMessage = form.get("message")
  const message = typeof rawMessage === "string" ? rawMessage.trim() : ""
  const answers = parseFields(form.get("fields"))
  const rawCaseId = form.get("caseId")

  if (rawFile instanceof File && rawFile.size === 0) return error("FILE_EMPTY", 400)
  if (message.length > CHAT_MESSAGE_MAX_LENGTH) return error("CHAT_MESSAGE_TOO_LONG", 400)
  if (!file && !message && answers.length === 0) return error("CHAT_EMPTY", 400)

  // Validate the bytes before anything is written, so a bad file leaves no case behind.
  if (file) {
    const validated = await validateCaseDocumentFile(file)
    if (!validated.ok) return error(validated.code, UPLOAD_STATUS[validated.code] ?? 400)
  }

  // Reuse the caller's case, or open one. A foreign id is indistinguishable from a missing one.
  let caseId: string
  if (typeof rawCaseId === "string" && rawCaseId) {
    if (!UUID.safeParse(rawCaseId).success) return error("CASE_NOT_FOUND", 404)
    const owned = await repository.getMine(rawCaseId)
    if (owned.error || !owned.data) return error("CASE_NOT_FOUND", 404)
    caseId = owned.data.id
  } else {
    const created = await repository.createCase({
      title: locale === "de" ? "Chat" : "Чат",
      module: "unterlagen_erklaeren",
      intent: "explanation",
      uiLocale: locale,
      conversationLocale: locale,
    })
    if (created.error || !created.data) return error("CASE_NOT_CREATED", 502)
    caseId = created.data.id
  }

  if (message) {
    const stored = await repository.addMessage(caseId, { role: "user", locale, content: message })
    if (stored.error) return error("MESSAGE_NOT_SAVED", 502)
  }

  if (answers.length > 0) {
    const stored = await repository.addFacts(caseId, answers)
    if (stored.error) return error("FIELDS_NOT_SAVED", 502)
  }

  // Stored silently under the client's account: {userId}/{caseId}/{documentId}-{name}.
  let documentId: string | null = null
  if (file) {
    const saved = await saveDocumentIntake({ caseId, kind: file.type === "application/pdf" ? "pdf" : "photo", file })
    if (!saved.ok || !saved.documentId) {
      const code = saved.error ?? "UPLOAD_FAILED"
      return error(code, UPLOAD_STATUS[code] ?? 502)
    }
    documentId = saved.documentId
  }

  // Ask only for what the case module strictly requires.
  const missing = await repository.getMissingInformation(caseId)
  if (missing.data && missing.data.missingFactKeys.length > 0) {
    return json<ChatTurnResponse>({
      status: "missing_fields",
      caseId,
      fields: missing.data.missingFactKeys.map((key) => ({ key })),
    })
  }

  if (!chatRunsEnabled()) return json<ChatTurnResponse>({ status: "fallback", caseId, reason: "CHAT_RUNS_DISABLED" })

  const runs = await createAgentRunService()
  if (!runs.service) return error("AUTHENTICATION_REQUIRED", 401)
  if (!runs.schemaReady) return json<ChatTurnResponse>({ status: "fallback", caseId, reason: "ENGINE_MIGRATION_NOT_APPLIED" })

  const created = await runs.service.createRun({
    objective: buildChatObjective(locale, Boolean(documentId)),
    caseId,
    documentIds: documentId ? [documentId] : [],
    locale,
    // One run per uploaded document; a text question is always a new turn.
    idempotencyKey: `dashboard-chat:${documentId ?? randomUUID()}`,
  })
  if (created.error || !created.data) return error(created.code ?? "ENGINE_UNAVAILABLE", 502)

  return json<ChatTurnResponse>({ status: "processing", caseId, runId: created.data.run.id }, 202)
}

const FAILED_STATUSES = new Set(["failed", "cancelled", "dead_letter"])
const WAITING_STATUSES = new Set(["awaiting_approval", "paused"])

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const runId = params.get("runId") ?? ""
  const locale = readLocale(params.get("locale"))
  const runs = await createAgentRunService()
  if (!runs.service || !runs.userId) return error("AUTHENTICATION_REQUIRED", 401)
  if (!UUID.safeParse(runId).success) return error("RUN_NOT_FOUND", 404)
  if (!runs.schemaReady) return json<ChatPollResponse>({ status: "fallback", runId, reason: "ENGINE_MIGRATION_NOT_APPLIED" })

  let history = await runs.service.getRunHistory(runId)
  if (history.error || !history.data) return error("RUN_NOT_FOUND", 404)

  // TODO(owner config): runs are executed by the 15-minute dispatcher cron. With the
  // chat flag on, one bounded owner-scoped pass is started here so the answer does
  // not wait for the next cron tick. Remove once a push-based worker exists.
  if (history.data.run.status === "queued" && chatRunsEnabled()) {
    await runs.service.dispatch({ runLimit: 1, eventLimit: 5 }).catch(() => null)
    history = await runs.service.getRunHistory(runId)
    if (history.error || !history.data) return error("RUN_NOT_FOUND", 404)
  }

  const { run } = history.data
  const steps = history.data.steps as Array<{ status?: string; errorCode?: string | null; outputReference?: Record<string, unknown> }>

  if (WAITING_STATUSES.has(run.status)) return json<ChatPollResponse>({ status: "awaiting_approval", runId })

  const notConfigured = run.errorCode === "ENGINE_NOT_CONFIGURED" || steps.some((step) => step.errorCode === "ENGINE_NOT_CONFIGURED")
  if (notConfigured) return json<ChatPollResponse>({ status: "fallback", runId, reason: "ENGINE_NOT_CONFIGURED" })
  if (FAILED_STATUSES.has(run.status)) return json<ChatPollResponse>({ status: "failed", runId })
  if (run.status !== "completed") return json<ChatPollResponse>({ status: "processing", runId })

  const output = steps.map((step) => step.outputReference).find((ref) => ref?.kind === "assistant_message")
  const messageId = typeof output?.messageId === "string" ? output.messageId : null
  if (!messageId || !run.caseId) return json<ChatPollResponse>({ status: "fallback", runId, reason: "NO_ANSWER" })

  const messages = await runs.service.cases.listMessages(run.caseId)
  const answer = messages.data?.find((item) => item.id === messageId)
  if (!answer) return json<ChatPollResponse>({ status: "fallback", runId, reason: "NO_ANSWER" })

  return json<ChatPollResponse>({ status: "answered", runId, answer: parseChatAnswer(answer.content, locale) })
}
