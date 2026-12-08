import { describe, expect, it } from "vitest"
import { tallyStatuses } from "./overview-tally"

describe("tallyStatuses", () => {
  it("counts per status and distinct owners", () => {
    const rows = [
      { s: "open", o: "a" },
      { s: "open", o: "a" },
      { s: "done", o: "b" },
      { s: "done", o: null },
    ]
    expect(tallyStatuses(rows, (r) => r.s, (r) => r.o)).toEqual({ total: 4, owners: 2, byStatus: { open: 2, done: 2 } })
  })

  it("returns an empty tally for no rows", () => {
    expect(tallyStatuses([], () => "x")).toEqual({ total: 0, owners: 0, byStatus: {} })
  })
})
