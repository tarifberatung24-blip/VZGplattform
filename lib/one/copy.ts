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
      heading: "Was dich jetzt braucht",
      intro: "Nur Dinge, bei denen du handeln kannst. Alles andere bearbeitet HORIZON für dich.",
    },
    documents: {
      heading: "Deine Dokumente",
      intro:
        "Jedes Dokument an einem Ort, mit dem einen nächsten Schritt, den es braucht. HORIZON liest, ordnet ein und schlägt vor; du bestätigst.",
      empty: "Noch keine Dokumente. Lade ein Schreiben oder eine Rechnung hoch, dann zeigt HORIZON den nächsten Schritt.",
      reviewAction: "Erkannte Angaben prüfen",
      analyzeAction: "Auslesen starten",
      waitingLabel: "Wird gelesen",
      noneLabel: "Fertig",
      openWorkspace: "Alle Dokumente öffnen",
      countReview: (count) => (count === 1 ? "1 Dokument braucht deine Prüfung" : `${count} Dokumente brauchen deine Prüfung`),
    },
    cases: {
      heading: "Was für dich läuft",
      intro: "Alles, was HORIZON gerade für dich vorbereitet, an einem Ort.",
      empty: "Gerade läuft nichts. Wähle oben eine Aufgabe, dann öffnet HORIZON einen Vorgang.",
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
      heading: "Какво те търси сега",
      intro: "Само неща, по които ти можеш да действаш. Всичко останало HORIZON го движи за теб.",
    },
    documents: {
      heading: "Твоите документи",
      intro:
        "Всеки документ на едно място, с едната следваща стъпка, която му трябва. HORIZON чете, подрежда и предлага; ти потвърждаваш.",
      empty: "Още няма документи. Качи писмо или фактура и HORIZON ще покаже следващата стъпка.",
      reviewAction: "Провери разчетените данни",
      analyzeAction: "Стартирай изчитане",
      waitingLabel: "Чете се",
      noneLabel: "Готово",
      openWorkspace: "Отвори всички документи",
      countReview: (count) => (count === 1 ? "1 документ чака твоята проверка" : `${count} документа чакат твоята проверка`),
    },
    cases: {
      heading: "Какво тече за теб",
      intro: "Всичко, което HORIZON подготвя за теб в момента, на едно място.",
      empty: "В момента нищо не тече. Избери задача отгоре и HORIZON ще отвори случай.",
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
