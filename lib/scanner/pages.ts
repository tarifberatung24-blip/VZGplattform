/**
 * Scanner page persistence: the shared vocabulary for the kept page images.
 *
 * A saved page is the customer's own document image, kept so a half-finished
 * scan survives a reload or a re-login. It lives in a DEDICATED private bucket —
 * the shared `generated-documents` bucket is PDF-only and must not hold a JPG or
 * PNG — under `{user_id}/{session_id}/{page_no}.jpg`, the shape both the row
 * CHECK and the storage insert policy require.
 */

export const SCAN_PAGES_BUCKET = "vollmacht-scan-pages"

/**
 * The object path for a page: `{user_id}/{session_id}/{page_key}.{jpg|png}`.
 *
 * Identity is the `pageKey`, so reordering never renames an object. The shape is
 * fixed by the row CHECK and the storage insert policy; a path built any other
 * way is rejected by the database.
 */
export function scanPageStoragePath(input: { userId: string; sessionId: string; pageKey: string; contentType: string }): string {
  const extension = input.contentType === "image/png" ? "png" : "jpg"
  return `${input.userId}/${input.sessionId}/${input.pageKey}.${extension}`
}

/** A saved page image, as the restore endpoint returns it. */
export type SavedScanPage = { pageKey: string; position: number; rotation: number; contentType: string; url: string }
export type SavedScanSession = { sessionId: string; createdAt: string; pages: SavedScanPage[] }

const SESSION_KEY = "horizon.scanner.session.v1"

/**
 * The in-progress scan session id, stable across reloads and re-logins in this
 * browser, so the saved pages can be restored. A new scan can start a fresh
 * session (`startNewScannerSession`).
 */
export function scannerSessionId(): string {
  if (typeof window === "undefined") return ""
  try {
    const existing = window.localStorage.getItem(SESSION_KEY)
    if (existing) return existing
    const created = crypto.randomUUID()
    window.localStorage.setItem(SESSION_KEY, created)
    return created
  } catch {
    return crypto.randomUUID()
  }
}

/** Rotates the session id so the next scan starts empty. */
export function startNewScannerSession(): string {
  const created = crypto.randomUUID()
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(SESSION_KEY, created)
    } catch {
      // A blocked storage must not break the scanner.
    }
  }
  return created
}

/** Saves one page image under its own key. False when unavailable or failed. */
export async function saveScanPage(input: { sessionId: string; pageKey: string; position: number; rotation: number; blob: Blob }): Promise<boolean> {
  try {
    const body = new FormData()
    body.append("sessionId", input.sessionId)
    body.append("pageKey", input.pageKey)
    body.append("position", String(input.position))
    body.append("rotation", String(input.rotation))
    body.append("file", new File([input.blob], `scan-page-${input.pageKey}.jpg`, { type: input.blob.type || "image/jpeg" }))
    const response = await fetch("/api/horizon/scan/pages", { method: "POST", body })
    return response.ok
  } catch {
    return false
  }
}

/** Persists new order/rotation for stored pages. Best effort. */
export async function updateScanSession(sessionId: string, pages: { pageKey: string; position: number; rotation: number }[]): Promise<void> {
  try {
    await fetch("/api/horizon/scan/pages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, pages }),
    })
  } catch {
    // A missed update is corrected on the next save; the 7-day run still clears it.
  }
}

/** Loads this customer's saved scan sessions (newest first). */
export async function loadSavedScanSessions(signal?: AbortSignal): Promise<SavedScanSession[] | null> {
  try {
    const response = await fetch("/api/horizon/scan/pages", { method: "GET", signal, cache: "no-store" })
    if (!response.ok) return null
    const payload = (await response.json()) as { available?: boolean; sessions?: SavedScanSession[] }
    if (!payload.available) return null
    return payload.sessions ?? []
  } catch {
    return null
  }
}

/** Deletes one saved page by its key. Best effort. */
export async function deleteScanPage(sessionId: string, pageKey: string): Promise<void> {
  await deleteScanPages({ sessionId, pageKey })
}

/** Deletes a whole saved session. Best effort. */
export async function deleteScanSession(sessionId: string): Promise<void> {
  await deleteScanPages({ sessionId })
}

async function deleteScanPages(body: { sessionId: string; pageKey?: string }): Promise<void> {
  try {
    await fetch("/api/horizon/scan/pages", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
  } catch {
    // Leaving the pages for the 7-day retention run is the safe failure.
  }
}

/** Reads a saved page image back into a Blob so it can be analysed again. */
export async function imageBlobFromUrl(url: string): Promise<Blob | null> {
  try {
    const response = await fetch(url)
    if (!response.ok) return null
    return await response.blob()
  } catch {
    return null
  }
}


