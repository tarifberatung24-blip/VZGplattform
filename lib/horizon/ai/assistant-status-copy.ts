/**
 * Status lines for the case assistant while Hermes wakes or cannot be used.
 * Bulgarian and German are written independently.
 */
export const assistantStatusCopy = {
  bg: {
    warming: "Моделът се събужда след пауза. Отнема няколко минути.",
    warmingButton: "Събужда се…",
    warmingGiveUp: "Моделът още не е готов. Попитай пак след малко.",
    unauthorized: "Няма достъп до модела. Кодът е за администратора.",
    notProvisioned: "Моделът още не е пуснат. Кодът е за администратора.",
  },
  de: {
    warming: "Das Modell startet nach der Pause. Das dauert ein paar Minuten.",
    warmingButton: "Startet…",
    warmingGiveUp: "Das Modell ist noch nicht bereit. Frag gleich noch einmal.",
    unauthorized: "Kein Zugang zum Modell. Den Code sieht die Administration.",
    notProvisioned: "Das Modell ist noch nicht freigeschaltet. Den Code sieht die Administration.",
  },
} as const

export function assistantStatusText(locale: string) {
  return locale === "de" ? assistantStatusCopy.de : assistantStatusCopy.bg
}
