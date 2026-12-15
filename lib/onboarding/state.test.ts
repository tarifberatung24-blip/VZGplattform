import { describe, expect, it } from "vitest"
import {
  canAccessOnboardingStep,
  completedOnboardingStep,
  firstOnboardingStep,
  isOnboardingCompleted,
  isOnboardingStep,
  nextOnboardingStep,
  onboardingPath,
  onboardingRedirect,
  onboardingSteps,
  postLoginDestination,
  previousOnboardingStep,
  requiresOnboarding,
  resolveOnboardingStep,
} from "./state"

describe("onboarding state resolution", () => {
  it("keeps every known step", () => {
    for (const step of onboardingSteps) expect(resolveOnboardingStep(step)).toBe(step)
  })

  it("falls back to the first step for missing or unknown values", () => {
    for (const value of [null, undefined, "", "  ", "LANGUAGE", "Language", "onboarded", "done", 0, 1, {}, []]) {
      expect(resolveOnboardingStep(value)).toBe(firstOnboardingStep)
    }
  })

  it("never reports a user past onboarding on the basis of unreadable state", () => {
    expect(isOnboardingCompleted(null)).toBe(false)
    expect(isOnboardingCompleted(undefined)).toBe(false)
    expect(isOnboardingCompleted("completed")).toBe(true)
    expect(requiresOnboarding(null)).toBe(true)
    expect(requiresOnboarding("completed")).toBe(false)
  })

  it("recognizes current steps and keeps legacy values working", () => {
    expect(isOnboardingStep("language")).toBe(true)
    expect(isOnboardingStep("services")).toBe(true)
    expect(isOnboardingStep("tour")).toBe(false)
    expect(resolveOnboardingStep("language")).toBe("language")
    expect(resolveOnboardingStep("tour")).toBe("email")
    expect(resolveOnboardingStep("completed")).toBe("completed")
    expect(isOnboardingStep("profile")).toBe(true)
    expect(isOnboardingStep("Profile")).toBe(false)
    expect(isOnboardingStep("tour ")).toBe(false)
    expect(isOnboardingStep(null)).toBe(false)
  })

  it("starts at language then services", () => {
    expect(firstOnboardingStep).toBe("language")
    expect([...onboardingSteps]).toEqual(["language", "services", "profile", "email", "finish", "completed"])
  })
})

describe("onboarding transitions", () => {
  it("advances through the ordered steps and stops at completed", () => {
    expect(nextOnboardingStep("language")).toBe("services")
    expect(nextOnboardingStep("services")).toBe("profile")
    expect(nextOnboardingStep("profile")).toBe("email")
    expect(nextOnboardingStep("email")).toBe("finish")
    expect(nextOnboardingStep("finish")).toBe(completedOnboardingStep)
    expect(nextOnboardingStep(completedOnboardingStep)).toBe(completedOnboardingStep)
  })

  it("reports the resume step and stops at the first step", () => {
    expect(previousOnboardingStep("language")).toBeNull()
    expect(previousOnboardingStep("services")).toBe("language")
    expect(previousOnboardingStep("profile")).toBe("services")
    expect(previousOnboardingStep("finish")).toBe("email")
    expect(previousOnboardingStep(completedOnboardingStep)).toBe("finish")
  })

  it("allows revisiting earlier steps but not skipping ahead", () => {
    expect(canAccessOnboardingStep("services", "language")).toBe(true)
    expect(canAccessOnboardingStep("profile", "services")).toBe(true)
    expect(canAccessOnboardingStep("language", "services")).toBe(false)
    expect(canAccessOnboardingStep("email", "email")).toBe(true)
    expect(canAccessOnboardingStep("email", "finish")).toBe(false)
    expect(canAccessOnboardingStep("finish", completedOnboardingStep)).toBe(false)
    expect(canAccessOnboardingStep(completedOnboardingStep, completedOnboardingStep)).toBe(true)
  })
})

describe("onboarding destinations", () => {
  it("sends completed users to the Control Tower", () => {
    expect(postLoginDestination("completed", "bg")).toBe("/bg/dashboard")
    expect(postLoginDestination("completed", "de")).toBe("/de/dashboard")
  })

  it("resumes incomplete onboarding from the persisted step", () => {
    expect(postLoginDestination("language", "bg")).toBe("/bg/onboarding/language")
    expect(postLoginDestination("services", "de")).toBe("/de/onboarding/services")
    expect(postLoginDestination("profile", "de")).toBe("/de/onboarding/profile")
    expect(postLoginDestination("tour", "bg")).toBe("/bg/onboarding/email")
    expect(postLoginDestination("email", "de")).toBe("/de/onboarding/email")
    expect(postLoginDestination("finish", "de")).toBe("/de/onboarding/finish")
  })

  it("treats missing state as a new user and does not reach the dashboard", () => {
    expect(postLoginDestination(null, "bg")).toBe("/bg/onboarding/language")
    expect(postLoginDestination(undefined, "de")).toBe("/de/onboarding/language")
    expect(postLoginDestination("garbage", "bg")).not.toContain("/dashboard")
  })

  it("renders a path per step and none once completed", () => {
    expect(onboardingPath("language", "bg")).toBe("/bg/onboarding/language")
    expect(onboardingPath("services", "bg")).toBe("/bg/onboarding/services")
    expect(onboardingPath("finish", "de")).toBe("/de/onboarding/finish")
    expect(onboardingPath(completedOnboardingStep, "bg")).toBeNull()
  })
})

describe("onboarding route guard", () => {
  it("redirects completed users away from onboarding", () => {
    expect(onboardingRedirect("completed", "email", "de")).toBe("/de/dashboard")
    expect(onboardingRedirect("completed", "language", "bg")).toBe("/bg/dashboard")
  })

  it("redirects a user forward into their own current step when skipping ahead", () => {
    expect(onboardingRedirect("language", "services", "bg")).toBe("/bg/onboarding/language")
    expect(onboardingRedirect("profile", "email", "bg")).toBe("/bg/onboarding/profile")
    expect(onboardingRedirect("tour", "finish", "de")).toBe("/de/onboarding/email")
    expect(onboardingRedirect("language", "finish", "de")).toBe("/de/onboarding/language")
  })

  it("allows the current step and any earlier step", () => {
    expect(onboardingRedirect("email", "email", "bg")).toBeNull()
    expect(onboardingRedirect("finish", "profile", "bg")).toBeNull()
    expect(onboardingRedirect("finish", "services", "bg")).toBeNull()
    expect(onboardingRedirect("finish", "language", "bg")).toBeNull()
  })

  it("treats unreadable state as the first step", () => {
    expect(onboardingRedirect(null, "language", "bg")).toBeNull()
    expect(onboardingRedirect(null, "services", "bg")).toBe("/bg/onboarding/language")
    expect(onboardingRedirect(null, "email", "de")).toBe("/de/onboarding/language")
  })
})
