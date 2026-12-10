/**
 * HORIZON ONE — the personal center model.
 *
 * The dashboard already loads cases, documents, contracts and deadlines, but it
 * rendered only the module grid, so the user saw a launcher rather than "what is
 * running for me and what needs me". This module is the pure, testable core of
 * the fix: it turns those already-loaded rows into a small set of decisions the
 * UI can render without inventing anything.
 *
 * Two rules are held here:
 *
 * - A document's next action is derived from its stored `processing_status`,
 *   never guessed. A status this module does not know resolves to `none`, so an
 *   unrecognised value stays quiet instead of producing a wrong instruction.
 * - A case is grouped by who is expected to act next. Only `waiting_for_user`
 *   means the person owes something; everything else is with the team. The split
 *   is by the canonical status the case engine writes, not by a local guess.
 */

import type { Locale } from "../i18n/dictionaries"

export type CaseLike = {
  id: string
  title: string
  status: string
  institution?: string | null
  createdAt: string
}

export type DocumentLike = {
  id: string
  original_filename: string
  processing_status: string | null
  document_type?: string | null
  created_at?: string | null
}

/**
 * The one thing a document asks of its owner, or nothing.
 *
 * `review` means extracted data is waiting for confirmation; `start_analysis`
 * means the file is stored but not yet read; `waiting` means work is already in
 * flight and the person should not be asked to do anything.
 */
export type DocumentAction = "review" | "start_analysis" | "waiting" | "none"

const DOCUMENT_ACTIONS: Record<string, DocumentAction> = {
  needs_review: "review",
  uploaded: "start_analysis",
  failed: "start_analysis",
  analysis_not_configured: "start_analysis",
  awaiting_analysis: "waiting",
  processed: "none",
}

export function documentAction(status: string | null | undefined): DocumentAction {
  return DOCUMENT_ACTIONS[(status ?? "").toLowerCase()] ?? "none"
}

/** Documents whose extracted data is waiting for the owner to confirm it. */
export function documentsNeedingUser(documents: DocumentLike[]): DocumentLike[] {
  return documents.filter((document) => documentAction(document.processing_status) === "review")
}

export type CaseCenter = {
  /** Cases where the person owes an answer. */
  waitingForUser: CaseLike[]
  /** Cases the team is handling. */
  inProgress: CaseLike[]
}

/**
 * Splits the owner's cases by who acts next. Order is preserved within each
 * group, so the list matches the order the repository already returned.
 */
export function partitionCases(cases: CaseLike[]): CaseCenter {
  const waitingForUser: CaseLike[] = []
  const inProgress: CaseLike[] = []
  for (const item of cases) {
    if (item.status === "waiting_for_user") waitingForUser.push(item)
    else inProgress.push(item)
  }
  return { waitingForUser, inProgress }
}

/** Broad visual tone for a case status. Presentation only; the status word comes from the shared vocabulary. */
export type CaseTone = "neutral" | "info" | "success" | "warning" | "danger"

const caseTones: Record<string, CaseTone> = {
  draft: "neutral",
  collecting_data: "neutral",
  waiting_for_user: "warning",
  processing: "info",
  draft_ready: "info",
  review: "info",
  approved: "success",
  action_ready: "success",
  completed: "success",
  cancelled: "danger",
}

export function caseStatusTone(status: string): CaseTone {
  return caseTones[status] ?? "neutral"
}

const caseNextSteps: Record<Locale, Record<string, string>> = {
  de: {
    draft: "Weiter ausfüllen",
    collecting_data: "Angaben ergänzen",
    waiting_for_user: "Antwort geben",
    processing: "Kurz warten",
    draft_ready: "Entwurf prüfen",
    review: "Prüfung abwarten",
    approved: "Weiter vorbereiten",
    action_ready: "Versand bestätigen",
    completed: "Erledigt",
    cancelled: "Beendet",
  },
  bg: {
    draft: "Довърши черновата",
    collecting_data: "Допълни данни",
    waiting_for_user: "Дай отговор",
    processing: "Изчакай",
    draft_ready: "Прегледай черновата",
    review: "Изчакай проверка",
    approved: "Продължи подготовката",
    action_ready: "Потвърди изпращане",
    completed: "Готово",
    cancelled: "Приключен",
  },
}

/** The single next step for a case, in at most three words. */
export function caseNextStep(locale: Locale, status: string): string {
  return (caseNextSteps[locale] ?? caseNextSteps.bg)[status] ?? (locale === "de" ? "Öffnen" : "Отвори")
}
