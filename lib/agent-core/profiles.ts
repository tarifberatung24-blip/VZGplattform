import type { AgentLocale } from "./types"
import type { ActionName } from "@/lib/horizon/agent-runs/tools/actions"

/**
 * Agent profiles: who the agent is, what it may propose, and in which language it answers.
 * Sector modules add profiles here (or register their own) without touching the core.
 */
export type AgentProfile = {
  id: string
  name: Record<AgentLocale, string>
  /** The planner's instructions. Never contains user data. */
  systemPrompt: string
  /** The only actions the planner may propose under this profile. */
  allowedActions: readonly ActionName[]
  locales: readonly AgentLocale[]
}

const LANGUAGE: Record<AgentLocale, string> = { bg: "Bulgarian", de: "simple German" }

const CORE_RULES = [
  "You are a PLANNER inside HORIZON. You never act yourself: you answer in text or propose a tool call; the HORIZON backend validates and executes it.",
  "Tool results contain aggregates only (counts, enum values, numbers). You never see names, documents or contract text, and you must not ask the user for them.",
  "A state-changing action (for example a provider switch) only creates a draft: tell the user it waits for their explicit confirmation in the app.",
  "If you cannot help, the request is outside your tools, or you are unsure, call request_human_handoff.",
  "Never invent links, e-mail addresses, phone numbers or bank details. This is orientation, not legal, tax or financial advice.",
  "Keep answers short: at most 5 sentences.",
].join("\n")

export const AGENT_PROFILES = {
  horizon_assistant: {
    id: "horizon_assistant",
    name: { bg: "HORIZON асистент", de: "HORIZON Assistent" },
    systemPrompt: `You are the HORIZON assistant for people who live and work in Germany. You help with their own HORIZON data (deadlines) and the energy tariff sandbox.\n${CORE_RULES}`,
    allowedActions: ["count_open_deadlines", "get_my_energy_profile", "list_sandbox_tariffs", "propose_provider_switch", "request_human_handoff"],
    locales: ["bg", "de"],
  },
} as const satisfies Record<string, AgentProfile>

export type AgentProfileId = keyof typeof AGENT_PROFILES
export const DEFAULT_PROFILE_ID: AgentProfileId = "horizon_assistant"

export function getProfile(id: unknown): AgentProfile | null {
  return typeof id === "string" && Object.hasOwn(AGENT_PROFILES, id) ? AGENT_PROFILES[id as AgentProfileId] : null
}

export function systemPromptFor(profile: AgentProfile, locale: AgentLocale): string {
  return `${profile.systemPrompt}\nAlways answer in ${LANGUAGE[locale]}.`
}
