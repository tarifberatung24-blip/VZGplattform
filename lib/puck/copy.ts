import type { PageLocale } from "./pages"

/**
 * Editor UI strings, in both languages, kept out of the component so they are
 * covered by the i18n scanner (which walks `app/` and `lib/`, not `components/`).
 */
const COPY = {
  bg: {
    unknown: "неизвестна",
    error: (message: string) => `Грешка: ${message}`,
    published: (path: string) => `Публикувано: ${path}`,
    statePublished: "публикувана",
    stateDraft: "чернова",
  },
  de: {
    unknown: "unbekannt",
    error: (message: string) => `Fehler: ${message}`,
    published: (path: string) => `Veröffentlicht: ${path}`,
    statePublished: "veröffentlicht",
    stateDraft: "Entwurf",
  },
} as const satisfies Record<PageLocale, unknown>

export function editorCopy(locale: PageLocale) {
  return COPY[locale]
}
