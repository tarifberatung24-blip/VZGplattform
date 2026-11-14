import type { Locale } from "@/lib/i18n/dictionaries"

export type OnboardingCopy = {
  brand: string
  brandNote: string
  stepLabel: string
  back: string
  next: string
  toDashboard: string
  saving: string
  saveError: string
  profile: { title: string; intro: string; firstName: string; lastName: string; required: string; optional: string }
  email: { title: string; benefit: string; later: string; continue: string }
  tour: { title: string; intro: string; items: { title: string; text: string }[] }
  finish: { title: string; intro: string; ready: string }
}

const tourItems = {
  bg: [
    { title: "Разбери документ", text: "Качи писмо или договор и виж какво означава на твоя език." },
    { title: "Отговори на институция", text: "Подготви отговор и го прегледай, преди да го изпратиш." },
    { title: "Попълни официален формуляр", text: "Попълни германски формуляр стъпка по стъпка." },
    { title: "Прекрати договор", text: "Подготви предизвестие по данните от договора." },
    { title: "Не знам какво да правя", text: "Започни от описанието на ситуацията си." },
  ],
  de: [
    { title: "Dokument verstehen", text: "Lade einen Brief oder Vertrag hoch und lies, was er bedeutet." },
    { title: "Behörde antworten", text: "Bereite eine Antwort vor und prüfe sie vor dem Versand." },
    { title: "Amtliches Formular ausfüllen", text: "Fülle ein deutsches Formular Schritt für Schritt aus." },
    { title: "Vertrag kündigen", text: "Bereite die Kündigung aus den Vertragsdaten vor." },
    { title: "Ich weiß nicht weiter", text: "Starte mit der Beschreibung deiner Situation." },
  ],
}

const copies: Record<Locale, OnboardingCopy> = {
  bg: {
    brand: "HORIZON by VZG",
    brandNote: "VZG CONSULT",
    stepLabel: "Първоначална настройка",
    back: "Назад",
    next: "Продължи",
    toDashboard: "Към таблото",
    saving: "Запазване…",
    saveError: "Промяната не можа да бъде запазена. Опитай отново.",
    profile: {
      title: "Малко за теб",
      intro: "Нужно е само името ти, за да започнем. Езикът може да се сменя по всяко време от горната лента.",
      firstName: "Име",
      lastName: "Фамилия",
      required: "Задължително",
      optional: "по избор",
    },
    email: {
      title: "Свържи имейла си",
      benefit: "Свържи личния си Gmail, за да можеш да изпращаш прегледани от теб документи от своя адрес. Това е по избор.",
      later: "По-късно",
      continue: "Продължи",
    },
    tour: {
      title: "Какво можеш да правиш",
      intro: "Кратък преглед. Всичко остава достъпно и след това.",
      items: tourItems.bg,
    },
    finish: {
      title: "Готово",
      intro: "Профилът ти е настроен.",
      ready: "Отвори таблото и започни.",
    },
  },
  de: {
    brand: "HORIZON by VZG",
    brandNote: "VZG CONSULT",
    stepLabel: "Erste Einrichtung",
    back: "Zurück",
    next: "Weiter",
    toDashboard: "Zum Dashboard",
    saving: "Wird gespeichert…",
    saveError: "Die Änderung konnte nicht gespeichert werden. Bitte erneut versuchen.",
    profile: {
      title: "Kurz zu dir",
      intro: "Für den Start genügt dein Name. Die Sprache kannst du jederzeit oben in der Kopfzeile wechseln.",
      firstName: "Vorname",
      lastName: "Nachname",
      required: "Pflichtfeld",
      optional: "optional",
    },
    email: {
      title: "E-Mail verbinden",
      benefit: "Verbinde dein persönliches Gmail, um von dir geprüfte Dokumente über deine eigene Adresse zu versenden. Das ist freiwillig.",
      later: "Später",
      continue: "Weiter",
    },
    tour: {
      title: "Was du tun kannst",
      intro: "Ein kurzer Überblick. Alles bleibt auch danach erreichbar.",
      items: tourItems.de,
    },
    finish: {
      title: "Fertig",
      intro: "Dein Profil ist eingerichtet.",
      ready: "Öffne das Dashboard und starte.",
    },
  },
}

export function getOnboardingCopy(locale: Locale): OnboardingCopy {
  return copies[locale] ?? copies.bg
}
