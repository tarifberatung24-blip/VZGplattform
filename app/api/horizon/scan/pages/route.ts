import { NextResponse } from "next/server"
import { createHash } from "node:crypto"
import { createClient } from "@/lib/supabase/server"
import { checkRateLimit } from "@/lib/rate-limit"
import { detectDocumentType } from "@/lib/documents/validation"
import { CASE_DOCUMENT_MAX_BYTES } from "@/lib/horizon/intake/document"
import { SCAN_PAGES_BUCKET, scanPageStoragePath } from "@/lib/scanner/pages"

export const runtime = "nodejs"

/**
 * Saves, reorders and restores the scanner's kept page images, so a customer
 * does not lose a half-finished scan on reload or re-login.
 *
 * A page is identified by a client-generated `page_key` (uuid), not by its
 * position, so a reorder rewrites only the cheap `position` column and never
 * moves a stored object. The row is written before the object because the
 * storage insert policy requires a matching row — an upload cannot create an
 * orphan object, and no customer can write into another customer's prefix. If
 * the object upload fails the row is removed again, so a failed save leaves
 * neither a stray row nor a stray file.
 *
 * A saved page is the image, its rotation, its position, its size and its
 * SHA-256 — never OCR text or an extracted field — and it is deleted after 7
 * days. When the migration is not applied yet (no table, no bucket) every call
 * reports `available:false` rather than failing, so the scanner keeps its
 * persist-nothing behaviour and merging before the migration lands is safe.
 */

const MAX_PAGES = 50
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** A missing table or bucket means "not applied yet", not an error to surface. */
function unavailable(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false
  return error.code === "42P01" || error.code === "PGRST205" || /does not exist|not found/i.test(error.message ?? "")
}

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const { data, error } = await supabase
    .from("vollmacht_scan_pages")
    .select("session_id,page_key,position,rotation,storage_path,content_type,created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(200)
  if (error) {
    if (unavailable(error)) return NextResponse.json({ available: false, sessions: [] }, { status: 200 })
    return NextResponse.json({ code: "SCAN_PAGES_UNAVAILABLE" }, { status: 503 })
  }
  if (!data || data.length === 0) return NextResponse.json({ available: true, sessions: [] }, { status: 200 })

  // Group by session, newest first; each page carries a short-lived read URL.
  const signed = await supabase.storage.from(SCAN_PAGES_BUCKET).createSignedUrls(data.map((row) => row.storage_path as string), 300)
  const urlByPath = new Map((signed.data ?? []).map((entry) => [entry.path, entry.signedUrl]))
  const sessions = new Map<string, { sessionId: string; createdAt: string; pages: { pageKey: string; position: number; rotation: number; contentType: string; url: string }[] }>()
  for (const row of data) {
    const url = urlByPath.get(row.storage_path as string)
    if (!url) continue
    const key = row.session_id as string
    if (!sessions.has(key)) sessions.set(key, { sessionId: key, createdAt: row.created_at as string, pages: [] })
    sessions.get(key)!.pages.push({ pageKey: row.page_key as string, position: row.position as number, rotation: row.rotation as number, contentType: row.content_type as string, url })
  }
  const ordered = [...sessions.values()].map((session) => ({ ...session, pages: session.pages.sort((a, b) => a.position - b.position) }))
  return NextResponse.json({ available: true, sessions: ordered }, { status: 200, headers: { "Cache-Control": "no-store" } })
}

/** Saves one page image (multipart): the row first, then the object. */
export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })
  const rate = checkRateLimit(`scan-pages:${user.id}`, { limit: 120, windowMs: 10 * 60_000 })
  if (!rate.allowed) return NextResponse.json({ code: "SCAN_RATE_LIMITED" }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } })

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return NextResponse.json({ code: "SCAN_PAGE_BODY_INVALID" }, { status: 400 })
  }
  const sessionId = form.get("sessionId")
  const pageKey = form.get("pageKey")
  const position = Number(form.get("position"))
  const rotation = Number(form.get("rotation") ?? 0)
  const file = form.get("file")
  if (typeof sessionId !== "string" || !UUID.test(sessionId) || typeof pageKey !== "string" || !UUID.test(pageKey)) {
    return NextResponse.json({ code: "SCAN_PAGE_BODY_INVALID" }, { status: 400 })
  }
  if (!Number.isInteger(position) || position < 1 || position > MAX_PAGES) return NextResponse.json({ code: "SCAN_PAGE_BODY_INVALID" }, { status: 400 })
  if (!Number.isInteger(rotation) || rotation < 0 || rotation > 3) return NextResponse.json({ code: "SCAN_PAGE_BODY_INVALID" }, { status: 400 })
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ code: "SCAN_PAGE_FILE_MISSING" }, { status: 400 })
  if (file.size > CASE_DOCUMENT_MAX_BYTES) return NextResponse.json({ code: "SCAN_PAGE_TOO_LARGE" }, { status: 413 })

  // Trust the bytes, not the client-supplied type: only a real JPEG/PNG is kept.
  const bytes = new Uint8Array(await file.arrayBuffer())
  const detected = detectDocumentType(bytes)
  if (detected !== "image/jpeg" && detected !== "image/png") return NextResponse.json({ code: "SCAN_PAGE_TYPE_NOT_ALLOWED" }, { status: 415 })

  const storagePath = scanPageStoragePath({ userId: user.id, sessionId, pageKey, contentType: detected })
  const pageSha256 = createHash("sha256").update(bytes).digest("hex")
  const { error: insertError } = await supabase.from("vollmacht_scan_pages").upsert(
    { user_id: user.id, session_id: sessionId, page_key: pageKey, position, rotation, storage_path: storagePath, content_type: detected, byte_size: bytes.byteLength, page_sha256: pageSha256 },
    { onConflict: "user_id,session_id,page_key" },
  )
  if (insertError) {
    if (unavailable(insertError)) return NextResponse.json({ available: false }, { status: 200 })
    return NextResponse.json({ code: "SCAN_PAGE_SAVE_FAILED" }, { status: 503 })
  }

  const { error: uploadError } = await supabase.storage.from(SCAN_PAGES_BUCKET).upload(storagePath, bytes, { contentType: detected, upsert: true })
  if (uploadError) {
    // No object was written, so remove the row rather than leave a dangling one.
    await supabase.from("vollmacht_scan_pages").delete().eq("user_id", user.id).eq("session_id", sessionId).eq("page_key", pageKey)
    return NextResponse.json({ code: "SCAN_PAGE_STORAGE_FAILED" }, { status: 503 })
  }
  return NextResponse.json({ available: true, pageKey, position, rotation }, { status: 201 })
}

