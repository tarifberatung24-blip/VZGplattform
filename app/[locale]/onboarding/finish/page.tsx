import { guardOnboardingStep } from "@/lib/onboarding/guard"
import { FinishStep } from "@/components/onboarding/steps"
import { readOnboardingSelection } from "@/lib/onboarding/profile"

export default async function OnboardingFinishPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const { userId, previous } = await guardOnboardingStep(locale, "finish")
  const selection = await readOnboardingSelection(userId)
  return (
    <FinishStep
      userId={userId}
      step="finish"
      previous={previous}
      firstPriority={selection.servicePriorities[0] ?? null}
    />
  )
}
