"use client"

import Link from "next/link"
import { CreditCard, FileSignature, type LucideIcon } from "lucide-react"

import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"

type QuickEntry = {
  id: string
  href: string
  Icon: LucideIcon
  title: { bg: string; de: string }
  detail: { bg: string; de: string }
}

/**
 * The two read-and-prepare services, surfaced on the dashboard.
 *
 * They sit apart from the case modules, so they live in their own strip. The
 * letter-preparation workflow comes first, followed by SCHUFA help.
 */
const quickEntries: readonly QuickEntry[] = [
  {
    id: "letters",
    href: "/email-generator",
    Icon: FileSignature,
    title: { bg: "Подготви писмо", de: "Brief vorbereiten" },
    detail: { bg: "Създай немска чернова с превод", de: "Einen deutschen Entwurf mit Übersetzung erstellen" },
  },
  {
    id: "schufa",
    href: "/schufa",
    Icon: CreditCard,
    title: { bg: "Шуфа помощ", de: "SCHUFA-Hilfe" },
    detail: { bg: "Безплатна справка и план за подобрение", de: "Kostenlose Auskunft und Plan zur Verbesserung" },
  },
]

export function QuickServices() {
  const { locale } = useLanguage()
  const de = locale === "de"

  return (
    <section className="mt-5" aria-labelledby="horizon-quick-services">
      <h2 id="horizon-quick-services" className="text-lg font-semibold tracking-tight">
        {de ? "Schnellzugriff" : "Бърз достъп"}
      </h2>
      <div className="paper mt-3 grid grid-cols-2 gap-2 p-3 sm:gap-3 sm:p-4">
        {quickEntries.map(({ id, href, Icon, title, detail }) => (
          <Link
            key={id}
            href={localizedPath(href, locale)}
            className="flex min-w-0 flex-col items-center gap-2 rounded-2xl px-1 py-2 text-center transition-colors hover:bg-white/[0.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:flex-row sm:items-center sm:gap-3 sm:px-3 sm:text-left"
          >
            <span className="quick-action-orb shrink-0">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <span className="block min-w-0">
              <span className="block text-xs font-semibold leading-snug sm:text-sm">{title[locale]}</span>
              <span className="mt-0.5 hidden text-[11px] text-muted-foreground sm:block">{detail[locale]}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
