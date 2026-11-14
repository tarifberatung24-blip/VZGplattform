import type { Locale } from "@/lib/i18n/dictionaries"

/**
 * Legal notices that appear on more than one public surface. They live here so the
 * exact wording exists once: a second copy is how the meaning drifts.
 */
export const horizonNotice: Record<Locale, string> = {
  bg: "HORIZON подрежда, обяснява и подготвя. Не взема автоматични решения. Не заменя данъчна, правна или социална консултация. HORIZON не е застраховател и не обещава цена, спестяване или одобрение. Партньорските връзки са означени.",
  de: "HORIZON ordnet, erklärt und bereitet vor. Es trifft keine automatischen Entscheidungen und ersetzt keine Steuer-, Rechts- oder Sozialberatung. HORIZON ist kein Versicherer und verspricht keinen Preis, keine Ersparnis und keine Genehmigung. Partnerlinks sind gekennzeichnet.",
}

export const publicSecurityItems: Record<Locale, [string, string][]> = {
  bg: [
    ["Контрол от потребителя", "Нищо не се изпраща автоматично. Ти преглеждаш и одобряваш всяко действие."],
    ["Ясно разделение", "Публичната информация за сигурност е отделна от настройките за сигурност на профила."],
    ["Минимално и отговорно", "Използваме необходимия контекст и не представяме HORIZON като заместител на професионален съвет."],
  ],
  de: [
    ["Kontrolle durch dich", "Nichts wird automatisch versendet. Du prüfst und bestätigst jede Aktion."],
    ["Klare Trennung", "Öffentliche Sicherheitsinformationen sind von den Kontosicherheitseinstellungen getrennt."],
    ["Verantwortungsvoll und fokussiert", "Wir verwenden den notwendigen Kontext und ersetzen keine professionelle Beratung."],
  ],
}
