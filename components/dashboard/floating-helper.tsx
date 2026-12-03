"use client"

import Link from "next/link"
import { Mail } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"

/**
 * Subtle floating help button, bottom-right of the dashboard. Opens the
 * assistant (Помощник / guide) route for users who do not know where to start.
 */
export function FloatingHelperCta() {
  const { locale, t } = useLanguage()
  return (
    <Link
      href={localizedPath("/guide", locale)}
      className="fixed bottom-6 right-6 z-40 flex flex-col items-center"
    >
      <Button
        variant="outline"
        size="sm"
        className="min-w-[220px] sm:min-w-[260px] flex items-center gap-2 text-sm bg-background/90 border border-white/20 text-slate-300 hover:bg-white/10 hover:text-white"
        aria-label={t.dashboard.floatingHelper}
      >
        <Mail className="size-4 shrink-0" aria-hidden="true" />
        <span>{t.dashboard.floatingHelper}</span>
      </Button>
    </Link>
  )
}