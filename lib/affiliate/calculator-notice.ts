import type { Locale } from "@/lib/i18n/dictionaries"

/**
 * The shared legal rows of the affiliate calculators. Every calculator states the
 * same limits, so the wording is written once and imported, not retyped per form.
 */
export const calculatorNotice: Record<Locale, { summaryEmpty: string; limits: string; privacy: string }> = {
  bg: {
    summaryEmpty: "Попълни полетата, които искаш да подготвиш. Нищо не се изпраща или запазва.",
    limits:
      "Тази форма само подготвя данните за въвеждане. Не дава гарантирана премия, не гарантира приемане и не посочва „най-добър“ застраховател. Крайната цена и приемането се определят от застрахователя.",
    privacy: "Не въвеждай чувствителни данни за риска. Данните не се съхраняват и не се изпращат от HORIZON by VZG.",
  },
  de: {
    summaryEmpty: "Fülle die Felder aus, die du vorbereiten möchtest. Nichts wird gesendet oder gespeichert.",
    limits:
      "Dieses Formular bereitet nur die Eingabedaten vor. Es nennt keinen garantierten Beitrag, garantiert keine Annahme und bezeichnet keinen „besten“ Versicherer. Endpreis und Annahme kommen vom Versicherer.",
    privacy: "Gib keine sensiblen Risikodaten ein. Die Angaben werden nicht gespeichert und nicht von HORIZON by VZG übermittelt.",
  },
}
