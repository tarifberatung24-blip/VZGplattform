import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/office/supabase/admin"
import { evidenceCsv, isUuid, type EvidenceRow } from "@/lib/welcome-desk/training"
import { listEvidence } from "@/lib/welcome-desk/training-server"
import { requireTrainingStaff, trainingFailureResponse } from "@/lib/welcome-desk/training-route"

export const runtime = "nodejs"

/**
 * CSV of every task of one training (all versions): who, which version and
 * language, result, dates, who approved the text and the hash of the text the
 * worker saw. Staff of the organization only (RLS).
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ code: "TRAINING_NOT_FOUND" }, { status: 404 })
  const staff = await requireTrainingStaff()
  if (!staff.ok) return staff.response
  const result = await listEvidence(staff.supabase, id)
  if (!result.ok) return trainingFailureResponse(result.error)

  // Approver e-mail instead of a bare user id, so the export reads on its own.
  const approverIds = [...new Set([...result.approvals.values()].map((row) => row.approvedBy).filter((value): value is string => Boolean(value)))]
  const approverNames = new Map<string, string>()
  const admin = createAdminClient()
  if (admin) {
    for (const approverId of approverIds) {
      const { data } = await admin.auth.admin.getUserById(approverId)
      if (data?.user?.email) approverNames.set(approverId, data.user.email)
    }
  }

  const rows: EvidenceRow[] = result.detail.assignments.map((assignment) => {
    const approval = result.approvals.get(`${assignment.version}:${assignment.language}`)
    return {
      worker: assignment.worker,
      training: result.detail.training.title,
      version: assignment.version,
      language: assignment.language,
      status: assignment.status,
      scorePercent: assignment.scorePercent,
      attempts: assignment.attempts,
      assignedAt: assignment.assignedAt,
      dueDate: assignment.dueDate,
      completedAt: assignment.completedAt,
      approvedBy: approval?.approvedBy ? approverNames.get(approval.approvedBy) ?? approval.approvedBy : null,
      approvedAt: approval?.approvedAt ?? null,
      contentSha256: approval?.contentSha256 ?? null,
    }
  })
  const safeTitle = result.detail.training.title.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 60) || "training"
  return new NextResponse(evidenceCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="unterweisung-${encodeURIComponent(safeTitle)}.csv"`,
      "Cache-Control": "no-store",
    },
  })
}
