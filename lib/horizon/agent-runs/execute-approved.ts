import "server-only"
import { checkRateLimit } from "@/lib/rate-limit"
import { gateEnabled } from "@/lib/build-mode"
import type { AgentRun } from "./contract"
import { createDispatcher, defaultResolveSteps } from "./dispatcher"
import type { AgentRunService } from "./service"

/**
 * HORIZON Agent Runs Engine — answer one approved run right away.
 *
 * Without this, an approved run only moves when a scheduler calls the dispatcher
 * route, so the chat showed "working" forever on a host that has no scheduler.
 * This runs the SAME dispatcher the cron route uses, bound to the caller's own
 * session (RLS and column grants unchanged), for exactly one run the caller just
 * approved. It adds no new execution path, only a trigger.
 *
 * Bounds, all enforced here or in the engine:
 * - the data-protection gate `HORIZON_CHAT_RUNS_ENABLED` (open in build/test
 *   mode, explicit false closes it) — closed means the run is left for the
 *   scheduled dispatcher, which is how it behaved before;
 * - a per-user rate limit on immediate answers (20 per 10 minutes, the same cap
 *   as chat turns), so approve cannot be used to drain the provider;
 * - ONE model call per run: only the first planned step is executed, and the
 *   step has a hard deadline, a 1500-token cap (reasoning models spend part of it) and 8 turns of history. The chain
 *   tries further providers only after one failed, within a 50 s total budget.
 */

/** A little above the chain's own 50 s budget; the route's maxDuration is 60 s. */
export const ANSWER_STEP_TIMEOUT_MS = 55_000

export const IMMEDIATE_ANSWER_LIMIT = { limit: 20, windowMs: 10 * 60_000 }

/** Returns the run as it stands after the attempt, or `null` when nothing was attempted. */
export async function executeApprovedRun(
  service: AgentRunService,
  userId: string,
  runId: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<AgentRun | null> {
  if (!gateEnabled(env.HORIZON_CHAT_RUNS_ENABLED)) return null
  if (!checkRateLimit(`chat:answer:user:${userId}`, IMMEDIATE_ANSWER_LIMIT).allowed) return null

  const dispatch = createDispatcher({
    runRepository: service.runs,
    caseRepository: service.cases,
    resolveSteps: (run) => defaultResolveSteps(run).slice(0, 1),
    // The provider chain may try several providers (20 s each, 50 s in total).
    stepTimeoutMs: ANSWER_STEP_TIMEOUT_MS,
    log: (line) => console.log(line),
  })
  await dispatch({ onlyRunId: runId })

  const fresh = await service.runs.getRun(runId)
  return fresh.data ?? null
}
