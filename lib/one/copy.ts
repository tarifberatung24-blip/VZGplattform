import type { Locale } from "@/lib/i18n/dictionaries"

/**
 * Copy for the HORIZON ONE personal center, in the two active UI languages.
 *
 * The wording keeps the promise the product makes elsewhere: HORIZON prepares
 * and explains, the person decides, and nothing is sent without approval. The
 * status words match the canonical case vocabulary in `lib/horizon/guide/copy.ts`
 * so the center and the case workspace cannot disagree about what "waiting" means.
 */
export type OneCenterCopy = {
  attention: {
    heading: string
    intro: string
  }
  documents: {
    heading: string
    intro: string
    empty: string
    reviewAction: string
    analyzeAction: string
    waitingLabel: string
    noneLabel: string
    openWorkspace: string
    countReview: (count: number) => string
  }
  cases: {
    heading: string
    intro: string
    empty: string
    waitingHeading: string
    progressHeading: string
    waitingNote: string
    progressNote: string
    openCase: string
    count: (count: number) => string
  }
}

export const oneCenterCopy: Record<Locale, OneCenterCopy> = {
  de: {
    attention: {
      heading: "Braucht dich",
      intro: "Nur was du tun musst.",
    },
    documents: {
      heading: "Deine Dokumente",
      intro: "Dokumente und der nächste Schritt.",
      empty: "Noch keine Dokumente.",
      reviewAction: "Erkannte Angaben prüfen",
      analyzeAction: "Auslesen starten",
      waitingLabel: "Wird gelesen",
      noneLabel: "Fertig",
      openWorkspace: "Alle Dokumente öffnen",
      countReview: (count) => (count === 1 ? "1 Dokument braucht deine Prüfung" : `${count} Dokumente brauchen deine Prüfung`),
    },
    cases: {
      heading: "Meine Fälle",
      intro: "Was gerade läuft.",
      empty: "Keine offenen Fälle.",
      waitingHeading: "Wartet auf dich",
      progressHeading: "In Arbeit",
      waitingNote: "Hier fehlt noch eine Angabe von dir.",
      progressNote: "Das Team und HORIZON arbeiten daran.",
      openCase: "Vorgang öffnen",
      count: (count) => (count === 1 ? "1 Vorgang" : `${count} Vorgänge`),
    },
  },
  bg: {
    attention: {
      heading: "Чака теб",
      intro: "Само каквото ти трябва.",
    },
    documents: {
      heading: "Твоите документи",
      intro: "Документи и следващата стъпка.",
      empty: "Още няма документи.",
      reviewAction: "Провери разчетените данни",
      analyzeAction: "Стартирай изчитане",
      waitingLabel: "Чете се",
      noneLabel: "Готово",
      openWorkspace: "Отвори всички документи",
      countReview: (count) => (count === 1 ? "1 документ чака твоята проверка" : `${count} документа чакат твоята проверка`),
    },
    cases: {
      heading: "Моите случаи",
      intro: "Какво тече в момента.",
      empty: "Няма отворени случаи.",
      waitingHeading: "Чака теб",
      progressHeading: "В работа",
      waitingNote: "Тук липсва още нещо от теб.",
      progressNote: "Екипът и HORIZON работят по него.",
      openCase: "Отвори случая",
      count: (count) => (count === 1 ? "1 случай" : `${count} случая`),
    },
  },
}

export function getOneCenterCopy(locale: Locale): OneCenterCopy {
  return oneCenterCopy[locale] ?? oneCenterCopy.bg
}
