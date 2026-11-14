import type { Locale } from "@/lib/i18n/dictionaries"

/**
 * Visible copy for the mobile document scanner, the scan selector and the manual
 * four-step wizard. Kept in `lib/` (not in the component) so `i18n:verify` and
 * `copy:lint` see it and cannot ship untranslated.
 *
 * The selector card carries exactly the title and the description below and
 * nothing else — no badge, no CTA, no extra hint.
 */

export type ScannerCopy = {
  selectorTitle: string
  selectorDescription: string
  cameraTitle: string
  capture: string
  captureAuto: string
  done: string
  close: string
  cancel: string
  searching: string
  found: string
  processing: string
  pagesTitle: string
  restoring: string
  restored: string
  rotate: string
  remove: string
  moveLeft: string
  moveRight: string
  enhance: string
  enhanceColor: string
  enhanceGray: string
  enhanceBw: string
  enhanceOriginal: string
  analysing: string
  analyseFailed: string
  extractedTitle: string
  extractedHint: string
  evidenceLabel: string
  missingValue: string
  confirmFields: string
  conflictTitle: string
  conflictKeepProfile: string
  conflictUseDocument: string
  errorPermission: string
  errorNoCamera: string
  errorBusy: string
  errorInsecure: string
  errorUnsupported: string
  errorGeneric: string
  manualTitle: string
  manualIntro: string
  step1: string
  step2: string
  step3: string
  step4: string
  stepOf: string
  back: string
  next: string
  reviewEmpty: string
  resume: string
  startOver: string
  firstName: string
  lastName: string
  street: string
  postalCode: string
  city: string
  email: string
  birthDate: string
  forWhom: string
  forMe: string
  forOther: string
  rights: string
  continueToSignature: string
}

export const scannerCopy: Record<Locale, ScannerCopy> = {
  bg: {
    selectorTitle: "Качи сметка или договор",
    selectorDescription: "HORIZON попълва автоматично",
    cameraTitle: "Сканиране на документ",
    capture: "Снимай",
    captureAuto: "Автоматично снимане",
    done: "Готово",
    close: "Затвори",
    cancel: "Отказ",
    searching: "Търся ръбовете на документа",
    found: "Документът е в рамката",
    processing: "Обработвам страницата",
    pagesTitle: "Сканирани страници",
    restoring: "Възстановявам запазените страници",
    restored: "Възстанових запазените страници",
    rotate: "Завърти",
    remove: "Премахни",
    moveLeft: "Премести наляво",
    moveRight: "Премести надясно",
    enhance: "Изглед",
    enhanceColor: "Цвят",
    enhanceGray: "Сиво",
    enhanceBw: "Черно-бяло",
    enhanceOriginal: "Оригинал",
    analysing: "Разчитам документа",
    analyseFailed: "Документът не можа да се разчете",
    extractedTitle: "Разчетени данни",
    extractedHint: "Провери и поправи, ако е нужно",
    evidenceLabel: "Откъде е взето",
    missingValue: "Не е намерено в документа",
    confirmFields: "Потвърждавам данните",
    conflictTitle: "Разлика с профила",
    conflictKeepProfile: "Остави от профила",
    conflictUseDocument: "Използвай от документа",
    errorPermission: "Няма достъп до камерата. Разреши камерата в браузъра.",
    errorNoCamera: "Не откривам камера на това устройство.",
    errorBusy: "Камерата е заета от друго приложение.",
    errorInsecure: "Камерата работи само през защитена връзка (HTTPS).",
    errorUnsupported: "Този браузър не поддържа камера.",
    errorGeneric: "Камерата не можа да се отвори.",
    manualTitle: "Попълни ръчно",
    manualIntro: "Водим те през четири кратки стъпки.",
    step1: "За кого е пълномощното?",
    step2: "Твоите лични данни",
    step3: "Какви права предоставяш?",
    step4: "Преглед и подпис",
    stepOf: "Стъпка",
    back: "Назад",
    next: "Напред",
    reviewEmpty: "Все още няма попълнени данни",
    resume: "Продължи оттам, където спря",
    startOver: "Започни отначало",
    firstName: "Име",
    lastName: "Фамилия",
    street: "Улица и номер",
    postalCode: "Пощенски код",
    city: "Град",
    email: "Имейл",
    birthDate: "Дата на раждане",
    forWhom: "За кого",
    forMe: "За себе си",
    forOther: "За друго лице",
    rights: "Права",
    continueToSignature: "Продължи към подпис",
  },
  de: {
    selectorTitle: "Rechnung oder Vertrag hochladen",
    selectorDescription: "HORIZON füllt automatisch aus",
    cameraTitle: "Dokument scannen",
    capture: "Aufnehmen",
    captureAuto: "Automatisch aufnehmen",
    done: "Fertig",
    close: "Schließen",
    cancel: "Abbrechen",
    searching: "Ich suche die Dokumentkanten",
    found: "Dokument ist im Rahmen",
    processing: "Seite wird verarbeitet",
    pagesTitle: "Gescannte Seiten",
    restoring: "Gespeicherte Seiten werden geladen",
    restored: "Gespeicherte Seiten geladen",
    rotate: "Drehen",
    remove: "Entfernen",
    moveLeft: "Nach links",
    moveRight: "Nach rechts",
    enhance: "Ansicht",
    enhanceColor: "Farbe",
    enhanceGray: "Graustufen",
    enhanceBw: "Schwarzweiß",
    enhanceOriginal: "Original",
    analysing: "Dokument wird gelesen",
    analyseFailed: "Das Dokument konnte nicht gelesen werden",
    extractedTitle: "Ausgelesene Daten",
    extractedHint: "Bitte prüfen und bei Bedarf korrigieren",
    evidenceLabel: "Fundstelle",
    missingValue: "Im Dokument nicht gefunden",
    confirmFields: "Daten bestätigen",
    conflictTitle: "Abweichung zum Profil",
    conflictKeepProfile: "Aus dem Profil behalten",
    conflictUseDocument: "Aus dem Dokument übernehmen",
    errorPermission: "Kein Kamerazugriff. Bitte die Kamera im Browser erlauben.",
    errorNoCamera: "Auf diesem Gerät wurde keine Kamera gefunden.",
    errorBusy: "Die Kamera wird von einer anderen App verwendet.",
    errorInsecure: "Die Kamera funktioniert nur über eine sichere Verbindung (HTTPS).",
    errorUnsupported: "Dieser Browser unterstützt keine Kamera.",
    errorGeneric: "Die Kamera konnte nicht geöffnet werden.",
    manualTitle: "Manuell ausfüllen",
    manualIntro: "Wir führen dich durch vier kurze Schritte.",
    step1: "Für wen ist die Vollmacht?",
    step2: "Deine persönlichen Daten",
    step3: "Welche Rechte erteilst du?",
    step4: "Prüfen und unterschreiben",
    stepOf: "Schritt",
    back: "Zurück",
    next: "Weiter",
    reviewEmpty: "Noch keine Angaben",
    resume: "Fortsetzen, wo du aufgehört hast",
    startOver: "Von vorne beginnen",
    firstName: "Vorname",
    lastName: "Nachname",
    street: "Straße und Hausnummer",
    postalCode: "Postleitzahl",
    city: "Ort",
    email: "E-Mail",
    birthDate: "Geburtsdatum",
    forWhom: "Für wen",
    forMe: "Für mich",
    forOther: "Für eine andere Person",
    rights: "Rechte",
    continueToSignature: "Weiter zur Unterschrift",
  },
}
