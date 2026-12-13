import { describe, expect, it } from "vitest"
import { createStabilityTracker, planScanPageSync, sessionReducer, type ScanPage, type SavedPageState } from "./session"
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

describe("planScanPageSync", () => {
  const local = (...ids: string[]) => ids.map((id) => ({ id, rotation: 0 }))

  it("uploads every page the server does not have yet", () => {
    const plan = planScanPageSync(local("a", "b"), {})
    expect(plan.uploads).toEqual([
      { pageKey: "a", position: 1, rotation: 0 },
      { pageKey: "b", position: 2, rotation: 0 },
    ])
    expect(plan.updates).toEqual([])
    expect(plan.deletes).toEqual([])
  })

  it("does nothing when the server already matches", () => {
    const saved: SavedPageState = { a: { position: 1, rotation: 0 }, b: { position: 2, rotation: 0 } }
    expect(planScanPageSync(local("a", "b"), saved)).toEqual({ uploads: [], updates: [], deletes: [] })
  })

  it("reports a reorder as an update, not a re-upload", () => {
    const saved: SavedPageState = { a: { position: 1, rotation: 0 }, b: { position: 2, rotation: 0 } }
    const plan = planScanPageSync(local("b", "a"), saved)
    expect(plan.uploads).toEqual([])
    expect(plan.updates).toEqual([
      { pageKey: "b", position: 1, rotation: 0 },
      { pageKey: "a", position: 2, rotation: 0 },
    ])
  })

  it("reports a rotation change as an update", () => {
    const saved: SavedPageState = { a: { position: 1, rotation: 0 } }
    expect(planScanPageSync([{ id: "a", rotation: 2 }], saved).updates).toEqual([{ pageKey: "a", position: 1, rotation: 2 }])
  })

  it("deletes a key no longer present locally", () => {
    const saved: SavedPageState = { a: { position: 1, rotation: 0 }, b: { position: 2, rotation: 0 } }
    const plan = planScanPageSync(local("a"), saved)
    expect(plan.deletes).toEqual(["b"])
  })
})

describe("createStabilityTracker", () => {
  it("does not capture the same still sheet twice, but captures the next one", () => {
    const tracker = createStabilityTracker(2, 12)
    tracker.update(corners(0), 640)
    expect(tracker.update(corners(0), 640)).toBe(true)
    tracker.hold()
    for (let i = 0; i < 5; i++) expect(tracker.update(corners(0), 640)).toBe(false)
    // The sheet leaves the frame, then a new sheet is held still.
    tracker.update(null, 640)
    tracker.update(corners(0), 640)
    expect(tracker.update(corners(0), 640)).toBe(true)
    tracker.hold()
    // A new sheet placed elsewhere also counts as a new page.
    tracker.update(corners(200), 640)
    expect(tracker.update(corners(200), 640)).toBe(true)
  })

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
