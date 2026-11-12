import type { Locale } from "@/lib/i18n/dictionaries"

/**
 * Copy for the e-mail connection card on the contracts page.
 *
 * It lives in `lib/` rather than the component because the `i18n:hardcoded`
 * scanner walks `app/` and `components/`; copy inside a component is not checked
 * and can ship untranslated.
 *
 * The wording states only what is true: connecting a mailbox lets the product
 * send from the owner's own address, and nothing is sent without an explicit
 * confirmation. No delivery is promised before a mailbox is actually connected.
 */
export type EmailConnectionCopy = {
  heading: string
  intro: string
  connect: string
  connectedAs: string
  connectedNote: string
  reconnect: string
  successNotice: string
  notConfiguredNotice: string
  securityNote: string
}

export const emailConnectionCopy: Record<Locale, EmailConnectionCopy> = {
  de: {
    heading: "E-Mail-Verbindung",
    intro:
      "Verbinde dein Gmail-Postfach, damit der Versand aus deiner eigenen Adresse erfolgt. Ohne Verbindung wird nichts gesendet.",
    connect: "Gmail verbinden",
    connectedAs: "Verbunden",
    connectedNote:
      "Nachrichten werden aus diesem Postfach gesendet. Jede Sendung braucht deine ausdrückliche Bestätigung.",
    reconnect: "Neu verbinden",
    successNotice: "Das Postfach wurde verbunden.",
    notConfiguredNotice:
      "Die Gmail-Verbindung ist auf diesem Server nicht konfiguriert. Bitte später erneut versuchen.",
    securityNote:
      "Der Zugriff ist auf das Senden beschränkt. Lesen, Ändern oder Löschen von Nachrichten ist nicht möglich.",
  },
  bg: {
    heading: "Връзка с имейл",
    intro:
      "Свържи пощенската си кутия Gmail, за да се изпраща от твоя собствен адрес. Без връзка нищо не се изпраща.",
    connect: "Свържи Gmail",
    connectedAs: "Свързан",
    connectedNote:
      "Съобщенията се изпращат от тази кутия. Всяко изпращане изисква изричното ти потвърждение.",
    reconnect: "Свържи отново",
    successNotice: "Пощенската кутия беше свързана.",
    notConfiguredNotice:
      "Връзката с Gmail не е конфигурирана на този сървър. Опитай отново по-късно.",
    securityNote:
      "Достъпът е ограничен само до изпращане. Четене, промяна или изтриване на съобщения не е възможно.",
  },
}
