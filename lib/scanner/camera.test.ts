import { describe, expect, it } from "vitest"
import {
  classifyCameraError,
  openCamera,
  ScannerCameraError,
  stopStream,
  type MediaDevicesLike,
} from "./camera"

function fakeTrack() {
  let stopped = false
  return {
    kind: "video",
    stop: () => {
      stopped = true
    },
    get stopped() {
      return stopped
    },
  }
}

function fakeStream(tracks: ReturnType<typeof fakeTrack>[]) {
  return { getTracks: () => tracks } as unknown as MediaStream
}

describe("classifyCameraError", () => {
  it("maps permission, missing-device and busy errors", () => {
    expect(classifyCameraError({ name: "NotAllowedError" })).toBe("permission_denied")
    expect(classifyCameraError({ name: "SecurityError" })).toBe("permission_denied")
    expect(classifyCameraError({ name: "NotFoundError" })).toBe("no_camera")
    expect(classifyCameraError({ name: "NotReadableError" })).toBe("camera_busy")
    expect(classifyCameraError({ name: "OverconstrainedError" })).toBe("overconstrained")
    expect(classifyCameraError(new Error("boom"))).toBe("unknown")
    expect(classifyCameraError(null)).toBe("unknown")
  })
})

describe("openCamera", () => {
  it("returns the stream on success and asks for the rear camera", async () => {
    let seen: MediaStreamConstraints | null = null
    const devices: MediaDevicesLike = {
      getUserMedia: async (constraints) => {
        seen = constraints
        return fakeStream([fakeTrack()])
      },
    }
    const stream = await openCamera({ devices })
    expect(stream).toBeTruthy()
    const video = (seen as unknown as MediaStreamConstraints).video as MediaTrackConstraints
    expect(video.facingMode).toEqual({ ideal: "environment" })
    expect((seen as unknown as MediaStreamConstraints).audio).toBe(false)
  })

  it("wraps a rejected getUserMedia in a coded ScannerCameraError", async () => {
    const devices: MediaDevicesLike = {
      getUserMedia: async () => {
        throw Object.assign(new Error("denied"), { name: "NotAllowedError" })
      },
    }
    await expect(openCamera({ devices })).rejects.toMatchObject({ code: "permission_denied" })
  })

  it("throws ScannerCameraError instances", async () => {
    const devices: MediaDevicesLike = {
      getUserMedia: async () => {
        throw Object.assign(new Error("busy"), { name: "NotReadableError" })
      },
    }
    await expect(openCamera({ devices })).rejects.toBeInstanceOf(ScannerCameraError)
  })
})

describe("stopStream", () => {
  it("stops every track", () => {
    const a = fakeTrack()
    const b = fakeTrack()
    stopStream(fakeStream([a, b]))
    expect(a.stopped).toBe(true)
    expect(b.stopped).toBe(true)
  })

  it("is a no-op for null and survives a throwing track", () => {
    expect(() => stopStream(null)).not.toThrow()
    expect(() => stopStream(undefined)).not.toThrow()
    const throwing = { stop: () => { throw new Error("already ended") }, kind: "video" }
    expect(() => stopStream({ getTracks: () => [throwing] } as unknown as MediaStream)).not.toThrow()
  })
})
