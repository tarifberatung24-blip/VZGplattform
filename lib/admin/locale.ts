/** The two locales the admin console is written in. */
export type AdminLocale = "bg" | "de"

export function toAdminLocale(value: string): AdminLocale {
  return value === "de" ? "de" : "bg"
}
