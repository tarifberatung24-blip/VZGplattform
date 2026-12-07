import { NextResponse } from "next/server"
import { randomUUID } from "node:crypto"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/office/supabase/admin"
import { checkRateLimit } from "@/lib/rate-limit"
import { authorizeCandidateHiringAccess } from "@/lib/welcome-desk/candidate-server"
import {
  isCandidateDocumentKind,
  isCandidateDocumentMime,
  isSha256,
  MAX_CANDIDATE_DOCUMENT_BYTES,
} from "@/lib/welcome-desk/candidate-documents"

export const runtime = "nodejs"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const BUCKET = "welcome-desk-candidate-documents"
const TABLE_MISSING = (error: { code?: string; message?: string } | null) =>
  Boolean(error && (error.code === "42P01" || error.code === "PGRST205" || /does not exist|not found/i.test(error.message ?? "")))

function safeName(value: string): string {
  const base = value.split(/[/\\]/).pop() ?? "document"
  const cleaned = base.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "")
  return (cleaned || "document").slice(0, 120)
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: candidateId } = await params
  if (!UUID.test(candidateId)) return NextResponse.json({ code: "CANDIDATE_INVALID" }, { status: 400 })

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const auth = await authorizeCandidateHiringAccess(supabase, user.id, candidateId)
  if (auth.kind === "unavailable") return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  if (auth.kind === "forbidden") return NextResponse.json({ code: "WELCOME_DESK_HIRING_FORBIDDEN" }, { status: 403 })
  if (auth.kind === "not_found") return NextResponse.json({ code: "HIRING_CANDIDATE_NOT_FOUND" }, { status: 404 })

  const selectFull = "id, candidate_id, organization_id, document_kind, mime, size_bytes, sha256, storage_path, processing_status, safe_error_code, source_provenance, extraction_version, retention_until, paper_signed, human_verified_by, human_verified_at, human_verification_note, created_at, updated_at"
  const selectLegacy = "id, candidate_id, organization_id, document_kind, mime, size_bytes, sha256, storage_path, processing_status, safe_error_code, source_provenance, extraction_version, retention_until, paper_signed, human_verified_by, human_verified_at, created_at, updated_at"
  const full = await supabase
    .from("welcome_desk_candidate_documents")
    .select(selectFull)
    .eq("candidate_id", candidateId)
    .eq("organization_id", auth.organizationId)
    .order("created_at", { ascending: false })
  let data = full.data as Array<Record<string, unknown>> | null
  let error = full.error as { code?: string; message?: string } | null
  if (error && (error.code === "42703" || /column .* does not exist/i.test(error.message ?? ""))) {
    const legacy = await supabase
      .from("welcome_desk_candidate_documents")
      .select(selectLegacy)
      .eq("candidate_id", candidateId)
      .eq("organization_id", auth.organizationId)
      .order("created_at", { ascending: false })
    data = (legacy.data as Array<Record<string, unknown>> | null)
    error = legacy.error as { code?: string; message?: string } | null
  }
  if (error) {
    return NextResponse.json(
      { code: TABLE_MISSING(error) ? "CANDIDATE_DOCUMENTS_NOT_CONFIGURED" : "CANDIDATE_DOCUMENTS_UNAVAILABLE" },
      { status: 503 },
    )
  }

  const admin = createAdminClient()
  const documents = await Promise.all((data ?? []).map(async (raw) => {
    const doc = raw as Record<string, unknown>
    const storagePath = String(doc.storage_path ?? "")
    const processingStatus = String(doc.processing_status ?? "")
    let viewUrl: string | null = null
    let downloadUrl: string | null = null
    if (admin && processingStatus !== "pending_upload" && storagePath) {
      const [view, download] = await Promise.all([
        admin.storage.from(BUCKET).createSignedUrl(storagePath, 300),
        admin.storage.from(BUCKET).createSignedUrl(storagePath, 300, { download: true }),
      ])
      viewUrl = view.data?.signedUrl ?? null
      downloadUrl = download.data?.signedUrl ?? null
    }
    return {
      ...doc,
      name: storagePath.split("/").pop() ?? "document",
      viewUrl,
      downloadUrl,
    }
  }))

  return NextResponse.json({ documents }, { status: 200, headers: { "Cache-Control": "no-store" } })
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: candidateId } = await params
  if (!UUID.test(candidateId)) return NextResponse.json({ code: "CANDIDATE_INVALID" }, { status: 400 })

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const rate = checkRateLimit(`candidate-doc-upload:${user.id}`, { limit: 30, windowMs: 10 * 60_000 })
  if (!rate.allowed) {
    return NextResponse.json({ code: "RATE_LIMITED" }, { status: 429, headers: { "Retry-After": String(rate.retryAfter) } })
  }

  const auth = await authorizeCandidateHiringAccess(supabase, user.id, candidateId)
  if (auth.kind === "unavailable") return NextResponse.json({ code: "WELCOME_DESK_ACCESS_UNAVAILABLE" }, { status: 503 })
  if (auth.kind === "forbidden") return NextResponse.json({ code: "WELCOME_DESK_HIRING_FORBIDDEN" }, { status: 403 })
  if (auth.kind === "not_found") return NextResponse.json({ code: "HIRING_CANDIDATE_NOT_FOUND" }, { status: 404 })

  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  const documentKind = body?.documentKind
  const mime = body?.mime
  const sizeBytes = typeof body?.sizeBytes === "number" ? body.sizeBytes : NaN
  const sha256 = body?.sha256
  const fileName = typeof body?.fileName === "string" ? body.fileName : "document"
  const sourceProvenance = typeof body?.sourceProvenance === "string" ? body.sourceProvenance.trim() : ""
  const paperSigned = body?.paperSigned === true

  if (
    !isCandidateDocumentKind(documentKind) ||
    !isCandidateDocumentMime(mime) ||
    !Number.isInteger(sizeBytes) ||
    sizeBytes <= 0 ||
    sizeBytes > MAX_CANDIDATE_DOCUMENT_BYTES ||
    !isSha256(sha256) ||
    !sourceProvenance ||
    sourceProvenance.length > 200
  ) {
    return NextResponse.json({ code: "CANDIDATE_DOCUMENT_INVALID" }, { status: 400 })
  }

  const documentId = randomUUID()
  const storagePath = `${auth.organizationId}/${candidateId}/${documentId}/${safeName(fileName)}`

  const admin = createAdminClient()
  if (!admin) return NextResponse.json({ code: "CANDIDATE_DOCUMENT_STORAGE_UNAVAILABLE" }, { status: 503 })

  const signed = await admin.storage.from(BUCKET).createSignedUploadUrl(storagePath)
  if (signed.error || !signed.data) {
    return NextResponse.json({ code: "CANDIDATE_DOCUMENT_UPLOAD_URL_FAILED" }, { status: 503 })
  }

  const { data, error } = await admin
    .from("welcome_desk_candidate_documents")
    .insert({
      id: documentId,
      candidate_id: candidateId,
      organization_id: auth.organizationId,
      owner_id: auth.candidate.owner_id,
      created_by: user.id,
      document_kind: documentKind,
      mime,
      size_bytes: sizeBytes,
      sha256: String(sha256).toLowerCase(),
      storage_path: storagePath,
      processing_status: "pending_upload",
      source_provenance: sourceProvenance,
      paper_signed: paperSigned,
    })
    .select("id, candidate_id, organization_id, document_kind, mime, size_bytes, sha256, storage_path, processing_status, safe_error_code, source_provenance, extraction_version, retention_until, paper_signed, human_verified_by, human_verified_at, created_at, updated_at")
    .single()

  if (error) {
    return NextResponse.json(
      { code: TABLE_MISSING(error) ? "CANDIDATE_DOCUMENTS_NOT_CONFIGURED" : "CANDIDATE_DOCUMENT_CREATE_FAILED" },
      { status: 503 },
    )
  }

  return NextResponse.json(
    {
      document: data,
      upload: {
        bucket: BUCKET,
        path: storagePath,
        token: signed.data.token,
        signedUrl: signed.data.signedUrl,
      },
    },
    { status: 201 },
  )
}
