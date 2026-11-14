/**
 * Camera lifecycle for the document scanner, kept out of React so the state
 * machine (permission → open → close → release) can be tested with a fake
 * `navigator.mediaDevices` under `node --test`.
 *
 * Rule: every track of every stream this module hands out is stopped by
 * `stopStream`, and the caller always calls it on unmount/close. Nothing keeps
 * the camera on after the scanner closes.
 */

export type CameraErrorCode =
  | "insecure_context"
  | "unsupported"
  | "permission_denied"
  | "no_camera"
  | "camera_busy"
  | "overconstrained"
  | "unknown"

export class ScannerCameraError extends Error {
  readonly code: CameraErrorCode

  constructor(code: CameraErrorCode, message?: string) {
    super(message ?? code)
    this.name = "ScannerCameraError"
    this.code = code
  }
}

export type MediaDevicesLike = {
  getUserMedia: (constraints: MediaStreamConstraints) => Promise<MediaStream>
}

/** Maps a DOMException / DOMError from getUserMedia onto a stable code. */
export function classifyCameraError(error: unknown): CameraErrorCode {
  const name = typeof error === "object" && error !== null ? String((error as { name?: unknown }).name ?? "") : ""
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return "permission_denied"
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "no_camera"
    case "NotReadableError":
    case "TrackStartError":
      return "camera_busy"
    case "OverconstrainedError":
    case "ConstraintNotSatisfiedError":
      return "overconstrained"
    default:
      return "unknown"
  }
}

/**
 * Rear camera first, no fixed resolution so any device can satisfy the request.
 * `facingMode: environment` is a preference: desktop and front-only devices fall
 * back to whatever camera exists instead of failing with OverconstrainedError.
 */
export const REAR_CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
  audio: false,
}

export function cameraSupport(): CameraErrorCode | null {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return "unsupported"
  if (typeof window !== "undefined" && !window.isSecureContext) return "insecure_context"
  return null
}

export type OpenCameraOptions = { devices?: MediaDevicesLike; constraints?: MediaStreamConstraints }

/** Opens the camera, preferring the rear one, and normalizes failures. */
export async function openCamera(options: OpenCameraOptions = {}): Promise<MediaStream> {
  const support = cameraSupport()
  if (support && !options.devices) throw new ScannerCameraError(support)
  const devices = options.devices ?? (navigator.mediaDevices as MediaDevicesLike)
  try {
    return await devices.getUserMedia(options.constraints ?? REAR_CAMERA_CONSTRAINTS)
  } catch (error) {
    throw new ScannerCameraError(classifyCameraError(error), error instanceof Error ? error.message : undefined)
  }
}

/** Stops every track. Safe to call repeatedly and with a null stream. */
export function stopStream(stream: MediaStream | null | undefined): void {
  if (!stream) return
  for (const track of stream.getTracks()) {
    try {
      track.stop()
    } catch {
      // A track that is already ended throws on some browsers; nothing to do.
    }
  }
}
