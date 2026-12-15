import { beforeEach, describe, expect, it, vi } from "vitest"

const state = vi.hoisted(() => ({
  user: { id: "user-1" } as { id: string } | null,
  upsert: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  select: vi.fn(),
  maybeSingle: vi.fn(),
}))

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    from: () => ({
      upsert: async (payload: unknown) => {
        state.upsert(payload)
        return { error: null }
      },
      update: (payload: unknown) => {
        state.update(payload)
        return {
          eq: (...args: unknown[]) => {
            state.eq(...args)
            return {
              select: () => ({
                maybeSingle: async () => {
                  state.maybeSingle()
                  return { data: { id: "user-1" }, error: null }
                },
              }),
            }
          },
        }
      },
    }),
  }),
}))

import {
  completeOnboarding,
  saveOnboardingServices,
  selectOnboardingLanguage,
} from "./actions"
import { SERVICE_NEED_TEXT_MAX } from "./limits"

beforeEach(() => {
  state.user = { id: "user-1" }
  state.upsert.mockClear()
  state.update.mockClear()
  state.eq.mockClear()
  state.select.mockClear()
  state.maybeSingle.mockClear()
})

describe("selectOnboardingLanguage", () => {
  it("accepts only bg/de and stores locale plus the next step", async () => {
    expect(await selectOnboardingLanguage("en")).toEqual({ ok: false, error: "INVALID_LOCALE" })
    expect(state.upsert).not.toHaveBeenCalled()
    expect(await selectOnboardingLanguage("de")).toEqual({ ok: true })
    expect(state.upsert).toHaveBeenCalledWith({
      id: "user-1",
      locale: "de",
      preferred_language: "de",
      onboarding_step: "services",
    })
  })

  it("refuses an unauthenticated caller", async () => {
    state.user = null
    expect(await selectOnboardingLanguage("bg")).toEqual({ ok: false, error: "UNAUTHORIZED" })
  })
})

describe("saveOnboardingServices", () => {
  it("validates ids against the catalog, max four, and a known need", async () => {
    expect(await saveOnboardingServices({ priorities: ["dashboard"], needText: "" })).toEqual({ ok: false, error: "INVALID_SERVICES" })
    expect(await saveOnboardingServices({ priorities: ["contracts", "contracts"], needText: "" })).toEqual({ ok: false, error: "INVALID_SERVICES" })
    expect(await saveOnboardingServices({ priorities: ["contracts", "steuer", "inkasso", "schufa", "guide"], needText: "" })).toEqual({ ok: false, error: "INVALID_SERVICES" })
    expect(await saveOnboardingServices({ priorities: [], needText: "   " })).toEqual({ ok: false, error: "NEED_REQUIRED" })
    expect(await saveOnboardingServices({ priorities: ["contracts"], needText: "x".repeat(SERVICE_NEED_TEXT_MAX + 1) })).toEqual({ ok: false, error: "NEED_TOO_LONG" })
    expect(state.update).not.toHaveBeenCalled()
  })

  it("stores ordered priorities and the free text, then advances to profile", async () => {
    expect(await saveOnboardingServices({ priorities: ["contracts", "steuer"], needText: "  Hilfe beim Vertrag  " })).toEqual({ ok: true })
    expect(state.update).toHaveBeenCalledWith(expect.objectContaining({
      service_priorities: ["contracts", "steuer"],
      service_need_text: "Hilfe beim Vertrag",
      onboarding_step: "profile",
    }))
    expect(state.eq).toHaveBeenCalledWith("id", "user-1")
    expect(state.maybeSingle).toHaveBeenCalled()
  })
})

describe("completeOnboarding", () => {
  it("marks the caller's own profile complete", async () => {
    expect(await completeOnboarding()).toEqual({ ok: true })
    expect(state.update).toHaveBeenCalledWith({ onboarding_step: "completed" })
    expect(state.eq).toHaveBeenCalledWith("id", "user-1")
  })
})
