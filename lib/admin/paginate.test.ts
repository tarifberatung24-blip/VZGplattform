import { describe, expect, it } from "vitest"
import { fetchAllRows, tallyBy } from "./paginate"

function source(total: number) {
  const calls: Array<[number, number]> = []
  const page = async (from: number, to: number) => {
    calls.push([from, to])
    const rows = Array.from({ length: Math.max(0, Math.min(to, total - 1) - from + 1) }, (_, i) => ({ n: from + i }))
    return { data: rows, error: null }
  }
  return { page, calls }
}

describe("fetchAllRows", () => {
  it("reads past the 1000-row API cap", async () => {
    const { page, calls } = source(2500)
    const result = await fetchAllRows(page)
    expect(result.rows).toHaveLength(2500)
    expect(result.truncated).toBe(false)
    expect(calls).toEqual([[0, 999], [1000, 1999], [2000, 2999]])
  })

  it("flags truncation at the max", async () => {
    const { page } = source(5000)
    const result = await fetchAllRows(page, 2000)
    expect(result.rows).toHaveLength(2000)
    expect(result.truncated).toBe(true)
  })

  it("returns null rows on error instead of an empty list", async () => {
    const result = await fetchAllRows(async () => ({ data: null, error: { message: "boom" } }))
    expect(result).toEqual({ rows: null, error: "boom", truncated: false })
  })

  it("tallies by key", () => {
    expect(tallyBy([{ k: "a" }, { k: "b" }, { k: "a" }], (r) => r.k)).toEqual({ a: 2, b: 1 })
  })
})
