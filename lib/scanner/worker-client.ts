import { detectFrame, processPage, type DetectRequest, type DetectResult, type ProcessRequest, type ProcessResult } from "./process"

/**
 * Runs per-frame detection and page processing in a module Web Worker, falling
 * back to the main thread when workers are unavailable (older browsers, blocked
 * blob URLs, tests). The caller awaits a promise either way, so the UI code does
 * not branch.
 *
 * The worker is created lazily and terminated on `dispose()`, so no thread and
 * no captured frame stay alive after the scanner closes.
 */

type Pending<T> = { resolve: (result: T) => void; reject: (error: Error) => void }
type WorkerReply = { id: number; result?: unknown; error?: string }

export type PageProcessor = {
  detect: (req: DetectRequest) => Promise<DetectResult>
  process: (req: ProcessRequest) => Promise<ProcessResult>
  dispose: () => void
  readonly usingWorker: boolean
}

function createWorker(): Worker | null {
  if (typeof Worker === "undefined") return null
  try {
    return new Worker(new URL("./worker-entry.ts", import.meta.url), { type: "module" })
  } catch {
    return null
  }
}

export function createPageProcessor(): PageProcessor {
  const worker = createWorker()
  const pending = new Map<number, Pending<never>>()
  let nextId = 1

  if (worker) {
    worker.onmessage = (event: MessageEvent<WorkerReply>) => {
      const entry = pending.get(event.data.id)
      if (!entry) return
      pending.delete(event.data.id)
      if (event.data.error !== undefined || event.data.result === undefined) {
        entry.reject(new Error(event.data.error ?? "worker failed"))
      } else {
        ;(entry.resolve as (value: unknown) => void)(event.data.result)
      }
    }
    worker.onerror = () => {
      for (const entry of pending.values()) entry.reject(new Error("worker error"))
      pending.clear()
    }
  }

  const run = <T>(op: "detect" | "process", req: unknown, fallback: () => T): Promise<T> => {
    if (!worker) return Promise.resolve(fallback())
    const id = nextId++
    return new Promise<T>((resolve, reject) => {
      pending.set(id, { resolve, reject } as Pending<never>)
      worker.postMessage({ id, op, req })
    })
  }

  return {
    usingWorker: Boolean(worker),
    detect: (req) => run("detect", req, () => detectFrame(req)),
    process: (req) => run("process", req, () => processPage(req)),
    dispose() {
      for (const entry of pending.values()) entry.reject(new Error("disposed"))
      pending.clear()
      worker?.terminate()
    },
  }
}
