/**
 * Chat-first dashboard — the conversation on screen.
 *
 * A plain reducer so the behaviour (a letter moving from uploading to ready, a
 * run changing status) is testable without a browser. It holds only what is
 * already visible: no document text, no tokens, nothing that is not rendered.
 */

import type { StoredLetterExplanation } from "@/lib/letters/explanation"
import type { ContractExtractedData } from "@/lib/onboarding/contract-extraction"
import type { DocumentKind } from "./document-kind"
import type { RoutedDocumentData } from "./document-router"
import type { LetterFailure } from "./letter-turn"

export type LetterPhase = "uploading" | "reading" | "ready" | "failed"

export type ChatItem =
  | { id: string; kind: "user"; text: string }
  | { id: string; kind: "assistant"; text: string }
  | {
      id: string
      kind: "document"
      filename: string
      documentId: string | null
      phase: "uploading" | "reading" | "ready" | "failed"
      documentKind: DocumentKind | null
      result: RoutedDocumentData | null
      failure: string | null
      uploadCode: string | null
    }
  | {
      id: string
      kind: "letter"
      filename: string
      documentId: string | null
      phase: LetterPhase
      result: StoredLetterExplanation | null
      failure: LetterFailure | "upload" | null
      /** The upload route's error code, so the screen can name the exact problem. */
      uploadCode: string | null
      /** Authority address found in the letter, for the editable reply recipient. */
      suggestedRecipient?: string | null
    }
  | { id: string; kind: "run"; runId: string; caseId: string; status: string; busy: boolean }
  /** A question for data the case strictly needs; the answer resends the same turn. */
  | {
      id: string
      kind: "missing"
      caseId: string
      message: string
      clientTurnId: string
      keys: string[]
      busy: boolean
      done: boolean
    }
  /** The first task opened by onboarding, with its upload and extracted data. */
  | {
      id: string
      kind: "task"
      serviceId: string
      initialMessage: string
      neededData: string[]
      uploadKind: "contract" | "document" | "bill" | null
      phase: "prompt" | "uploading" | "reading" | "ready" | "failed"
      filename: string | null
      documentId: string | null
      fields: ContractExtractedData | null
      holderName: string | null
      holderDiffers: boolean
      holderAcknowledged: boolean
      failure: string | null
    }

export type MissingItem = Extract<ChatItem, { kind: "missing" }>
export type TaskItem = Extract<ChatItem, { kind: "task" }>
export type DocumentItem = Extract<ChatItem, { kind: "document" }>

export type ChatState = { items: ChatItem[] }

export type ChatAction =
  | { type: "add"; item: ChatItem }
  | { type: "patch_document"; id: string; patch: Partial<Omit<DocumentItem, "id" | "kind">> }
  | { type: "patch_letter"; id: string; patch: Partial<Omit<Extract<ChatItem, { kind: "letter" }>, "id" | "kind">> }
  | { type: "patch_missing"; id: string; patch: Partial<Pick<MissingItem, "keys" | "busy" | "done">> }
  | { type: "patch_task"; id: string; patch: Partial<Omit<TaskItem, "id" | "kind">> }
  | { type: "set_run"; runId: string; patch: Partial<Pick<Extract<ChatItem, { kind: "run" }>, "status" | "busy">> }

export const initialChatState: ChatState = { items: [] }

export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case "add":
      return state.items.some((item) => item.id === action.item.id) ? state : { items: [...state.items, action.item] }
    case "patch_document":
      return {
        items: state.items.map((item) => (item.kind === "document" && item.id === action.id ? { ...item, ...action.patch } : item)),
      }
    case "patch_letter":
      return {
        items: state.items.map((item) => (item.kind === "letter" && item.id === action.id ? { ...item, ...action.patch } : item)),
      }
    case "patch_missing":
      return {
        items: state.items.map((item) => (item.kind === "missing" && item.id === action.id ? { ...item, ...action.patch } : item)),
      }
    case "patch_task":
      return {
        items: state.items.map((item) => (item.kind === "task" && item.id === action.id ? { ...item, ...action.patch } : item)),
      }
    case "set_run":
      return {
        items: state.items.map((item) => (item.kind === "run" && item.runId === action.runId ? { ...item, ...action.patch } : item)),
      }
  }
}

/** Run statuses after which nothing more will happen without the user. */
export const SETTLED_RUN_STATUSES: readonly string[] = ["completed", "cancelled", "failed", "dead_letter"]

/** True while the engine may still change the run on its own (so the screen keeps checking). */
export function isRunActive(status: string): boolean {
  return status === "queued" || status === "running"
}
