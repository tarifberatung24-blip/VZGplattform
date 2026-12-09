import type { Locale } from "@/i18n/routing"
import { LegalDocument, legalPageMetadata } from "@/components/marketing/legal-document"

type Props = { params: Promise<{ locale: Locale }> }

export async function generateMetadata({ params }: Props) {
  const { locale } = await params
  return legalPageMetadata(locale, "impressum")
}

export default async function ImpressumPage({ params }: Props) {
  const { locale } = await params
  return <LegalDocument locale={locale} kind="impressum" />
}
