import { finalizeDirectUpload } from "@/lib/horizon/intake/direct-upload-service"
import { directUploadStatus } from "@/lib/horizon/intake/direct-upload-status"

export const runtime = "nodejs"

/**
 * Direct transport, step 2: verify the stored object, then record it.
 *
 * Re-reads size and magic-byte MIME from storage before the `source_documents`
 * row and the audit event are written; a refused object is removed.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: caseId } = await params
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const result = await finalizeDirectUpload({
    caseId,
    kind: body?.kind,
    path: body?.path,
    mime: body?.mime,
  })
  return Response.json(result, { status: result.ok ? 201 : directUploadStatus(result.error) })
}
