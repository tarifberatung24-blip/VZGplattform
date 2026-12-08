import type { WorkerLanguage } from "./checklist"

/** Copy for the first-run "create your company" step. BG, DE and RO are written independently. */
export type OrganizationCopy = {
  title: string
  intro: string
  nameLabel: string
  namePlaceholder: string
  submit: string
  pending: string
  ownerNote: string
  errors: {
    invalid: string
    rateLimited: string
    unavailable: string
    failed: string
  }
}

export const organizationCopy: Record<WorkerLanguage, OrganizationCopy> = {
  bg: {
    title: "Създайте вашата фирма",
    intro: "За да започнете, регистрирайте фирмата си. Вие ставате собственик и можете да добавяте обекти, екип и работници.",
    nameLabel: "Име на фирмата",
    namePlaceholder: "напр. Строй ЕООД",
    submit: "Създай фирмата",
    pending: "Създаване…",
    ownerNote: "Ще бъдете записани като собственик на фирмата.",
    errors: {
      invalid: "Въведете име на фирмата (2 до 200 знака).",
      rateLimited: "Твърде много опити. Опитайте отново след малко.",
      unavailable: "Услугата временно не е налична. Опитайте отново по-късно.",
      failed: "Фирмата не беше създадена. Опитайте отново.",
    },
  },
  de: {
    title: "Firma anlegen",
    intro: "Legen Sie zum Start Ihre Firma an. Sie werden Inhaber und können Standorte, Team und Beschäftigte hinzufügen.",
    nameLabel: "Firmenname",
    namePlaceholder: "z. B. Muster Bau GmbH",
    submit: "Firma anlegen",
    pending: "Wird angelegt…",
    ownerNote: "Sie werden als Inhaber der Firma eingetragen.",
    errors: {
      invalid: "Bitte einen Firmennamen eingeben (2 bis 200 Zeichen).",
      rateLimited: "Zu viele Versuche. Bitte gleich noch einmal versuchen.",
      unavailable: "Der Dienst ist vorübergehend nicht verfügbar. Bitte später erneut versuchen.",
      failed: "Die Firma konnte nicht angelegt werden. Bitte erneut versuchen.",
    },
  },
  ro: {
    title: "Creați firma dumneavoastră",
    intro: "Pentru a începe, înregistrați firma. Deveniți proprietar și puteți adăuga locații, echipă și angajați.",
    nameLabel: "Numele firmei",
    namePlaceholder: "ex. Constructii SRL",
    submit: "Creează firma",
    pending: "Se creează…",
    ownerNote: "Veți fi înscris ca proprietar al firmei.",
    errors: {
      invalid: "Introduceți numele firmei (2 până la 200 de caractere).",
      rateLimited: "Prea multe încercări. Încercați din nou peste puțin timp.",
      unavailable: "Serviciul nu este disponibil momentan. Încercați mai târziu.",
      failed: "Firma nu a putut fi creată. Încercați din nou.",
    },
  },
}

export const ORGANIZATION_NAME_MIN = 2
export const ORGANIZATION_NAME_MAX = 200

/** Trimmed, whitespace-collapsed company name, or null when it is not acceptable. */
export function normalizeOrganizationName(value: unknown): string | null {
  if (typeof value !== "string") return null
  const name = value.replace(/\s+/g, " ").trim()
  if (name.length < ORGANIZATION_NAME_MIN || name.length > ORGANIZATION_NAME_MAX || /[\u0000-\u001f\u007f]/.test(name)) return null
  return name
}
