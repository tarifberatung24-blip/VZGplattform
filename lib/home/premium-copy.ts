import type { Locale } from "@/lib/i18n/dictionaries"

/**
 * Copy for the premium home sections below the hero: the five feature cards,
 * the "everything is connected" platform block, the trust strip and the app
 * teaser. Routes live in the components, not here.
 *
 * Every feature line describes what the code does today:
 * - scanner: live edge detection, image correction and multi-page capture
 *   (`components/scanner/document-scanner.tsx`, used by the letter inbox);
 * - intelligence: case documents are read on request and missing or
 *   unconfirmed facts are listed (`/guide` case workspace);
 * - tower: HORIZON Control Tower (`/control-tower`) collects cases, documents,
 *   deadlines and proposed actions in one place; every action needs the
 *   user's confirmation;
 * - tax: the 2025 questionnaire has exactly 20 questions; no refund, automatic
 *   calculation or ELSTER filing is claimed;
 * - radar: rules over contracts the user entered (missing amount, unconfirmed
 *   data, cancellation and end dates within 90 days), no external accounts.
 * Trust lines repeat only what the privacy page already states: hosting in
 * Frankfurt, no promise of EU-only processing.
 */
export type HomeFeatureId = "scanner" | "intelligence" | "tower" | "tax" | "radar"

export type HomeFeature = {
  id: HomeFeatureId
  /** The feature's product name, shown above the headline. */
  label: string
  headline: string
  body: string
  cta: string
  /** Control Tower only: the short list under the body and the closing line. */
  points?: string[]
  closing?: string
  /** Optional second block with its own link (not used by the current cards). */
  email?: { title: string; line: string; cta: string }
}

export type PlatformNodeId = "documents" | "analysis" | "cases" | "deadlines" | "approval" | "email"

export type PremiumHomeCopy = {
  featuresBrand: string
  featuresTitle: string
  featuresLead: string
  featuresIntro: string
  features: HomeFeature[]
  platformTitle: string
  platformBody: string
  platformFlowLabel: string
  platformNodes: { id: PlatformNodeId; label: string; line: string }[]
  platformPrimary: string
  platformSecondary: string
  allServices: string
  trustTitle: string
  trust: { id: "gdpr" | "hosting" | "encryption" | "preparation"; title: string; line: string }[]
  stepsTitle: string
  steps: { title: string; line: string }[]
  ctaTitle: string
  ctaLine: string
  ctaPrimary: string
  ctaSecondary: string
  appTitle: string
  appIntro: string
  appCta: string
  appImageAlt: string
}

