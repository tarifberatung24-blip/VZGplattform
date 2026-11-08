import type { Locale } from "@/lib/i18n/dictionaries"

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
  },
  de: {
    eyebrow: "HORIZON · CONTROL TOWER",
    title: "Deine Steuerzentrale",
    intro: "Ein Ort für persönliche und geschäftliche Vorgänge, Fristen, Dokumente, Agenten-Aktivität und offene Freigaben.",
    greeting: (name) => (name ? `Hallo, ${name}.` : "Hallo."),
    attentionHeading: "Braucht Aufmerksamkeit",
    attentionEmpty: "Im Moment wartet nichts auf dich.",
    attentionUnavailable: "Ein Teil der Aufmerksamkeitsdaten ist in dieser Umgebung nicht verfügbar.",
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
  },
}
