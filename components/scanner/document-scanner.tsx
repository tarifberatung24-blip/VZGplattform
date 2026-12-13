"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { cameraSupport, openCamera, stopStream, ScannerCameraError, type CameraErrorCode } from "@/lib/scanner/camera"
import { createPageProcessor, type PageProcessor } from "@/lib/scanner/worker-client"
import { ENHANCE_MODES, frameCorners, type Corners, type EnhanceMode } from "@/lib/scanner/vision"
import { createStabilityTracker, planScanPageSync, sessionReducer, type SavedPageState, type ScanPage } from "@/lib/scanner/session"
import { deleteScanPage, deleteScanSession, imageBlobFromUrl, loadSavedScanSessions, saveScanPage, scannerSessionId, startNewScannerSession, updateScanSession } from "@/lib/scanner/pages"
import type { ScannerCopy } from "@/lib/horizon/vollmacht/scanner-copy"

/**
 * Live camera scanner. The camera opens only when this component is mounted
 * (i.e. after the customer chose to scan) and every track is stopped on close or
 * unmount. Detection and page processing run off the main thread via
 * `createPageProcessor`, so the preview keeps moving.
 */

const DETECT_WIDTH = 480
const DETECT_INTERVAL_MS = 220

type Stage = "starting" | "live" | "error"

export type DocumentScannerProps = {
  copy: ScannerCopy
  /** Called with the processed page images when the customer confirms. */
  onComplete: (pages: ScanPage[]) => void
  onClose: () => void
  /**
   * Keep captured pages on the server so a reload resumes the scan (default).
   * Off for letters: the pages live only in this browser until they are sent.
   */
  persist?: boolean
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error("read_failed"))
    reader.readAsDataURL(blob)
  })
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob | null> {
  try {
    const response = await fetch(dataUrl)
    return await response.blob()
  } catch {
    return null
  }
}

function errorCopy(copy: ScannerCopy, code: CameraErrorCode): string {
  switch (code) {
    case "permission_denied":
      return copy.errorPermission
    case "no_camera":
      return copy.errorNoCamera
    case "camera_busy":
      return copy.errorBusy
    case "insecure_context":
      return copy.errorInsecure
    case "unsupported":
      return copy.errorUnsupported
    default:
      return copy.errorGeneric
  }
}

