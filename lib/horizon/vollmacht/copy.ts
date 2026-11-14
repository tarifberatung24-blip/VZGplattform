import type { Locale } from "@/lib/i18n/dictionaries"

export const vollmachtCopy: Record<Locale, {
  title: string
  description: string
  keywords: string[]
  freeLabel: string
  start: string
  faqTitle: string
  faqQuestion: string
  faqAnswer: string
  disclaimer: string
  protectedTitle: string
  providerCategory: string
  providerName: string
  providerPlaceholder: string
  providerCatalogLabel: string
  providerManualLabel: string
  representative: string
  ownRepresentative: string
  customerDetails: string
  firstName: string
  lastName: string
  birthYear: string
  street: string
  postalCode: string
  city: string
  customerEmail: string
  customerNumber: string
  contractNumber: string
  meterNumber: string
  maloId: string
  legalStatus: string
  unavailable: string
  contactUnavailable: string
  consent: string
  signatureLabel: string
  signatureConfirm: string
  continue: string
  source: string
  categories: Record<string, string>
  templateDraft: string
  loginLink: string
  resourcesTitle: string
  documentsLink: string
  learningLink: string
}> = {
  de: {
    title: "Kostenlose Vollmacht online erstellen",
    description: "Erstelle deine Vollmacht kostenlos, verwalte deine Dokumente und versende deine Anfrage direkt über deine eigene E-Mail-Adresse.",
    keywords: ["Vollmacht online erstellen", "Kostenlose Vollmacht", "Vollmacht Energieversorger", "Vollmacht Stromanbieter", "Bevollmächtigung Behörden", "Digitale Vollmacht Deutschland", "Vollmacht für Vertragsangelegenheiten"],
    freeLabel: "Kostenlos nutzbar · keine Zahlungsdaten erforderlich",
    start: "Vollmacht vorbereiten",
    faqTitle: "Häufige Fragen",
    faqQuestion: "Ist die Nutzung wirklich kostenlos?",
    faqAnswer: "Ja. Das Vorbereiten und Verwalten der Vollmacht ist kostenlos. Ein Gmail-Versand ist optional und erfolgt erst nach deiner Prüfung und ausdrücklichen Freigabe.",
    disclaimer: "Eine einfache elektronische Signatur ist keine qualifizierte elektronische Signatur. Ob eine Vollmacht akzeptiert wird, entscheidet die jeweilige Stelle. HORIZON bietet keine Rechtsberatung.",
    protectedTitle: "Vollmacht-Center",
    providerCategory: "Kategorie der Stelle",
    providerName: "Name des Unternehmens oder der Behörde",
    providerPlaceholder: "Name selbst eingeben; ein verifiziertes Verzeichnis ist noch nicht verfügbar",
    providerCatalogLabel: "Kataloganbieter",
    providerManualLabel: "Manuell eingeben",
    representative: "Bevollmächtigte Person",
    ownRepresentative: "Andere bevollmächtigte Person",
    customerDetails: "Deine Angaben",
    firstName: "Vorname",
    lastName: "Nachname",
    birthYear: "Geburtsjahr",
    street: "Straße und Hausnummer",
    postalCode: "Postleitzahl",
    city: "Ort",
    customerEmail: "E-Mail-Adresse",
    customerNumber: "Kundennummer",
    contractNumber: "Vertragsnummer",
    meterNumber: "Zählernummer",
    maloId: "MaLo-ID",
    legalStatus: "Vorlagenstatus",
    unavailable: "Für diese Stelle ist noch keine juristisch geprüfte Vorlage freigegeben. Deshalb sind Erstellung, Signatur und Versand gesperrt; deine Eingaben werden bis dahin nicht gespeichert.",
    contactUnavailable: "Die Live-Suche nach offiziellen Kontaktdaten ist derzeit nicht verfügbar. Bitte gib eine Empfängeradresse selbst ein und prüfe sie auf der offiziellen Website der Stelle.",
    consent: "Ich habe den vollständigen Dokumententwurf gelesen und möchte die ausdrücklich bezeichnete Berechtigung erteilen.",
    signatureLabel: "Vollständiger Name als elektronische Signatur",
    signatureConfirm: "Ich bestätige ausdrücklich, dass ich dieses Dokument elektronisch signiere.",
    continue: "Angaben prüfen",
    source: "Quelle",
    categories: {
      energy: "Energieversorger",
      authorities: "Behörden",
      telecom: "Telekommunikation",
      insurance: "Versicherungen",
      banking: "Banken",
      other: "Sonstige Unternehmen",
    },
    templateDraft: "Entwurf – rechtlich nicht geprüft",
    loginLink: "Schon ein Konto? Anmelden",
    resourcesTitle: "Weitere Hilfe von HORIZON",
    documentsLink: "Dokumente sicher verwalten",
    learningLink: "HORIZON und seine Funktionen entdecken",
  },
  bg: {
    title: "Създай пълномощно безплатно с HORIZON",
    description: "Подготви пълномощно за доставчик или институция и управлявай изпращането му от едно място.",
    keywords: ["пълномощно Германия", "безплатно пълномощно", "пълномощно за доставчик", "пълномощно за институция"],
    freeLabel: "Безплатно · не са нужни данни за плащане",
    start: "Подготви пълномощно",
    faqTitle: "Често задавани въпроси",
    faqQuestion: "Наистина ли е безплатно?",
    faqAnswer: "Да. Подготовката и управлението на пълномощното са безплатни. Изпращането през Gmail е по избор и става само след преглед и изрично потвърждение.",
    disclaimer: "Обикновеният електронен подпис не е квалифициран електронен подпис. Съответната организация решава дали приема пълномощното. HORIZON не предоставя правни консултации.",
    protectedTitle: "Център за пълномощни",
    providerCategory: "Категория на организацията",
    providerName: "Име на фирмата или институцията",
    providerPlaceholder: "Въведи името; проверен справочник още не е наличен",
    providerCatalogLabel: "Доставчик от каталога",
    providerManualLabel: "Въвеждане ръчно",
    representative: "Упълномощено лице",
    ownRepresentative: "Друго упълномощено лице",
    customerDetails: "Твоите данни",
    firstName: "Име",
    lastName: "Фамилия",
    birthYear: "Година на раждане",
    street: "Улица и номер",
    postalCode: "Пощенски код",
    city: "Град",
    customerEmail: "Имейл адрес",
    customerNumber: "Клиентски номер",
    contractNumber: "Номер на договор",
    meterNumber: "Номер на електромера",
    maloId: "MaLo-ID",
    legalStatus: "Статус на образеца",
    unavailable: "За тази организация все още няма одобрен юридически прегледан образец. Затова създаването, подписването и изпращането са блокирани; въведените данни няма да бъдат запазени.",
    contactUnavailable: "Търсенето на официални контакти в реално време не е налично. Въведи адрес на получателя и го провери на официалния сайт на организацията.",
    consent: "Прочетох целия проект на документа и желая да предоставя изрично описаните правомощия.",
    signatureLabel: "Трите имена като електронен подпис",
    signatureConfirm: "Изрично потвърждавам, че подписвам този документ електронно.",
    continue: "Провери данните",
    source: "Източник",
    categories: {
      energy: "Доставчици на енергия",
      authorities: "Институции",
      telecom: "Телекомуникации",
      insurance: "Застрахователи",
      banking: "Банки",
      other: "Други фирми",
    },
    templateDraft: "Чернова – не е юридически прегледана",
    loginLink: "Имаш профил? Вход",
    resourcesTitle: "Още помощ от HORIZON",
    documentsLink: "Управлявай документите си сигурно",
    learningLink: "Разгледай възможностите на HORIZON",
  },
}

export function vollmachtSignatureConsent(locale: "bg" | "de") {
  return {
    text: vollmachtCopy[locale].consent,
    version: `vollmacht-consent-${locale}-v2`,
  }
}
