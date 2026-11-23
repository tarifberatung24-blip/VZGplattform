"use client"

import Link from "next/link"
import { BookOpen, CreditCard, FileSignature, type LucideIcon } from "lucide-react"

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
 * The three read-and-prepare services, surfaced on the dashboard.
 *
 * They are public destinations (a letter, a guide, the SCHUFA help) rather than
 * case modules, so they live in their own strip instead of the module grid. On a
 * phone the strip is a horizontal row of tall tap targets, which keeps all three
 * reachable with one thumb and without opening a menu; from `sm` up it becomes a
 * grid. The order is the order a person reaches for them: a letter to send, a
 * guide to understand, the SCHUFA plan to repair.
 */
const quickEntries: readonly QuickEntry[] = [
  {
    id: "learning-center",
    href: "/learning-center",
    Icon: BookOpen,
    title: { bg: "Учебен център", de: "Lernzentrum" },
    detail: { bg: "Функции, наръчник и готови писма по пътеки", de: "Funktionen, Ratgeber und Briefe in Lernpfaden" },
  },
  {
    id: "letters",
    href: "/learning-center#letters",
    Icon: FileSignature,
    title: { bg: "Готови писма", de: "Fertige Briefe" },
    detail: { bg: "Попълни и изтегли готово немско писмо", de: "Fertigen deutschen Brief ausfüllen und laden" },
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
      <div className="paper mt-3 grid grid-cols-3 gap-2 p-3 sm:gap-3 sm:p-4">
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
