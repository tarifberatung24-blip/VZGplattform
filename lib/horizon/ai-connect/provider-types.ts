/**
 * Provider types shared by the server store and the client editor.
 *
 * Deliberately free of `server-only` and of any I/O: the AI control center is a
 * client component and cannot import the store module (which is server-only), so
 * the shape of a custom provider lives here and both sides agree on one
 * definition instead of two that drift.
 */

export const AI_PROVIDER_PROTOCOLS = ["openai", "anthropic", "ollama"] as const
export type AiProviderProtocol = (typeof AI_PROVIDER_PROTOCOLS)[number]

/** Provider ids the code ships with. A custom provider may not shadow one of these. */
export const BUILT_IN_PROVIDER_IDS = [
  "ollama",
  "openai",
  "anthropic",
  "openrouter",
  "hermes",
  "lm-studio",
  "vllm",
  "groq",
  "cerebras",
  "deepseek",
  "xai",
] as const

/**
 * Ids a custom provider may never take. It is the built-in registry plus `groq`,
 * which is not in the credential vault but is a default the runtime resolves — a
 * custom `groq` would be silently shadowed by the built-in path, so it is refused
 * up front rather than accepted and then ignored.
 */
export const RESERVED_PROVIDER_IDS: readonly string[] = [...BUILT_IN_PROVIDER_IDS]

/** A slug: lowercase letters, digits and single hyphens, 2–32 characters. */
export const PROVIDER_ID_PATTERN = /^[a-z0-9][a-z0-9-]{1,31}$/

export function isValidProviderId(value: unknown): value is string {
  return typeof value === "string" && PROVIDER_ID_PATTERN.test(value)
}

export function isBuiltInProviderId(value: unknown): boolean {
  return typeof value === "string" && RESERVED_PROVIDER_IDS.includes(value)
}

/** A provider the owner added from the console. The key lives in the credential vault. */
export type CustomAiProvider = {
  id: string
  label: string
  protocol: AiProviderProtocol
  baseUrl: string
  modelHint: string | null
  enabled: boolean
  createdAt: string | null
}

export type CustomAiProviderInput = {
  id: string
  label: string
  protocol: AiProviderProtocol
  baseUrl: string
  modelHint?: string | null
}
