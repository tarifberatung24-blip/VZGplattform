import { beforeEach, describe, expect, it, vi } from "vitest"
import { isWelcomeDeskScope, resetCaseModuleStateForTests, withModuleColumn } from "./case-module"

beforeEach(() => resetCaseModuleStateForTests())

describe("isWelcomeDeskScope (audit L8)", () => {
  it("trusts the column when present, even if the title was renamed", () => {
    expect(isWelcomeDeskScope({ title: "renamed", module: "welcome_desk" })).toBe(true)
    expect(isWelcomeDeskScope({ title: "Welcome Desk · Ana", module: "general" })).toBe(false)
  })
  it("falls back to the title prefix when the column does not exist yet", () => {
    expect(isWelcomeDeskScope({ title: "Welcome Desk · Ana" })).toBe(true)
    expect(isWelcomeDeskScope({ title: "Other" })).toBe(false)
  })
})

describe("withModuleColumn", () => {
  it("retries without the column when it is missing, then skips the first attempt", async () => {
    const run = vi.fn(async (has: boolean) => has
      ? { data: null, error: { code: "42703", message: 'column cases.module does not exist' } }
      : { data: [1], error: null })
    expect((await withModuleColumn(run)).data).toEqual([1])
    expect(run.mock.calls.map((c) => c[0])).toEqual([true, false])
    await withModuleColumn(run)
    expect(run.mock.calls.map((c) => c[0])).toEqual([true, false, false])
  })
  it("returns other errors untouched", async () => {
    const run = vi.fn(async () => ({ data: null, error: { code: "XX000", message: "boom" } }))
    expect((await withModuleColumn(run)).error?.message).toBe("boom")
    expect(run).toHaveBeenCalledTimes(1)
  })
})
