import { gateEnabled } from "@/lib/build-mode"
import { resolveDocumentAiConfig } from "./candidate-document-extraction"
import { resolveAiConfig, resolveSiteMessageTranslationConfig } from "./translation"

/**
 * Why a personal-data AI processor is (not) active. Names only, never a key or URL
 * secret, so the admin console can show it (audit M9).
 */
export type AiProcessorState = "enabled" | "disabled" | "no_provider" | "host_not_allowed"

export type WelcomeDeskAiStatus = {
  /** Worker guidance (fixed legal copy, no personal data): provider or built-in fallback. */
  guidance: "provider" | "fallback"
  /** BG/RO/PL/UK ↔ DE translation of Live Ops messages. */
  messages: AiProcessorState
  /** CV / ID document extraction. */
  documentAi: AiProcessorState
  /** Hostname of the configured provider, if any. Not a secret. */
  providerHost: string | null
}

/** Same rule as the gates themselves: explicit flag wins, otherwise build mode (lib/build-mode.ts). */
function flag(name: string): boolean {
  return gateEnabled(process.env[name])
}

function state(enabledFlag: string, resolved: unknown, hasProvider: boolean): AiProcessorState {
  if (!flag(enabledFlag)) return "disabled"
  if (!hasProvider) return "no_provider"
  return resolved ? "enabled" : "host_not_allowed"
}

export function welcomeDeskAiStatus(): WelcomeDeskAiStatus {
  const provider = resolveAiConfig()
  let providerHost: string | null = null
  if (provider) {
    try {
      providerHost = new URL(provider.baseUrl).hostname
    } catch {
      providerHost = null
    }
  }
  return {
    guidance: provider ? "provider" : "fallback",
    messages: state("WELCOME_DESK_TRANSLATION_ENABLED", resolveSiteMessageTranslationConfig(), Boolean(provider)),
    documentAi: state("WELCOME_DESK_DOCUMENT_AI_ENABLED", resolveDocumentAiConfig(), Boolean(provider)),
    providerHost,
  }
}
