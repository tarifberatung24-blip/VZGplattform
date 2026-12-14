/**
 * Agent Core settings, read from the environment only (no secrets in code).
 *
 * - FEATURE_AGENT_CORE=1   turns the chat on; anything else -> the route answers 404.
 * - AGENT_BUDGET_EUR       app-side hard cap of cumulative LLM spend, default 10.
 * - AGENT_USD_EUR_RATE     conversion for the EUR figures, default 0.95 (ai-connect/pricing.ts).
 *
 * The provider is chosen by the router `resolveToolCallingProvider` in
 * lib/horizon/ai-connect/runtime.ts (AGENT_LLM_PROVIDER / AGENT_LLM_API_KEY / AGENT_LLM_BASE_URL /
 * AGENT_LLM_MODEL, the encrypted credential vault, or DEEPSEEK_API_KEY).
 */

type Env = Readonly<Record<string, string | undefined>>

export const DEFAULT_BUDGET_EUR = 10
/** Characters of one user message. */
export const MAX_MESSAGE_CHARS = 2000
/** Earlier messages sent back to the model as memory. */
export const HISTORY_LIMIT = 12

export function isAgentCoreEnabled(env: Env = process.env): boolean {
  return env.FEATURE_AGENT_CORE === "1"
}

export function agentBudgetEur(env: Env = process.env): number {
  const parsed = Number(env.AGENT_BUDGET_EUR)
  return env.AGENT_BUDGET_EUR !== undefined && env.AGENT_BUDGET_EUR.trim() !== "" && Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_BUDGET_EUR
}
