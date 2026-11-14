import type { Locale } from "@/lib/i18n/dictionaries"

/** Shared user-facing error lines that appear on more than one surface. */
export const rateLimitedMessage: Record<Locale, string> = {
  bg: "Направени са твърде много опити. Изчакай малко и опитай отново.",
  de: "Zu viele Versuche. Warte kurz und versuche es erneut.",
}
