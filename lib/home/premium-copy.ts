import type { Locale } from "@/lib/i18n/dictionaries"

/**
 * Copy for the premium home sections below the hero: the five doors around the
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
  trustTitle: string
  trust: { id: "gdpr" | "hosting" | "encryption" | "preparation"; title: string; line: string }[]
  stepsEyebrow: string
  stepsTitle: string
  steps: { title: string; line: string }[]
  /** Text inside the mock app window; never real data. */
  scenes: {
    uploadFile: string
    uploadHint: string
    readTitle: string
    readLine: string
    deadline: string
    deadlineValue: string
    decideTitle: string
    decideAction: string
    decideAlt: string
    done: string
  }
  ctaTitle: string
  ctaLine: string
  ctaPrimary: string
  ctaSecondary: string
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
    doorsTitle: "Пет услуги. Един спокоен път.",
    doorsIntro: "Избери какво се случва. HORIZON подрежда документите, сроковете и следващата стъпка.",
    doorOpen: "Отвори",
    allServices: "Всички услуги",
    trustTitle: "Доверие",
    trust: [
      { id: "gdpr", title: "Защита на данните по GDPR", line: "Подробностите са в политиката за поверителност." },
      { id: "hosting", title: "Сървъри във Франкфурт", line: "Приложението и базата данни работят във Frankfurt." },
      { id: "encryption", title: "Криптирана връзка", line: "Данните се пренасят през HTTPS и се пазят криптирани." },
      { id: "preparation", title: "Подготовка, не правен съвет", line: "Нищо не се изпраща без твоето одобрение." },
    ],
    stepsEyebrow: "Как работи",
    stepsTitle: "Три стъпки.",
    steps: [
      { title: "Качи", line: "Снимка или PDF на писмото." },
      { title: "Разбери", line: "Ясно обяснение на твоя език." },
      { title: "Реши", line: "Срок, следваща стъпка и чернова." },
    ],
    scenes: {
      uploadFile: "Писмо.pdf",
      uploadHint: "Снимка или файл",
      readTitle: "Какво иска институцията",
      readLine: "Трябва да отговориш с документи.",
      deadline: "Срок",
      deadlineValue: "14 дни",
      decideTitle: "Следваща стъпка",
      decideAction: "Подготви отговор",
      decideAlt: "Напомни ми преди срока",
      done: "Готово",
    },
    ctaTitle: "Започни безплатно",
    ctaLine: "Първото писмо е за минути.",
    ctaPrimary: "Регистрация",
    ctaSecondary: "Виж плановете",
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
    doorsTitle: "Fünf Dienste. Ein ruhiger Weg.",
    doorsIntro: "Wähle, was passiert ist. HORIZON ordnet Unterlagen, Fristen und den nächsten Schritt.",
    doorOpen: "Öffnen",
    allServices: "Alle Leistungen",
    trustTitle: "Vertrauen",
    trust: [
      { id: "gdpr", title: "Datenschutz nach DSGVO", line: "Die Einzelheiten stehen in der Datenschutzerklärung." },
      { id: "hosting", title: "Server in Frankfurt", line: "Anwendung und Datenbank laufen in Frankfurt." },
      { id: "encryption", title: "Verschlüsselte Verbindung", line: "Daten gehen per HTTPS und liegen verschlüsselt gespeichert." },
      { id: "preparation", title: "Vorbereitung, keine Rechtsberatung", line: "Ohne deine Freigabe wird nichts versendet." },
    ],
    stepsEyebrow: "So funktioniert's",
    stepsTitle: "Drei Schritte.",
    steps: [
      { title: "Hochladen", line: "Foto oder PDF vom Brief." },
      { title: "Verstehen", line: "Klare Erklärung in deiner Sprache." },
      { title: "Entscheiden", line: "Frist, nächster Schritt und Entwurf." },
    ],
    scenes: {
      uploadFile: "Brief.pdf",
      uploadHint: "Foto oder Datei",
      readTitle: "Was die Behörde will",
      readLine: "Du sollst Unterlagen nachreichen.",
      deadline: "Frist",
      deadlineValue: "14 Tage",
      decideTitle: "Nächster Schritt",
      decideAction: "Antwort vorbereiten",
      decideAlt: "Vor der Frist erinnern",
      done: "Fertig",
    },
    ctaTitle: "Kostenlos starten",
    ctaLine: "Dein erster Brief in Minuten.",
    ctaPrimary: "Registrieren",
    ctaSecondary: "Pläne ansehen",
    appEyebrow: "Dein Arbeitsbereich",
    appTitle: "Deine Vorgänge, immer zur Hand",
    appIntro: "Status, Fristen und Schnellaktionen an einem Ort. Am Computer und als App auf dem Handy.",
    appCta: "App installieren",
    appImageAlt: "Dunkle Handy-App mit Glaskarten und Schnellaktionen",
    documentsImageAlt: "Offizielles deutsches Dokument auf einem dunklen Schreibtisch",
    financeImageAlt: "Finanz-Dashboard mit Diagrammen auf einem Laptop",
  },
}
