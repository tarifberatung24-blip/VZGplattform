/**
 * Chat-first dashboard — one chat turn.
 *
 * A text turn is *work for the Agent Runs Engine*, not a model call: it makes
 * sure the user has a case to hold the conversation, then asks the engine for a
 * run. The engine plans the run through the Conductor and persists it behind the
 * approval boundary (`awaiting_approval`). Nothing here calls a model, and
 * nothing here approves or executes: the user's decision and the bounded
 * dispatcher stay where they already are.
 *
 * Only types are imported from the engine and the case repository, so this file
 * is pure logic that a unit test can drive with plain fakes (no session, no
 * `server-only`).
 */

import { z } from "zod"
import type { AgentRun, EngineResult } from "@/lib/horizon/agent-runs/contract"
import type { Case, CaseMessage } from "@/lib/horizon/case/contract"
import type { NewCaseInput, RepoResult } from "@/lib/horizon/case/repository"

export const CHAT_MESSAGE_MAX = 2000
const CASE_TITLE_MAX = 60

export const chatTurnSchema = z
  .object({
    message: z.string().trim().min(1).max(CHAT_MESSAGE_MAX),
    /** Continue an existing conversation. Validated against the owner's own cases. */
    caseId: z.string().trim().uuid().optional(),
    locale: z.enum(["bg", "de"]).optional(),
    /** Client-generated id of this send; makes a double submit one run. */
    clientTurnId: z.string().trim().uuid().optional(),
  })
  .strict()

export type ChatTurnInput = z.infer<typeof chatTurnSchema>

export type ChatTurnDeps = {
  cases: {
    createCase(input: NewCaseInput): Promise<RepoResult<Case>>
    addMessage(
      caseId: string,
      input: { role: "user" | "assistant"; locale: string; content: string; idempotencyKey?: string | null },
    ): Promise<RepoResult<CaseMessage>>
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
  | { ok: true; caseId: string; run: AgentRun; duplicate: boolean; messageFiled: boolean }
  | { ok: false; code: ChatTurnErrorCode }

export type ChatTurnErrorCode =
  | "INVALID_CHAT_REQUEST"
  | "CASE_NOT_FOUND"
  | "CASE_UNAVAILABLE"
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

  let caseId = input.caseId ?? null
  if (!caseId) {
    // The first message opens the conversation. `general` is the module for work
    // that belongs to no specific procedure; the Conductor still plans from the text.
    const created = await deps.cases.createCase({
      title: chatCaseTitle(message),
      module: "general",
      intent: "explanation",
      uiLocale: locale,
      conversationLocale: locale,
    })
    if (created.error || !created.data) return { ok: false, code: "CASE_UNAVAILABLE" }
    caseId = created.data.id
  }

  // The engine proves the case belongs to the caller before it writes anything,
  // so a foreign `caseId` is refused here and indistinguishable from a missing one.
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
    return { ok: false, code: created.code === "INVALID_RUN_REQUEST" ? "INVALID_CHAT_REQUEST" : "RUN_UNAVAILABLE" }
  }

  // Filed on every attempt: with an idempotency key the repository returns the
  // existing row for a repeated send, so a retry after a failed first attempt
  // still files the message without storing it twice.
  const stored = await deps.cases.addMessage(caseId, {
    role: "user",
    locale,
    content: message,
    idempotencyKey: chatIdempotencyKey(input.clientTurnId),
  })

  // The run exists and carries the text as its objective, so a message that
  // could not be filed does not lose the turn; the flag lets the screen say so.
  return { ok: true, caseId, run: created.data.run, duplicate: created.data.duplicate, messageFiled: Boolean(stored.data) }
}
