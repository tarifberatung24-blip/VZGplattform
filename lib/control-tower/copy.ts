import type { Locale } from "@/lib/i18n/dictionaries"
import type { NextActionCopyKey } from "@/lib/welcome-desk/next-actions"
import type { DeadlineKind } from "@/lib/welcome-desk/deadline-rules"
import type { AttentionKind } from "./view-model"
import type { ModuleCountKey, ModuleId } from "./modules"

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
  todayHeading: string
  todayEmpty: string
  todayMore: (count: number) => string
  attentionActions: Record<AttentionKind, string>
  modulesHeading: string
  modulesIntro: string
  modules: Record<ModuleId, { title: string; description: string; action: string; emptyText: string; emptyAction: string }>
  moduleCounts: Record<ModuleCountKey, (count: number) => string>
  businessSetupText: string
  businessSetupAction: string
  notificationsAction: string
  historyShowAll: string
  historyCompactEmpty: string
  moreToolsHeading: string
  moreTools: Record<"inkasso" | "schufa" | "taxes" | "vollmacht" | "email" | "forum" | "dashboard", string>
  subtitle: string
  mapLabel: string
  pillars: Record<"cases" | "deadlines" | "ai" | "review" | "history", string>
  glass: {
    open: string
    close: string
    navLabel: string
    more: string
    panel: string
    sections: Record<"overview" | "modules" | "history" | "tools", string>
  }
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
    todayHeading: "Нуждае се от вниманието ти днес",
    todayEmpty: "Всичко е наред. Днес нищо не чака теб.",
    todayMore: (count) => `Още ${count} в модулите по-долу.`,
    attentionActions: { approval: "Реши", deadline: "Отвори", document_review: "Прегледай" },
    modulesHeading: "Твоите модули",
    modulesIntro: "Всичко в HORIZON на едно място. Всяка карта показва какво е отворено и следващата стъпка.",
    modules: {
      letters: { title: "Писма", description: "Обяснение на писма и сроковете в тях.", action: "Отвори писмата", emptyText: "Няма писма със срок.", emptyAction: "Обясни писмо" },
      deadlines: { title: "Напомняния", description: "Твоите запазени срокове и напомняния.", action: "Прегледай сроковете", emptyText: "Няма отворени напомняния.", emptyAction: "Отвори прегледа" },
      documents: { title: "Документи", description: "Качени документи и писма към дела.", action: "Отвори документите", emptyText: "Още няма документи.", emptyAction: "Качи документ" },
      cases: { title: "Дела", description: "Твоите лични дела и следващите стъпки.", action: "Отвори делата", emptyText: "Още няма отворени дела.", emptyAction: "Започни дело" },
      contracts: { title: "Договори", description: "Договори, срокове за предизвестие и по-добри оферти.", action: "Отвори договорите", emptyText: "Още няма договори.", emptyAction: "Добави договор" },
      business: { title: "Бизнес и одобрения", description: "Бизнес дела, AI задачи и решения, които чакат теб.", action: "Отвори бизнес пространството", emptyText: "Няма отворени бизнес задачи.", emptyAction: "Отвори бизнес пространството" },
      welcomeDesk: { title: "Welcome Desk", description: "Въвеждане на служители: стъпки, документи и срокове.", action: "Отвори Welcome Desk", emptyText: "Няма чакащи действия.", emptyAction: "Отвори Welcome Desk" },
      account: { title: "Профил и сигурност", description: "Лични данни, вход и защита на акаунта.", action: "Отвори профила", emptyText: "", emptyAction: "Отвори профила" },
    },
    moduleCounts: {
      open: (count) => (count === 1 ? "1 отворено" : `${count} отворени`),
      dueSoon: (count) => (count === 1 ? "1 изтича до 7 дни" : `${count} изтичат до 7 дни`),
      needsReview: (count) => (count === 1 ? "1 за преглед" : `${count} за преглед`),
      cancelSoon: (count) => (count === 1 ? "1 срок за предизвестие до 30 дни" : `${count} срока за предизвестие до 30 дни`),
      awaitingApproval: (count) => (count === 1 ? "1 чака твоето решение" : `${count} чакат твоето решение`),
      inProgress: (count) => (count === 1 ? "1 AI задача в процес" : `${count} AI задачи в процес`),
      total: (count) => (count === 1 ? "1 общо" : `${count} общо`),
    },
    businessSetupText: "Още нямаш бизнес профил. Създай го за 2 минути, за да управляваш бизнес делата си тук.",
    businessSetupAction: "Създай бизнес профил",
    notificationsAction: "Отвори известието",
    historyShowAll: "Покажи цялата история",
    historyCompactEmpty: "Тук ще виждаш какво е направено, щом започнеш.",
    moreToolsHeading: "Още инструменти",
    moreTools: { inkasso: "Инкасо проверка", schufa: "SCHUFA", taxes: "Данъци", vollmacht: "Пълномощно", email: "Имейл", forum: "Форум", dashboard: "Класически преглед" },
    subtitle: "Целият ти дигитален живот в Германия. Под един покрив.",
    mapLabel: "Карта на Control Tower",
    pillars: { cases: "Случаи и документи", deadlines: "Срокове и известия", ai: "AI анализи и задачи", review: "Преглед и потвърждение", history: "История и напредък" },
    glass: { open: "Отвори таблото", close: "Затвори таблото", navLabel: "Модули на Control Tower", more: "Още модули", panel: "Табло на Control Tower", sections: { overview: "Преглед", modules: "Модули", history: "История", tools: "Инструменти" } },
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
    todayHeading: "Braucht heute deine Aufmerksamkeit",
    todayEmpty: "Alles in Ordnung. Heute wartet nichts auf dich.",
    todayMore: (count) => `${count} weitere in den Modulen unten.`,
    attentionActions: { approval: "Entscheiden", deadline: "Öffnen", document_review: "Prüfen" },
    modulesHeading: "Deine Module",
    modulesIntro: "Alles in HORIZON an einem Ort. Jede Karte zeigt, was offen ist, und den nächsten Schritt.",
    modules: {
      letters: { title: "Briefe", description: "Briefe verstehen und ihre Fristen.", action: "Briefe öffnen", emptyText: "Keine Briefe mit Frist.", emptyAction: "Brief erklären lassen" },
      deadlines: { title: "Erinnerungen", description: "Deine gespeicherten Fristen und Erinnerungen.", action: "Fristen ansehen", emptyText: "Keine offenen Erinnerungen.", emptyAction: "Übersicht öffnen" },
      documents: { title: "Dokumente", description: "Hochgeladene Dokumente und Briefe zu Vorgängen.", action: "Dokumente öffnen", emptyText: "Noch keine Dokumente.", emptyAction: "Dokument hochladen" },
      cases: { title: "Vorgänge", description: "Deine persönlichen Vorgänge und nächsten Schritte.", action: "Vorgänge öffnen", emptyText: "Noch keine offenen Vorgänge.", emptyAction: "Vorgang starten" },
      contracts: { title: "Verträge", description: "Verträge, Kündigungsfristen und bessere Angebote.", action: "Verträge öffnen", emptyText: "Noch keine Verträge.", emptyAction: "Vertrag hinzufügen" },
      business: { title: "Business und Freigaben", description: "Geschäftliche Vorgänge, KI-Aufgaben und Entscheidungen, die auf dich warten.", action: "Business-Bereich öffnen", emptyText: "Keine offenen Business-Aufgaben.", emptyAction: "Business-Bereich öffnen" },
      welcomeDesk: { title: "Welcome Desk", description: "Onboarding von Mitarbeitenden: Schritte, Dokumente und Fristen.", action: "Welcome Desk öffnen", emptyText: "Keine offenen Aktionen.", emptyAction: "Welcome Desk öffnen" },
      account: { title: "Profil und Sicherheit", description: "Persönliche Daten, Anmeldung und Kontoschutz.", action: "Profil öffnen", emptyText: "", emptyAction: "Profil öffnen" },
    },
    moduleCounts: {
      open: (count) => `${count} offen`,
      dueSoon: (count) => (count === 1 ? "1 fällig in 7 Tagen" : `${count} fällig in 7 Tagen`),
      needsReview: (count) => `${count} zu prüfen`,
      cancelSoon: (count) => (count === 1 ? "1 Kündigungsfrist in 30 Tagen" : `${count} Kündigungsfristen in 30 Tagen`),
      awaitingApproval: (count) => (count === 1 ? "1 wartet auf deine Entscheidung" : `${count} warten auf deine Entscheidung`),
      inProgress: (count) => (count === 1 ? "1 KI-Aufgabe läuft" : `${count} KI-Aufgaben laufen`),
      total: (count) => `${count} insgesamt`,
    },
    businessSetupText: "Du hast noch kein Business-Profil. Lege es in 2 Minuten an, um deine geschäftlichen Vorgänge hier zu steuern.",
    businessSetupAction: "Business-Profil anlegen",
    notificationsAction: "Benachrichtigung öffnen",
    historyShowAll: "Ganzen Verlauf anzeigen",
    historyCompactEmpty: "Hier siehst du, was erledigt wurde, sobald du loslegst.",
    moreToolsHeading: "Weitere Werkzeuge",
    moreTools: { inkasso: "Inkasso-Check", schufa: "SCHUFA", taxes: "Steuern", vollmacht: "Vollmacht", email: "E-Mail", forum: "Forum", dashboard: "Klassische Übersicht" },
    subtitle: "Dein ganzes digitales Leben in Deutschland. Unter einem Dach.",
    mapLabel: "Übersichtskarte der Steuerzentrale",
    pillars: { cases: "Fälle und Dokumente", deadlines: "Fristen und Hinweise", ai: "KI-Analysen und Aufgaben", review: "Prüfen und bestätigen", history: "Verlauf und Fortschritt" },
    glass: { open: "Dashboard öffnen", close: "Dashboard schließen", navLabel: "Module der Steuerzentrale", more: "Weitere Module", panel: "Dashboard der Steuerzentrale", sections: { overview: "Übersicht", modules: "Module", history: "Verlauf", tools: "Werkzeuge" } },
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
