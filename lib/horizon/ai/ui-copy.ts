import type { Locale } from "@/lib/i18n/dictionaries"

/**
 * HORIZON AI operating-agents panel copy.
 *
 * Lives in `lib/` rather than the component because the `i18n:hardcoded` scanner
 * walks `app/` and `lib/` only; copy that lives only in `components/` is never
 * checked and can ship untranslated. Bulgarian and German are written
 * independently, not translated word for word.
 */
export const operatingAgentsCopy = {
  bg: {
    title: "Операционни агенти",
    intro:
      "Ростърът на споделените агенти: роля, обхват, разрешени операции и това, което никога не правят. Същите права, които движението на задачите налага.",
    show: "Покажи агентите",
    hide: "Скрий агентите",
    loading: "Зареждане на агентите…",
    error: "Ростърът не е наличен в момента.",
    schema: "Операционният слой още не е наличен в тази среда.",
    empty: "Няма регистрирани агенти.",
    labelRole: "Роля",
    labelScope: "Обхват",
    labelOperations: "Разрешени операции",
    labelRefusals: "Отказва",
    labelProducts: "Продукти",
    labelEvidence: "Доказателство",
    labelApproval: "Одобрение",
    labelVersion: "Версия",
    evidenceRequired: "Задължително с източник",
    approvalRequired: "Винаги с човешко одобрение",
    productOne: "HORIZON ONE",
    productBusiness: "HORIZON BUSINESS",
    routeTitle: "Насочи задача",
    routeHint: "Опиши накратко задачата. Роутерът избира агента и създава изпълнение, което чака одобрение.",
    routePlaceholder: "Напр. обясни писмото от Finanzamt",
    routeProductAll: "Всички продукти",
    routeButton: "Насочи",
    routeBusy: "Насочване…",
    routeSuccess: "Задачата е насочена и чака одобрение.",
    routeRoutedTo: "Избран агент",
    routeFailed: "Насочването не бе успешно.",
    routeRateLimited: "Твърде много заявки. Опитай по-късно.",
    routeUnavailable: "Насочването не е налично в тази среда.",
  },
  de: {
    title: "Operative Agenten",
    intro:
      "Das Verzeichnis der geteilten Agenten: Rolle, Umfang, erlaubte Operationen und was sie nie tun. Dieselben Rechte, die die Aufgabensteuerung durchsetzt.",
    show: "Agenten anzeigen",
    hide: "Agenten ausblenden",
    loading: "Agenten werden geladen…",
    error: "Das Verzeichnis ist derzeit nicht verfügbar.",
    schema: "Die operative Ebene ist in dieser Umgebung noch nicht verfügbar.",
    empty: "Keine Agenten registriert.",
    labelRole: "Rolle",
    labelScope: "Umfang",
    labelOperations: "Erlaubte Operationen",
    labelRefusals: "Lehnt ab",
    labelProducts: "Produkte",
    labelEvidence: "Nachweis",
    labelApproval: "Freigabe",
    labelVersion: "Version",
    evidenceRequired: "Immer mit Quelle",
    approvalRequired: "Immer mit menschlicher Freigabe",
    productOne: "HORIZON ONE",
    productBusiness: "HORIZON BUSINESS",
    routeTitle: "Aufgabe steuern",
    routeHint: "Beschreibe die Aufgabe kurz. Der Router wählt den Agenten und legt eine Ausführung an, die auf Freigabe wartet.",
    routePlaceholder: "Z. B. erkläre das Schreiben vom Finanzamt",
    routeProductAll: "Alle Produkte",
    routeButton: "Steuern",
    routeBusy: "Wird gesteuert…",
    routeSuccess: "Die Aufgabe wurde gesteuert und wartet auf Freigabe.",
    routeRoutedTo: "Gewählter Agent",
    routeFailed: "Die Steuerung ist fehlgeschlagen.",
    routeRateLimited: "Zu viele Anfragen. Bitte später erneut versuchen.",
    routeUnavailable: "Die Steuerung ist in dieser Umgebung nicht verfügbar.",
  },
} as const satisfies Record<Locale, Record<string, string>>

export type OperatingAgentsCopy = { [Key in keyof (typeof operatingAgentsCopy)[Locale]]: string }
