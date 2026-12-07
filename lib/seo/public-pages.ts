import type { Metadata } from "next"
import { defaultLocale, isLocale, type Locale } from "@/lib/i18n/dictionaries"
import { pageMetadata } from "./metadata"

/**
 * Titles and descriptions for the public pages rendered by the localized catch-all.
 *
 * This table exists because of how those routes are built. `app/[locale]/[[...slug]]`
 * imports each page component and renders it as a child, so the page's own
 * `metadata` export is never consulted — only the catch-all's `generateMetadata`
 * runs. It returned `{}` for every public path, so all sixteen public pages shipped
 * the locale layout's default title: a search engine saw sixteen identical
 * documents, and a shared link showed no description of the actual page.
 *
 * A page's title belongs next to that page, so the entries stay here in one table
 * rather than being spread across the catch-all. The path keys match the `pages`
 * map in the catch-all exactly.
 */
export type PublicPageMeta = {
  title: Record<Locale, string>
  description: Record<Locale, string>
  keywords?: Record<Locale, string[]>
}

const serviceRequestMeta: PublicPageMeta = {
    title: { bg: "Заявка за оферта", de: "Angebot anfragen" },
    description: {
      bg: "Кратка заявка за ток, газ, Kfz застраховка, кредит или SCHUFA ориентация.",
      de: "Kurze Anfrage zu Strom, Gas, Kfz-Versicherung, Kredit oder SCHUFA-Orientierung.",
    },
    keywords: {
      bg: ["заявка за оферта", "ток", "газ", "Kfz застраховка", "SCHUFA"],
      de: ["Angebot anfragen", "Strom", "Gas", "Kfz-Versicherung", "SCHUFA"],
    },
  }

