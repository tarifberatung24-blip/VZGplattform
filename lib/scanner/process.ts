import { boxDownscale, detectDocument, enhance, outputSize, rotate, warp, type Corners, type EnhanceMode, type Quad } from "./vision"

/**
 * One page-processing job: perspective-warp the detected quad, apply the chosen
 * look, then rotate. Kept pure so it can run on the main thread or inside the
 * worker without change.
 */

export type ProcessRequest = {
  data: Uint8ClampedArray
  w: number
  h: number
  corners: Corners
  mode: EnhanceMode
  rot?: number
  maxSide?: number
}

export type ProcessResult = { data: Uint8ClampedArray; w: number; h: number }

export function processPage(req: ProcessRequest): ProcessResult {
  const size = outputSize(req.corners, req.maxSide ?? 2600)
  const warped = warp(req.data, req.w, req.h, req.corners, size.w, size.h)
  const enhanced = enhance(warped, size.w, size.h, req.mode)
  return rotate(enhanced, size.w, size.h, req.rot ?? 0)
}

export type DetectRequest = { data: Uint8ClampedArray; w: number; h: number; targetWidth?: number }

export type DetectResult = { quad: Quad | null; scale: number }

/**
 * Downscales the frame and detects the document. This is the per-frame work of
 * the live preview; it runs in the worker so the camera preview never stutters.
 * The returned corners are in the original frame's coordinates (`scale`).
 */
export function detectFrame(req: DetectRequest): DetectResult {
  const small = boxDownscale(req.data, req.w, req.h, req.targetWidth ?? 480)
  const quad = detectDocument(small.data, small.w, small.h)
  return { quad, scale: req.w / small.w }
}

