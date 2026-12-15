/**
 * Chat-first dashboard — one chat turn.
 *
 * A text turn is *work for the Agent Runs Engine*, not a model call. The turn
 * makes sure the user has a case to hold the conversation, files the message,
 * stores any answers to a "missing data" question, and then either asks for the
 * data that is still missing or asks the engine for a run. The engine plans the
 * run through the Conductor and persists it behind the approval boundary
 * (`awaiting_approval`). Nothing here calls a model, and nothing here approves or
 * executes: the user's decision and the bounded dispatcher stay where they are.
 *
 * Data is asked for only when the case's module strictly requires it
 * (`getMissingInformation`), in the conversation, and never as an up-front form.
 *
 * Only types are imported from the engine and the case repository, so this file
 * is pure logic that a unit test can drive with plain fakes (no session, no
 * `server-only`).
 */

import { z } from "zod"
import type { AgentRun, EngineResult } from "@/lib/horizon/agent-runs/contract"
import type { Case, CaseMessage, MissingInformation } from "@/lib/horizon/case/contract"
import type { NewCaseInput, NewFactInput, RepoResult } from "@/lib/horizon/case/repository"
import { isOnboardingServiceId } from "@/lib/navigation/service-catalog"
import { sanitizeFieldAnswers } from "./fields"
import { serviceCaseMapping } from "./service-case-map"

export const CHAT_MESSAGE_MAX = 2000
const CASE_TITLE_MAX = 60
const MAX_FIELD_ANSWERS = 10

export const chatTurnSchema = z
  .object({
    message: z.string().trim().min(1).max(CHAT_MESSAGE_MAX),
    /** Continue an existing conversation. Validated against the owner's own cases. */
    caseId: z.string().trim().uuid().optional(),
    /** The onboarding service that opened this conversation; unknown ids are ignored. */
    serviceId: z
      .string()
      .trim()
      .max(40)
      .optional()
      .transform((value) => (value && isOnboardingServiceId(value) ? value : undefined)),
    locale: z.enum(["bg", "de"]).optional(),
    /** Client-generated id of this send; makes a double submit one run. */
    clientTurnId: z.string().trim().uuid().optional(),
    /**
     * Answers to a "missing data" question, by fact key. Only keys some module
     * actually requires are kept (see `sanitizeFieldAnswers`), so the chat cannot
     * be used to write arbitrary facts onto a case.
     */
    fields: z
      .record(z.string().max(80), z.string().max(400))
      .refine((value) => Object.keys(value).length <= MAX_FIELD_ANSWERS)
      .optional(),
  })
  .strict()

export type ChatTurnInput = z.infer<typeof chatTurnSchema>

export type ChatTurnDeps = {
  cases: {
    createCase(input: NewCaseInput): Promise<RepoResult<Case>>
    getMine(caseId: string): Promise<RepoResult<Case>>
    addMessage(
      caseId: string,
      input: { role: "user" | "assistant"; locale: string; content: string; idempotencyKey?: string | null },
    ): Promise<RepoResult<CaseMessage>>
    addFacts(caseId: string, facts: readonly NewFactInput[]): Promise<RepoResult<unknown>>
    getMissingInformation(caseId: string): Promise<RepoResult<MissingInformation>>
  }
  runs: {
    createRun(request: {
      objective: string
      caseId?: string | null
      locale?: "bg" | "de"
      idempotencyKey?: string | null
    }): Promise<EngineResult<{ run: AgentRun; duplicate: boolean }>>
  }
}

export type ChatTurnResult =
  | { ok: true; status: "run"; caseId: string; run: AgentRun; duplicate: boolean; messageFiled: boolean }
  | { ok: true; status: "missing_fields"; caseId: string; fields: { key: string }[] }
  | {
      ok: false
      code: ChatTurnErrorCode
      /** The conversation the message was filed in, when it got that far, so the screen keeps it. */
      caseId?: string
      messageFiled?: boolean
      /** The engine's safe failure code (e.g. a Postgres SQLSTATE), for the server log only. */
      engineCode?: string | null
    }

