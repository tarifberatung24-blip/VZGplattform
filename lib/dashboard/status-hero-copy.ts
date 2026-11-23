import type { Locale } from "@/lib/i18n/dictionaries"

/** Copy for the greeting and the status card at the top of the dashboard. */
export const statusHeroCopy: Record<Locale, {
  hello: (name: string | null) => string
  cardLabel: string
  waiting: string
  inProgress: string
  deadlines: string
  documents: string
  openCases: string
}> = {
  bg: {
    hello: (name) => (name ? `Здравей, ${name}` : "Здравей"),
    cardLabel: "Твоите случаи",
    waiting: "Чакат теб",
    inProgress: "В работа",
    deadlines: "Срокове",
    documents: "Документи",
    openCases: "Виж случаите",
  },
  de: {
    hello: (name) => (name ? `Hallo, ${name}` : "Hallo"),
    cardLabel: "Deine Vorgänge",
    waiting: "Warten auf dich",
    inProgress: "In Arbeit",
    deadlines: "Fristen",
    documents: "Dokumente",
    openCases: "Vorgänge ansehen",
  },
}
