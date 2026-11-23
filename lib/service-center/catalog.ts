import type { Locale } from "@/lib/i18n/dictionaries"
import { horizonNotice } from "@/lib/legal/notices"
import {
  companyRequests,
  contractRequests,
  institutionRequests,
  partnerRequests,
  requestSentence,
  taxRequests,
  type RequestLink,
} from "./horizon-services"

/**
 * The HORIZON Service Center catalogue.
 *
 * One list backs the public catalogue page: what HORIZON can actually do today,
 * what needs a login, what depends on a partner offer, and what is still only
 * planned. The distinction is the point of the page. A capability that does not
 * exist must not be reachable, so a roadmap entry carries no `href` at all — the
 * type makes an unreleased service impossible to link by construction, rather
 * than relying on a reviewer to notice a bad URL.
 *
 * The page's own copy lives here too, not in the component. The repository's
 * `i18n:hardcoded` check scans `app/` and `components/` for user-facing literals
 * and only `lib/` is exempt, so a bilingual page keeps its strings beside the
 * data it describes.
 */

export type ServiceAudience = "personal" | "business"

export type ServiceCategory =
  | "guide"
  | "documents"
  | "authorities"
  | "tax"
  | "contracts"
  | "learning"
  | "insurance"
  | "roadmap"

export type ServiceStatus = "available" | "login" | "request" | "partner" | "roadmap"

export type ServiceEntry = {
  id: string
  /** Every audience the capability genuinely serves today. */
  audience: readonly ServiceAudience[]
  category: ServiceCategory
  status: ServiceStatus
  /**
   * The unlocalized route, or absent when there is nothing to open.
   *
   * Only `available` and `login` entries carry one. A roadmap entry, and a
   * partner-dependent hub without a configured offer, have no page to send a
   * reader to; inventing one would be a fake destination.
   */
  href?: string
  name: Record<Locale, string>
  summary: Record<Locale, string>
  /** The concrete things the capability does, shown in the details dialog. */
  includes: Record<Locale, readonly string[]>
  /** Extra words a person would type, per locale, for search. */
  terms: Record<Locale, string>
  /**
   * Named destinations that used to be their own cards. The shared request
   * sentence lives once on the page, not on each name.
   */
  links?: readonly RequestLink[]
}

export const SERVICE_CENTER_PATH = "/service-center"

export const serviceAudiences: readonly ServiceAudience[] = ["personal", "business"]

export const serviceCategories: readonly ServiceCategory[] = [
  "guide",
  "documents",
  "authorities",
  "tax",
  "contracts",
  "learning",
  "insurance",
  "roadmap",
]

export const serviceStatuses: readonly ServiceStatus[] = ["available", "login", "request", "partner", "roadmap"]

export const CANONICAL_SERVICE_IDS = [
  "letter",
  "institution",
  "tax",
  "contract",
  "company",
  "learn",
] as const

