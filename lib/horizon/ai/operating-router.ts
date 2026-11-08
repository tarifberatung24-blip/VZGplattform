import {
  OPERATING_AGENT_REGISTRY,
  type OperatingAgent,
  type OperatingAgentId,
  type OperatingProduct,
} from "./operating-agents"

/**
 * HORIZON AI — shared task routing.
 *
 * The router turns one free-text request into the operating agent that should
 * handle it. It does not invent a second routing brain and it does not compete
 * with the existing Alpha Team Conductor: the Conductor stays the authority the
 * Agent Runs Engine consults when it plans a run's steps, and the router names the
 * *operating* agent (the role the user sees) from the registry in
 * `operating-agents.ts`. Both plan the same objective, so there is exactly one
 * execution path.
 *
 * Intent is derived from the request's own words. It only ever chooses between
 * registered agents, so the router can never promise a capability the registry
 * does not define — an unknown intent falls back to the documents agent, the same
 * default the rest of the platform uses.
 */

export const OPERATING_INTENTS = [
  "business_analysis",
  "finance",
  "contracts",
  "research",
  "personal_administration",
  "workflow",
  "documents",
] as const
export type OperatingIntent = (typeof OPERATING_INTENTS)[number]

/**
 * Ordered most-specific first. The first intent with a matching term wins, and
 * `documents` is the default when nothing matches.
 */
const INTENT_KEYWORDS: ReadonlyArray<{ intent: OperatingIntent; terms: readonly string[] }> = [
  { intent: "business_analysis", terms: ["business", "unternehmen", "firma", "betrieb", "фирма", "бизнес"] },
  {
    intent: "finance",
    terms: ["finanz", "steuer", "umsatz", "cashflow", "ausgaben", "einnahmen", "rechnung", "данък", "финанс", "разход"],
  },
  { intent: "contracts", terms: ["vertrag", "kündigung", "договор", "прекрат"] },
  { intent: "research", terms: ["quelle", "recherche", "източник", "проучване"] },
  { intent: "personal_administration", terms: ["jobcenter", "kindergeld", "bürgergeld", "arbeitsagentur", "община", "помощ"] },
  { intent: "workflow", terms: ["frist", "deadline", "termin", "срок", "напомни"] },
  { intent: "documents", terms: ["document", "документ", "pdf", "scan", "ocr", "писмо", "brief"] },
]

/** The agent an intent prefers. */
const INTENT_AGENT: Record<OperatingIntent, OperatingAgentId> = {
  business_analysis: "business-consultant",
  finance: "financial-analysis",
  contracts: "contract-management",
  research: "research",
  personal_administration: "personal-administration",
  workflow: "workflow-coordination",
  documents: "document-intelligence",
}

export function deriveOperatingIntent(objective: string): OperatingIntent {
  const normalized = objective.toLocaleLowerCase("de-DE")
  const match = INTENT_KEYWORDS.find(({ terms }) => terms.some((term) => normalized.includes(term)))
  return match?.intent ?? "documents"
}

/**
 * The objective an operating-agent run is created with.
 *
 * The selected agent's id is part of the objective so the run is self-describing
 * in the execution history — an operator reading the Run Console sees which
 * operating agent was chosen. `focus` is bounded so a long request cannot exceed
 * the engine's objective limit.
 */
export function buildOperatingObjective(input: { agentId: string; focus: string }): string {
  const focus = input.focus.trim().slice(0, 1800)
  return `HORIZON AI · ${input.agentId} — ${focus}`
}

export type OperatingSelection = {
  intent: OperatingIntent
  /** The registered operating agent, or null when none is available. */
  agent: OperatingAgent | null
  /** Set when no registered agent can serve the request. */
  code: string | null
}

/**
 * Selects the operating agent for one request.
 *
 * The intent chooses the preferred agent. When a product surface is named, the
 * preferred agent must be declared for that surface; otherwise the selection
 * carries a code instead of a guess, so a product never runs an agent outside its
 * declared surface. The caller refuses honestly rather than substituting a role
 * the user did not ask for.
 */
export function selectOperatingAgent(input: {
  objective: string
  product?: OperatingProduct
}): OperatingSelection {
  const intent = deriveOperatingIntent(input.objective)
  const preferred = INTENT_AGENT[intent]

  const pool = input.product
    ? OPERATING_AGENT_REGISTRY.filter((entry) => entry.products.includes(input.product as OperatingProduct))
    : OPERATING_AGENT_REGISTRY
  const agent = pool.find((entry) => entry.id === preferred) ?? null
  if (!agent) {
    return { intent, agent: null, code: "OPERATING_AGENT_NOT_AVAILABLE_FOR_PRODUCT" }
  }

  return { intent, agent, code: null }
}
