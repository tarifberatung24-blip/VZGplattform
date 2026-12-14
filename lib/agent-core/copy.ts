import type { AgentLocale } from "./types"

/**
 * Agent chat copy in both UI languages. Lives in `lib/` like the Control Tower copy, so the
 * component holds no user-facing literals. Bulgarian and German are written independently.
 */
export type AgentChatCopy = {
  sectionLabel: string
  heading: string
  intro: string
  privacyNote: string
  inputLabel: string
  inputPlaceholder: string
  send: string
  sending: string
  empty: string
  you: string
  assistant: string
  error: string
  retry: string
  rateLimited: string
  notConfigured: string
  budgetExhausted: string
  handoffButton: string
  handedOffTitle: string
  handedOffText: string
  confirmTitle: string
  confirmText: (tariffId: string) => string
  confirm: string
  reject: string
  confirmed: (reference: string) => string
  rejected: string
  memoryNote: string
  usageLabel: (tokens: number, eur: string) => string
  /** Server-side replies (deterministic, no LLM). */
  handoffReply: string
  escalationReply: string
}

export const agentChatCopy: Record<AgentLocale, AgentChatCopy> = {
  bg: {
    sectionLabel: "Асистент",
    heading: "HORIZON асистент",
    intro: "Питай за сроковете си или за тарифи за ток в пробния режим. Асистентът предлага, ти решаваш.",
    privacyNote: "Не пиши имена, адреси, номера на сметки или текст от договори. Към AI се изпращат само обобщени данни.",
    inputLabel: "Твоето съобщение",
    inputPlaceholder: "Напр. Колко срока имам тази седмица?",
    send: "Изпрати",
    sending: "Асистентът мисли…",
    empty: "Все още няма съобщения.",
    you: "Ти",
    assistant: "Асистент",
    error: "Съобщението не можа да бъде обработено.",
    retry: "Опитай пак",
    rateLimited: "Изпрати твърде много съобщения. Опитай пак след малко.",
    notConfigured: "Асистентът още не е настроен.",
    budgetExhausted: "Месечният лимит на асистента е достигнат. Свържи се с екипа.",
    handoffButton: "Говори с човек",
    handedOffTitle: "Предадено на човек",
    handedOffText: "Разговорът е предаден на екипа на HORIZON. Ще получиш отговор в приложението.",
    confirmTitle: "Нужно е твоето потвърждение",
    confirmText: (tariffId) => `Асистентът предлага смяна към тариф „${tariffId}“ (пробен режим, нищо реално не се сменя).`,
    confirm: "Потвърди",
    reject: "Откажи",
    confirmed: (reference) => `Заявката е записана в пробен режим. Номер: ${reference}.`,
    rejected: "Предложението е отказано.",
    memoryNote: "Разговорът не се запазва трайно (пробен режим).",
    usageLabel: (tokens, eur) => `${tokens} токена · ${eur} €`,
    handoffReply: "Предадох разговора на служител от екипа на HORIZON. Ще получиш отговор в приложението.",
    escalationReply: "Не мога да реша това сигурно сам, затова предадох разговора на служител от екипа на HORIZON.",
  },
  de: {
    sectionLabel: "Assistent",
    heading: "HORIZON Assistent",
    intro: "Frag nach deinen Fristen oder nach Stromtarifen im Testmodus. Der Assistent schlägt vor, du entscheidest.",
    privacyNote: "Bitte keine Namen, Adressen, Kontonummern oder Vertragstexte eingeben. An die KI gehen nur zusammengefasste Daten.",
    inputLabel: "Deine Nachricht",
    inputPlaceholder: "Z. B. Wie viele Fristen habe ich diese Woche?",
    send: "Senden",
    sending: "Der Assistent denkt nach…",
    empty: "Noch keine Nachrichten.",
    you: "Du",
    assistant: "Assistent",
    error: "Die Nachricht konnte nicht verarbeitet werden.",
    retry: "Erneut versuchen",
    rateLimited: "Zu viele Nachrichten. Bitte versuch es gleich noch einmal.",
    notConfigured: "Der Assistent ist noch nicht eingerichtet.",
    budgetExhausted: "Das Budget des Assistenten ist erreicht. Bitte wende dich an das Team.",
    handoffButton: "Mit einem Menschen sprechen",
    handedOffTitle: "An einen Menschen übergeben",
    handedOffText: "Das Gespräch wurde an das HORIZON-Team übergeben. Du bekommst die Antwort in der App.",
    confirmTitle: "Deine Bestätigung ist nötig",
    confirmText: (tariffId) => `Der Assistent schlägt einen Wechsel zum Tarif „${tariffId}“ vor (Testmodus, es wird nichts wirklich gewechselt).`,
    confirm: "Bestätigen",
    reject: "Ablehnen",
    confirmed: (reference) => `Die Anfrage wurde im Testmodus gespeichert. Nummer: ${reference}.`,
    rejected: "Der Vorschlag wurde abgelehnt.",
    memoryNote: "Das Gespräch wird nicht dauerhaft gespeichert (Testmodus).",
    usageLabel: (tokens, eur) => `${tokens} Tokens · ${eur} €`,
    handoffReply: "Ich habe das Gespräch an eine Person aus dem HORIZON-Team übergeben. Du bekommst die Antwort in der App.",
    escalationReply: "Das kann ich nicht sicher allein lösen, deshalb habe ich das Gespräch an eine Person aus dem HORIZON-Team übergeben.",
  },
}
