import { saveDocumentIntake } from "@/lib/horizon/intake/document-service"

export const runtime = "nodejs"

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const form = await request.formData().catch(() => null)
  // The chat may upload before it has a case: "new" opens one via the existing
  // service-to-module mapping and attaches the document in the same action.
  const createCase = id === "new"
  const result = await saveDocumentIntake({
    caseId: createCase ? null : id,
    kind: form?.get("kind"),
    file: form?.get("file"),
    ...(createCase
      ? {
          createCaseIfMissing: true,
          serviceId: form?.get("serviceId"),
          locale: form?.get("locale"),
          title: form?.get("title"),
        }
      : {}),
  })
  return Response.json(result, { status: result.ok ? 201 : documentStatus(result.error) })
}

function documentStatus(error: string | null): number {
  if (error === "UNAUTHORIZED") return 401
  if (error === "CASE_NOT_FOUND" || error === "missing_case") return 404
  if (error === "CASE_UNAVAILABLE" || error === "STORAGE_NOT_CONFIGURED" || error === "UPLOAD_FAILED") return 502
  return 400
}
