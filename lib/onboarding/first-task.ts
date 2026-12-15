import type { Locale } from "@/lib/i18n/dictionaries"
import type { ServiceCatalogEntry } from "@/lib/navigation/service-catalog"

export type FirstTaskUploadKind = "contract" | "document" | "bill" | null

export type FirstTaskDefinition = {
  initialMessage: Record<Locale, string>
  neededData: Record<Locale, string[]>
  uploadKind?: FirstTaskUploadKind
}

export type FirstTask = {
  serviceId: string
  initialMessage: string
  neededData: string[]
  uploadKind: FirstTaskUploadKind
}

/**
 * The first thing the chat asks when onboarding selects a function. Kept as data
 * beside the catalog ids so the onboarding step and the chat cannot disagree about
 * which service starts which task.
 */
const definitions: Record<string, FirstTaskDefinition> = {
  contracts: {
    initialMessage: {
      bg: "Снимай или качи договора.",
      de: "Fotografiere oder lade den Vertrag hoch.",
    },
    neededData: {
      bg: ["Доставчик", "Номер на договора", "Срокове", "Титуляр"],
      de: ["Anbieter", "Vertragsnummer", "Fristen", "Vertragsinhaber"],
    },
    uploadKind: "contract",
  },
  kuendigung: {
    initialMessage: {
      bg: "Снимай или качи договора.",
      de: "Fotografiere oder lade den Vertrag hoch.",
    },
    neededData: {
      bg: ["Доставчик", "Номер на договора", "Срокове", "Титуляр"],
      de: ["Anbieter", "Vertragsnummer", "Fristen", "Vertragsinhaber"],
    },
    uploadKind: "contract",
  },
  guide: {
    initialMessage: {
      bg: "Опиши накратко какво се е случило.",
      de: "Beschreibe kurz, was passiert ist.",
    },
    neededData: {
      bg: ["Ситуация", "Дата или срок", "Налични документи"],
      de: ["Situation", "Datum oder Frist", "Vorhandene Unterlagen"],
    },
    uploadKind: "document",
  },
  inkasso: {
    initialMessage: {
      bg: "Снимай или качи писмото за Inkasso.",
      de: "Fotografiere oder lade das Inkasso-Schreiben hoch.",
    },
    neededData: {
      bg: ["Доставчик на вземането", "Номер на случая", "Сума", "Срок"],
      de: ["Forderungssteller", "Aktenzeichen", "Betrag", "Frist"],
    },
    uploadKind: "document",
  },
  schufa: {
    initialMessage: {
      bg: "Кажи какво искаш да проверим в SCHUFA.",
      de: "Sag uns, was wir bei der SCHUFA prüfen sollen.",
    },
    neededData: {
      bg: ["Причина за проверката", "Твоето име"],
      de: ["Grund der Prüfung", "Dein Name"],
    },
  },
  "email-generator": {
    initialMessage: {
      bg: "Кажи за какво трябва да е писмото.",
      de: "Sag uns, worum es in dem Brief gehen soll.",
    },
    neededData: {
      bg: ["Получател", "Повод", "Срок"],
      de: ["Empfänger", "Anlass", "Frist"],
    },
  },
  email: {
    initialMessage: {
      bg: "Свържи имейла си, за да изпращаш документи от своя адрес.",
      de: "Verbinde deine E-Mail, um Dokumente von deiner Adresse zu senden.",
    },
    neededData: {
      bg: ["Имейл адрес"],
      de: ["E-Mail-Adresse"],
    },
  },
  vollmacht: {
    initialMessage: {
      bg: "Кажи за коя институция или доставчик ти трябва пълномощно.",
      de: "Sag uns, für welche Behörde oder welchen Anbieter du eine Vollmacht brauchst.",
    },
    neededData: {
      bg: ["Институция или доставчик", "Цел на пълномощното"],
      de: ["Behörde oder Anbieter", "Zweck der Vollmacht"],
    },
  },
  documents: {
    initialMessage: {
      bg: "Снимай или качи документа, който искаш да разберем.",
      de: "Fotografiere oder lade das Dokument hoch, das wir verstehen sollen.",
    },
    neededData: {
      bg: ["Документ"],
      de: ["Dokument"],
    },
    uploadKind: "document",
  },
  "kosten-senken": {
    initialMessage: {
      bg: "Снимай или качи последната си сметка за ток или газ.",
      de: "Fotografiere oder lade deine letzte Strom- oder Gasrechnung hoch.",
    },
    neededData: {
      bg: ["Доставчик", "Годишна консумация", "Сума"],
      de: ["Anbieter", "Jahresverbrauch", "Betrag"],
    },
    uploadKind: "bill",
  },
  steuer: {
    initialMessage: {
      bg: "Кажи за коя година подготвяме данъците и качи документите си.",
      de: "Sag uns, für welches Jahr wir die Steuer vorbereiten, und lade deine Unterlagen hoch.",
    },
    neededData: {
      bg: ["Година", "Доходи", "Разходи"],
      de: ["Jahr", "Einnahmen", "Ausgaben"],
    },
    uploadKind: "document",
  },
  assistant: {
    initialMessage: {
      bg: "Задай въпрос по своите потвърдени данни.",
      de: "Stelle eine Frage zu deinen bestätigten Daten.",
    },
    neededData: {
      bg: ["Въпрос"],
      de: ["Frage"],
    },
  },
}

