import type { Locale } from "@/lib/i18n/dictionaries"

export const vollmachtWorkflowCopy: Record<Locale, {
  representativeVzg: string
  representativeOther: string
  representativeDetails: string
  organization: string
  phone: string
  template: string
  scopeTitle: string
  scopes: Record<string, string>
  templateDraft: string
  searchContacts: string
  searchPrompt: string
  searchUnavailable: string
  sources: string
  sourceWarning: string
  review: string
  reviewText: string
  reviewedPdf: string
  signatureTitle: string
  signatureName: string
  intentConsent: string
  signatureConsent: string
  gpsExplanation: string
  gpsOptional: string
  gpsAction: string
  gpsStatus: string
  sign: string
  signing: string
  saved: string
  previewHash: string
  documents: string
  noDocuments: string
  version: string
  signedAt: string
  download: string
  revoke: string
  revoked: string
  revocationNotice: string
  remove: string
  removed: string
  sender: string
  recipient: string
  subject: string
  body: string
  attachment: string
  recipientConsent: string
  sendConsent: string
  send: string
  sending: string
  sent: string
  sendFailed: string
  sendUnavailable: string
  sendPending: string
  emailSettings: string
  error: string
  privacy: string
  templateUnavailable: string
  noApprovedTemplate: string
  statusDraft: string
  statusUnsent: string
  confirmDelete: string
  confirmRevoke: string
  defaultSubject: string
  defaultBody: string
  address: string
  emailAddress: string
  gpsConsent: string
  sourceUrl: string
  categorySearch: string
  name: string
  documentTitle: string
  cancel: string
  signatureSaved: string
  additionalIdentifiers: string
  identifierHint: string
  verificationHash: string
}> = {
  de: {
    representativeVzg: "Vilislav Gitsov (VZG CONSULT)",
    representativeOther: "Andere bevollmächtigte Person",
    representativeDetails: "Angaben zur bevollmächtigten Person",
    organization: "Organisation (optional)",
    phone: "Telefon",
    template: "Freigegebene Vorlage",
    scopeTitle: "Umfang der Vollmacht",
    scopes: {
      provider_information: "Auskünfte einholen und mit der Stelle kommunizieren",
      existing_contract_information: "Informationen zu bestehenden Verträgen erhalten",
      defined_existing_contract_change: "Eine konkret bezeichnete Änderung eines bestehenden Vertrags anfragen",
    },
    templateDraft: "Entwurf – nicht juristisch geprüft",
    searchContacts: "Offizielle Kontaktseiten suchen",
    searchPrompt: "Finde die offizielle Website, Impressum- und Kontaktseite von {{provider}} sowie veröffentlichte Anforderungen für Vollmachten. Nutze ausschließlich offizielle Domains. Erfinde keine E-Mail-Adresse und kennzeichne fehlende Angaben.",
    searchUnavailable: "Die Live-Suche ist nicht verfügbar. Gib die Empfängeradresse selbst ein und prüfe sie auf der offiziellen Website.",
    sources: "Gefundene Quellen",
    sourceWarning: "Quellen sind Hinweise, keine bestätigte E-Mail-Adresse. Prüfe die Empfängeradresse selbst.",
    review: "Dokument prüfen",
    reviewText: "Prüfe den vollständigen, fest vorgegebenen Wortlaut. Die Vorlage kann nicht bearbeitet werden.",
    reviewedPdf: "Ich habe die vollständige PDF geöffnet und den gesamten Wortlaut geprüft.",
    signatureTitle: "Elektronisch unterschreiben",
    signatureName: "Vollständiger Name als elektronische Signatur",
    intentConsent: "Ich habe den vollständigen Dokumententwurf gelesen und möchte die ausgewählte Berechtigung erteilen.",
    signatureConsent: "Ich bestätige ausdrücklich, dass ich dieses Dokument elektronisch signiere.",
    gpsExplanation: "Optionaler Standortnachweis. GPS ist nicht erforderlich und wird nur nach deiner gesonderten Zustimmung angefragt. IP-Adresse, GPS und Postanschrift werden getrennt gespeichert; IP- und Standortdaten werden nach 90 Tagen gelöscht.",
    gpsOptional: "Optional: Standortnachweis hinzufügen",
    gpsAction: "Standort einmalig hinzufügen",
    gpsStatus: "Standortberechtigung erteilt. Du kannst sie vor dem Signieren wieder entfernen.",
    sign: "Dokument signieren",
    signing: "Wird signiert …",
    saved: "Entwurf gespeichert. Bitte öffne und prüfe die gesamte PDF-Datei vor der Unterschrift.",
    previewHash: "Geprüfter Entwurf SHA-256",
    documents: "Deine Vollmachten",
    noDocuments: "Du hast noch keine Vollmacht gespeichert.",
    version: "Vorlage",
    signedAt: "Unterzeichnet am",
    download: "PDF ansehen / herunterladen",
    revoke: "Vollmacht widerrufen",
    revoked: "Widerrufen",
    revocationNotice: "Der Widerruf wurde in HORIZON dokumentiert. Die empfangende Stelle wurde nicht automatisch benachrichtigt.",
    remove: "Dokument löschen",
    removed: "Dokument und gespeicherte Datei wurden gelöscht.",
    sender: "Absender (dein verbundenes Gmail)",
    recipient: "Empfängeradresse",
    subject: "Betreff",
    body: "Nachricht",
    attachment: "Anhang",
    recipientConsent: "Ich habe die Empfängeradresse anhand einer offiziellen Quelle geprüft.",
    sendConsent: "Ich habe Empfänger, Betreff, Nachricht und PDF geprüft und möchte diese E-Mail jetzt selbst versenden.",
    send: "Über Gmail senden",
    sending: "Wird gesendet …",
    sent: "Gmail hat die Nachricht angenommen. Die Annahme ist keine Zustellbestätigung.",
    sendFailed: "Die Nachricht konnte nicht versendet werden. Prüfe den Status, bevor du es erneut versuchst.",
    sendUnavailable: "Dein Gmail-Konto ist nicht verbunden. Es wurde nichts versendet.",
    sendPending: "Der Versand wurde ausgelöst, aber das Ergebnis konnte nicht gespeichert werden. Bitte nicht erneut senden.",
    emailSettings: "Gmail-Verbindung verwalten",
    error: "Die Aktion konnte nicht abgeschlossen werden. Es wurde kein Erfolg bestätigt.",
    privacy: "IP- und Standortdaten sind besonders geschützt. Sie dienen nur als technische Signatur-Evidenz und werden nach 90 Tagen entfernt; Konto- und Dokumentlöschung entfernen die zugehörigen Aufzeichnungen.",
    templateUnavailable: "Die Vorlagenliste konnte nicht geladen werden. Es wird nichts als juristisch geprüft dargestellt.",
    noApprovedTemplate: "Für diese Kategorie ist derzeit keine juristisch geprüfte und freigegebene Vorlage verfügbar. Ein signierbares Dokument kann daher noch nicht erstellt werden.",
    statusDraft: "Entwurf",
    statusUnsent: "Noch nicht versendet",
    confirmDelete: "Dieses Dokument und die gespeicherte PDF-Datei endgültig löschen?",
    confirmRevoke: "Möchtest du die Vollmacht wirklich widerrufen? Die empfangende Stelle wird nicht automatisch informiert.",
    defaultSubject: "Vollmacht – {{provider}} – {{reference}}",
    defaultBody: "Guten Tag,\n\nanbei übersende ich meine unterschriebene Vollmacht zur Prüfung. Bitte bestätige den Eingang und informiere mich, falls weitere Unterlagen erforderlich sind.\n\nMit freundlichen Grüßen\n{{customer}}",
    address: "Anschrift",
    emailAddress: "E-Mail-Adresse",
    gpsConsent: "Ich stimme gesondert zu, meinen ungefähren GPS-Standort einmalig als zusätzlichen Nachweis zu speichern.",
    sourceUrl: "Offizielle Quelle für die Empfängeradresse (HTTPS)",
    categorySearch: "Kategorie suchen oder auswählen",
    name: "Name",
    documentTitle: "Vollmacht",
    cancel: "Abbrechen",
    signatureSaved: "Die Unterschrift wurde gespeichert.",
    verificationHash: "SHA-256 der signierten PDF",
    additionalIdentifiers: "Weitere Kennungen",
    identifierHint: "Bezeichnung: Wert",
  },
  bg: {
    representativeVzg: "Vilislav Gitsov (VZG CONSULT)",
    representativeOther: "Друго упълномощено лице",
    representativeDetails: "Данни за упълномощеното лице",
    organization: "Организация (по избор)",
    phone: "Телефон",
    template: "Одобрен образец",
    scopeTitle: "Обхват на пълномощното",
    scopes: {
      provider_information: "Получаване на информация и комуникация с организацията",
      existing_contract_information: "Получаване на информация за съществуващи договори",
      defined_existing_contract_change: "Заявяване на конкретно описана промяна по съществуващ договор",
    },
    templateDraft: "Чернова – не е юридически прегледана",
    searchContacts: "Потърси официални страници за контакт",
    searchPrompt: "Намери официалния сайт, страниците Impressum и Kontakt на {{provider}} и публикувани изисквания за пълномощни. Използвай само официални домейни. Не измисляй имейл адреси и отбележи липсващите данни.",
    searchUnavailable: "Търсенето в реално време не е налично. Въведи адреса на получателя и го провери на официалния сайт.",
    sources: "Намерени източници",
    sourceWarning: "Източниците са ориентир, а не потвърден имейл адрес. Провери адреса на получателя лично.",
    review: "Прегледай документа",
    reviewText: "Прегледай целия фиксиран текст. Образецът не може да бъде редактиран.",
    reviewedPdf: "Отворих целия PDF и проверих пълния текст.",
    signatureTitle: "Електронен подпис",
    signatureName: "Трите имена като електронен подпис",
    intentConsent: "Прочетох целия проект на документа и желая да предоставя избраното правомощие.",
    signatureConsent: "Изрично потвърждавам, че подписвам този документ електронно.",
    gpsExplanation: "Незадължително доказателство за местоположение. GPS не е необходим и ще бъде поискан само след отделно съгласие. IP адресът, GPS и пощенският адрес се пазят отделно; IP и данните за местоположение се изтриват след 90 дни.",
    gpsOptional: "По избор: добави доказателство за местоположение",
    gpsAction: "Добави местоположение еднократно",
    gpsStatus: "Разреши местоположението. Можеш да го премахнеш преди подписване.",
    sign: "Подпиши документа",
    signing: "Подписване…",
    saved: "Черновата е запазена. Отвори и провери целия PDF преди подпис.",
    previewHash: "SHA-256 на прегледаната чернова",
    documents: "Твоите пълномощни",
    noDocuments: "Все още нямаш запазено пълномощно.",
    version: "Образец",
    signedAt: "Подписано на",
    download: "Преглед / изтегляне на PDF",
    revoke: "Оттегли пълномощното",
    revoked: "Оттеглено",
    revocationNotice: "Оттеглянето е записано в HORIZON. Получателят не е уведомен автоматично.",
    remove: "Изтрий документа",
    removed: "Документът и запазеният файл са изтрити.",
    sender: "Подател (свързаният ти Gmail)",
    recipient: "Имейл на получателя",
    subject: "Тема",
    body: "Съобщение",
    attachment: "Приложение",
    recipientConsent: "Проверих адреса на получателя чрез официален източник.",
    sendConsent: "Проверих получателя, темата, съобщението и PDF файла и потвърждавам изпращането сега.",
    send: "Изпрати през Gmail",
    sending: "Изпращане…",
    sent: "Gmail прие съобщението. Това не е потвърждение за доставяне.",
    sendFailed: "Съобщението не можа да бъде изпратено. Провери статуса, преди да опиташ отново.",
    sendUnavailable: "Личният ти Gmail не е свързан. Нищо не е изпратено.",
    sendPending: "Изпращането започна, но резултатът не можа да бъде записан. Не изпращай отново засега.",
    emailSettings: "Управлявай връзката с Gmail",
    error: "Действието не можа да бъде завършено. Няма потвърден успех.",
    privacy: "IP адресът и данните за местоположение са със засилена защита. Използват се само като техническо доказателство за подпис и се изтриват след 90 дни; изтриването на профила и документа премахва свързаните записи.",
    templateUnavailable: "Списъкът с образци не можа да бъде зареден. Нищо не се представя като юридически прегледано.",
    noApprovedTemplate: "В момента няма юридически прегледан и одобрен образец за тази категория. Затова все още не може да се създаде документ за подпис.",
    statusDraft: "Чернова",
    statusUnsent: "Все още не е изпратено",
    confirmDelete: "Да изтрия ли окончателно този документ и запазения PDF файл?",
    confirmRevoke: "Наистина ли искаш да оттеглиш пълномощното? Получателят няма да бъде уведомен автоматично.",
    defaultSubject: "Пълномощно – {{provider}} – {{reference}}",
    defaultBody: "Здравейте,\n\nИзпращам приложеното подписано пълномощно за преглед. Моля, потвърдете получаването и ми съобщете, ако са нужни допълнителни документи.\n\nС уважение,\n{{customer}}",
    address: "Адрес",
    emailAddress: "Имейл адрес",
    gpsConsent: "Давам отделно съгласие еднократно да се запази приблизителното ми GPS местоположение като допълнително доказателство.",
    sourceUrl: "Официален източник за адреса на получателя (HTTPS)",
    categorySearch: "Търси или избери категория",
    name: "Име",
    documentTitle: "Пълномощно",
    cancel: "Отказ",
    signatureSaved: "Подписът е записан.",
    verificationHash: "SHA-256 на подписания PDF",
    additionalIdentifiers: "Допълнителни идентификатори",
    identifierHint: "Наименование: стойност",
  },
}