/** Rewrites order and rotation for stored pages. Cheap: metadata only, no bytes. */
export async function PATCH(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const body = (await request.json().catch(() => null)) as { sessionId?: unknown; pages?: unknown } | null
  if (typeof body?.sessionId !== "string" || !UUID.test(body.sessionId) || !Array.isArray(body.pages)) {
    return NextResponse.json({ code: "SCAN_PAGE_BODY_INVALID" }, { status: 400 })
  }
  const entries = body.pages as unknown[]
  if (entries.length === 0 || entries.length > MAX_PAGES) return NextResponse.json({ code: "SCAN_PAGE_BODY_INVALID" }, { status: 400 })
  const updates = entries.map((entry) => {
    if (!entry || typeof entry !== "object") return null
    const value = entry as Record<string, unknown>
    if (typeof value.pageKey !== "string" || !UUID.test(value.pageKey)) return null
    if (typeof value.position !== "number" || !Number.isInteger(value.position) || value.position < 1 || value.position > MAX_PAGES) return null
    if (typeof value.rotation !== "number" || !Number.isInteger(value.rotation) || value.rotation < 0 || value.rotation > 3) return null
    return { pageKey: value.pageKey, position: value.position, rotation: value.rotation }
  })
  if (updates.some((update) => update === null)) return NextResponse.json({ code: "SCAN_PAGE_BODY_INVALID" }, { status: 400 })

  const results = await Promise.all(
    (updates as { pageKey: string; position: number; rotation: number }[]).map((update) =>
      supabase
        .from("vollmacht_scan_pages")
        .update({ position: update.position, rotation: update.rotation })
        .eq("user_id", user.id)
        .eq("session_id", body.sessionId)
        .eq("page_key", update.pageKey),
    ),
  )
  const failure = results.find((result) => result.error)?.error
  if (failure) {
    if (unavailable(failure)) return NextResponse.json({ available: false }, { status: 200 })
    return NextResponse.json({ code: "SCAN_PAGES_UPDATE_FAILED" }, { status: 503 })
  }
  return NextResponse.json({ available: true, updated: updates.length }, { status: 200 })
}

/**
 * Removes pages: the objects first, then the rows, so a failure cannot orphan a
 * file. With a `pageKey` it removes one page; without it, the whole session.
 */
export async function DELETE(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const body = (await request.json().catch(() => null)) as { sessionId?: unknown; pageKey?: unknown } | null
  if (typeof body?.sessionId !== "string" || !UUID.test(body.sessionId)) return NextResponse.json({ code: "SCAN_PAGE_BODY_INVALID" }, { status: 400 })
  const onePage = typeof body.pageKey === "string"
  if (onePage && !UUID.test(body.pageKey as string)) return NextResponse.json({ code: "SCAN_PAGE_BODY_INVALID" }, { status: 400 })

  let select = supabase.from("vollmacht_scan_pages").select("storage_path").eq("user_id", user.id).eq("session_id", body.sessionId)
  if (onePage) select = select.eq("page_key", body.pageKey as string)
  const { data, error } = await select
  if (error) {
    if (unavailable(error)) return NextResponse.json({ available: false, removed: 0 }, { status: 200 })
    return NextResponse.json({ code: "SCAN_PAGES_UNAVAILABLE" }, { status: 503 })
  }
  const paths = (data ?? []).map((row) => row.storage_path as string)
  if (paths.length === 0) return NextResponse.json({ available: true, removed: 0 }, { status: 200 })

  const { error: removeError } = await supabase.storage.from(SCAN_PAGES_BUCKET).remove(paths)
  if (removeError) return NextResponse.json({ code: "SCAN_PAGES_DELETE_FAILED" }, { status: 503 })

  let removeRows = supabase.from("vollmacht_scan_pages").delete().eq("user_id", user.id).eq("session_id", body.sessionId)
  if (onePage) removeRows = removeRows.eq("page_key", body.pageKey as string)
  const { error: rowError } = await removeRows
  if (rowError) return NextResponse.json({ code: "SCAN_PAGES_DELETE_FAILED" }, { status: 503 })
  return NextResponse.json({ available: true, removed: paths.length }, { status: 200 })
}
