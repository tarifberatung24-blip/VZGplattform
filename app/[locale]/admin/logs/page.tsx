import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { LogsView } from "@/components/admin/logs-view"
import { getAdmin } from "@/lib/admin/access"
import { toAdminLocale } from "@/lib/admin/locale"
import { loadLogs } from "@/lib/admin/logs"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { robots: { index: false, follow: false } }

type Props = {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ from?: string; to?: string; action?: string; module?: string; severity?: string; page?: string }>
}

export default async function AdminLogsPage({ params, searchParams }: Props) {
  const { locale } = await params
  if (locale !== "bg" && locale !== "de") notFound()
  const admin = await getAdmin()
  if (!admin) notFound()
  const sp = await searchParams
  const page = Number.parseInt(sp.page ?? "1", 10)
  const result = await loadLogs(admin, { from: sp.from, to: sp.to, action: sp.action, module: sp.module, severity: sp.severity, page: Number.isFinite(page) ? page : 1 })
  return (
    <LogsView
      locale={toAdminLocale(locale)}
      audit={result.audit}
      events={result.events}
      auditTotal={result.auditTotal}
      eventsTotal={result.eventsTotal}
      page={result.page}
      pageSize={result.pageSize}
      filters={{ from: sp.from, to: sp.to, action: sp.action, module: sp.module, severity: sp.severity }}
      error={result.error}
      notConfigured={result.notConfigured}
    />
  )
}
