import type { AdminLocale } from "./locale"

/**
 * "9 Dec 2026, 21:54:03 MEZ" in Berlin time.
 *
 * `dateStyle`/`timeStyle` must NOT be combined with `timeZoneName` (or any other
 * component option): `Intl.DateTimeFormat` throws a TypeError, which crashed the whole
 * admin overview in production. Explicit components are used instead, and an
 * unparseable value renders as "—" rather than throwing.
 */
export function formatAdminTimestamp(iso: string, locale: AdminLocale): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return "—"
  try {
    return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "bg-BG", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      timeZone: "Europe/Berlin",
      timeZoneName: "short",
    }).format(date)
  } catch {
    return date.toISOString()
  }
}
