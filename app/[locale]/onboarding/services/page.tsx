import { guardOnboardingStep } from "@/lib/onboarding/guard"
import { ServicesStep } from "@/components/onboarding/steps"
import { readOnboardingSelection } from "@/lib/onboarding/profile"

export default async function OnboardingServicesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const { userId, previous } = await guardOnboardingStep(locale, "services")
  const selection = await readOnboardingSelection(userId)
  return (
    <ServicesStep
      userId={userId}
      step="services"
      previous={previous}
      initialPriorities={selection.servicePriorities}
      initialNeedText={selection.serviceNeedText}
    />
  )
}
