import { describe, expect, it } from "vitest"
import { detectFrame, processPage } from "./process"
import { frameCorners, type Corners } from "./vision"
import { defaultCorners, renderFrame } from "./synth"

const FW = 1280
const FH = 720

describe("detectFrame", () => {
  it("detects the page and reports the scale back to frame coordinates", () => {
    const corners = defaultCorners(FW, FH, 0)
    const frame = renderFrame({ w: FW, h: FH, corners, hand: false, seed: 2 })
    const { quad, scale } = detectFrame({ data: frame.data, w: FW, h: FH, targetWidth: 384 })
    expect(quad).not.toBeNull()
    expect(scale).toBeCloseTo(FW / 384, 0)
    const scaled = (quad as NonNullable<typeof quad>).corners.map(([x, y]) => [x * scale, y * scale])
    const error = Math.max(...corners.map((corner, i) => Math.hypot(corner[0] - scaled[i][0], corner[1] - scaled[i][1])))
    expect(error).toBeLessThan(12)
  })

  it("returns a null quad on a blank frame", () => {
    const data = new Uint8ClampedArray(384 * 216 * 4).fill(120)
    for (let i = 3; i < data.length; i += 4) data[i] = 255
    expect(detectFrame({ data, w: 384, h: 216 }).quad).toBeNull()
  })
})

describe("processPage", () => {
  it("warps, enhances and rotates into a new buffer of the requested size", () => {
    const frame = renderFrame({ w: FW, h: FH, corners: defaultCorners(FW, FH, 1), hand: true, seed: 5 })
    const result = processPage({ data: frame.data, w: FW, h: FH, corners: defaultCorners(FW, FH, 1), mode: "gray", rot: 1, maxSide: 600 })
    expect(result.data.length).toBe(result.w * result.h * 4)
    // A 90° rotation swaps width and height relative to the unrotated warp.
    const straight = processPage({ data: frame.data, w: FW, h: FH, corners: defaultCorners(FW, FH, 1), mode: "gray", maxSide: 600 })
    expect(result.w).toBe(straight.h)
    expect(result.h).toBe(straight.w)
  })

  it("uses the full frame when the quad is the frame rectangle", () => {
    const frame = renderFrame({ w: 320, h: 240, corners: frameCorners(320, 240) as Corners, hand: false, seed: 3 })
    const result = processPage({ data: frame.data, w: 320, h: 240, corners: frameCorners(320, 240), mode: "original", maxSide: 320 })
    expect(result.w).toBe(320)
    expect(result.h).toBe(240)
  })
})
