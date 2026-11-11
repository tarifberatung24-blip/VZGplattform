import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { AiView } from "@/components/admin/ai-view"
import { getAdmin } from "@/lib/admin/access"
import { toAdminLocale } from "@/lib/admin/locale"
import { loadAi } from "@/lib/admin/ai"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { robots: { index: false, follow: false } }

type Props = { params: Promise<{ locale: string }> }

export default async function AdminAiPage({ params }: Props) {
  const { locale } = await params
  if (locale !== "bg" && locale !== "de") notFound()
  const admin = await getAdmin()
  if (!admin) notFound()
  const data = await loadAi(admin, toAdminLocale(locale))
  return <AiView locale={toAdminLocale(locale)} data={data} />
}
