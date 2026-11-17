/**
 * Notices for the Vollmacht MVP. German is the document language.
 * Bulgarian is an app locale. Romanian is included because the Welcome Desk
 * already speaks to workers in Romanian; the page itself stays on bg/de.
 */

export type VollmachtNoticeLocale = "de" | "bg" | "ro"

export const vollmachtMvpCopy: Record<VollmachtNoticeLocale, {
  purpose: string
  purposes: Record<"tarifwechsel" | "kuendigung" | "auskunft", string>
  ses: string
  gdpr: string
  ai: string
  draw: string
  clear: string
  wetInk: string
  wetInkHint: string
  ready: string
  readyDone: string
  advisorTitle: string
  advisorIntro: string
  back: string
  empty: string
  download: string
  revoke: string
  statuses: Record<"draft" | "signed" | "revoked" | "expired", string>
}> = {
  de: {
    purpose: "Wozu die Vollmacht",
    purposes: {
      tarifwechsel: "Tarifwechsel",
      kuendigung: "Kündigung",
      auskunft: "Auskunft bei Versicherer, Krankenkasse oder Energieversorger",
    },
    ses: "Das ist eine einfache elektronische Signatur: gezeichnetes Zeichen, Name, Zeitpunkt, IP-Adresse und Browser. Keine qualifizierte elektronische Signatur.",
    gdpr: "Wir speichern das Dokument, die Unterschrift, den Zeitpunkt, die IP-Adresse und den Browser. Sehen können es du und die Organisation, der der Fall gehört. Widerruf wird protokolliert.",
    ai: "Der Text ist eine vorbereitete Vollmacht, keine automatische Entscheidung. Erklärt ein Assistent den Text, ist das ein Assistent mit künstlicher Intelligenz.",
    draw: "Unterschrift zeichnen",
    clear: "Zeichnung löschen",
    wetInk: "Papierfassung hochladen",
    wetInkHint: "Für Stellen, die eine Unterschrift auf Papier verlangen: Entwurf drucken, unterschreiben und als PDF oder Foto hochladen.",
    ready: "Bereit zum Versand",
    readyDone: "Bereit zum Versand. Es wird noch nichts verschickt.",
    advisorTitle: "Vollmachten der Organisation",
    advisorIntro: "Entwürfe, unterschriebene, widerrufene und abgelaufene Vollmachten dieses Standorts.",
    back: "Zur eigenen Vollmacht",
    empty: "Noch keine Vollmacht für diese Organisation.",
    download: "Herunterladen",
    revoke: "Widerrufen",
    statuses: { draft: "Entwurf", signed: "Unterschrieben", revoked: "Widerrufen", expired: "Abgelaufen" },
  },
  bg: {
    purpose: "За какво е пълномощното",
    purposes: {
      tarifwechsel: "Смяна на тарифа",
      kuendigung: "Прекратяване",
      auskunft: "Справка при застраховател, здравна каса или доставчик на енергия",
    },
    ses: "Това е обикновен електронен подпис: рисунка, име, час, IP адрес и браузър. Не е квалифициран електронен подпис.",
    gdpr: "Пазим документа, подписа, часа, IP адреса и браузъра. Виждат ги ти и организацията, към която е случаят. Оттеглянето се записва.",
    ai: "Текстът е подготвено пълномощно, не автоматично решение. Ако асистент обяснява текста, това е асистент с изкуствен интелект.",
    draw: "Нарисувай подпис",
    clear: "Изчисти рисунката",
    wetInk: "Качи хартиения екземпляр",
    wetInkHint: "Ако мястото иска подпис на хартия: разпечатай, подпиши и качи PDF или снимка.",
    ready: "Готово за изпращане",
    readyDone: "Готово за изпращане. Все още нищо не се изпраща.",
    advisorTitle: "Пълномощни на организацията",
    advisorIntro: "Чернови, подписани, оттеглени и изтекли пълномощни за този обект.",
    back: "Към моето пълномощно",
    empty: "Още няма пълномощно за тази организация.",
    download: "Изтегли",
    revoke: "Оттегли",
    statuses: { draft: "Чернова", signed: "Подписано", revoked: "Оттеглено", expired: "Изтекло" },
  },
  ro: {
    purpose: "Pentru ce este procura",
    purposes: {
      tarifwechsel: "Schimbarea tarifului",
      kuendigung: "Reziliere",
      auskunft: "Informații de la asigurător, casa de sănătate sau furnizorul de energie",
    },
    ses: "Aceasta este o semnătură electronică simplă: desen, nume, oră, adresă IP și browser. Nu este o semnătură electronică calificată.",
    gdpr: "Păstrăm documentul, semnătura, ora, adresa IP și browserul. Le vedeți dumneavoastră și organizația căreia îi aparține cazul. Revocarea este înregistrată.",
    ai: "Textul este o procură pregătită, nu o decizie automată. Dacă un asistent explică textul, acesta este un asistent cu inteligență artificială.",
    draw: "Desenează semnătura",
    clear: "Șterge desenul",
    wetInk: "Încarcă exemplarul pe hârtie",
    wetInkHint: "Dacă instituția cere semnătură pe hârtie: tipărește, semnează și încarcă un PDF sau o fotografie.",
    ready: "Gata de trimitere",
    readyDone: "Gata de trimitere. Încă nu se trimite nimic.",
    advisorTitle: "Procurile organizației",
    advisorIntro: "Ciorne, semnate, revocate și expirate pentru acest sediu.",
    back: "Înapoi la procura mea",
    empty: "Nu există încă o procură pentru această organizație.",
    download: "Descarcă",
    revoke: "Revocă",
    statuses: { draft: "Ciornă", signed: "Semnată", revoked: "Revocată", expired: "Expirată" },
  },
}