export const serviceCenterEntries: readonly ServiceEntry[] = [
  {
    id: "letter",
    audience: ["personal"],
    category: "guide",
    status: "available",
    href: "/guide",
    name: { bg: "Писмо или документ", de: "Brief oder Dokument" },
    summary: {
      bg: "Качи писмото и виж какво иска и докога.",
      de: "Lade den Brief hoch und sieh Frist und Forderung.",
    },
    includes: {
      bg: ["Guide, документи и готови писма"],
      de: ["Guide, Dokumente und fertige Briefe"],
    },
    terms: {
      bg: "guide писмо документ ocr inkasso шаблон асистент vorlage обяснение срок",
      de: "guide brief dokument ocr inkasso vorlage assistent erklärung frist",
    },
  },
  {
    id: "institution",
    audience: ["personal"],
    category: "authorities",
    status: "login",
    href: "/dashboard",
    name: { bg: "Институция", de: "Behörde" },
    summary: {
      bg: "Подготви отговор до служба. Подаването остава твое.",
      de: "Bereite die Antwort an die Stelle vor. Du sendest sie.",
    },
    includes: {
      bg: institutionRequests.map((item) => item.name.bg),
      de: institutionRequests.map((item) => item.name.de),
    },
    terms: {
      bg: "jobcenter agentur wohnsitz anmeldung abmeldung ummeldung führerschein книжка aufenthalt заверка превод bürgeramt",
      de: "jobcenter agentur wohnsitz anmeldung abmeldung ummeldung führerschein aufenthalt beglaubigung übersetzung bürgeramt",
    },
    links: institutionRequests,
  },
  {
    id: "tax",
    audience: ["personal"],
    category: "tax",
    status: "login",
    href: "/steuer",
    name: { bg: "Данъци и помощи", de: "Steuern und Leistungen" },
    summary: {
      bg: "Събери документите за данък, Kindergeld и помощи.",
      de: "Sammle Unterlagen für Steuer, Kindergeld und Leistungen.",
    },
    includes: {
      bg: ["Данъчни документи", "Kindergeld", "Проверка на правото", ...taxRequests.map((item) => item.name.bg)],
      de: ["Steuerunterlagen", "Kindergeld", "Anspruch prüfen", ...taxRequests.map((item) => item.name.de)],
    },
    terms: {
      bg: "данък steuererklärung elster finanzamt kindergeld anspruch wohngeld bürgergeld помощи",
      de: "steuer steuererklärung elster finanzamt kindergeld anspruch wohngeld bürgergeld leistungen",
    },
    links: [
      { id: "kindergeld", href: "/kindergeld", name: { bg: "Kindergeld", de: "Kindergeld" } },
      { id: "anspruch", href: "/anspruch", name: { bg: "Проверка на правото", de: "Anspruch prüfen" } },
      ...taxRequests,
    ],
  },
  {
    id: "contract",
    audience: ["personal", "business"],
    category: "contracts",
    status: "login",
    href: "/vertraege",
    name: { bg: "Договор", de: "Vertrag" },
    summary: {
      bg: "Следи срока и подготви прекратяване или сравнение.",
      de: "Behalte die Frist und bereite Kündigung oder Vergleich vor.",
    },
    includes: {
      bg: ["Партньорските оферти са означени.", ...contractRequests.map((item) => item.name.bg)],
      de: ["Partnerangebote sind gekennzeichnet.", ...contractRequests.map((item) => item.name.de)],
    },
    terms: {
      bg: "договор прекратяване kündigung срок krankenkasse kfz застраховка ток газ strom schufa кредит",
      de: "vertrag kündigung frist krankenkasse kfz versicherung strom gas schufa kredit",
    },
    links: [
      { id: "insurance", href: "/versicherungen", name: { bg: "Застраховки", de: "Versicherungen" } },
      ...contractRequests,
      ...partnerRequests,
    ],
  },
  {
    id: "company",
    audience: ["business"],
    category: "documents",
    status: "login",
    href: "/business",
    name: { bg: "Фирма", de: "Betrieb" },
    summary: {
      bg: "Фирмен профил и заявка за Gewerbe. E-Rechnung предстои.",
      de: "Unternehmensprofil und Gewerbeanfrage. E-Rechnung folgt.",
    },
    includes: {
      bg: ["E-Rechnung още не е активно.", ...companyRequests.map((item) => item.name.bg)],
      de: ["E-Rechnung ist noch nicht aktiv.", ...companyRequests.map((item) => item.name.de)],
    },
    terms: {
      bg: "фирма gewerbe бизнес профил фактура e-rechnung администрация",
      de: "betrieb gewerbe unternehmen profil rechnung e-rechnung verwaltung",
    },
    links: companyRequests,
  },
  {
    id: "learn",
    audience: ["personal", "business"],
    category: "learning",
    status: "available",
    href: "/learning-center",
    name: { bg: "Научи", de: "Lernen" },
    summary: {
      bg: "Указател към петте входа, наръчника и писмата.",
      de: "Wegweiser zu den fünf Eingängen, dem Ratgeber und den Briefen.",
    },
    includes: {
      bg: ["Пет входа", "Наръчник", "Готови писма"],
      de: ["Fünf Eingänge", "Ratgeber", "Fertige Briefe"],
    },
    terms: {
      bg: "учебен център обучение наръчник писма форум",
      de: "lernzentrum lernen ratgeber briefe forum",
    },
  },
]


