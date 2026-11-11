import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { LogsView } from "@/components/admin/logs-view"
import { getAdmin } from "@/lib/admin/access"
import { toAdminLocale } from "@/lib/admin/locale"
import { loadLogs } from "@/lib/admin/logs"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { robots: { index: false, follow: false } }

type Props = { params: Promise<{ locale: string }> }

export default async function AdminLogsPage({ params }: Props) {
  const { locale } = await params
  if (locale !== "bg" && locale !== "de") notFound()
  const admin = await getAdmin()
  if (!admin) notFound()
  const { audit, events, error } = await loadLogs(admin)
  return <LogsView locale={toAdminLocale(locale)} audit={audit} events={events} error={error} />
}