export function getFirstTask(serviceId: string | null | undefined, locale: Locale): FirstTask | null {
  if (!serviceId || !(serviceId in definitions)) return null
  const definition = definitions[serviceId]
  return {
    serviceId,
    initialMessage: definition.initialMessage[locale],
    neededData: definition.neededData[locale],
    uploadKind: definition.uploadKind ?? null,
  }
}

/** The first valid catalog service in the stored priority order, or null. */
export function firstPriorityService(priorities: readonly string[] | null | undefined, catalog: readonly ServiceCatalogEntry[]): string | null {
  if (!priorities) return null
  const allowed = new Set(catalog.filter((entry) => entry.onboarding === true).map((entry) => entry.id))
  for (const id of priorities) if (allowed.has(id)) return id
  return null
}

/** Lowercase, diacritic-free, punctuation-free tokens for name comparison. */
export function normalizeNameTokens(value: string | null | undefined): string[] {
  if (typeof value !== "string") return []
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .sort()
}

export function normalizeName(value: string | null | undefined): string {
  return normalizeNameTokens(value).join(" ")
}

/** True when two names are the same ignoring case, diacritics, punctuation and token order. */
export function namesMatch(left: string | null | undefined, right: string | null | undefined): boolean {
  const a = normalizeNameTokens(left)
  const b = normalizeNameTokens(right)
  return a.length > 0 && b.length > 0 && a.length === b.length && a.every((token, index) => token === b[index])
}

/**
 * Whether the contract holder differs from the profile's name. If either side is
 * missing there is nothing to compare, so no warning is invented.
 */
export function holderDiffersFromProfile(input: {
  holderName: string | null | undefined
  firstName: string | null | undefined
  lastName: string | null | undefined
}): boolean {
  const holder = normalizeNameTokens(input.holderName)
  const profile = normalizeNameTokens(`${input.firstName ?? ""} ${input.lastName ?? ""}`)
  if (holder.length === 0 || profile.length === 0) return false
  return !(holder.length === profile.length && holder.every((token, index) => token === profile[index]))
}

export const firstTaskUiCopy: Record<Locale, {
  taskEyebrow: string
  neededLabel: string
  camera: string
  upload: string
  analysing: string
  uploadFailed: string
  extractedTitle: string
  provider: string
  contractNumber: string
  startDate: string
  endDate: string
  noticePeriod: string
  cancellationDeadline: string
  holder: string
  missingValue: string
  holderMismatch: string
  holderWillSign: string
  makeVollmacht: string
  holderAcknowledged: string
}> = {
  bg: {
    taskEyebrow: "Твоята първа функция",
    neededLabel: "Нужни данни",
    camera: "Снимай",
    upload: "Качи файл",
    analysing: "Разчитам договора…",
    uploadFailed: "Документът не можа да се разчете. Опитай отново.",
    extractedTitle: "Намерени данни",
    provider: "Доставчик",
    contractNumber: "Номер на договора",
    startDate: "Начало",
    endDate: "Край",
    noticePeriod: "Предизвестие",
    cancellationDeadline: "Срок за прекратяване",
    holder: "Титуляр",
    missingValue: "Не е намерено",
    holderMismatch: "Договорът е на {name}. Kündigung трябва да е подписан от титуляря или с пълномощно.",
    holderWillSign: "Титулярят ще подпише",
    makeVollmacht: "Направи пълномощно",
    holderAcknowledged: "Записано: титулярят ще подпише.",
  },
  de: {
    taskEyebrow: "Deine erste Funktion",
    neededLabel: "Nötige Angaben",
    camera: "Aufnehmen",
    upload: "Datei hochladen",
    analysing: "Vertrag wird gelesen…",
    uploadFailed: "Das Dokument konnte nicht gelesen werden. Bitte erneut versuchen.",
    extractedTitle: "Gefundene Angaben",
    provider: "Anbieter",
    contractNumber: "Vertragsnummer",
    startDate: "Beginn",
    endDate: "Ende",
    noticePeriod: "Kündigungsfrist",
    cancellationDeadline: "Kündigungstermin",
    holder: "Vertragsinhaber",
    missingValue: "Nicht gefunden",
    holderMismatch: "Der Vertrag läuft auf {name}. Die Kündigung muss vom Vertragsinhaber unterschrieben werden oder mit einer Vollmacht.",
    holderWillSign: "Inhaber unterschreibt",
    makeVollmacht: "Vollmacht erstellen",
    holderAcknowledged: "Notiert: Der Vertragsinhaber unterschreibt.",
  },
}
