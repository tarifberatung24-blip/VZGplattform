/**
 * Synthetic webcam frames with a known document quad, for the scanner tests.
 *
 * Adapted from Scancat's `tests/synth.mjs` (MIT, Copyright (c) 2026 Nipun
 * Batra). Deterministic, no I/O: a white page with "text" lines and a heading
 * block mapped onto `corners` over a shaded, noisy background, optionally with
 * a skin-toned hand blob and a lighting gradient.
 */

import { homography, applyH, type Corners, type Point } from "./vision"

/** Deterministic PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type FrameOptions = {
  w: number
  h: number
  corners: Corners
  hand?: boolean
  seed?: number
  docW?: number
  docH?: number
  bgLevel?: number
  gradient?: number
}

export function renderFrame({
  w,
  h,
  corners,
  hand = true,
  seed = 1,
  docW = 210,
  docH = 297,
  bgLevel = 70,
  gradient = 0.35,
}: FrameOptions): { data: Uint8ClampedArray; w: number; h: number; corners: Corners } {
  const rnd = rng(seed)
  const data = new Uint8ClampedArray(w * h * 4)
  const H = homography(corners, [
    [0, 0],
    [docW, 0],
    [docW, docH],
    [0, docH],
  ])
  const bl = corners[3]
  const br = corners[2]
  const hx = (bl[0] + br[0]) / 2
  const hy = (bl[1] + br[1]) / 2
  const hrx = Math.hypot(br[0] - bl[0], br[1] - bl[1]) * 0.12
  const hry = h * 0.12
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4
      let r: number
      let g: number
      let b: number
      const [u, v] = applyH(H, x + 0.5, y + 0.5)
      const inDoc = u >= 0 && u < docW && v >= 0 && v < docH
      if (inDoc) {
        const paper = 245 - gradient * 120 * (u / docW) - gradient * 40 * (v / docH)
        let ink = false
        if (u > 20 && u < 120 && v > 18 && v < 30) ink = true
        const line = Math.floor((v - 40) / 5)
        const inLine = v > 40 && (v - 40) % 5 < 2 && line >= 0 && line < 48 && u > 20
        if (inLine) {
          const len = 170 - (line % 7) * 12
          const gap = Math.floor(u / 9) % 5 === 4
          if (u < len && !gap) ink = true
        }
        const val = ink ? paper * 0.14 : paper
        r = val
        g = val
        b = val * 0.97
      } else {
        const bgv = bgLevel + 40 * (x / w) * (1 - y / h) + (y > h * 0.86 ? 25 : 0)
        r = bgv * 0.95
        g = bgv
        b = bgv * 1.05
      }
      if (hand) {
        const dx = (x - hx) / hrx
        const dy = (y - hy) / hry
        if (dx * dx + dy * dy < 1) {
          r = 205
          g = 150
          b = 120
        }
      }
      const nz = (rnd() - 0.5) * 10
      data[o] = r + nz
      data[o + 1] = g + nz
      data[o + 2] = b + nz
      data[o + 3] = 255
    }
  }
  return { data, w, h, corners }
}

/** A tilted, slightly rotated A4 page held in a 16:9 frame. */
export function defaultCorners(w: number, h: number, variant = 0): Corners {
  const sets: number[][][] = [
    [[0.28, 0.08], [0.66, 0.11], [0.71, 0.93], [0.24, 0.90]],
    [[0.33, 0.15], [0.74, 0.06], [0.78, 0.86], [0.30, 0.95]],
    [[0.20, 0.20], [0.55, 0.22], [0.54, 0.78], [0.19, 0.80]],
  ]
  return sets[variant % sets.length].map(([fx, fy]) => [fx * w, fy * h] as Point) as unknown as Corners
}
