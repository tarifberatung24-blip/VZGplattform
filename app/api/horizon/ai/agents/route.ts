import { NextResponse } from "next/server"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import {
  HORIZON_OPERATING_AGENT_VERSION,
  listOperatingAgentCards,
  OPERATING_PRODUCTS,
} from "@/lib/horizon/ai/operating-agents"
import { launchOperatingAgentTask } from "@/lib/horizon/ai/operating-launch"
import { checkRateLimit } from "@/lib/rate-limit"

export const runtime = "nodejs"

/**
 * HORIZON AI — the shared operating-agent roster and task router.
 *
 * GET publishes the versioned registry: who exists, what each may do, which
 * product surface may use it, and what it must never do. It reads the same
 * registry and safety gate the execution path reads, so the console cannot show a
 * permission the engine would refuse.
 *
 * POST routes one free-text request to an operating agent and creates a run
 * through the merged Agent Runs Engine. It creates *work*, not effects: the run
 * starts `awaiting_approval`, so nothing is executed or spent here. Approval
 * happens in the Run Console and execution is performed by the bounded dispatcher.
 * This route adds no new workflow engine, approval system or document store — it
 * only names the agent and hands the run to the existing engine.
 *
 * Authentication is required on both verbs, so neither the roster nor the router
 * is an anonymous surface. The `product` field is a routing hint, never a claim of
 * authority: ownership of the case and documents is proven by the engine itself.
 */

const routeSchema = z
  .object({
    focus: z.string().trim().min(3).max(2000),
    product: z.enum(OPERATING_PRODUCTS).optional(),
    caseId: z.string().trim().uuid().optional(),
    documentIds: z.array(z.string().trim().uuid()).max(20).optional(),
    locale: z.enum(["bg", "de"]).optional(),
    idempotencyKey: z.string().trim().min(1).max(200).optional(),
  })
  .strict()

export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  return NextResponse.json(
    {
      version: HORIZON_OPERATING_AGENT_VERSION,
      agents: listOperatingAgentCards(),
    },
    { headers: { "x-horizon-operating-agents-version": HORIZON_OPERATING_AGENT_VERSION } },
  )
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ code: "AUTHENTICATION_REQUIRED" }, { status: 401 })

  const rate = checkRateLimit(`horizon-ai:route:user:${user.id}`, {
    limit: 20,
    windowMs: 10 * 60_000,
  })
  if (!rate.allowed) {
    return NextResponse.json(
      { code: "RATE_LIMITED", retryAfter: rate.retryAfter },
      { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
    )
  }

  const parsed = routeSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ code: "INVALID_ROUTE_REQUEST" }, { status: 400 })

  const launched = await launchOperatingAgentTask(parsed.data)
  if (launched.error || !launched.data) {
    const code = launched.code ?? "RUN_CREATE_FAILED"
    const status =
      code === "AUTHENTICATION_REQUIRED" ? 401
      : code === "CASE_NOT_FOUND" || code === "DOCUMENT_NOT_FOUND" ? 404
      : code === "NO_OPERATING_AGENT" || code === "OPERATING_AGENT_NOT_AVAILABLE_FOR_PRODUCT" ? 422
      : code === "AGENT_RUNS_SCHEMA_NOT_READY" ? 503
      : code === "INVALID_RUN_REQUEST" ? 400
      : 502
    return NextResponse.json({ code }, { status })
  }

  return NextResponse.json(
    {
      runId: launched.data.runId,
      traceId: launched.data.traceId,
      agentId: launched.data.agentId,
      intent: launched.data.intent,
      alphaAgentId: launched.data.alphaAgentId,
      duplicate: launched.data.duplicate,
    },
    {
      status: launched.data.duplicate ? 200 : 201,
      headers: {
        "x-horizon-operating-agents-version": HORIZON_OPERATING_AGENT_VERSION,
        "x-horizon-trace-id": launched.data.traceId,
      },
    },
  )
}
