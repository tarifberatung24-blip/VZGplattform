import { isLocale, type Locale } from "@/lib/i18n/dictionaries"

const RETURNABLE_SUFFIXES = ["/onboarding/email", "/konto/integrationen/email", "/konto/vollmacht"] as const

export function safeGoogleReturnPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null
  if (value.includes("?") || value.includes("#") || /%2f|%5c/i.test(value)) return null
  const match = value.match(/^\/(bg|de)(\/.*)$/)
  if (!match) return null
  const suffix = match[2]
  return RETURNABLE_SUFFIXES.includes(suffix as (typeof RETURNABLE_SUFFIXES)[number]) ? value : null
}

export function defaultGoogleReturnPath(locale: Locale): string {
  return `/${locale}/konto/integrationen/email`
}

export function localeFromGoogleReturnPath(path: string): Locale | null {
  const locale = path.split("/")[1]
  return isLocale(locale) ? locale : null
}
