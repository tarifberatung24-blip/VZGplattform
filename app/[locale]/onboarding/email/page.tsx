import { guardOnboardingStep } from "@/lib/onboarding/guard"
import { EmailStep } from "@/components/onboarding/steps"
import { loadEmailConnection } from "@/lib/horizon/email/connection"

export default async function OnboardingEmailPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const { userId, previous } = await guardOnboardingStep(locale, "email")
  const connection = await loadEmailConnection()
  return <EmailStep userId={userId} step="email" previous={previous} connection={connection} />
}
