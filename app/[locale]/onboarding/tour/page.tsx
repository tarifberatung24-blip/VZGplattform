import { redirect } from "next/navigation"
import { onboardingStepDestination } from "@/lib/onboarding/guard"

export default async function LegacyOnboardingTourPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  redirect(await onboardingStepDestination(locale))
}
