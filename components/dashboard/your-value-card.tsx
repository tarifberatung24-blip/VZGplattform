"use client"

import Link from "next/link"
import { CalendarClock, PiggyBank, Zap } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DeskCard } from "@/components/ui/desk"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { formatMoney, formatShortDate } from "@/lib/dashboard/contracts-data"
import type { YourValue } from "@/lib/value/your-value"
import type { GrundversorgungMatch } from "@/lib/value/grundversorgung"
import { BrandText } from "@/components/brand/horizon-wordmark"

export type YourValueCardProps = {
  value: YourValue
  grundversorgung: GrundversorgungMatch[]
}

/**
 * "Your value": upcoming deadlines HORIZON watches, evidenced savings and the
 * Grundversorgungs-Check. Every number comes from confirmed data; a saving
 * appears only after a confirmed switch to a lower price.
 */
export function YourValueCard({ value, grundversorgung }: YourValueCardProps) {
  const { locale } = useLanguage()
  const de = locale === "de"
  const money = (amount: number) => formatMoney(amount, locale)
  const nextDate = formatShortDate(value.nextDeadline, locale)

  const metrics = [
    {
      icon: CalendarClock,
      label: de ? "Fristen (90 Tage)" : "Срокове (90 дни)",
      value: String(value.upcomingDeadlines),
      note: nextDate ? (de ? `Nächste: ${nextDate}` : `Следващ: ${nextDate}`) : de ? "Keine Frist" : "Няма срок",
    },
    {
      icon: PiggyBank,
      label: de ? "Ersparnis pro Jahr" : "Спестяване годишно",
      value: value.securedAnnualSavings + value.realizedAnnualSavings > 0 ? money(value.securedAnnualSavings + value.realizedAnnualSavings) : "–",
      note: value.realizedAnnualSavings > 0
        ? de ? `Wirksam: ${money(value.realizedAnnualSavings)}` : `В сила: ${money(value.realizedAnnualSavings)}`
        : de ? "Noch nicht bestätigt." : "Още не е потвърдено.",
    },
  ]

  return (
    <DeskCard className="p-4">
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500">{de ? "Dein Nutzen" : "Твоята стойност"}</p>
      <h2 className="mt-1 text-lg font-semibold tracking-tight"><BrandText text={de ? "Was HORIZON für dich im Blick behält" : "Какво HORIZON следи за теб"} /></h2>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {metrics.map(({ icon: Icon, label, value: metric, note }) => <article key={label} className="rounded-lg bg-slate-50 p-3">
          <div className="flex items-center gap-2"><Icon className="size-4 text-slate-500" aria-hidden="true" /><p className="text-xs font-medium text-slate-500">{label}</p></div>
          <p className="mt-2 text-xl font-semibold tracking-tight tabular-nums">{metric}</p>
          <p className="mt-0.5 text-xs text-slate-400">{note}</p>
        </article>)}
      </div>

      {grundversorgung.length > 0
        ? <div className="mt-3 space-y-2">
          {grundversorgung.map((match) => <div key={match.id} className="rounded-lg border border-slate-200 p-3">
            <div className="flex items-start gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-slate-900 text-white"><Zap className="size-4" aria-hidden="true" /></span>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{de
                  ? `„${match.title}“ läuft in der Grundversorgung`
                  : `„${match.title}“ е на Grundversorgung`}</p>
                <p className="mt-1 text-sm text-slate-500">{de
                  ? "Meist der teuerste Tarif. Kündbar mit zwei Wochen Frist."
                  : "Обикновено най-скъпата тарифа. Прекратяване с две седмици."}</p>
                <Button asChild size="sm" className="mt-2"><Link href={`${localizedPath("/vertraege", locale)}?optimize=${encodeURIComponent(match.id)}`}>{de ? "Tarif prüfen" : "Провери тариф"}</Link></Button>
              </div>
            </div>
          </div>)}
        </div>
        : <p className="mt-3 text-sm text-slate-500">{de
          ? "Steht „Grundversorgung“ auf der Rechnung? Lade sie hoch."
          : "Пише ли „Grundversorgung“ на сметката? Качи я."}{" "}
          <Link className="font-medium text-slate-900 underline-offset-4 hover:underline" href={localizedPath("/vertraege", locale)}>{de ? "Hochladen" : "Качи"}</Link>
        </p>}

      <p className="mt-3 text-xs text-slate-400">{de
        ? "Ersparnis erst, wenn der Wechsel zu einem niedrigeren Preis bestätigt ist."
        : "Спестяване само след като смяната към по-ниска цена е потвърдена."}</p>
    </DeskCard>
  )
}
