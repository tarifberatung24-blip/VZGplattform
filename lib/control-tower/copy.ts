import type { Locale } from "@/lib/i18n/dictionaries"
import type { NextActionCopyKey } from "@/lib/welcome-desk/next-actions"

/**
 * Control Tower copy, in both UI languages.
 *
 * Lives in `lib/` rather than the component because the `i18n:hardcoded` scanner
 * walks `app/` and `lib/` only; copy in `components/` is never checked and can
 * ship untranslated. Bulgarian and German are written independently.
 *
 * The wording keeps the promises the product makes elsewhere: HORIZON prepares
 * and explains, the person decides, nothing is sent without approval, and an
 * unavailable section is named as unavailable rather than shown as empty.
 */
export type ControlTowerCopy = {
  eyebrow: string
  title: string
  intro: string
  greeting: (name: string | null) => string
  attentionHeading: string
  attentionEmpty: string
  attentionUnavailable: string
  nextActionsHeading: string
  nextActionsEmpty: string
  nextActionsUnavailable: string
  nextActionPriority: (priority: number) => string
  nextActionLabels: Record<NextActionCopyKey, string>
  approvalsHeading: string
  deadlinesHeading: string
  documentsHeading: string
  personalHeading: string
  businessHeading: string
  runsHeading: string
  businessMissing: string
  businessOpen: string
  personalOpen: string
  openRuns: string
  openDocuments: string
  stateReady: string
  stateEmpty: string
  stateUnavailable: string
  emptyCases: string
  emptyDeadlines: string
  emptyDocuments: string
  emptyRuns: string
  emptyApprovals: string
  reviewBadge: string
  awaitingBadge: string
  needsAttention: string
  inProgress: string
  upcoming: string
  completed: string
  noItems: string
  deadlinesAction: string
  documentsAction: string
  runsAction: string
  approvalsAction: string
  riskIndicators: string
  benchmarkSource: string
  benchmarkNote: string
  statusLabels: Record<string, string>
}

