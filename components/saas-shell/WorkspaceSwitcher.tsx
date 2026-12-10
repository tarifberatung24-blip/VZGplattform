"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { agencyHref, type AgencyAccess } from "@/lib/welcome-desk/workspace-access"

type AgencyKind = AgencyAccess["kind"]

/**
 * "Personal" / "Agency" switch. The Agency tab appears only when the server says
 * the person has a real organization membership (worker or staff). Until then,
 * and on any error, only "Personal" is shown. Every agency route re-checks the
 * membership on the server, so this is presentation, not the gate.
 */
export function WorkspaceSwitcher({ agencyActive }: { agencyActive: boolean }) {
  const { locale, t } = useLanguage()
  const [agency, setAgency] = useState<AgencyKind>("none")

  useEffect(() => {
    let active = true
    fetch("/api/horizon/workspace-access", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { agency?: unknown } | null) => {
        if (!active) return
        setAgency(body?.agency === "worker" || body?.agency === "staff" ? body.agency : "none")
      })
      .catch(() => { if (active) setAgency("none") })
    return () => { active = false }
  }, [])

  const target = agencyHref(agency)
  const tab = (isActive: boolean) =>
    `flex h-9 items-center justify-center rounded-lg text-xs font-semibold transition-colors ${isActive ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"}`

  return (
    <div className="px-3 pt-3">
      <div className="mb-3 flex h-10 items-center px-1">
        <span className="truncate text-[13px] font-bold tracking-[0.08em] text-slate-900">HORIZON by VZG</span>
      </div>
      {target ? (
        <div className="grid grid-cols-2 rounded-xl border border-slate-200 bg-white p-1">
          <Link href={localizedPath("/dashboard", locale)} className={tab(!agencyActive)}>{t.agency.tabs.personal}</Link>
          <Link href={localizedPath(target, locale)} className={tab(agencyActive)}>{t.agency.tabs.agency}</Link>
        </div>
      ) : null}
    </div>
  )
}
