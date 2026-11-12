import { finalizeDirectUpload } from "@/lib/horizon/intake/direct-upload-service"
import { directUploadStatus } from "@/lib/horizon/intake/direct-upload-status"

export const runtime = "nodejs"

/**
 * Direct transport, step 2: verify the stored object, then record it.
 *
 * Only a path issued by upload-url (pending record) is accepted; size and MIME
 * are checked against that record before the row and audit are written.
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
  })
  return Response.json(result, { status: result.ok ? 201 : directUploadStatus(result.error) })
}
