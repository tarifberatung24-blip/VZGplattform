import { describe, expect, it } from "vitest"
import { createStabilityTracker, sessionReducer, type ScanPage } from "./session"
import type { Corners } from "./vision"

const page = (id: string): ScanPage => ({ id, dataUrl: `blob:${id}`, rotation: 0 })

function corners(x: number): Corners {
  return [
    [x, 0],
    [x + 100, 0],
    [x + 100, 100],
    [x, 100],
  ]
}

describe("sessionReducer", () => {
  it("adds, removes and clears pages", () => {
    let pages = sessionReducer([], { type: "add", page: page("a") })
    pages = sessionReducer(pages, { type: "add", page: page("b") })
    expect(pages.map((p) => p.id)).toEqual(["a", "b"])
    pages = sessionReducer(pages, { type: "remove", id: "a" })
    expect(pages.map((p) => p.id)).toEqual(["b"])
    pages = sessionReducer(pages, { type: "clear" })
    expect(pages).toEqual([])
  })

  it("rotates a page in quarter turns", () => {
    let pages = [page("a")]
    for (const expected of [1, 2, 3, 0]) {
      pages = sessionReducer(pages, { type: "rotate", id: "a" })
      expect(pages[0].rotation).toBe(expected)
    }
  })

  it("reorders a page and clamps the target index", () => {
    const pages = [page("a"), page("b"), page("c")]
    expect(sessionReducer(pages, { type: "move", id: "a", to: 2 }).map((p) => p.id)).toEqual(["b", "c", "a"])
    expect(sessionReducer(pages, { type: "move", id: "c", to: 0 }).map((p) => p.id)).toEqual(["c", "a", "b"])
    expect(sessionReducer(pages, { type: "move", id: "a", to: 99 }).map((p) => p.id)).toEqual(["b", "c", "a"])
    expect(sessionReducer(pages, { type: "move", id: "missing", to: 0 })).toBe(pages)
  })
})

describe("createStabilityTracker", () => {
  it("requires a detected quad and a stable streak before firing", () => {
    const tracker = createStabilityTracker(3, 12)
    expect(tracker.update(null, 640)).toBe(false)
    expect(tracker.update(corners(0), 640)).toBe(false)
    expect(tracker.update(corners(0), 640)).toBe(false)
    expect(tracker.update(corners(0), 640)).toBe(true)
  })

  it("resets the streak when the quad moves or disappears", () => {
    const tracker = createStabilityTracker(3, 12)
    tracker.update(corners(0), 640)
    tracker.update(corners(0), 640)
    expect(tracker.update(corners(80), 640)).toBe(false)
    expect(tracker.update(null, 640)).toBe(false)
    expect(tracker.update(corners(80), 640)).toBe(false)
  })

  it("scales tolerance with frame width", () => {
    const tracker = createStabilityTracker(2, 12)
    tracker.update(corners(0), 1280)
    // 20px move is within the doubled tolerance at 1280 wide, so the streak grows.
    expect(tracker.update(corners(20), 1280)).toBe(true)
  })
})
