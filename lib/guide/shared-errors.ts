import type { Locale } from "@/lib/i18n/dictionaries"

/**
 * Error lines shared by the guide panels. The same storage failure must read the
 * same way wherever it is shown, so it is written here once.
 */
export const storageUnavailable: Record<Locale, string> = {
  bg: "Хранилището не е достъпно. Опитай по-късно.",
  de: "Der Speicher ist nicht verfügbar. Bitte später erneut versuchen.",
}

export const privateStorageUnavailable: Record<Locale, string> = {
  bg: "Частното хранилище не е достъпно. Нищо не е запазено.",
  de: "Der private Speicher ist nicht verfügbar. Es wurde nichts gespeichert.",
}
