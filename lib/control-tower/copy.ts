import type { Locale } from "@/lib/i18n/dictionaries"
import type { NextActionCopyKey } from "@/lib/welcome-desk/next-actions"
import type { DeadlineKind } from "@/lib/welcome-desk/deadline-rules"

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
  approvalApprove: string
  approvalReject: string
  approvalWorking: string
  approvalFailed: string
  contractsHeading: string
  emptyContracts: string
  openContracts: string
  cancellationDeadlineLabel: string
  notificationsHeading: string
  emptyNotifications: string
  unreadBadge: string
  historyHeading: string
  emptyHistory: string
  historyFallback: string
  historyActions: Record<string, string>
  letterDeadline: string
  letterFallback: string
  workerDeadlineKinds: Record<DeadlineKind, string>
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
    approvalApprove: "Одобри",
    approvalReject: "Откажи",
    approvalWorking: "Записва се…",
    approvalFailed: "Решението не можа да бъде записано. Опитай отново.",
    contractsHeading: "Договори",
    emptyContracts: "Още няма договори.",
    openContracts: "Отвори договорите",
    cancellationDeadlineLabel: "Срок за предизвестие",
    notificationsHeading: "Известия",
    emptyNotifications: "Няма известия.",
    unreadBadge: "Ново",
    historyHeading: "История",
    emptyHistory: "Още няма записани действия.",
    historyFallback: "Записано действие",
    historyActions: {
      case_created: "Създадено дело",
      case_status_changed: "Променен статус на дело",
      document_attached: "Прикачен документ",
      document_detached: "Премахнат документ",
      document_text_extracted: "Прочетен текст от документ",
      document_intake_added: "Добавен документ",
      text_intake_added: "Добавен текст",
      facts_added: "Добавени факти",
      fact_confirmed: "Потвърден факт",
      draft_saved: "Запазена чернова",
      draft_reviewed: "Прегледана чернова",
      draft_approved: "Одобрена чернова",
      letter_generated: "Създадено писмо",
      email_send_attempted: "Опит за изпращане на имейл",
      contract_linked: "Свързан договор",
      task_created: "Създадена задача",
      pdf_signature_applied: "Подписан PDF",
      pdf_form_generated: "Създаден PDF формуляр",
    },
    letterDeadline: "Срок по писмо",
    letterFallback: "Писмо",
    workerDeadlineKinds: {
      work_permit: "Разрешение за работа изтича",
      a1: "Удостоверение A1 изтича",
      contract_end: "Край на договор на служител",
      equal_pay: "Equal Pay (9 месеца)",
      hud: "Максимален срок на отстъпване (18 месеца)",
    },
    statusLabels: {
      draft: "Чернова",
      active: "Активен",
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
    approvalApprove: "Freigeben",
    approvalReject: "Ablehnen",
    approvalWorking: "Wird gespeichert…",
    approvalFailed: "Die Entscheidung konnte nicht gespeichert werden. Bitte erneut versuchen.",
    contractsHeading: "Verträge",
    emptyContracts: "Noch keine Verträge.",
    openContracts: "Verträge öffnen",
    cancellationDeadlineLabel: "Kündigungsfrist",
    notificationsHeading: "Benachrichtigungen",
    emptyNotifications: "Keine Benachrichtigungen.",
    unreadBadge: "Neu",
    historyHeading: "Verlauf",
    emptyHistory: "Noch keine protokollierten Aktionen.",
    historyFallback: "Aktion protokolliert",
    historyActions: {
      case_created: "Vorgang angelegt",
      case_status_changed: "Vorgangsstatus geändert",
      document_attached: "Dokument angehängt",
      document_detached: "Dokument entfernt",
      document_text_extracted: "Dokumenttext gelesen",
      document_intake_added: "Dokument hinzugefügt",
      text_intake_added: "Text hinzugefügt",
      facts_added: "Fakten hinzugefügt",
      fact_confirmed: "Fakt bestätigt",
      draft_saved: "Entwurf gespeichert",
      draft_reviewed: "Entwurf geprüft",
      draft_approved: "Entwurf freigegeben",
      letter_generated: "Schreiben erstellt",
      email_send_attempted: "E-Mail-Versand versucht",
      contract_linked: "Vertrag verknüpft",
      task_created: "Aufgabe angelegt",
      pdf_signature_applied: "PDF signiert",
      pdf_form_generated: "PDF-Formular erstellt",
    },
    letterDeadline: "Frist aus Schreiben",
    letterFallback: "Schreiben",
    workerDeadlineKinds: {
      work_permit: "Arbeitserlaubnis läuft ab",
      a1: "A1-Bescheinigung läuft ab",
      contract_end: "Vertragsende Mitarbeiter",
      equal_pay: "Equal Pay (9 Monate)",
      hud: "Höchstüberlassungsdauer (18 Monate)",
    },
    statusLabels: {
      draft: "Entwurf",
      active: "Aktiv",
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
