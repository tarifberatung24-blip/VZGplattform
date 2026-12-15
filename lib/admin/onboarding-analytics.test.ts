vi.mock("server-only", () => ({}))
import { describe, expect, it, vi } from "vitest"
import { aggregateServicePriorities } from "./onboarding-analytics"

describe("aggregateServicePriorities", () => {
  it("counts each service by rank and ignores free text and unknown values", () => {
    const stats = aggregateServicePriorities([
      { service_priorities: ["contracts", "steuer", "inkasso"] },
      { service_priorities: ["contracts"] },
      { service_priorities: ["unknown", "contracts", "contracts"] },
      { service_priorities: null },
      { service_priorities: [] },
    ])
    expect(stats.profilesWithSelection).toBe(3)
    expect(stats.totalSelections).toBe(5)
    expect(stats.byService).toEqual({ contracts: 3, steuer: 1, inkasso: 1 })
    expect(stats.byServicePriority.contracts).toEqual([3, 0, 0, 0])
    expect(stats.byServicePriority.steuer).toEqual([0, 1, 0, 0])
    expect(stats.byServicePriority.inkasso).toEqual([0, 0, 1, 0])
    expect(stats.byPriority).toEqual([3, 1, 1, 0])
  })

  it("caps at four priorities per profile", () => {
    const stats = aggregateServicePriorities([
      { service_priorities: ["contracts", "steuer", "inkasso", "schufa", "guide"] },
    ])
    expect(stats.totalSelections).toBe(4)
    expect(stats.byService.guide).toBeUndefined()
    expect(stats.byPriority).toEqual([1, 1, 1, 1])
  })
})
