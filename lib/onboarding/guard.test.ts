import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

const redirect = vi.fn((url: string): never => {
  throw new Error(`REDIRECT:${url}`)
})
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }))

const readOnboardingStep = vi.fn()
vi.mock("./profile", () => ({ readOnboardingStep: () => readOnboardingStep() }))
vi.mock("@/lib/supabase/auth-routing", () => ({
  localizedLoginPath: (locale: string, next: string) => `/${locale}/auth/login?next=${encodeURIComponent(next)}`,
}))

import { guardOnboardingStep, onboardingStepDestination } from "./guard"

beforeEach(() => {
  redirect.mockClear()
  readOnboardingStep.mockReset()
})

describe("guardOnboardingStep", () => {
  it("sends an unauthenticated visitor to login with a return path", async () => {
    readOnboardingStep.mockResolvedValue({ user: null, step: "language" })
    await expect(guardOnboardingStep("de", "services")).rejects.toThrow("REDIRECT:/de/auth/login?next=%2Fde%2Fonboarding%2Fservices")
    expect(redirect).toHaveBeenCalledWith("/de/auth/login?next=%2Fde%2Fonboarding%2Fservices")
  })

  it("never sends a completed account back into onboarding", async () => {
    readOnboardingStep.mockResolvedValue({ user: { id: "u1" }, step: "completed" })
    await expect(guardOnboardingStep("bg", "language")).rejects.toThrow("REDIRECT:/bg/dashboard")
  })

  it("redirects ahead when a step is skipped", async () => {
    readOnboardingStep.mockResolvedValue({ user: { id: "u1" }, step: "language" })
    await expect(guardOnboardingStep("bg", "services")).rejects.toThrow("REDIRECT:/bg/onboarding/language")
  })

  it("allows the current step and returns the previous step", async () => {
    readOnboardingStep.mockResolvedValue({ user: { id: "u1" }, step: "services" })
    await expect(guardOnboardingStep("de", "services")).resolves.toEqual({ userId: "u1", previous: "language" })
  })
})

describe("onboardingStepDestination", () => {
  it("routes by persisted state and keeps completed users out", async () => {
    readOnboardingStep.mockResolvedValue({ user: null, step: "language" })
    await expect(onboardingStepDestination("de")).resolves.toBe("/de/auth/login?next=%2Fde%2Fonboarding")
    readOnboardingStep.mockResolvedValue({ user: { id: "u1" }, step: "language" })
    await expect(onboardingStepDestination("bg")).resolves.toBe("/bg/onboarding/language")
    readOnboardingStep.mockResolvedValue({ user: { id: "u1" }, step: "completed" })
    await expect(onboardingStepDestination("de")).resolves.toBe("/de/dashboard")
  })
})
