import { describe, expect, it } from "vitest"
import {
  boxDownscale,
  detectDocument,
  enhance,
  ENHANCE_MODES,
  homography,
  applyH,
  orderCorners,
  outputSize,
  rotate,
  warp,
  type Corners,
  type Point,
} from "./vision"
import { defaultCorners, renderFrame } from "./synth"

const FW = 1280
const FH = 720
const DW = 384

function detectOn(frame: { data: Uint8ClampedArray; w: number; h: number }) {
  const small = boxDownscale(frame.data, frame.w, frame.h, DW)
  const q = detectDocument(small.data, small.w, small.h)
  const f = frame.w / small.w
  return {
    q,
    corners: q ? (q.corners.map(([x, y]) => [x * f, y * f]) as unknown as Corners) : null,
  }
}

function cornerError(got: Corners, want: Corners): number {
  let worst = 0
  for (let i = 0; i < 4; i++) worst = Math.max(worst, Math.hypot(got[i][0] - want[i][0], got[i][1] - want[i][1]))
  return worst
}

describe("document detection", () => {
  for (let variant = 0; variant < 3; variant++) {
    for (const hand of [false, true]) {
      it(`finds the page (pose ${variant}, hand ${hand ? "on" : "off"})`, () => {
        const corners = defaultCorners(FW, FH, variant)
        const frame = renderFrame({ w: FW, h: FH, corners, hand, seed: variant * 7 + 1 })
        const r = detectOn(frame)
        expect(r.q).not.toBeNull()
        expect(cornerError(r.corners as Corners, corners)).toBeLessThan(12)
      })
    }
  }

  it("finds no quad on a blank noisy wall", () => {
    const data = new Uint8ClampedArray(DW * 216 * 4)
    let s = 3
    for (let i = 0; i < data.length; i += 4) {
      s = (s * 1103515245 + 12345) & 0x7fffffff
      const v = 120 + (s % 11)
      data[i] = data[i + 1] = data[i + 2] = v
      data[i + 3] = 255
    }
    expect(detectDocument(data, DW, 216)).toBeNull()
  })

  it("finds no confident quad when the page runs off the frame", () => {
    const corners: Corners = [
      [0.3 * FW, -0.2 * FH],
      [0.8 * FW, -0.15 * FH],
      [0.85 * FW, 1.2 * FH],
      [0.25 * FW, 1.25 * FH],
    ]
    const frame = renderFrame({ w: FW, h: FH, corners, hand: false, seed: 9 })
    const r = detectOn(frame)
    expect(!r.q || r.q.areaFrac < 0.5).toBe(true)
  })
})

describe("homography and warp", () => {
  it("round-trips the four corners", () => {
    const src: Point[] = [[0, 0], [100, 0], [100, 150], [0, 150]]
    const dst: Point[] = [[30, 20], [220, 40], [240, 300], [10, 280]]
    const H = homography(src, dst)
    for (let i = 0; i < 4; i++) {
      const p = applyH(H, src[i][0], src[i][1])
      expect(Math.hypot(p[0] - dst[i][0], p[1] - dst[i][1])).toBeLessThan(1e-6)
    }
  })

  it("warping the detected quad recovers the page (text straight, paper white)", () => {
    const corners = defaultCorners(FW, FH, 1)
    const frame = renderFrame({ w: FW, h: FH, corners, hand: true, seed: 5 })
    const r = detectOn(frame)
    expect(r.q).not.toBeNull()
    const { w, h } = outputSize(r.corners as Corners, 1200)
    const out = warp(frame.data, FW, FH, r.corners as Corners, w, h)
    const px = (u: number, v: number) => out[(Math.round((v / 297) * h) * w + Math.round((u / 210) * w)) * 4]
    expect(px(70, 24)).toBeLessThan(90)
    expect(px(70, 35)).toBeGreaterThan(150)
    expect(px(190, 35)).toBeGreaterThan(90)
  })

  it("orders corners starting top-left, clockwise", () => {
    const pts: Point[] = [[100, 100], [10, 10], [10, 100], [100, 10]]
    const ordered = orderCorners(pts)
    expect(ordered[0]).toEqual([10, 10])
    expect(ordered[1]).toEqual([100, 10])
    expect(ordered[2]).toEqual([100, 100])
    expect(ordered[3]).toEqual([10, 100])
  })
})

describe("enhancement and rotation", () => {
  it("flattens lighting in every non-original mode and keeps bw two-level", () => {
    const corners = defaultCorners(FW, FH, 1)
    const frame = renderFrame({ w: FW, h: FH, corners, hand: true, seed: 5 })
    const r = detectOn(frame)
    const { w, h } = outputSize(r.corners as Corners, 1200)
    const out = warp(frame.data, FW, FH, r.corners as Corners, w, h)
    for (const mode of ENHANCE_MODES) {
      const e = enhance(out, w, h, mode)
      const at = (u: number, v: number) => e[(Math.round((v / 297) * h) * w + Math.round((u / 210) * w)) * 4]
      if (mode !== "original") {
        expect(at(70, 35)).toBeGreaterThan(235)
        expect(at(190, 35)).toBeGreaterThan(235)
        expect(at(70, 24)).toBeLessThan(60)
      }
      if (mode === "bw") {
        const levels = new Set<number>()
        for (let i = 0; i < e.length; i += 4) levels.add(e[i])
        expect(levels.size).toBe(2)
      }
    }
  })

  it("rotate 90° moves the top-left pixel to the top-right", () => {
    const d = new Uint8ClampedArray(2 * 3 * 4)
    d.set([255, 0, 0, 255], 0)
    const r = rotate(d, 2, 3, 1)
    expect(r.w).toBe(3)
    expect(r.h).toBe(2)
    expect(r.data[(0 * 3 + 2) * 4]).toBe(255)
  })

  it("rotate 360° is the identity", () => {
    const d = new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 255])
    const r = rotate(d, 2, 1, 4)
    expect(Array.from(r.data)).toEqual(Array.from(d))
  })
})