export type ChatTurnErrorCode =
  | "INVALID_CHAT_REQUEST"
  | "CASE_NOT_FOUND"
  | "CASE_UNAVAILABLE"
  | "FIELDS_NOT_SAVED"
  | "RUN_UNAVAILABLE"

/** The title a new conversation gets in the user's case list: the first words of the message. */
export function chatCaseTitle(message: string): string {
  const text = message.replace(/\s+/g, " ").trim()
  return text.length > CASE_TITLE_MAX ? `${text.slice(0, CASE_TITLE_MAX - 1).trimEnd()}…` : text
}

/** The key that makes one send exactly one run. `null` lets the engine derive its own. */
export function chatIdempotencyKey(clientTurnId: string | undefined): string | null {
  return clientTurnId ? `chat:${clientTurnId}` : null
}

export async function startChatTurn(input: ChatTurnInput, deps: ChatTurnDeps): Promise<ChatTurnResult> {
  const message = input.message.trim()
  if (!message || message.length > CHAT_MESSAGE_MAX) return { ok: false, code: "INVALID_CHAT_REQUEST" }
  const locale = input.locale ?? "bg"

  let caseId: string
  if (input.caseId) {
    // A foreign case is indistinguishable from a missing one.
    const owned = await deps.cases.getMine(input.caseId)
    if (owned.error || !owned.data) return { ok: false, code: "CASE_NOT_FOUND" }
    caseId = owned.data.id
  } else {
    // The first message opens the conversation. A service chosen in onboarding
    // picks its existing case module; everything else stays `general` and the
    // Conductor still plans from the text.
    const mapped = serviceCaseMapping(input.serviceId)
    const created = await deps.cases.createCase({
      title: chatCaseTitle(message),
      module: mapped.module,
      intent: mapped.intent,
      uiLocale: locale,
      conversationLocale: locale,
    })
    if (created.error || !created.data) return { ok: false, code: "CASE_UNAVAILABLE" }
    caseId = created.data.id
  }

  // Filed on every attempt: with an idempotency key the repository returns the
  // existing row for a repeated send, so answering a missing-data question (which
  // resends the same turn) does not store the message twice.
  const stored = await deps.cases.addMessage(caseId, {
    role: "user",
    locale,
    content: message,
    idempotencyKey: chatIdempotencyKey(input.clientTurnId),
  })

  const answers = sanitizeFieldAnswers(input.fields)
  if (answers.length > 0) {
    const saved = await deps.cases.addFacts(caseId, answers)
    if (saved.error) return { ok: false, code: "FIELDS_NOT_SAVED" }
  }

  // Ask only for what the case's module strictly requires, and only now. A
  // failed lookup does not block the turn: the engine and the module's own
  // checks still gate everything that matters.
  const missing = await deps.cases.getMissingInformation(caseId)
  if (missing.data && missing.data.missingFactKeys.length > 0) {
    return { ok: true, status: "missing_fields", caseId, fields: missing.data.missingFactKeys.map((key) => ({ key })) }
  }

  const created = await deps.runs.createRun({
    objective: message,
    caseId,
    locale,
    idempotencyKey: chatIdempotencyKey(input.clientTurnId),
  })
  if (created.error || !created.data) {
    if (created.code === "CASE_NOT_FOUND" || created.code === "DOCUMENT_NOT_FOUND") {
      return { ok: false, code: "CASE_NOT_FOUND" }
    }
    if (created.code === "INVALID_RUN_REQUEST") return { ok: false, code: "INVALID_CHAT_REQUEST" }
    // The message is already in the case: hand the conversation back so the
    // screen keeps it and a retry continues the same case instead of a new one.
    return { ok: false, code: "RUN_UNAVAILABLE", caseId, messageFiled: Boolean(stored.data), engineCode: created.code ?? null }
  }

  // The run carries the text as its objective, so a message that could not be
  // filed does not lose the turn; the flag lets the screen say so.
  return {
    ok: true,
    status: "run",
    caseId,
    run: created.data.run,
    duplicate: created.data.duplicate,
    messageFiled: Boolean(stored.data),
  }
}
