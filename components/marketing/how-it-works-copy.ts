import type { Locale } from "@/lib/i18n/dictionaries"
import { horizonNotice } from "@/lib/legal/notices"

// Kept for the reusable connected-path component and its geometry tests.
export type HowItWorksStageId = "understand" | "manage" | "analyze" | "plan"
export type HowItWorksStage = {
  id: HowItWorksStageId
  label: string
  title: string
  body: string
  chips: string[]
  soon?: string
}

export type HowItWorksServiceId = "letter" | "institution" | "tax" | "contract" | "company"

export type HowItWorksService = {
  id: HowItWorksServiceId
  title: string
  line: string
  cta: string
  href: string
}

export type HowItWorksCopy = {
  back: string
  eyebrow: string
  title: string
  intro: string
  services: HowItWorksService[]
  noticeTitle: string
  notice: string
  primaryCta: string
  secondaryCta: string
}

const services: Record<Locale, HowItWorksService[]> = {
  bg: [
    { id: "letter", title: "Писмо или документ", line: "Качи писмото и виж какво иска и докога.", cta: "Отвори", href: "/guide" },
    { id: "institution", title: "Институция", line: "Подготви отговор до служба. Подаването остава твое.", cta: "Отвори", href: "/service-center" },
    { id: "tax", title: "Данъци и помощи", line: "Събери документите за данък, Kindergeld и помощи.", cta: "Отвори", href: "/steuer" },
    { id: "contract", title: "Договор", line: "Следи срока и подготви прекратяване или сравнение.", cta: "Отвори", href: "/vertraege" },
    { id: "company", title: "Фирма", line: "Фирмен профил и заявка за Gewerbe. E-Rechnung предстои.", cta: "Отвори", href: "/business" },
  ],
  de: [
    { id: "letter", title: "Brief oder Dokument", line: "Lade den Brief hoch und sieh Frist und Forderung.", cta: "Öffnen", href: "/guide" },
    { id: "institution", title: "Behörde", line: "Bereite die Antwort an die Stelle vor. Du sendest sie.", cta: "Öffnen", href: "/service-center" },
    { id: "tax", title: "Steuern und Leistungen", line: "Sammle Unterlagen für Steuer, Kindergeld und Leistungen.", cta: "Öffnen", href: "/steuer" },
    { id: "contract", title: "Vertrag", line: "Behalte die Frist und bereite Kündigung oder Vergleich vor.", cta: "Öffnen", href: "/vertraege" },
    { id: "company", title: "Betrieb", line: "Unternehmensprofil und Gewerbeanfrage. E-Rechnung folgt.", cta: "Öffnen", href: "/business" },
  ],
}

export const howItWorksCopy: Record<Locale, HowItWorksCopy> = {
  bg: {
    back: "Към началото",
    eyebrow: "Указател",
    title: "Пет входа",
    intro: "Същите пет услуги като в каталога. Тук са само посоките.",
    services: services.bg,
    noticeTitle: "Важно",
    notice: horizonNotice.bg,
    primaryCta: "Към услугите",
    secondaryCta: "Към началото",
  },
  de: {
    back: "Zur Startseite",
    eyebrow: "Wegweiser",
    title: "Fünf Eingänge",
    intro: "Dieselben fünf Leistungen wie im Katalog. Hier stehen nur die Wege.",
    services: services.de,
    noticeTitle: "Wichtig",
    notice: horizonNotice.de,
    primaryCta: "Zu den Leistungen",
    secondaryCta: "Zur Startseite",
  },
}
