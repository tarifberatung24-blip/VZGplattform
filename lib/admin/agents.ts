import "server-only"
import { createJourneyDb } from "@/lib/journey/db"
import type { AdminIdentity } from "./access"
import { recordAdminAudit } from "./audit"
import { joinSourceErrors } from "./log-filters"

const LIMIT = 100

export type AgentRunRow = {
  id: string
  objective: string | null
  leadAgent: string | null
  status: string
  attempt: number
  maxAttempts: number
  errorCode: string | null
  createdAt: string
  startedAt: string | null
  completedAt: string | null
  steps: number
}

export type AgentsResult = { runs: AgentRunRow[]; error: string | null; notConfigured: boolean }

/**
 * Agent runs and their step counts. The console shows references and counts only —
 * `input_references` / `output_references` and step payloads are never read, matching
 * the engine's own rule that it "owns no case, document, fact, draft or approval data".
 */
export async function loadAgentRuns(admin: AdminIdentity): Promise<AgentsResult> {
  const db = createJourneyDb()
  if (!db) return { runs: [], error: null, notConfigured: true }

  const runsResult = await db
    .from("agent_runs")
    .select("id,objective,lead_agent,status,attempt,max_attempts,error_code,created_at,started_at,completed_at")
    .order("created_at", { ascending: false })
    .limit(LIMIT)

  const runs = runsResult.data ?? []
  const ids = runs.map((run) => run.id)
  const stepsResult = ids.length
    ? await db.from("agent_steps").select("run_id").in("run_id", ids)
    : { data: [], error: null }

  const stepCounts = new Map<string, number>()
  for (const step of stepsResult.data ?? []) stepCounts.set(step.run_id, (stepCounts.get(step.run_id) ?? 0) + 1)

  await recordAdminAudit(db, admin, "admin.view_agent_runs", { runs: runs.length })

  const rows: AgentRunRow[] = runs.map((run) => ({
    id: run.id,
    objective: run.objective,
    leadAgent: run.lead_agent,
    status: run.status,
    attempt: run.attempt,
    maxAttempts: run.max_attempts,
    errorCode: run.error_code,
    createdAt: run.created_at,
    startedAt: run.started_at,
    completedAt: run.completed_at,
    steps: stepCounts.get(run.id) ?? 0,
  }))

  return { runs: rows, error: joinSourceErrors({ agent_runs: runsResult.error, agent_steps: stepsResult.error }), notConfigured: false }
}
