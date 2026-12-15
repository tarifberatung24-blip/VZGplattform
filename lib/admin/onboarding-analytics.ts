import "server-only"
import { createJourneyDb } from "@/lib/journey/db"
import { onboardingServices } from "@/lib/navigation/service-catalog"
import type { AdminIdentity } from "./access"
import { recordAdminAudit } from "./audit"

export type OnboardingPriorityCounts = [number, number, number, number]

export type OnboardingPriorityStats = {
  /** Number of profiles that ranked each service at any position. */
  byService: Record<string, number>
  /** Per service, how many placed it at priority 1, 2, 3, 4. */
  byServicePriority: Record<string, OnboardingPriorityCounts>
  /** Across all services, how many selections sit at each priority. */
  byPriority: OnboardingPriorityCounts
  profilesWithSelection: number
  totalSelections: number
  error: string | null
  notConfigured: boolean
}

const emptyPriorities = (): OnboardingPriorityCounts => [0, 0, 0, 0]

/**
 * Counts service ids by rank only. The free-text need is never read here, so no
 * narrative content enters the admin analytics surface.
 */
export function aggregateServicePriorities(
  rows: ReadonlyArray<{ service_priorities?: unknown }>,
  allowedIds: ReadonlySet<string> = new Set(onboardingServices.map((entry) => entry.id)),
): Omit<OnboardingPriorityStats, "error" | "notConfigured"> {
  const byService: Record<string, number> = {}
  const byServicePriority: Record<string, OnboardingPriorityCounts> = {}
  const byPriority = emptyPriorities()
  let profilesWithSelection = 0
  let totalSelections = 0

  for (const row of rows) {
    if (!Array.isArray(row.service_priorities)) continue
    const seen = new Set<string>()
    const priorities = row.service_priorities
      .filter((value): value is string => typeof value === "string" && allowedIds.has(value) && !seen.has(value) && Boolean(seen.add(value)))
      .slice(0, 4)
    if (priorities.length === 0) continue
    profilesWithSelection += 1
    priorities.forEach((id, index) => {
      byService[id] = (byService[id] ?? 0) + 1
      byServicePriority[id] ??= emptyPriorities()
      byServicePriority[id][index] += 1
      byPriority[index] += 1
      totalSelections += 1
    })
  }

  return { byService, byServicePriority, byPriority, profilesWithSelection, totalSelections }
}

export async function loadOnboardingServiceStats(admin: AdminIdentity): Promise<OnboardingPriorityStats> {
  const db = createJourneyDb()
  if (!db) {
    return {
      byService: {},
      byServicePriority: {},
      byPriority: emptyPriorities(),
      profilesWithSelection: 0,
      totalSelections: 0,
      error: null,
      notConfigured: true,
    }
  }

  const { data, error } = await db
    .from("profiles")
    .select("service_priorities")
    .not("service_priorities", "is", null)
    .limit(5000)
  if (error) {
    return {
      byService: {},
      byServicePriority: {},
      byPriority: emptyPriorities(),
      profilesWithSelection: 0,
      totalSelections: 0,
      error: error.message,
      notConfigured: false,
    }
  }

  await recordAdminAudit(db, admin, "admin.view_onboarding_services", { profiles: (data ?? []).length })
  return {
    ...aggregateServicePriorities((data ?? []) as Array<{ service_priorities?: unknown }>),
    error: null,
    notConfigured: false,
  }
}
