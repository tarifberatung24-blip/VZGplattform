/**
 * The searchable destination catalog.
 *
 * One list backs the header service finder, the dashboard quick entries and the
 * AI search's platform results, so the three surfaces cannot disagree about what
 * a service is called or where it lives. Each entry points at a real route; a
 * destination added here becomes reachable from every finder at once.
 */

import type { Locale } from "@/lib/i18n/dictionaries"

export type ServiceCatalogEntry = {
  id: string
  /** Unlocalized path. The caller prefixes the active locale. */
  href: string
  title: Record<Locale, string>
  detail: Record<Locale, string>
  /** Extra search words a person would actually type, per locale. */
  terms: Record<Locale, string>
  /** True for the user-meaningful functions offered in onboarding. */
  onboarding?: boolean
  /** One short line saying what the person gets, shown on the onboarding card. */
  benefit?: Record<Locale, string>
}

export const serviceCatalog: readonly ServiceCatalogEntry[] = [
  {
    id: "dashboard",
    href: "/dashboard",
    title: { bg: "Начало", de: "Übersicht" },
    detail: { bg: "Най-важните ти услуги", de: "Deine wichtigsten Dienste" },
    terms: { bg: "табло dashboard начало", de: "dashboard start home" },
  },
  {
    id: "guide",
    href: "/guide",
    title: { bg: "HORIZON Guide", de: "HORIZON Guide" },
    detail: { bg: "Помощ за личен случай", de: "Hilfe für einen persönlichen Vorgang" },
    terms: { bg: "помощ случай писмо отговор срок", de: "hilfe fall brief antwort frist" },
    onboarding: true,
    benefit: { bg: "Помощ за личен случай с ясни следващи стъпки", de: "Hilfe für einen persönlichen Vorgang mit klaren nächsten Schritten" }
  },
  {
    id: "inkasso",
    href: "/pruefung",
    title: { bg: "Inkasso Check", de: "Inkasso-Check" },
    detail: { bg: "Провери писмо за Inkasso или Mahnbescheid", de: "Ein Inkasso- oder Mahnschreiben prüfen" },
    terms: { bg: "инкассо inkasso писмо mahnung mahnbescheid вземане", de: "inkasso mahnung mahnbescheid forderung gläubiger" },
    onboarding: true,
    benefit: { bg: "Провери писмо за Inkasso и виж какво да направиш", de: "Ein Inkasso- oder Mahnschreiben prüfen und den nächsten Schritt sehen" }
  },
  {
    id: "schufa",
    href: "/schufa",
    title: { bg: "Шуфа помощ", de: "SCHUFA-Hilfe" },
    detail: { bg: "Безплатна справка и план за подобряване", de: "Kostenlose Auskunft und Plan zur Verbesserung" },
    terms: { bg: "шуфа schufa кредитна история платежоспособност точки", de: "schufa bonität auskunft kredit score" },
    onboarding: true,
    benefit: { bg: "Безплатна справка и план за подобряване", de: "Kostenlose Auskunft und Plan zur Verbesserung" }
  },
  {
    id: "email-generator",
    href: "/email-generator",
    title: { bg: "Подготви официално писмо", de: "Offiziellen Brief vorbereiten" },
    detail: { bg: "Немска чернова с разбираем превод", de: "Deutscher Entwurf mit verständlicher Übersetzung" },
    terms: { bg: "писмо отговор институция превод немски", de: "brief schreiben behörde antwort übersetzung" },
    onboarding: true,
    benefit: { bg: "Немска чернова с разбираем превод", de: "Deutscher Entwurf mit verständlicher Übersetzung" }
  },
  {
    id: "email",
    href: "/konto/integrationen/email",
    title: { bg: "Имейл", de: "E-Mail" },
    detail: { bg: "Свържи личния си Gmail и управлявай връзката", de: "Persönliches Gmail verbinden und verwalten" },
    terms: { bg: "имейл gmail поща свързване изпращане", de: "e-mail email gmail postfach verbinden senden" },
    onboarding: true,
    benefit: { bg: "Свържи имейла си за изпращане от твой адрес", de: "E-Mail verbinden und von deiner Adresse senden" }
  },
  {
    id: "vollmacht",
    href: "/konto/vollmacht",
    title: { bg: "Център за пълномощни", de: "Vollmacht-Center" },
    detail: { bg: "Подготви и управлявай пълномощно безплатно", de: "Vollmacht kostenlos vorbereiten und verwalten" },
    terms: { bg: "пълномощно представител институция доставчик", de: "vollmacht bevollmächtigung vertretung versorger behörde" },
    onboarding: true,
    benefit: { bg: "Подготви пълномощно безплатно", de: "Vollmacht kostenlos vorbereiten" }
  },
  {
    id: "documents",
    href: "/documents",
    title: { bg: "Документи", de: "Dokumente" },
    detail: { bg: "Управлявай писма и документи", de: "Briefe und Unterlagen verwalten" },
    terms: { bg: "писмо качи документ pdf", de: "brief hochladen dokument pdf" },
    onboarding: true,
    benefit: { bg: "Качвай и управлявай писма и документи", de: "Briefe und Unterlagen hochladen und verwalten" }
  },
  {
    id: "contracts",
    href: "/vertraege",
    title: { bg: "Договори", de: "Verträge" },
    detail: { bg: "Договори и срокове", de: "Verträge und Fristen" },
    terms: { bg: "договор прекратяване разходи krankenkasse kfz ток газ", de: "vertrag kündigung kosten krankenkasse kfz strom gas" },
    onboarding: true,
    benefit: { bg: "Прегледай договорите и сроковете им", de: "Verträge und ihre Fristen im Blick behalten" }
  },
  {
    id: "kosten-senken",
    href: "/kosten-senken",
    title: { bg: "Намаляване на разходи", de: "Kosten senken" },
    detail: { bg: "Проверка на ток, газ или отопление", de: "Strom-, Gas- oder Heizkosten prüfen lassen" },
    terms: { bg: "ток газ отопление разход спестяване проверка", de: "strom gas heizung kosten sparen prüfung" },
    onboarding: true,
    benefit: { bg: "Провери разходите за ток, газ и отопление", de: "Strom-, Gas- und Heizkosten prüfen" }
  },
  {
    id: "steuer",
    href: "/steuer",
    title: { bg: "Данъци", de: "Steuern" },
    detail: { bg: "Подготви данъчни документи", de: "Steuerunterlagen vorbereiten" },
    terms: { bg: "данък декларация finanzamt kindergeld anspruch wohngeld", de: "steuer steuererklärung finanzamt kindergeld anspruch wohngeld" },
    onboarding: true,
    benefit: { bg: "Подготви данъчните си документи", de: "Steuerunterlagen vorbereiten" }
  },
  {
    id: "assistant",
    href: "/assistant",
    title: { bg: "HORIZON асистент", de: "HORIZON Assistent" },
    detail: { bg: "Въпроси по потвърдените ти данни", de: "Fragen zu deinen bestätigten Daten" },
    terms: { bg: "асистент чатбот въпрос помощ", de: "assistent chatbot frage hilfe" },
    onboarding: true,
    benefit: { bg: "Въпроси по твоите потвърдени данни", de: "Fragen zu deinen bestätigten Daten" }
  },
  {
    id: "forum",
    href: "/forum",
    title: { bg: "HORIZON Forum", de: "HORIZON Forum" },
    detail: { bg: "Въпроси и опит от общността", de: "Fragen und Erfahrungen teilen" },
    terms: { bg: "форум мнение въпрос тема", de: "forum frage meinung thema" },
  },
  {
    id: "profile",
    href: "/profil",
    title: { bg: "Профил", de: "Profil" },
    detail: { bg: "Данни и настройки", de: "Angaben und Einstellungen" },
    terms: { bg: "акаунт настройки поверителност", de: "konto einstellungen datenschutz" },
  },
]

/** The user-meaningful functions shown on the onboarding services step. */
export const onboardingServices: readonly ServiceCatalogEntry[] = serviceCatalog.filter(
  (entry) => entry.onboarding === true && entry.benefit !== undefined,
)

const onboardingServiceIds = new Set(onboardingServices.map((entry) => entry.id))

export function isOnboardingServiceId(value: unknown): value is string {
  return typeof value === "string" && onboardingServiceIds.has(value)
}

/** Substring filter over title, detail and terms. Empty query returns the whole catalog. */
export function filterServiceCatalog(query: string, locale: Locale): ServiceCatalogEntry[] {
  const term = query.trim().toLocaleLowerCase(locale)
  if (!term) return [...serviceCatalog]
  return serviceCatalog.filter((entry) =>
    `${entry.title[locale]} ${entry.detail[locale]} ${entry.terms[locale]}`
      .toLocaleLowerCase(locale)
      .includes(term),
  )
}