export const publicPageMeta: Readonly<Record<string, PublicPageMeta>> = {
  "": {
    title: {
      // The locale layout's title template appends "· HORIZON by VZG", so the brand
      // must not appear here or the home page would show it twice.
      bg: "Финансов и административен помощник за Германия",
      de: "Finanz- und Verwaltungsassistent für Deutschland",
    },
    description: {
      bg: "Разбери писмата от институциите, подготви отговори, следи срокове и договори. Двуезично, на български и немски, с твоето одобрение за всяко действие.",
      de: "Behördenbriefe verstehen, Antworten vorbereiten, Fristen und Verträge im Blick behalten. Zweisprachig, mit deiner Bestätigung für jede Aktion.",
    },
    keywords: {
      bg: ["българи в Германия", "писма от институции", "помощ Германия", "данъци Германия", "Kindergeld"],
      de: ["Behördenbrief verstehen", "Hilfe Deutschland", "Finanzassistent", "Steuererklärung", "Kindergeld"],
    },
  },
  contact: {
    title: { bg: "Контакт", de: "Kontakt" },
    description: {
      bg: "Пиши ни за въпроси, заявки или сътрудничество. Отговаряме на български и на немски.",
      de: "Schreib uns bei Fragen, Anfragen oder Zusammenarbeit. Wir antworten auf Bulgarisch und Deutsch.",
    },
  },
  kindergeld: {
    title: { bg: "Kindergeld — проверка на правото и подготовка на заявление", de: "Kindergeld – Anspruch prüfen und Antrag vorbereiten" },
    description: {
      bg: "Структурирана проверка за Kindergeld: кой има право, какви документи са нужни и как се подава заявлението в Familienkasse.",
      de: "Strukturierte Prüfung zum Kindergeld: wer anspruchsberechtigt ist, welche Unterlagen nötig sind und wie der Antrag bei der Familienkasse läuft.",
    },
    keywords: {
      bg: ["Kindergeld", "детски надбавки", "Familienkasse", "заявление Kindergeld"],
      de: ["Kindergeld", "Kindergeld beantragen", "Familienkasse", "Kinderzuschlag"],
    },
  },
  anspruch: {
    title: { bg: "Проверка на правото на помощи", de: "Ansprüche prüfen" },
    description: {
      bg: "Провери кои държавни помощи и облекчения отговарят на житейската ти ситуация — Kindergeld, Wohngeld, Bürgergeld и други.",
      de: "Prüfe, welche staatlichen Leistungen und Vergünstigungen zu deiner Lebenssituation passen – Kindergeld, Wohngeld, Bürgergeld und weitere.",
    },
    keywords: {
      bg: ["право на помощи", "Wohngeld", "Bürgergeld", "държавни помощи Германия"],
      de: ["Ansprüche", "Wohngeld", "Bürgergeld", "Sozialleistungen prüfen"],
    },
  },
  "za-nas": {
    title: { bg: "За нас", de: "Über uns" },
    description: {
      bg: "Кои сме ние, как работим и какъв е принципът: ти решаваш, ние подготвяме. Без автоматично изпращане.",
      de: "Wer wir sind, wie wir arbeiten und nach welchem Grundsatz: Du entscheidest, wir bereiten vor. Ohne automatischen Versand.",
    },
  },
  security: {
    title: { bg: "Сигурност и контрол", de: "Sicherheit und Kontrolle" },
    description: {
      bg: "Как пазим документите ти, какво правим с данните и защо нищо не се изпраща без твоето изрично одобрение.",
      de: "Wie wir deine Dokumente schützen, was mit den Daten passiert und warum nichts ohne deine ausdrückliche Bestätigung versendet wird.",
    },
    keywords: {
      bg: ["сигурност", "защита на данни", "GDPR", "контрол над данните"],
      de: ["Sicherheit", "Datenschutz", "DSGVO", "Datenkontrolle"],
    },
  },
  versicherungen: {
    title: { bg: "Застраховки", de: "Versicherungen" },
    description: {
      bg: "Застраховки за живота в Германия — фирмена и автомобилна. Сравнение и заявка, с ясно посочен партньор.",
      de: "Versicherungen für das Leben in Deutschland – Firmen- und Kfz-Versicherung. Vergleich und Anfrage mit klar benanntem Partner.",
    },
    keywords: {
      bg: ["застраховки Германия", "Kfz-Versicherung", "фирмена застраховка"],
      de: ["Versicherungen", "Kfz-Versicherung", "Firmenversicherung"],
    },
  },
  datenschutz: {
    title: { bg: "Политика за поверителност", de: "Datenschutzerklärung" },
    description: {
      bg: "Как събираме, използваме и пазим личните ти данни, на какво основание и какви са правата ти.",
      de: "Wie wir personenbezogene Daten erheben, nutzen und schützen, auf welcher Rechtsgrundlage und welche Rechte du hast.",
    },
  },
  agb: {
    title: { bg: "Общи условия", de: "Allgemeine Geschäftsbedingungen" },
    description: {
      bg: "Условията за ползване на HORIZON by VZG: обхват на услугата, отговорности и ред.",
      de: "Nutzungsbedingungen für HORIZON by VZG: Leistungsumfang, Verantwortlichkeiten und Ablauf.",
    },
  },
  impressum: {
    title: { bg: "Импресум", de: "Impressum" },
    description: {
      bg: "Законно необходимите данни за сайта и носителя на отговорност.",
      de: "Gesetzlich vorgeschriebene Angaben zu diesem Angebot und zur verantwortlichen Stelle.",
    },
  },
  widerruf: {
    title: { bg: "Право на отказ", de: "Widerrufsrecht" },
    description: {
      bg: "Как можеш да се откажеш от услугата и какви са сроковете и последиците.",
      de: "Wie du die Leistung widerrufen kannst und welche Fristen und Folgen gelten.",
    },
  },
  "affiliate-hinweis": {
    title: { bg: "Бележка за партньорски връзки", de: "Affiliate-Hinweis" },
    description: {
      bg: "Ясно посочваме къде има партньорска връзка и как това влияе — или не влияе — на препоръките.",
      de: "Wir benennen klar, wo eine Partnerbeziehung besteht und wie sie Empfehlungen beeinflusst – oder nicht.",
    },
  },
  business: {
    title: { bg: "Фирмен профил на HORIZON", de: "Unternehmensprofil von HORIZON" },
    description: {
      bg: "Създай защитен фирмен профил за дейността си в Германия. Подготви основата за бизнес анализи, административни процеси и E-Rechnung.",
      de: "Erstelle ein geschütztes Unternehmensprofil für deinen Betrieb in Deutschland. Die Grundlage für Betriebsanalysen, Verwaltungsprozesse und E-Rechnung.",
    },
    keywords: {
      bg: ["фирмен профил Германия", "самонает Германия", "бизнес администрация"],
      de: ["Unternehmensprofil Deutschland", "Selbstständige", "Betriebsverwaltung"],
    },
  },
  "service-center": {
    title: { bg: "Услуги на HORIZON", de: "Leistungen von HORIZON" },
    description: {
      bg: "Пет услуги за писма, институции, данъци и помощи, договори и фирмена администрация.",
      de: "Fünf Dienste für Briefe, Behörden, Steuern und Leistungen, Verträge und Unternehmensverwaltung.",
    },
    keywords: {
      bg: ["услуги HORIZON", "какво може HORIZON", "функции", "документи", "данъци", "договори"],
      de: ["HORIZON Leistungen", "was HORIZON kann", "Funktionen", "Dokumente", "Steuern", "Verträge"],
    },
  },
  anfrage: serviceRequestMeta,
  zayavka: serviceRequestMeta,
  pricing: {
    title: { bg: "Планове и цени", de: "Tarife und Preise" },
    description: {
      bg: "Три нива за три продукта: личен, бизнес и екипен. Виж какво включва всяко ниво и поискай оферта — цените се определят при запитване.",
      de: "Drei Stufen für drei Produkte: persönlich, geschäftlich und für Teams. Sieh, was jede Stufe enthält, und frag ein Angebot an — die Preise nennen wir auf Anfrage.",
    },
    keywords: {
      bg: ["цени HORIZON", "планове", "абонамент", "бизнес план"],
      de: ["HORIZON Preise", "Tarife", "Abo", "Business Tarif"],
    },
  },
  "welcome-desk": {
    title: {
      bg: "EU-Workforce Welcome Desk — онбординг на служители от BG/RO",
      de: "EU-Workforce Welcome Desk – Onboarding für Mitarbeitende aus BG/RO",
    },
    description: {
      bg: "Безплатен B2B пилот за онбординг на нови служители от България и Румъния: един обект, до 15 души, 30 дни. Списъци и обяснения на BG/RO/DE, проверка на документи, канал за въпроси с ескалация към HR; данните се пазят криптирано в Supabase.",
      de: "Kostenloser B2B-Pilot für das Onboarding neuer Mitarbeitender aus Bulgarien und Rumänien: ein Standort, bis zu 15 Personen, 30 Tage. Checklisten und Erklärungen in BG/RO/DE, Unterlagen-Check, Fragen-Kanal mit Eskalation an HR; die Daten liegen verschlüsselt in Supabase.",
    },
    keywords: {
      bg: ["онбординг служители Германия", "Zeitarbeit", "Bulgarien Rumänien", "Krankenkasse Anmeldung"],
      de: ["Onboarding Mitarbeitende Deutschland", "Zeitarbeit", "Bulgarien Rumänien", "Krankenkasse Anmeldung"],
    },
  },
  "vp-verse": {
    title: { bg: "VP VERSE — виртуален свят за бизнес и партньорства", de: "VP VERSE — virtuelle Welt für Geschäft und Partnerschaften" },
    description: {
      bg: "Подготви B2B предложение и провери разпределението на приходите с човешко одобрение.",
      de: "Bereiten Sie B2B-Vorschläge und eine Umsatzaufteilung mit menschlicher Freigabe vor.",
    },
    keywords: {
      bg: ["VP VERSE", "B2B предложения", "бизнес партньорства"],
      de: ["VP VERSE", "B2B-Vorschläge", "Geschäftspartnerschaften"],
    },
  },
}

export function publicPageMetaFor(path: string): PublicPageMeta | undefined {
  return publicPageMeta[path]
}

/**
 * Metadata for a public page, with a locale-correct title that does not include
 * the brand. The locale layout's title template appends "· HORIZON by VZG".
 */
export function publicPageMetadata(path: string, locale: string): Metadata {
  const key = path.replace(/^\//, "")
  const meta = publicPageMetaFor(key)
  if (!meta) return {}
  const resolved = isLocale(locale) ? locale : defaultLocale
  return pageMetadata({
    path: path.startsWith("/") ? path : `/${path}`,
    locale: resolved,
    title: meta.title[resolved],
    description: meta.description[resolved],
    keywords: meta.keywords?.[resolved],
  })
}
