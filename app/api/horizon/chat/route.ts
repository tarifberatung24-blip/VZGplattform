import { NextResponse } from "next/server"
import { createAgentRunService } from "@/lib/horizon/agent-runs"
import { autoApproveInformationalRun } from "@/lib/horizon/agent-runs/auto-approve"
import { gateEnabled } from "@/lib/build-mode"
import { checkRateLimit } from "@/lib/rate-limit"
import { chatTurnSchema, startChatTurn, type ChatTurnErrorCode } from "@/lib/chat/turn"

export const runtime = "nodejs"
export const maxDuration = 60 // a plain question is approved and answered in the same request (provider chain, 50 s budget)

/**
 * POST /api/horizon/chat — one text turn of the chat-first dashboard.
 *
 * Opens (or continues) the caller's conversation case, asks for data the case's
 * module strictly requires and does not have yet (`status: "missing_fields"`), and
 * otherwise asks the Agent Runs Engine for a run. The run is planned by the Conductor and persisted as
 * `awaiting_approval`; this route never calls a model and never approves or
 * executes anything. The user's decision goes through the engine's existing
 * `/api/horizon/agent-runs/[id]/decision` route, and execution stays with the
 * bounded dispatcher.
 *
 * Document turns do not come through here: a photo or scan is uploaded with
 * `/api/documents/upload` and explained with `/api/documents/explain`, the one
 * path that is covered for sending letter text to its AI provider.
 *
 * Owner-scoped: the engine is built from the session, a caller-supplied
 * `caseId` is validated against the caller's own cases, and a foreign case is
 * reported exactly like a missing one. The message text is never logged.
 */

const STATUS: Record<ChatTurnErrorCode, number> = {
  INVALID_CHAT_REQUEST: 400,
  CASE_NOT_FOUND: 404,
  CASE_UNAVAILABLE: 502,
  FIELDS_NOT_SAVED: 502,
  // Retryable and already filed in the case: "try again shortly", not a dead gateway error.
  RUN_UNAVAILABLE: 503,
}

export async function POST(request: Request) {
  const engine = await createAgentRunService()
  if (!engine.userId || !engine.service) {
    return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })
  }

  // An approved run lets the engine's assistant send case context (including the
  // message) to the configured AI provider. That is a data-protection gate: open
  // in build/test mode, closed in production until `HORIZON_CHAT_RUNS_ENABLED`
  // is switched on. Closed means nothing is opened, filed or planned.
  if (!gateEnabled(process.env.HORIZON_CHAT_RUNS_ENABLED)) {
    return NextResponse.json({ code: "CHAT_RUNS_DISABLED" }, { status: 403, headers: { "Cache-Control": "no-store" } })
  }
  if (!engine.schemaReady) {
    return NextResponse.json({ code: "ENGINE_MIGRATION_NOT_APPLIED" }, { status: 503 })
  }

  const rate = checkRateLimit(`chat:turn:user:${engine.userId}`, { limit: 20, windowMs: 10 * 60_000 })
  if (!rate.allowed) {
    return NextResponse.json(
      { code: "RATE_LIMITED", retryAfter: rate.retryAfter },
      { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
    )
  }

  // `null`, a string, a number or an array is valid JSON but not a request object;
  // the strict schema rejects all of them without reading a field off them.
  const parsed = chatTurnSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ code: "INVALID_CHAT_REQUEST" }, { status: 400 })

  const turn = await startChatTurn(parsed.data, { cases: engine.service.cases, runs: engine.service })
  if (!turn.ok) {
    if (turn.code === "RUN_UNAVAILABLE") {
      // Only the safe engine code is logged (e.g. 42501), never the message text.
      console.error("[horizon/chat] run_unavailable", { engineCode: turn.engineCode ?? null })
      return NextResponse.json(
        { code: turn.code, ...(turn.caseId ? { caseId: turn.caseId, messageFiled: turn.messageFiled ?? false } : {}) },
        { status: STATUS[turn.code], headers: { "Cache-Control": "no-store", "Retry-After": "30" } },
      )
    }
    return NextResponse.json({ code: turn.code }, { status: STATUS[turn.code] })
  }

  const headers = { "Cache-Control": "no-store" }
  if (turn.status === "missing_fields") {
    return NextResponse.json({ status: "missing_fields", caseId: turn.caseId, fields: turn.fields }, { status: 200, headers })
  }

  // A pure question needs no button: it is approved and answered now, through the same decision and
  // dispatcher paths as a click. A run that acts outside the conversation keeps its approval step.
  let run = turn.run
  let autoApproved = false
  if (!turn.duplicate && run.status === "awaiting_approval") {
    const answered = await autoApproveInformationalRun(engine.service, engine.userId, run).catch(() => null)
    if (answered) {
      run = answered
      autoApproved = true
    }
  }

  return NextResponse.json(
    {
      status: "run",
      caseId: turn.caseId,
      run: { id: run.id, status: run.status, traceId: run.traceId },
      autoApproved,
      duplicate: turn.duplicate,
      messageFiled: turn.messageFiled,
    },
    { status: turn.duplicate ? 200 : 201, headers: { ...headers, "x-horizon-trace-id": run.traceId } },
  )
}
