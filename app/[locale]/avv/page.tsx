import { notFound } from "next/navigation"
import { isLocale } from "@/lib/i18n/dictionaries"
import { LegalDocument, legalPageMetadata } from "@/components/marketing/legal-document"

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props) {
  const { locale } = await params
  if (!isLocale(locale)) return {}
  return legalPageMetadata(locale, "avv")
}

export default async function AvvPage({ params }: Props) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  return <LegalDocument locale={locale} kind="avv" />
}
