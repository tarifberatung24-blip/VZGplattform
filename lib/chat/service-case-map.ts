import type { CaseIntentValue, CaseModule } from "@/lib/horizon/case/contract"
import { isOnboardingServiceId } from "@/lib/navigation/service-catalog"

export type ServiceCaseMapping = {
  module: CaseModule
  intent: CaseIntentValue
}

const DEFAULT_MAPPING: ServiceCaseMapping = { module: "general", intent: "explanation" }

const SERVICE_CASE_MAP: Record<string, ServiceCaseMapping> = {
  contracts: { module: "contract_management", intent: "cancellation" },
  steuer: { module: "steuererklaerung", intent: "explanation" },
  documents: { module: "unterlagen_erklaeren", intent: "explanation" },
}

/** The case module/intent for an onboarding service; unknown services stay general. */
export function serviceCaseMapping(serviceId: string | null | undefined): ServiceCaseMapping {
  if (!serviceId || !isOnboardingServiceId(serviceId)) return DEFAULT_MAPPING
  return SERVICE_CASE_MAP[serviceId] ?? DEFAULT_MAPPING
}
