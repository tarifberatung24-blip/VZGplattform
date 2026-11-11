import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { AgentsView } from "@/components/admin/agents-view"
import { getAdmin } from "@/lib/admin/access"
import { toAdminLocale } from "@/lib/admin/locale"
import { loadAgentRuns } from "@/lib/admin/agents"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { robots: { index: false, follow: false } }

type Props = { params: Promise<{ locale: string }> }

export default async function AdminAgentsPage({ params }: Props) {
  const { locale } = await params
  if (locale !== "bg" && locale !== "de") notFound()
  const admin = await getAdmin()
  if (!admin) notFound()
  const result = await loadAgentRuns(admin)
  return <AgentsView locale={toAdminLocale(locale)} runs={result.runs} error={result.error} notConfigured={result.notConfigured} />
}
