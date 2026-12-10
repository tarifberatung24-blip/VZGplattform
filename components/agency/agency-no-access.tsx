"use client"

import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { DeskCard, DeskPageHeader, deskPage, deskRail } from "@/components/ui/desk"

/** Shown instead of the Welcome Desk to a signed-in person without a staff membership. */
export function AgencyNoAccess() {
  const { locale, t } = useLanguage()
  return (
    <div className={deskPage}>
      <div className={cn(deskRail, "space-y-4")}>
        <DeskPageHeader title={t.agency.noAccess.title} description={t.agency.noAccess.description} />
        <DeskCard className="p-0">
          <Link href={localizedPath("/dashboard", locale)} className="flex items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50">
            {t.agency.noAccess.back}
            <ArrowRight className="size-4 text-slate-400" aria-hidden="true" />
          </Link>
        </DeskCard>
      </div>
    </div>
  )
}
