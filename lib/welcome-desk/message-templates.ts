export const TEMPLATE_VARIABLES = ["name", "site", "date", "time", "contact_person"] as const
export type TemplateVariable = (typeof TEMPLATE_VARIABLES)[number]
export type TemplateLanguage = "bg" | "ro" | "de"

export const BUILTIN_TEMPLATES = [
  {
    key: "welcome_first_day",
    title: {
      bg: "Информация за първия ден",
      ro: "Informații pentru prima zi",
      de: "Informationen zum ersten Arbeitstag",
    },
    body: {
      bg: "Здравейте, {name}! Очакваме ви на {date} в {time} на обект {site}. При въпроси се свържете с {contact_person}.",
      ro: "Bună ziua, {name}! Vă așteptăm pe {date}, la ora {time}, la locația {site}. Pentru întrebări, contactați {contact_person}.",
      de: "Guten Tag, {name}! Wir erwarten Sie am {date} um {time} am Standort {site}. Bei Fragen wenden Sie sich bitte an {contact_person}.",
    },
  },
  {
    key: "bring_documents",
    title: {
      bg: "Документи за срещата",
      ro: "Documente pentru întâlnire",
      de: "Unterlagen zum Termin",
    },
    body: {
      bg: "Здравейте, {name}! Моля, донесете документите, които вече са посочени във вашия списък, на срещата на {date} в {time} на {site}. Въпроси: {contact_person}.",
      ro: "Bună ziua, {name}! Vă rugăm să aduceți la întâlnirea din {date}, la ora {time}, la {site}, documentele deja menționate în lista dumneavoastră. Întrebări: {contact_person}.",
      de: "Guten Tag, {name}! Bitte bringen Sie die in Ihrer Checkliste bereits genannten Unterlagen zum Termin am {date} um {time} nach {site} mit. Bei Fragen: {contact_person}.",
    },
  },
  {
    key: "address_registration_reminder",
    title: {
      bg: "Напомняне за адрес",
      ro: "Memento pentru adresă",
      de: "Erinnerung zum Standort",
    },
    body: {
      bg: "Здравейте, {name}! Напомняме за срещата на {date} в {time} на обект {site}. Ако имате въпроси, свържете се с {contact_person}.",
      ro: "Bună ziua, {name}! Vă reamintim de întâlnirea din {date}, la ora {time}, la locația {site}. Dacă aveți întrebări, contactați {contact_person}.",
      de: "Guten Tag, {name}! Wir erinnern Sie an den Termin am {date} um {time} am Standort {site}. Bei Fragen wenden Sie sich bitte an {contact_person}.",
    },
  },
] as const

export type BuiltinTemplateKey = (typeof BUILTIN_TEMPLATES)[number]["key"]
export type TemplateSendPayload = {
  templateKey: BuiltinTemplateKey
  variables: Partial<Record<TemplateVariable, string>>
}

const VARIABLE_SET = new Set<string>(TEMPLATE_VARIABLES)
const INVALID_PLACEHOLDER = "invalid_placeholder"

export function templateVariables(body: string): string[] {
  return [...new Set([...body.matchAll(/\{([^{}]+)\}/g)].map((match) => match[1]!.trim()))]
}

export function renderTemplate(
  body: string,
  values: Record<string, unknown>,
): { ok: true; text: string } | { ok: false; missing: string[] } {
  const placeholders = templateVariables(body)
  const missing = placeholders.filter((name) => !VARIABLE_SET.has(name))
  const rendered = body.replace(/\{([^{}]+)\}/g, (_placeholder, rawName: string) => {
    const name = rawName.trim()
    if (!VARIABLE_SET.has(name)) return ""
    const rawValue = values[name]
    if (typeof rawValue !== "string") {
      missing.push(name)
      return ""
    }
    const value = rawValue.trim().replace(/[{}]/g, "").slice(0, 100)
    if (!value) missing.push(name)
    return value
  })
  if (/[{}]/.test(rendered)) missing.push(INVALID_PLACEHOLDER)
  const uniqueMissing = [...new Set(missing)]
  return uniqueMissing.length ? { ok: false, missing: uniqueMissing } : { ok: true, text: rendered }
}
