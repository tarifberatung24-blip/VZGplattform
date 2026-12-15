/**
 * Chat-first dashboard — a letter explanation as one conversation message.
 *
 * The explanation itself comes from the existing letter explainer
 * (`/api/documents/explain`, stored in `document_analysis_results`). This module
 * only lays it out in the fixed order of the chat answer, so it can be filed in
 * the case conversation: it survives a reload and the case assistant sees it
 * when the user asks a follow-up. Pure: no provider, no database.
 */

import { daysUntil, type LetterExplanation, type LetterLocale } from "@/lib/letters/explanation"

const LABELS: Record<
  LetterLocale,
  {
    sender: string
    wants: string
    deadline: string
    legal: string
    options: string
    steps: string
    draft: string
    none: string
    urgent: string
    overdue: string
    today: string
    daysLeft: string
    disclaimer: string
    unclear: string
  }
> = {
  bg: {
    sender: "Подател",
    wants: "Какво искат от вас",
    deadline: "Срок",
    legal: "Правно основание",
    options: "Вашите варианти",
    steps: "Какво да направите сега",
    draft: "Чернова на отговор (на немски)",
    none: "Писмото не посочва срок.",
    urgent: "Внимание: остават по-малко от 7 дни.",
    overdue: "Срокът е изтекъл преди {days} дни.",
    today: "Срокът е днес.",
    daysLeft: "остават {days} дни",
    disclaimer: "Това е ориентация, не е правен съвет. При спор или голяма сума се обърнете към Beratungsstelle или адвокат.",
    unclear: "Снимката не е съвсем ясна. Сравнете датите, сумите и имената с оригинала.",
  },
  de: {
    sender: "Absender",
    wants: "Was verlangt wird",
    deadline: "Frist",
    legal: "Rechtsgrundlage",
    options: "Ihre Möglichkeiten",
    steps: "Was jetzt zu tun ist",
    draft: "Antwortentwurf",
    none: "Das Schreiben nennt keine Frist.",
    urgent: "Achtung: weniger als 7 Tage.",
    overdue: "Die Frist ist vor {days} Tagen abgelaufen.",
    today: "Die Frist ist heute.",
    daysLeft: "noch {days} Tage",
    disclaimer: "Das ist eine Orientierung, keine Rechtsberatung. Bei Streit oder hohen Beträgen wenden Sie sich an eine Beratungsstelle oder einen Anwalt.",
    unclear: "Das Foto ist nicht ganz klar. Prüfen Sie Daten, Beträge und Namen im Original.",
  },
}

/** `2026-12-20` → `20.12.2026`; anything else is returned unchanged. */
function formatDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  return match ? `${match[3]}.${match[2]}.${match[1]}` : iso
}

export function formatLetterMessage(
  explanation: LetterExplanation,
  locale: LetterLocale,
  today: Date = new Date(),
): string {
  const l = LABELS[locale]
  const e = explanation
  const days = e.deadline ? daysUntil(e.deadline, today) : null

  let deadline = l.none
  if (e.deadline && days !== null) {
    const when = days < 0 ? l.overdue.replace("{days}", String(-days)) : days === 0 ? l.today : l.daysLeft.replace("{days}", String(days))
    deadline = `${formatDate(e.deadline)} (${when})${days <= 7 && days >= 0 ? ` ${l.urgent}` : ""}`
  }

  const sender = [e.senderName, e.subject].filter(Boolean).join(" — ")
  const sections: string[] = []
  sections.push(`${l.sender}: ${sender || "—"}`)
  sections.push(`${l.wants}:\n${e.meaning}`)
  sections.push(`${l.deadline}: ${deadline}`)
  if (e.legalBasis) sections.push(`${l.legal}: ${e.legalBasis}`)
  if (e.options.length > 0) sections.push(`${l.options}:\n${e.options.map((option) => `• ${option}`).join("\n")}`)
  sections.push(`${l.steps}:\n${e.nextSteps.map((step, index) => `${index + 1}. ${step}`).join("\n")}`)
  if (e.replyDraftDe) sections.push(`${l.draft}:\n${e.replyDraftDe}`)
  if (e.confidence < 0.6) sections.push(l.unclear)
  sections.push(l.disclaimer)
  return sections.join("\n\n")
}