export function DocumentScanner({ copy, onComplete, onClose, persist = true }: DocumentScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const processorRef = useRef<PageProcessor | null>(null)
  const trackerRef = useRef(createStabilityTracker())
  const detectTimerRef = useRef<number | null>(null)
  const busyRef = useRef(false)

  const [stage, setStage] = useState<Stage>("starting")
  const [errorCode, setErrorCode] = useState<CameraErrorCode>("unknown")
  const [pages, setPages] = useState<ScanPage[]>([])
  const [detected, setDetected] = useState(false)
  const [autoCapture, setAutoCapture] = useState(true)
  const [mode, setMode] = useState<EnhanceMode>("color")
  const [processing, setProcessing] = useState(false)
  const [captureCorners, setCaptureCorners] = useState<Corners | null>(null)
  const [dragCorner, setDragCorner] = useState<number | null>(null)
  const [videoSize, setVideoSize] = useState({ w: 0, h: 0 })
  const [restoring, setRestoring] = useState(false)
  const [restoredNotice, setRestoredNotice] = useState(false)

  // The saved pages the server holds for this session, keyed by page key. Kept
  // in refs so the sync effect reads the latest value without re-subscribing.
  const savedRef = useRef<SavedPageState>({})
  const sessionIdRef = useRef<string>("")
  const pagesRef = useRef<ScanPage[]>(pages)

  // Declared before the sync effect so the ref is current by the time it reads it.
  useEffect(() => {
    pagesRef.current = pages
  }, [pages])

  const stopDetection = useCallback(() => {
    if (detectTimerRef.current !== null) {
      window.clearInterval(detectTimerRef.current)
      detectTimerRef.current = null
    }
  }, [])

  const release = useCallback(() => {
    stopDetection()
    stopStream(streamRef.current)
    streamRef.current = null
    processorRef.current?.dispose()
    processorRef.current = null
  }, [stopDetection])

  // Open the camera on mount; release everything on unmount.
  useEffect(() => {
    let cancelled = false
    const support = cameraSupport()
    if (support) {
      setErrorCode(support)
      setStage("error")
      return
    }
    openCamera()
      .then((stream) => {
        if (cancelled) {
          stopStream(stream)
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          void videoRef.current.play().catch(() => undefined)
        }
        setStage("live")
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setErrorCode(error instanceof ScannerCameraError ? error.code : "unknown")
        setStage("error")
      })
    return () => {
      cancelled = true
      release()
    }
  }, [release])

  // Restore the pages saved for this browser's session, so a reload or a
  // re-login resumes the scan instead of losing it. A failure here leaves the
  // scanner working from empty; the 7-day run still clears anything stale.
  useEffect(() => {
    if (!persist) return
    let cancelled = false
    const sessionId = scannerSessionId()
    sessionIdRef.current = sessionId
    setRestoring(true)
    loadSavedScanSessions()
      .then(async (sessions) => {
        if (cancelled || !sessions) return
        const session = sessions.find((entry) => entry.sessionId === sessionId) ?? sessions[0]
        if (!session || session.pages.length === 0) return
        sessionIdRef.current = session.sessionId
        const restored: ScanPage[] = []
        const saved: SavedPageState = {}
        for (const page of session.pages) {
          const blob = await imageBlobFromUrl(page.url)
          if (cancelled || !blob) continue
          const dataUrl = await blobToDataUrl(blob)
          saved[page.pageKey] = { position: page.position, rotation: page.rotation }
          restored.push({ id: page.pageKey, dataUrl, rotation: page.rotation })
        }
        if (cancelled || restored.length === 0) return
        savedRef.current = saved
        setPages(restored)
        setRestoredNotice(true)
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setRestoring(false)
      })
    return () => {
      cancelled = true
    }
  }, [persist])

  // Mirror the local pages to the server: upload what is new, rewrite order and
  // rotation of what is stored, delete what was removed. Runs after the restore
  // settles, so a restored page is never re-uploaded. The loop re-reads the
  // latest pages after each pass, so a change made mid-sync is never dropped.
  // Best effort: a failed save only means the page is not resumable, never a
  // broken scan.
  useEffect(() => {
    if (!persist || restoring) return
    const sessionId = sessionIdRef.current || scannerSessionId()
    sessionIdRef.current = sessionId
    let cancelled = false
    void (async () => {
      for (let pass = 0; pass < 10 && !cancelled; pass += 1) {
        const plan = planScanPageSync(pagesRef.current, savedRef.current)
        if (plan.uploads.length === 0 && plan.updates.length === 0 && plan.deletes.length === 0) return
        for (const upload of plan.uploads) {
          const page = pagesRef.current.find((entry) => entry.id === upload.pageKey)
          if (!page) continue
          const blob = await dataUrlToBlob(page.dataUrl)
          if (!blob) continue
          const ok = await saveScanPage({ sessionId, pageKey: upload.pageKey, position: upload.position, rotation: upload.rotation, blob })
          if (ok) savedRef.current[upload.pageKey] = { position: upload.position, rotation: upload.rotation }
        }
        if (plan.updates.length > 0) {
          await updateScanSession(sessionId, plan.updates.map((update) => ({ pageKey: update.pageKey, position: update.position, rotation: update.rotation })))
          for (const update of plan.updates) savedRef.current[update.pageKey] = { position: update.position, rotation: update.rotation }
        }
        for (const pageKey of plan.deletes) {
          await deleteScanPage(sessionId, pageKey)
          delete savedRef.current[pageKey]
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [pages, restoring, persist])

  const grabFrame = useCallback((): { data: Uint8ClampedArray; w: number; h: number } | null => {
    const video = videoRef.current
    if (!video || video.videoWidth === 0) return null
    const canvas = document.createElement("canvas")
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const context = canvas.getContext("2d")
    if (!context) return null
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    const full = context.getImageData(0, 0, canvas.width, canvas.height)
    return { data: full.data, w: canvas.width, h: canvas.height }
  }, [])

  const capture = useCallback(
    async (corners: Corners | null) => {
      if (busyRef.current) return
      const frame = grabFrame()
      if (!frame) return
      busyRef.current = true
      setProcessing(true)
      try {
        if (!processorRef.current) processorRef.current = createPageProcessor()
        const size = { w: frame.w, h: frame.h }
        const quad = corners ?? frameCorners(size.w, size.h)
        const result = await processorRef.current.process({ data: frame.data, w: size.w, h: size.h, corners: quad, mode, rot: 0 })
        const canvas = document.createElement("canvas")
        canvas.width = result.w
        canvas.height = result.h
        const context = canvas.getContext("2d")
        if (!context) return
        context.putImageData(new ImageData(result.data, result.w, result.h), 0, 0)
        const dataUrl = canvas.toDataURL("image/jpeg", 0.92)
        setPages((current) =>
          sessionReducer(current, { type: "add", page: { id: crypto.randomUUID(), dataUrl, rotation: 0 } }),
        )
      } finally {
        busyRef.current = false
        setProcessing(false)
        trackerRef.current.reset()
        setDetected(false)
        setCaptureCorners(null)
      }
    },
    [grabFrame, mode],
  )

  // Detection loop: run only while live and not processing a capture. Detection
  // runs in the worker so the preview keeps moving on low-end phones.
  useEffect(() => {
    if (stage !== "live") return
    let inFlight = false
    detectTimerRef.current = window.setInterval(() => {
      if (busyRef.current || inFlight) return
      const frame = grabFrame()
      if (!frame) return
      if (!processorRef.current) processorRef.current = createPageProcessor()
      const processor = processorRef.current
      inFlight = true
      void processor
        .detect({ data: frame.data, w: frame.w, h: frame.h, targetWidth: DETECT_WIDTH })
        .then(({ quad, scale }) => {
          const corners = quad ? (quad.corners.map(([x, y]) => [x * scale, y * scale]) as unknown as Corners) : null
          setDetected(Boolean(corners))
          setCaptureCorners(corners)
          if (autoCapture && corners) {
            if (trackerRef.current.update(corners, frame.w)) void capture(corners)
          } else {
            trackerRef.current.update(null, frame.w)
          }
        })
        .catch(() => undefined)
        .finally(() => {
          inFlight = false
        })
    }, DETECT_INTERVAL_MS)
    return stopDetection
  }, [stage, autoCapture, capture, grabFrame, stopDetection])

  const onVideoPointer = useCallback(
    (event: React.PointerEvent<HTMLVideoElement>) => {
      if (dragCorner === null || !captureCorners) return
      const rect = event.currentTarget.getBoundingClientRect()
      const x = ((event.clientX - rect.left) / rect.width) * (videoRef.current?.videoWidth ?? 0)
      const y = ((event.clientY - rect.top) / rect.height) * (videoRef.current?.videoHeight ?? 0)
      const next = captureCorners.map((point, index) => (index === dragCorner ? ([x, y] as const) : point)) as unknown as Corners
      setCaptureCorners(next)
    },
    [captureCorners, dragCorner],
  )

  const overlayPoints = useMemo(() => {
    if (!captureCorners || !videoSize.w) return ""
    return captureCorners.map(([x, y]) => `${(x / videoSize.w) * 100},${(y / videoSize.h) * 100}`).join(" ")
  }, [captureCorners, videoSize])

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <div className="flex items-center justify-between px-4 py-3">
        <h2 className="text-sm font-bold">{copy.cameraTitle}</h2>
        <Button type="button" variant="ghost" size="sm" onClick={onClose} className="text-white hover:bg-white/10">
          {copy.close}
        </Button>
      </div>

      <div className="relative flex-1 overflow-hidden">
        {stage === "error" ? (
          <div className="grid h-full place-items-center p-6 text-center text-sm">{errorCopy(copy, errorCode)}</div>
        ) : (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              className="h-full w-full object-contain"
              onLoadedMetadata={(event) => setVideoSize({ w: event.currentTarget.videoWidth, h: event.currentTarget.videoHeight })}
              onPointerMove={onVideoPointer}
              onPointerUp={() => setDragCorner(null)}
            />
            {overlayPoints ? (
              <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                <polygon points={overlayPoints} className="fill-none stroke-emerald-400" strokeWidth="0.5" />
                {captureCorners?.map(([x, y], index) => {
                  return (
                    <circle
                      key={index}
                      cx={(x / (videoSize.w || 1)) * 100}
                      cy={(y / (videoSize.h || 1)) * 100}
                      r="1.6"
                      className="pointer-events-auto fill-emerald-400"
                      onPointerDown={() => setDragCorner(index)}
                    />
                  )
                })}
              </svg>
            ) : null}
            <p className="absolute left-0 right-0 top-3 text-center text-xs text-white/80">
              {restoring ? copy.restoring : processing ? copy.processing : detected ? copy.found : copy.searching}
            </p>
          </>
        )}
      </div>

      <div className="space-y-3 px-4 py-4">
        {restoredNotice ? <p role="status" className="text-center text-xs text-emerald-300">{copy.restored}</p> : null}
        {pages.length > 0 ? (
          <div className="flex gap-2 overflow-x-auto">
            {pages.map((page, index) => (
              <div key={page.id} className="relative shrink-0">
                <img
                  src={page.dataUrl}
                  alt={`${copy.pagesTitle} ${index + 1}`}
                  style={{ transform: `rotate(${page.rotation * 90}deg)` }}
                  className="h-20 w-14 rounded-sm object-cover"
                />
                <button
                  type="button"
                  aria-label={copy.remove}
                  onClick={() => setPages((current) => sessionReducer(current, { type: "remove", id: page.id }))}
                  className="absolute -right-1 -top-1 grid size-6 place-items-center rounded-full bg-black/70 text-xs"
                >
                  ×
                </button>
                <div className="mt-1 flex items-center justify-center gap-1">
                  <button
                    type="button"
                    aria-label={copy.moveLeft}
                    disabled={index === 0}
                    onClick={() => setPages((current) => sessionReducer(current, { type: "move", id: page.id, to: index - 1 }))}
                    className="px-1 text-xs disabled:opacity-30"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    aria-label={copy.rotate}
                    onClick={() => setPages((current) => sessionReducer(current, { type: "rotate", id: page.id }))}
                    className="px-1 text-xs"
                  >
                    ⟳
                  </button>
                  <button
                    type="button"
                    aria-label={copy.moveRight}
                    disabled={index === pages.length - 1}
                    onClick={() => setPages((current) => sessionReducer(current, { type: "move", id: page.id, to: index + 1 }))}
                    className="px-1 text-xs disabled:opacity-30"
                  >
                    ›
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" onClick={() => void capture(captureCorners)} disabled={stage !== "live" || processing}>
            {copy.capture}
          </Button>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={autoCapture} onChange={(event) => setAutoCapture(event.target.checked)} />
            {copy.captureAuto}
          </label>
          <label className="ml-auto flex items-center gap-2 text-xs">
            <Label className="text-xs text-white/80" htmlFor="scanner-mode">
              {copy.enhance}
            </Label>
            <select
              id="scanner-mode"
              value={mode}
              onChange={(event) => setMode(event.target.value as EnhanceMode)}
              className="rounded-sm bg-white/10 px-2 py-1 text-xs"
            >
              {ENHANCE_MODES.map((value) => (
                <option key={value} value={value} className="text-black">
                  {value === "color"
                    ? copy.enhanceColor
                    : value === "gray"
                      ? copy.enhanceGray
                      : value === "bw"
                        ? copy.enhanceBw
                        : copy.enhanceOriginal}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            {copy.cancel}
          </Button>
          <Button
            type="button"
            className="ml-auto"
            onClick={async () => {
              // The scan is handed to the wizard, so the saved pages are no
              // longer needed: clear them now rather than leave them for 7 days.
              if (persist) {
                const sessionId = sessionIdRef.current
                savedRef.current = {}
                if (sessionId) await deleteScanSession(sessionId)
                startNewScannerSession()
              }
              onComplete(pages)
            }}
            disabled={pages.length === 0}
          >
            {copy.done}
          </Button>
        </div>
      </div>
    </div>
  )
}
