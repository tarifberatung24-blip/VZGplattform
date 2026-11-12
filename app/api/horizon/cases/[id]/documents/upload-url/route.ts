import { prepareDirectUpload } from "@/lib/horizon/intake/direct-upload-service"
import { directUploadStatus } from "@/lib/horizon/intake/direct-upload-status"

export const runtime = "nodejs"

/**
 * Direct transport, step 1 (behind NEXT_PUBLIC_HORIZON_DIRECT_UPLOADS=1).
 * JSON in, JSON out: only metadata crosses the app server, never file bytes.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: caseId } = await params
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const result = await prepareDirectUpload({
    caseId,
    fileName: body?.fileName,
    mime: body?.mime,
    sizeBytes: body?.sizeBytes,
  })
  return Response.json(result, {
    status: result.ok ? 200 : directUploadStatus(result.error),
    headers: { "cache-control": "no-store" },
  })
}
