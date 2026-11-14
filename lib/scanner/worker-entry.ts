import { detectFrame, processPage, type DetectRequest, type ProcessRequest } from "./process"

/**
 * Worker entry for the document scanner. It runs both per-frame detection and
 * page processing off the main thread so the camera preview never freezes. The
 * algorithms live in `./process` / `./vision` and are shared verbatim with the
 * main-thread fallback, so the two paths cannot drift.
 */

type WorkerRequest =
  | { id: number; op: "detect"; req: DetectRequest }
  | { id: number; op: "process"; req: ProcessRequest }

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const message = event.data
  try {
    if (message.op === "detect") {
      const result = detectFrame(message.req)
      ;(self as unknown as Worker).postMessage({ id: message.id, result })
      return
    }
    const result = processPage(message.req)
    ;(self as unknown as Worker).postMessage({ id: message.id, result }, [result.data.buffer])
  } catch (error) {
    ;(self as unknown as Worker).postMessage({ id: message.id, error: error instanceof Error ? error.message : String(error) })
  }
}
