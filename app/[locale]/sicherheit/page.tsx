import { notFound } from "next/navigation"
import { isLocale } from "@/lib/i18n/dictionaries"
import { FraudProtectionPage, fraudProtectionMetadata } from "@/components/marketing/fraud-protection-page"

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props) {
  const { locale } = await params
  if (!isLocale(locale)) return {}
  return fraudProtectionMetadata(locale)
}

export default async function SicherheitPage({ params }: Props) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  return <FraudProtectionPage locale={locale} />
}
