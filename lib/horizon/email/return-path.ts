import { isLocale, type Locale } from "@/lib/i18n/dictionaries"
import { isOnboardingServiceId } from "@/lib/navigation/service-catalog"

const RETURNABLE_SUFFIXES = ["/onboarding/email", "/konto/integrationen/email", "/konto/vollmacht"] as const
const DASHBOARD_SUFFIX = "/dashboard"
const CASE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function safeGoogleReturnPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null
  if (value.includes("#") || /%2f|%5c/i.test(value)) return null
  const queryIndex = value.indexOf("?")
  const path = queryIndex === -1 ? value : value.slice(0, queryIndex)
  const query = queryIndex === -1 ? null : value.slice(queryIndex + 1)
  const match = path.match(/^\/(bg|de)(\/.*)$/)
  if (!match) return null
  const suffix = match[2]
  if (RETURNABLE_SUFFIXES.includes(suffix as (typeof RETURNABLE_SUFFIXES)[number])) {
    return query === null ? value : null
  }
  if (suffix !== DASHBOARD_SUFFIX) return null
  if (query === null) return value
  if (!query || query.includes("?") || query.includes("\\") || query.split("&").some((part) => !part)) return null
  const params = new URLSearchParams(query)
  const seen = new Set<string>()
  for (const [key, paramValue] of params) {
    if (seen.has(key)) return null
    seen.add(key)
    if (key === "start" && isOnboardingServiceId(paramValue)) continue
    if (key === "case" && CASE_ID_PATTERN.test(paramValue)) continue
    return null
  }
  return value
}

export function defaultGoogleReturnPath(locale: Locale): string {
  return `/${locale}/konto/integrationen/email`
}

export function localeFromGoogleReturnPath(path: string): Locale | null {
  const locale = path.split("/")[1]
  return isLocale(locale) ? locale : null
}
