/**
 * Chat-first dashboard — the conversation of one case, rebuilt for the screen.
 *
 * On a reload (or when a case is opened with `?case=<id>`) the chat starts from
 * what is stored: the case's messages, in order, and the runs that are still
 * something the user can act on. Pure, so a test drives it with plain rows.
 *
 * - A user message is a user bubble; an assistant message (the answer a run
 *   stored) is an assistant bubble. Ids match the live screen (`answer-<messageId>`,
 *   `run-<runId>`), so a later refresh adds nothing twice.
 * - A run that is waiting, working, failed or stopped keeps its card, so its
 *   approve/refresh state survives the reload. A completed run is not repeated:
 *   its answer is already in the conversation. A cancelled one is dropped.
 */

import type { ChatItem } from "./state"

export type HistoryMessage = { id: string; role: "user" | "assistant"; content: string; createdAt: string }
export type HistoryRun = { id: string; caseId: string | null; status: string; createdAt: string }

const HIDDEN_RUN_STATUSES: readonly string[] = ["completed", "cancelled"]

export function buildChatHistory(input: { caseId: string; messages: readonly HistoryMessage[]; runs: readonly HistoryRun[] }): ChatItem[] {
  const entries: Array<{ at: number; order: number; item: ChatItem }> = []
  input.messages.forEach((message, index) => {
    entries.push({
      at: Date.parse(message.createdAt) || 0,
      order: index,
      item:
        message.role === "assistant"
          ? { id: `answer-${message.id}`, kind: "assistant", text: message.content }
          : { id: `msg-${message.id}`, kind: "user", text: message.content },
    })
  })
  input.runs.forEach((run, index) => {
    if (HIDDEN_RUN_STATUSES.includes(run.status)) return
    entries.push({
      at: Date.parse(run.createdAt) || 0,
      // A run is created right after the message that asked for it: on a tie it follows it.
      order: input.messages.length + index,
      item: { id: `run-${run.id}`, kind: "run", runId: run.id, caseId: input.caseId, status: run.status, busy: false },
    })
  })
  return entries.sort((a, b) => a.at - b.at || a.order - b.order).map((entry) => entry.item)
}