export const premiumHomeCopy: Record<Locale, PremiumHomeCopy> = {
  bg: {
    featuresBrand: "HORIZON by VZG",
    featuresTitle: "Пет интелигентни функции. Един по-лесен живот в Германия.",
    featuresLead: "Документи, договори, писма от институции, данъчна информация и важни срокове — вече на едно място.",
    featuresIntro: "HORIZON ти помага да сканираш, разбираш, организираш и управляваш важната информация от ежедневието си в Германия.",
    features: [
      {
        id: "scanner",
        label: "HORIZON Scanner",
        headline: "Всички важни документи. Директно от телефона ти.",
        body: "Сканирай писма, договори и други документи с камерата на телефона си. Автоматичното разпознаване на страниците, корекцията на изображението и многостраничното сканиране превръщат хартиените документи в подредени дигитални файлове.",
        cta: "Сканирай документ",
      },
      {
        id: "intelligence",
        label: "HORIZON Document Intelligence",
        headline: "От сложния документ до ясната информация.",
        body: "Качи документ и остави HORIZON да извлече и структурира наличната информация. Разпознавай важни данни, преглеждай съдържанието и откривай липсващи или непотвърдени полета, преди да продължиш.",
        cta: "Качи документ",
      },
      {
        id: "tower",
        label: "HORIZON Control Tower",
        headline: "Целият ти дигитален живот в Германия. Под един покрив.",
        body: "Твоят централен команден център за документи, административни задачи, договори, срокове и AI асистирани процеси. Следи всичко важно от едно място: кои задачи изискват внимание, какво вече е обработено и каква е следващата стъпка. HORIZON обединява информацията от различните модули и ти помага да запазиш контрол върху личните и бизнес ангажиментите си.",
        points: [
          "Всички твои случаи и документи на едно място.",
          "Важни срокове и персонализирани известия.",
          "Проследяване на AI анализи и задачи.",
          "Преглед и потвърждение на предложени действия.",
          "История на извършените операции и напредъка.",
        ],
        closing: "HORIZON организира процесите. Ти вземаш решенията и запазваш контрола.",
        cta: "Отвори Control Tower",
      },
      {
        id: "tax",
        label: "Steuererklärung",
        headline: "Подготви данъчната си информация стъпка по стъпка.",
        body: "Отговори на 20 структурирани въпроса за трудови доходи, пътуване до работа, Homeoffice, осигуровки и признати разходи. HORIZON организира въведените данни, показва пропуските и ти помага да подготвиш информацията за данъчната декларация.",
        cta: "Към въпросите",
      },
      {
        id: "radar",
        label: "HORIZON Radar",
        headline: "Не пропускай важните срокове и договорни възможности.",
        body: "HORIZON Radar следи въведените договори, открива наближаващи срокове за прекратяване, изтичащи договори, липсващи суми и непотвърдени данни. Получаваш ясна представа какво изисква внимание и какво трябва да провериш.",
        cta: "Провери договорите",
      },
    ],
    platformTitle: "Всичко е свързано. Ти запазваш контрола.",
    platformBody: "AI Case Assistant и HORIZON Control Tower обединяват работата по твоите случаи, документи, имейл комуникация, срокове и следващи действия. Така не просто съхраняваш информация — получаваш по-ясен начин да управляваш важните задачи от живота си в Германия.",
    platformFlowLabel: "Как работят заедно",
    platformNodes: [
      { id: "documents", label: "Документи", line: "Снимка, PDF или скан" },
      { id: "analysis", label: "AI анализ", line: "Смисъл, срок, липсващи данни" },
      { id: "cases", label: "Случаи", line: "Всичко по една тема заедно" },
      { id: "deadlines", label: "Срокове", line: "Напомняне преди крайната дата" },
      { id: "approval", label: "Действия с твое одобрение", line: "Нищо не тръгва без теб" },
      { id: "email", label: "Имейл комуникация", line: "Изпращане от твоя Gmail" },
    ],
    platformPrimary: "Отвори Control Tower",
    platformSecondary: "Започни случай",
    allServices: "Всички услуги",
    trustTitle: "Доверие",
    trust: [
      { id: "gdpr", title: "Защита на данните по GDPR", line: "Подробностите са в политиката за поверителност." },
      { id: "hosting", title: "Сървъри във Франкфурт", line: "Приложението и базата данни работят във Frankfurt." },
      { id: "encryption", title: "Криптирана връзка", line: "Данните се пренасят през HTTPS и се пазят криптирани." },
      { id: "preparation", title: "Подготовка, не правен съвет", line: "Нищо не се изпраща без твоето одобрение." },
    ],
    stepsTitle: "Три стъпки.",
    steps: [
      { title: "Качи", line: "Снимка или PDF на писмото." },
      { title: "Разбери", line: "Ясно обяснение на твоя език." },
      { title: "Реши", line: "Срок, следваща стъпка и чернова." },
    ],
    ctaTitle: "Започни безплатно",
    ctaLine: "Първото писмо е за минути.",
    ctaPrimary: "Регистрация",
    ctaSecondary: "Виж плановете",
    appTitle: "Случаите ти, винаги подръка",
    appIntro: "Статус, срокове и бързи действия на едно място. На компютъра и като приложение на телефона.",
    appCta: "Инсталирай приложението",
    appImageAlt: "Тъмно мобилно приложение със стъклени карти и бързи действия",
  },
  de: {
    featuresBrand: "HORIZON by VZG",
    featuresTitle: "Fünf intelligente Funktionen. Ein leichteres Leben in Deutschland.",
    featuresLead: "Dokumente, Verträge, Behördenbriefe, Steuerinformationen und wichtige Fristen — jetzt an einem Ort.",
    featuresIntro: "HORIZON hilft dir, wichtige Informationen aus deinem Alltag in Deutschland zu scannen, zu verstehen, zu ordnen und zu verwalten.",
    features: [
      {
        id: "scanner",
        label: "HORIZON Scanner",
        headline: "Alle wichtigen Dokumente. Direkt von deinem Handy.",
        body: "Scanne Briefe, Verträge und andere Dokumente mit der Handykamera. Automatische Seitenerkennung, Bildkorrektur und mehrseitiges Scannen machen aus Papier geordnete digitale Dateien.",
        cta: "Dokument scannen",
      },
      {
        id: "intelligence",
        label: "HORIZON Document Intelligence",
        headline: "Vom komplexen Dokument zur klaren Information.",
        body: "Lade ein Dokument hoch und lass HORIZON die vorhandenen Informationen auslesen und strukturieren. Erkenne wichtige Daten, prüfe den Inhalt und finde fehlende oder unbestätigte Angaben, bevor du weitermachst.",
        cta: "Dokument hochladen",
      },
      {
        id: "tower",
        label: "HORIZON Control Tower",
        headline: "Dein ganzes digitales Leben in Deutschland. Unter einem Dach.",
        body: "Deine zentrale Kommandozentrale für Dokumente, Behördenaufgaben, Verträge, Fristen und KI-gestützte Abläufe. Behalte alles Wichtige an einem Ort im Blick: welche Aufgaben Aufmerksamkeit brauchen, was schon bearbeitet ist und was der nächste Schritt ist. HORIZON führt die Informationen der einzelnen Module zusammen und hilft dir, die Kontrolle über private und geschäftliche Verpflichtungen zu behalten.",
        points: [
          "Alle deine Vorgänge und Dokumente an einem Ort.",
          "Wichtige Fristen und persönliche Benachrichtigungen.",
          "Verfolgung von KI-Analysen und Aufgaben.",
          "Vorgeschlagene Aktionen prüfen und bestätigen.",
          "Verlauf der durchgeführten Vorgänge und des Fortschritts.",
        ],
        closing: "HORIZON organisiert die Abläufe. Du entscheidest und behältst die Kontrolle.",
        cta: "Control Tower öffnen",
      },
      {
        id: "tax",
        label: "Steuererklärung",
        headline: "Bereite deine Steuerinformationen Schritt für Schritt vor.",
        body: "Beantworte 20 strukturierte Fragen zu Arbeitslohn, Arbeitsweg, Homeoffice, Versicherungen und absetzbaren Ausgaben. HORIZON ordnet deine Angaben, zeigt Lücken und hilft dir, die Informationen für die Steuererklärung vorzubereiten.",
        cta: "Zu den Fragen",
      },
      {
        id: "radar",
        label: "HORIZON Radar",
        headline: "Verpasse keine wichtigen Fristen und Vertragschancen.",
        body: "HORIZON Radar prüft deine erfassten Verträge und erkennt nahende Kündigungsfristen, auslaufende Verträge, fehlende Beträge und unbestätigte Angaben. So siehst du klar, was Aufmerksamkeit braucht und was du prüfen solltest.",
        cta: "Verträge prüfen",
      },
    ],
    platformTitle: "Alles verbunden. Du behältst die Kontrolle.",
    platformBody: "AI Case Assistant und HORIZON Control Tower bündeln die Arbeit an deinen Vorgängen, Dokumenten, E-Mails, Fristen und nächsten Schritten. So speicherst du Informationen nicht nur — du steuerst die wichtigen Aufgaben deines Lebens in Deutschland klarer.",
    platformFlowLabel: "So greift alles ineinander",
    platformNodes: [
      { id: "documents", label: "Dokumente", line: "Foto, PDF oder Scan" },
      { id: "analysis", label: "KI-Analyse", line: "Bedeutung, Frist, fehlende Angaben" },
      { id: "cases", label: "Vorgänge", line: "Alles zu einem Thema" },
      { id: "deadlines", label: "Fristen", line: "Erinnerung vor dem Stichtag" },
      { id: "approval", label: "Aktionen mit deiner Freigabe", line: "Nichts geht ohne dich raus" },
      { id: "email", label: "E-Mail-Kommunikation", line: "Versand aus deinem Gmail" },
    ],
    platformPrimary: "Control Tower öffnen",
    platformSecondary: "Vorgang starten",
    allServices: "Alle Leistungen",
    trustTitle: "Vertrauen",
    trust: [
      { id: "gdpr", title: "Datenschutz nach DSGVO", line: "Die Einzelheiten stehen in der Datenschutzerklärung." },
      { id: "hosting", title: "Server in Frankfurt", line: "Anwendung und Datenbank laufen in Frankfurt." },
      { id: "encryption", title: "Verschlüsselte Verbindung", line: "Daten gehen per HTTPS und liegen verschlüsselt gespeichert." },
      { id: "preparation", title: "Vorbereitung, keine Rechtsberatung", line: "Ohne deine Freigabe wird nichts versendet." },
    ],
    stepsTitle: "Drei Schritte.",
    steps: [
      { title: "Hochladen", line: "Foto oder PDF vom Brief." },
      { title: "Verstehen", line: "Klare Erklärung in deiner Sprache." },
      { title: "Entscheiden", line: "Frist, nächster Schritt und Entwurf." },
    ],
    ctaTitle: "Kostenlos starten",
    ctaLine: "Dein erster Brief in Minuten.",
    ctaPrimary: "Registrieren",
    ctaSecondary: "Pläne ansehen",
    appTitle: "Deine Vorgänge, immer zur Hand",
    appIntro: "Status, Fristen und Schnellaktionen an einem Ort. Am Computer und als App auf dem Handy.",
    appCta: "App installieren",
    appImageAlt: "Dunkle Handy-App mit Glaskarten und Schnellaktionen",
  },
}
