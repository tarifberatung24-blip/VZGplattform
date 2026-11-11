import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { EmailsView } from "@/components/admin/emails-view"
import { getAdmin } from "@/lib/admin/access"
import { toAdminLocale } from "@/lib/admin/locale"
import { loadEmails } from "@/lib/admin/emails"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { robots: { index: false, follow: false } }

type Props = { params: Promise<{ locale: string }> }

export default async function AdminEmailsPage({ params }: Props) {
  const { locale } = await params
  if (locale !== "bg" && locale !== "de") notFound()
  const admin = await getAdmin()
  if (!admin) notFound()
  const data = await loadEmails(admin)
  return <EmailsView locale={toAdminLocale(locale)} data={data} />
}
