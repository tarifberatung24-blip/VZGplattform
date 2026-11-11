import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { ConnectorsView } from "@/components/admin/connectors-view"
import { SmtpConnectorForm } from "@/components/admin/smtp-connector-form"
import { getAdmin } from "@/lib/admin/access"
import { toAdminLocale } from "@/lib/admin/locale"
import { loadConnectors } from "@/lib/admin/connectors"
import { loadSmtpConnector } from "@/lib/horizon/connectors/store"
import { resolveSmtpConfig } from "@/lib/horizon/connectors/store"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { robots: { index: false, follow: false } }

type Props = { params: Promise<{ locale: string }> }

export default async function AdminConnectorsPage({ params }: Props) {
  const { locale } = await params
  if (locale !== "bg" && locale !== "de") notFound()
  const admin = await getAdmin()
  if (!admin) notFound()
  const [data, saved, resolved] = await Promise.all([
    loadConnectors(admin),
    loadSmtpConnector(),
    resolveSmtpConfig(),
  ])
  return (
    <ConnectorsView
      locale={toAdminLocale(locale)}
      data={data}
      smtpEditor={
        <SmtpConnectorForm
          locale={toAdminLocale(locale)}
          initialFields={saved?.fields ?? null}
          hasSecret={saved?.hasSecret ?? false}
          source={resolved.source}
        />
      }
    />
  )
}