export const controlTowerCopy: Record<Locale, ControlTowerCopy> = {
  bg: {
    eyebrow: "HORIZON · КОНТРОЛНА КУЛА",
    title: "Твоят център за контрол",
    intro: "Едно място за личните и бизнес дела, срокове, документи, активност на агентите и чакащи одобрения.",
    greeting: (name) => (name ? `Здравей, ${name}.` : "Здравей."),
    attentionHeading: "Нуждае се от внимание",
    attentionEmpty: "Няма нищо, което да чака теб в момента.",
    attentionUnavailable: "Част от данните за вниманието не са налични в тази среда.",
    nextActionsHeading: "Следващи действия",
    nextActionsEmpty: "Няма чакащи действия за Welcome Desk.",
    nextActionsUnavailable: "Действията за Welcome Desk не могат да бъдат заредени в момента.",
    nextActionPriority: (priority) => `Приоритет ${priority}`,
    nextActionLabels: {
      pendingDecision: "Прегледай чакащо решение за кандидат",
      overdueStep: "Провери просрочена стъпка по въвеждане",
      unassignedOverdueStep: "Назначи отговорник за просрочена стъпка",
      unverifiedDocument: "Провери непотвърден документ на кандидат",
      assignedStepOverdue: "Завърши просрочена стъпка, възложена на теб",
      assignedStepDueSoon: "Завърши скорошна стъпка, възложена на теб",
      unreadNotification: "Прегледай непрочетено известие",
      openStep: "Продължи своята стъпка по въвеждане",
      openDocument: "Прегледай своя документ",
    },
    approvalsHeading: "Чакащи одобрения",
    deadlinesHeading: "Срокове",
    documentsHeading: "Документи",
    personalHeading: "Лични дела",
    businessHeading: "Бизнес дела",
    runsHeading: "Активност на агентите",
    businessMissing: "Още няма бизнес профил. Създай го, за да отвориш бизнес пространството.",
    businessOpen: "Отвори бизнес пространството",
    personalOpen: "Отвори личния център",
    openRuns: "Отвори изпълненията",
    openDocuments: "Отвори документите",
    stateReady: "Налично",
    stateEmpty: "Празно",
    stateUnavailable: "Недостъпно",
    emptyCases: "Още няма дела.",
    emptyDeadlines: "Още няма срокове.",
    emptyDocuments: "Още няма документи.",
    emptyRuns: "Още няма стартирани изпълнения.",
    emptyApprovals: "Няма чакащи одобрения.",
    reviewBadge: "За преглед",
    awaitingBadge: "Чака одобрение",
    needsAttention: "Нуждае се от внимание",
    inProgress: "В процес",
    upcoming: "Предстоящи",
    completed: "Завършени",
    noItems: "Няма елементи в този раздел.",
    deadlinesAction: "Прегледай сроковете",
    documentsAction: "Качи документ",
    runsAction: "Виж изпълненията",
    approvalsAction: "Прегледай чакащите одобрения",
    riskIndicators: "Ориентири за риск и спестяване",
    benchmarkSource: "Източник",
    benchmarkNote: "Ориентирите са консервативни и не са гаранция.",
    statusLabels: {
      collecting_data: "Събиране на данни",
      draft_ready: "Чернова готова",
      approved: "Одобрено",
      action_ready: "Готово за действие",
      completed: "Завършено",
      open: "Отворен",
      due: "За действие",
      done: "Приключен",
      needs_review: "За преглед",
      processed: "Обработен",
      pending: "Чака",
      queued: "В опашка",
      running: "Изпълнява се",
      awaiting_approval: "Чака одобрение",
      failed: "Неуспешно",
      cancelled: "Отменено",
    },
  },
  de: {
    eyebrow: "HORIZON · CONTROL TOWER",
    title: "Deine Steuerzentrale",
    intro: "Ein Ort für persönliche und geschäftliche Vorgänge, Fristen, Dokumente, Agenten-Aktivität und offene Freigaben.",
    greeting: (name) => (name ? `Hallo, ${name}.` : "Hallo."),
    attentionHeading: "Braucht Aufmerksamkeit",
    attentionEmpty: "Im Moment wartet nichts auf dich.",
    attentionUnavailable: "Ein Teil der Aufmerksamkeitsdaten ist in dieser Umgebung nicht verfügbar.",
    nextActionsHeading: "Nächste Aktionen",
    nextActionsEmpty: "Keine offenen Welcome-Desk-Aktionen.",
    nextActionsUnavailable: "Welcome-Desk-Aktionen können derzeit nicht geladen werden.",
    nextActionPriority: (priority) => `Priorität ${priority}`,
    nextActionLabels: {
      pendingDecision: "Offene Kandidatenentscheidung prüfen",
      overdueStep: "Überfälligen Onboarding-Schritt prüfen",
      unassignedOverdueStep: "Verantwortliche Person für überfälligen Schritt festlegen",
      unverifiedDocument: "Nicht verifiziertes Kandidatendokument prüfen",
      assignedStepOverdue: "Eigenen überfälligen Schritt erledigen",
      assignedStepDueSoon: "Bald fälligen eigenen Schritt erledigen",
      unreadNotification: "Ungelesene Benachrichtigung prüfen",
      openStep: "Eigenen Onboarding-Schritt fortsetzen",
      openDocument: "Eigenes Dokument prüfen",
    },
    approvalsHeading: "Offene Freigaben",
    deadlinesHeading: "Fristen",
    documentsHeading: "Dokumente",
    personalHeading: "Persönliche Vorgänge",
    businessHeading: "Geschäftliche Vorgänge",
    runsHeading: "Agenten-Aktivität",
    businessMissing: "Noch kein Unternehmensprofil. Lege es an, um den Unternehmensbereich zu öffnen.",
    businessOpen: "Unternehmensbereich öffnen",
    personalOpen: "Persönliches Zentrum öffnen",
    openRuns: "Ausführungen öffnen",
    openDocuments: "Dokumente öffnen",
    stateReady: "Verfügbar",
    stateEmpty: "Leer",
    stateUnavailable: "Nicht verfügbar",
    emptyCases: "Noch keine Vorgänge.",
    emptyDeadlines: "Noch keine Fristen.",
    emptyDocuments: "Noch keine Dokumente.",
    emptyRuns: "Noch keine gestarteten Ausführungen.",
    emptyApprovals: "Keine offenen Freigaben.",
    reviewBadge: "Zur Prüfung",
    awaitingBadge: "Wartet auf Freigabe",
    needsAttention: "Braucht Aufmerksamkeit",
    inProgress: "In Bearbeitung",
    upcoming: "Bevorstehend",
    completed: "Abgeschlossen",
    noItems: "Keine Einträge in diesem Bereich.",
    deadlinesAction: "Fristen prüfen",
    documentsAction: "Dokument hochladen",
    runsAction: "Ausführungen ansehen",
    approvalsAction: "Offene Freigaben prüfen",
    riskIndicators: "Richtwerte für Risiko und Einsparung",
    benchmarkSource: "Quelle",
    benchmarkNote: "Die Richtwerte sind konservativ und keine Garantie.",
    statusLabels: {
      collecting_data: "Daten werden gesammelt",
      draft_ready: "Entwurf bereit",
      approved: "Freigegeben",
      action_ready: "Bereit zur Umsetzung",
      completed: "Abgeschlossen",
      open: "Offen",
      due: "Fällig",
      done: "Erledigt",
      needs_review: "Prüfung nötig",
      processed: "Verarbeitet",
      pending: "Wartet",
      queued: "In Warteschlange",
      running: "Läuft",
      awaiting_approval: "Wartet auf Freigabe",
      failed: "Fehlgeschlagen",
      cancelled: "Abgebrochen",
    },
  },
}
