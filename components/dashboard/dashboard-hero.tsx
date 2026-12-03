"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight, CreditCard, FileSearch, FileX2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"

type HeroAction = {
  label: string
  href: string
  Icon: React.ComponentType<{ className?: string }>
}

/**
 * Dashboard hero: one greeting and the three one-click entry points into the
 * most common flows — explaining a letter, cancelling a contract, checking
 * SCHUFA or a debt. Replaces the old top stat cards.
 */
export function DashboardHero({
  firstName,
  claimRequestId,
}: {
  firstName?: string | null
  claimRequestId?: string | null
}) {
  const { locale, t } = useLanguage()
  const de = locale === "de"
  const name = typeof firstName === "string" && firstName.trim() ? firstName.trim() : null
  const [claimMessage, setClaimMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!claimRequestId) return
    let active = true
    void fetch("/api/service-requests/claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId: claimRequestId }),
    }).then(async (response) => {
      if (!active) return
      setClaimMessage(response.ok
        ? (de ? "Der Gast-Fall wurde mit deinem Profil verbunden." : "Гостовият случай е свързан с профила ти.")
        : (de ? "Die Anfrage konnte nicht automatisch verbunden werden." : "Заявката не можа да се свърже автоматично."))
      if (response.ok) window.history.replaceState({}, "", window.location.pathname)
    }).catch(() => {
      if (active) setClaimMessage(de ? "Verbindung fehlgeschlagen." : "Връзката неуспешна.")
    })
    return () => { active = false }
  }, [claimRequestId, de])

  const actions: readonly HeroAction[] = [
    {
      label: t.dashboard.actions.explainLetter,
      href: localizedPath("/documents", locale),
      Icon: FileSearch,
    },
    {
      label: t.dashboard.actions.cancelContract,
      href: localizedPath("/vertraege", locale),
      Icon: FileX2,
    },
    {
      label: t.dashboard.actions.checkSchufa,
      href: localizedPath("/schufa", locale),
      Icon: CreditCard,
    },
  ]

  return (
    <section className="mb-6" aria-labelledby="dashboard-hero-title">
      <div className="flex flex-wrap items-baseline justify-between gap-3 sm:items-end sm:gap-4">
        <div>
          <h1 id="dashboard-hero-title" className="font-display text-[clamp(1.5rem,4vw,2rem)] font-light tracking-[-0.02em] text-foreground">
            {name ? `${t.dashboard.hello}, ${name}!` : `${t.dashboard.hello}!`} {t.dashboard.heroQuestion}
          </h1>
        </div>
        {claimMessage ? (
          <p role="status" className="paper paper-note mt-4 px-4 py-3 text-sm whitespace-pre-line">{claimMessage}</p>
        ) : null}
      </div>
      <div className="mt-6 sm:mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
        {actions.map((action) => (
          <Link key={action.href} href={action.href} className="block">
            <Button asChild variant="default" className="w-full min-h-[72px] flex flex-col items-center justify-center gap-2 sm:flex-row sm:items-start sm:gap-3 sm:px-4 text-left">
              <action.Icon className="size-5 sm:size-6 shrink-0" aria-hidden="true" />
              <span className="font-semibold">{action.label}</span>
            </Button>
          </Link>
        ))}
      </div>
    </section>
  )
}