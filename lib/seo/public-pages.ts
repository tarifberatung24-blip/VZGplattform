import type { Metadata } from "next"
import { defaultLocale, isLocale, type Locale } from "@/lib/i18n/dictionaries"
import { pageMetadata } from "./metadata"

/**
 * Titles and descriptions for the public pages rendered by the localized catch-all.
 *
 * This table exists because of how those routes are built. `app/[locale]/[[...slug]]`
 * imports each page component and renders it as a child, so the page's own
 * `metadata` export is never consulted — only the catch-all's `generateMetadata` runs.
 * A page's title belongs next to that page, so the entries stay here in one table.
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
      bg: "VZG CONSULT разработва HORIZON — платформа за административни и бизнес процеси в Германия.",
      de: "VZG CONSULT entwickelt HORIZON — eine Plattform für Verwaltungs- und Geschäftsprozesse in Deutschland.",
    },
  },
  "welcome-desk": {
    title: {
      bg: "Онбординг на служители в Германия | EU-Workforce Welcome Desk",
      de: "Mitarbeiter-Onboarding in Deutschland | EU-Workforce Welcome Desk",
    },
    description: {
      bg: "B2B пилот за Personaldienstleister и работодатели: кандидатски документи с HR преглед, onboarding checklist и комуникация на BG/RO/DE. Един обект, до 15 души, 30 дни.",
      de: "B2B-Pilot für Personaldienstleister und Arbeitgeber: Kandidatenunterlagen mit HR-Prüfung, Onboarding-Checkliste und Kommunikation in BG/RO/DE. Ein Standort, bis zu 15 Personen, 30 Tage.",
    },
    keywords: {
      bg: ["онбординг служители Германия", "кандидатски документи", "Zeitarbeit", "работници България Румъния", "HR onboarding"],
      de: ["Mitarbeiter-Onboarding Deutschland", "Kandidatenunterlagen", "Zeitarbeit", "Mitarbeitende Bulgarien Rumänien", "HR Onboarding"],
    },
  },
}
