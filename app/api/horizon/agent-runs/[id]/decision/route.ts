import { NextResponse } from "next/server"
import { z } from "zod"
import { createAgentRunService } from "@/lib/horizon/agent-runs"
import { executeApprovedRun } from "@/lib/horizon/agent-runs/execute-approved"

export const runtime = "nodejs"
export const maxDuration = 60 // the approval answers the run in the same request (provider chain, 50 s budget)

/**
 * HORIZON Agent Runs Engine — the human decision on a run.
 *
 * This is the only endpoint that may move a run out of `awaiting_approval`. It
 * records the decision as a `USER_APPROVAL_GRANTED` / `USER_APPROVAL_REJECTED`
 * event in the owner-scoped outbox and applies it through the same transition
 * table the dispatcher uses. Approving returns the run to `running`; it does not
 * execute anything *in the decision itself*: the approval is recorded first, and
 * only then does the same bounded dispatcher the scheduler uses answer this one
 * run (`executeApprovedRun`), so the approval boundary is never bypassed. If the
 * data-protection gate is closed or the caller is rate limited, the run stays
 * `running` for the scheduled dispatcher, exactly as before.
 *
 * A run owned by another user returns 404, identical to a run that does not
 * exist. A run that is not waiting for a decision returns 409, so a decision can
 * never be replayed onto a finished run.
 */

const decisionSchema = z.object({ decision: z.enum(["approve", "reject"]) }).strict()

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: runId } = await params

  const engine = await createAgentRunService()
  if (!engine.userId || !engine.service) {
    return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })
  }
  if (!engine.schemaReady) {
    return NextResponse.json({ code: "ENGINE_MIGRATION_NOT_APPLIED" }, { status: 503 })
  }
  if (!z.string().uuid().safeParse(runId).success) {
    return NextResponse.json({ code: "RUN_NOT_FOUND" }, { status: 404 })
  }

  const parsed = decisionSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ code: "INVALID_DECISION" }, { status: 400 })
  }

  const decided = await engine.service.decideRun({ runId, decision: parsed.data.decision })
  if (decided.error || !decided.data) {
    const code = decided.code ?? "DECISION_FAILED"
    const status = code === "RUN_NOT_FOUND" ? 404 : code === "RUN_NOT_AWAITING_DECISION" ? 409 : 502
    return NextResponse.json({ code }, { status })
  }

  // Only a fresh approval is executed; a duplicate decision never re-runs work.
  let run = decided.data.run
  if (parsed.data.decision === "approve" && !decided.data.duplicate && run.status === "running") {
    run = (await executeApprovedRun(engine.service, engine.userId, runId)) ?? run
  }

  return NextResponse.json(
    { run, duplicate: decided.data.duplicate },
    { headers: { "x-horizon-trace-id": run.traceId } },
  )
}