export type ServiceCenterCopy = {
  back: string
  eyebrow: string
  title: string
  intro: string
  searchLabel: string
  searchPlaceholder: string
  audienceLabel: string
  audience: Record<ServiceAudience | "all", string>
  categoryLabel: string
  category: Record<ServiceCategory | "all", string>
  status: Record<ServiceStatus, string>
  statusHint: Record<ServiceStatus, string>
  includesLabel: string
  detailsLabel: string
  openLabel: string
  closeLabel: string
  emptyTitle: string
  emptyBody: string
  resetLabel: string
  resultsLabel: (count: number) => string
  processTitle: string
  processIntro: string
  process: readonly string[]
  limitsTitle: string
  limits: readonly string[]
  /** One sentence for every free request. Names differ; this text does not. */
  requestNote: string
  noticeTitle: string
  notice: string
}

export const serviceCenterCopy: Record<Locale, ServiceCenterCopy> = {
  bg: {
    back: "Към началото",
    eyebrow: "HORIZON Service Center",
    title: "Шест входа",
    intro: "Избери какво ти се е случило. Подробностите са в самата услуга, не тук.",
    searchLabel: "Търси услуга",
    searchPlaceholder: "Например: договор, данъци, писмо",
    audienceLabel: "За кого",
    audience: { all: "Всички", personal: "Лично", business: "За фирма" },
    categoryLabel: "Категория",
    category: {
      all: "Всички",
      guide: "Guide",
      documents: "Документи",
      authorities: "Институции",
      tax: "Данъци",
      contracts: "Договори",
      learning: "Обучение",
      insurance: "Застраховки",
      roadmap: "Предстои",
    },
    status: {
      available: "Достъпно",
      login: "Изисква вход",
      request: "Заявка с човешка проверка",
      partner: "Зависи от партньор",
      roadmap: "В разработка",
    },
    statusHint: {
      available: "Отваря се веднага, без вход.",
      login: "Нужен е профил, за да работиш с данните си.",
      request: "Изпращаш кратка заявка; екипът поема случая ръчно и иска липсващите документи.",
      partner: "Офертите зависят от одобрени партньорски предложения.",
      roadmap: "Планирано. Още не е активно и не може да се отвори.",
    },
    includesLabel: "Какво включва",
    detailsLabel: "Детайли",
    openLabel: "Отвори",
    closeLabel: "Затвори",
    emptyTitle: "Няма съвпадение",
    emptyBody: "Промени търсенето или махни филтъра, за да видиш повече услуги.",
    resetLabel: "Изчисти филтрите",
    resultsLabel: (count: number) => (count === 1 ? "1 услуга" : `${count} услуги`),
    processTitle: "Как минава всеки случай",
    processIntro: "Един и същ ред за всяка услуга, за да остане решението твое.",
    process: [
      "Четем документа.",
      "Сравняваме го с твоята ситуация.",
      "Ти преглеждаш и одобряваш.",
      "Нищо не се изпраща без теб.",
    ],
    limitsTitle: "Какво HORIZON не прави",
    limits: [
      "Не подава автоматично до институции.",
      "Не изпраща писма автоматично.",
      "Не подава през ELSTER.",
      "Не обещава спестяване или одобрение.",
      "Не дава правен, данъчен или застрахователен съвет.",
      "AI асистентът не е активен.",
    ],
    requestNote: requestSentence.bg,
    noticeTitle: "Важно",
    notice: horizonNotice.bg,
  },
  de: {
    back: "Zur Startseite",
    eyebrow: "HORIZON Service Center",
    title: "Sechs Eingänge",
    intro: "Wähle, was passiert ist. Die Einzelheiten stehen im Dienst selbst, nicht hier.",
    searchLabel: "Leistung suchen",
    searchPlaceholder: "Zum Beispiel: Vertrag, Steuern, Brief",
    audienceLabel: "Für wen",
    audience: { all: "Alle", personal: "Privat", business: "Für Betriebe" },
    categoryLabel: "Kategorie",
    category: {
      all: "Alle",
      guide: "Guide",
      documents: "Dokumente",
      authorities: "Behörden",
      tax: "Steuern",
      contracts: "Verträge",
      learning: "Lernen",
      insurance: "Versicherungen",
      roadmap: "Geplant",
    },
    status: {
      available: "Verfügbar",
      login: "Anmeldung nötig",
      request: "Anfrage mit menschlicher Prüfung",
      partner: "Partnerabhängig",
      roadmap: "In Entwicklung",
    },
    statusHint: {
      available: "Öffnet sich sofort, ohne Anmeldung.",
      login: "Ein Konto ist nötig, um mit deinen Daten zu arbeiten.",
      request: "Du sendest eine kurze Anfrage; das Team übernimmt den Vorgang manuell und fordert fehlende Unterlagen an.",
      partner: "Angebote hängen von freigegebenen Partnerangeboten ab.",
      roadmap: "Geplant. Noch nicht aktiv und nicht zu öffnen.",
    },
    includesLabel: "Was enthalten ist",
    detailsLabel: "Details",
    openLabel: "Öffnen",
    closeLabel: "Schließen",
    emptyTitle: "Kein Treffer",
    emptyBody: "Ändere die Suche oder entferne den Filter, um mehr Leistungen zu sehen.",
    resetLabel: "Filter zurücksetzen",
    resultsLabel: (count: number) => (count === 1 ? "1 Leistung" : `${count} Leistungen`),
    processTitle: "So läuft jeder Vorgang",
    processIntro: "Derselbe Ablauf für jede Leistung, damit die Entscheidung bei dir bleibt.",
    process: [
      "Wir lesen das Dokument.",
      "Wir gleichen es mit deiner Situation ab.",
      "Du prüfst und bestätigst.",
      "Ohne dich wird nichts versendet.",
    ],
    limitsTitle: "Was HORIZON nicht tut",
    limits: [
      "Keine automatische Übermittlung an Behörden.",
      "Kein automatischer Briefversand.",
      "Keine Übermittlung über ELSTER.",
      "Kein Versprechen von Ersparnis oder Genehmigung.",
      "Keine Rechts-, Steuer- oder Versicherungsberatung.",
      "Der KI-Assistent ist nicht aktiv.",
    ],
    requestNote: requestSentence.de,
    noticeTitle: "Wichtig",
    notice: horizonNotice.de,
  },
}

/** Whether an entry should be offered to the selected audience. */
export function servesAudience(entry: ServiceEntry, audience: ServiceAudience | "all"): boolean {
  return audience === "all" || entry.audience.includes(audience)
}

/**
 * Substring filter over the entry's name, summary and search terms in one locale.
 *
 * The name and summary are what the requirement asks to match; the terms carry the
 * synonyms a person actually types ("Kündigung" for the contract tools), so the
 * search finds a service by the word in the user's head rather than the one the
 * catalogue happens to use.
 */
export function filterServiceCenter(options: {
  locale: Locale
  query?: string
  audience?: ServiceAudience | "all"
  category?: ServiceCategory | "all"
}): ServiceEntry[] {
  const { locale, query = "", audience = "all", category = "all" } = options
  const term = query.trim().toLocaleLowerCase(locale)
  return serviceCenterEntries.filter((entry) => {
    if (!servesAudience(entry, audience)) return false
    if (category !== "all" && entry.category !== category) return false
    if (!term) return true
    const haystack = `${entry.name[locale]} ${entry.summary[locale]} ${entry.terms[locale]}`.toLocaleLowerCase(locale)
    return haystack.includes(term)
  })
}
