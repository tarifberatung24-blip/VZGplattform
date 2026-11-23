import type { Locale } from "@/lib/i18n/dictionaries"

/**
 * Copy for the premium home sections below the hero: the six doors around the
 * globe, the trust strip and the app teaser. The doors themselves (names,
 * summaries, routes) come from the service catalog, so the home page and the
 * service center cannot disagree. Trust lines repeat only what the privacy page
 * already states: hosting in Frankfurt, no promise of EU-only processing.
 */
export type PremiumHomeCopy = {
  doorsEyebrow: string
  doorsTitle: string
  doorsIntro: string
  doorOpen: string
  allServices: string
  globeLabel: string
  trustTitle: string
  trust: { id: "gdpr" | "hosting" | "encryption" | "preparation"; title: string; line: string }[]
  showcaseEyebrow: string
  showcaseTitle: string
  showcaseIntro: string
  appEyebrow: string
  appTitle: string
  appIntro: string
  appCta: string
  appImageAlt: string
  documentsImageAlt: string
  financeImageAlt: string
}

export const premiumHomeCopy: Record<Locale, PremiumHomeCopy> = {
  bg: {
    doorsEyebrow: "Мозъкът на HORIZON",
    doorsTitle: "Шест входа. Един спокоен път.",
    doorsIntro: "Избери какво се случва. HORIZON подрежда документите, сроковете и следващата стъпка.",
    doorOpen: "Отвори",
    allServices: "Всички услуги",
    globeLabel: "Мрежата на HORIZON свързва шестте входа",
    trustTitle: "Доверие",
    trust: [
      { id: "gdpr", title: "Защита на данните по GDPR", line: "Подробностите са в политиката за поверителност." },
      { id: "hosting", title: "Сървъри във Франкфурт", line: "Приложението и базата данни работят във Frankfurt." },
      { id: "encryption", title: "Криптирана връзка", line: "Данните се пренасят през HTTPS и се пазят криптирани." },
      { id: "preparation", title: "Подготовка, не правен съвет", line: "Нищо не се изпраща без твоето одобрение." },
    ],
    showcaseEyebrow: "На живо",
    showcaseTitle: "От писмото до ясна следваща стъпка",
    showcaseIntro: "Отвори примерното писмо и виж как HORIZON го превръща в задача със срок.",
    appEyebrow: "Твоето работно място",
    appTitle: "Случаите ти, винаги подръка",
    appIntro: "Статус, срокове и бързи действия на едно място. На компютъра и като приложение на телефона.",
    appCta: "Инсталирай приложението",
    appImageAlt: "Тъмно мобилно приложение със стъклени карти и бързи действия",
    documentsImageAlt: "Официален немски документ на тъмно бюро",
    financeImageAlt: "Финансово табло с графики на лаптоп",
  },
  de: {
    doorsEyebrow: "Das Gehirn von HORIZON",
    doorsTitle: "Sechs Eingänge. Ein ruhiger Weg.",
    doorsIntro: "Wähle, was passiert ist. HORIZON ordnet Unterlagen, Fristen und den nächsten Schritt.",
    doorOpen: "Öffnen",
    allServices: "Alle Leistungen",
    globeLabel: "Das HORIZON-Netz verbindet die sechs Eingänge",
    trustTitle: "Vertrauen",
    trust: [
      { id: "gdpr", title: "Datenschutz nach DSGVO", line: "Die Einzelheiten stehen in der Datenschutzerklärung." },
      { id: "hosting", title: "Server in Frankfurt", line: "Anwendung und Datenbank laufen in Frankfurt." },
      { id: "encryption", title: "Verschlüsselte Verbindung", line: "Daten gehen per HTTPS und liegen verschlüsselt gespeichert." },
      { id: "preparation", title: "Vorbereitung, keine Rechtsberatung", line: "Ohne deine Freigabe wird nichts versendet." },
    ],
    showcaseEyebrow: "Live erleben",
    showcaseTitle: "Vom Brief zum klaren nächsten Schritt",
    showcaseIntro: "Öffne den Beispielbrief und sieh, wie HORIZON daraus eine Aufgabe mit Frist macht.",
    appEyebrow: "Dein Arbeitsbereich",
    appTitle: "Deine Vorgänge, immer zur Hand",
    appIntro: "Status, Fristen und Schnellaktionen an einem Ort. Am Computer und als App auf dem Handy.",
    appCta: "App installieren",
    appImageAlt: "Dunkle Handy-App mit Glaskarten und Schnellaktionen",
    documentsImageAlt: "Offizielles deutsches Dokument auf einem dunklen Schreibtisch",
    financeImageAlt: "Finanz-Dashboard mit Diagrammen auf einem Laptop",
  },
}
