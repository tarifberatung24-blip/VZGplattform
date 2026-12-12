import { NextResponse } from "next/server"
import { checkRateLimit } from "@/lib/rate-limit"
import { createClient } from "@/lib/supabase/server"
import { loadWelcomeDeskMemberships } from "@/lib/welcome-desk/server-access"
import { mayPerformWelcomeDeskAction } from "@/lib/welcome-desk/access"
import { MAX_HIRING_CSV_BYTES, parseHiringCsv } from "@/lib/welcome-desk/hiring-import"

export const runtime = "nodejs"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const NO_STORE = { "Cache-Control": "no-store" }
const MAX_MULTIPART_BYTES = MAX_HIRING_CSV_BYTES + 8 * 1024
const TABLE_MISSING = (error: { code?: string; message?: string } | null) =>
  Boolean(error && (error.code === "42P01" || error.code === "PGRST205" || /does not exist|not found/i.test(error.message ?? "")))

type ReadBodyResult =
  | { kind: "ok"; bytes: Uint8Array }
  | { kind: "too_large" }
  | { kind: "failed" }

async function readBoundedBody(request: Request, limit: number): Promise<ReadBodyResult> {
  const reader = request.body?.getReader()
  if (!reader) return { kind: "ok", bytes: new Uint8Array() }

  const chunks: Uint8Array[] = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > limit) {
        await reader.cancel()
        return { kind: "too_large" }
      }
      chunks.push(value)
    }
  } catch {
    return { kind: "failed" }
  }

  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return { kind: "ok", bytes }
}

function json(body: unknown, status: number, headers: HeadersInit = {}) {
  return NextResponse.json(body, { status, headers: { ...NO_STORE, ...headers } })
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return json({ code: "AUTHENTICATION_REQUIRED" }, 401)

  const rate = checkRateLimit(`welcome-desk-hiring-import:${user.id}`, { limit: 10, windowMs: 60 * 60_000 })
  if (!rate.allowed) return json({ code: "RATE_LIMITED" }, 429, { "Retry-After": String(rate.retryAfter) })

  const memberships = await loadWelcomeDeskMemberships(supabase, user.id)
  if (memberships === null) return json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, 503)
  const organizations = memberships.filter((membership) => mayPerformWelcomeDeskAction(membership.role, "hiring"))
  if (organizations.length === 0) return json({ code: "WELCOME_DESK_HIRING_FORBIDDEN" }, 403)

  const contentType = request.headers.get("content-type") ?? ""
  const mediaType = contentType.split(";", 1)[0]?.trim().toLowerCase()
  if (mediaType !== "text/csv" && mediaType !== "multipart/form-data") {
    return json({ code: "HIRING_CSV_INVALID" }, 400)
  }

  const bodyLimit = mediaType === "text/csv" ? MAX_HIRING_CSV_BYTES : MAX_MULTIPART_BYTES
  const contentLength = Number(request.headers.get("content-length"))
  if (Number.isFinite(contentLength) && contentLength > bodyLimit) {
    return json({ code: "HIRING_CSV_TOO_LARGE" }, 413)
  }
  const body = await readBoundedBody(request, bodyLimit)
  if (body.kind === "too_large") return json({ code: "HIRING_CSV_TOO_LARGE" }, 413)
  if (body.kind === "failed") return json({ code: "HIRING_CSV_INVALID" }, 400)

  let source: string
  let requestedOrganizationId = new URL(request.url).searchParams.get("organizationId")
  try {
    if (mediaType === "text/csv") {
      source = new TextDecoder("utf-8", { fatal: true }).decode(body.bytes)
    } else {
      const multipart = await new Request(request.url, {
        method: "POST",
        headers: { "content-type": contentType },
        body: body.bytes,
      }).formData()
      const file = multipart.get("file")
      if (!(file instanceof File)) return json({ code: "HIRING_CSV_INVALID" }, 400)
      if (file.size > MAX_HIRING_CSV_BYTES) return json({ code: "HIRING_CSV_TOO_LARGE" }, 413)
      requestedOrganizationId = multipart.get("organizationId")?.toString() || requestedOrganizationId
      source = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer())
    }
  } catch {
    return json({ code: "HIRING_CSV_INVALID" }, 400)
  }

  const requestedId = requestedOrganizationId?.trim() || null
  if (requestedId !== null && !UUID.test(requestedId)) return json({ code: "HIRING_CSV_INVALID" }, 400)
  const organization = requestedId
    ? organizations.find((item) => item.organizationId === requestedId)
    : organizations.length === 1 ? organizations[0] : null
  if (!organization) {
    return json(
      { code: requestedId ? "WELCOME_DESK_ORG_FORBIDDEN" : "WELCOME_DESK_ORGANIZATION_REQUIRED" },
      requestedId ? 403 : 400,
    )
  }

  const parsed = parseHiringCsv(source)
  if (parsed.rejected.some(({ code }) => code === "FILE_TOO_LARGE")) {
    return json({ code: "HIRING_CSV_TOO_LARGE" }, 413)
  }
  if (parsed.rejected.some(({ code }) => code === "CSV_INVALID" || code === "HEADER_INVALID" || code === "ROW_LIMIT_EXCEEDED")) {
    return json({ code: "HIRING_CSV_INVALID", rejected: parsed.rejected }, 400)
  }
  if (parsed.rows.length === 0) {
    return json({ imported: 0, skipped: 0, rejected: parsed.rejected }, 200)
  }

  const contacts = parsed.rows.map((row) => row.contact)
  const existing = await supabase
    .from("welcome_desk_hiring_candidates")
    .select("contact")
    .eq("organization_id", organization.organizationId)
    .in("contact", contacts)
  if (existing.error || existing.data === null) {
    return json(
      { code: TABLE_MISSING(existing.error) ? "HIRING_NOT_CONFIGURED" : "HIRING_CANDIDATES_UNAVAILABLE" },
      503,
    )
  }

  const existingContacts = new Set(existing.data.map((candidate) => candidate.contact.toLowerCase()))
  const toInsert = parsed.rows
    .filter((row) => !existingContacts.has(row.contact.toLowerCase()))
    .map((row) => ({
      owner_id: user.id,
      organization_id: organization.organizationId,
      ...row,
      stage: "hired" as const,
    }))
  const skipped = parsed.rows.length - toInsert.length
  if (toInsert.length === 0) return json({ imported: 0, skipped, rejected: parsed.rejected }, 200)

  const inserted = await supabase
    .from("welcome_desk_hiring_candidates")
    .insert(toInsert)
    .select("id")
  if (inserted.error || inserted.data === null) {
    return json(
      { code: TABLE_MISSING(inserted.error) ? "HIRING_NOT_CONFIGURED" : "HIRING_CANDIDATE_IMPORT_FAILED" },
      503,
    )
  }

  return json({ imported: inserted.data.length, skipped, rejected: parsed.rejected }, 200)
}
