import { createHash, timingSafeEqual } from "node:crypto"
import { gateEnabled, isBuildMode } from "@/lib/build-mode"
import { readPlatformStatus, type PlatformStatus } from "@/lib/horizon/platform/status"
import { welcomeDeskAiStatus, type WelcomeDeskAiStatus } from "@/lib/welcome-desk/ai-status"
import { resolveChatProviders } from "@/lib/horizon/agent-runs/chat-model"

/**
 * The diagnostic report behind `GET /api/admin/status`.
 *
 * It answers "what is this deployment actually missing?" for an operator or an
 * agent without a console login: which keys are set, which gates are open and
 * whether the agent-runs tables exist. Every value in it is a boolean, a name or
 * a short state word — a key, URL, host name or user name is never read into the
 * report, so a leaked response cannot leak a credential.
 */

type Env = Readonly<Record<string, string | undefined>>

/** The environment variable that enables the endpoint and holds its bearer token. */
export const ADMIN_STATUS_TOKEN_ENV = "HORIZON_ADMIN_STATUS_TOKEN"

/**
 * Names whose presence is reported (never their values). Grouped so a reader of the
 * response can see at a glance which capability a missing key blocks.
 */
export const ENV_PRESENCE_GROUPS = {
  ai: [
    "AI_BASE_URL",
    "AI_API_KEY",
    "AI_MODEL",
    "AI_GATEWAY_BASE_URL",
    "AI_GATEWAY_API_KEY",
    "OPENAI_API_KEY",
    "OPENAI_BASE_URL",
    "OPENAI_MODEL",
    "HORIZON_OPENAI_BASE_URL",
    "ANTHROPIC_API_KEY",
    "ANTHROPIC_MODEL",
    "HORIZON_ANTHROPIC_BASE_URL",
    "MISTRAL_API_KEY",
    "MISTRAL_MODEL",
    "GROQ_API_KEY",
    "GROQ_MODEL",
    "NVIDIA_API_KEY",
    "NVIDIA_MODEL",
    "GEMINI_API_KEY",
    "GEMINI_MODEL",
    "DEEPSEEK_MODEL",
    "AI_GATEWAY_MODEL",
    "HORIZON_AI_PROVIDER_ORDER",
    "HORIZON_CHAT_AI_ALLOWED_HOSTS",
    "HORIZON_GROQ_BASE_URL",
    "CEREBRAS_API_KEY",
    "OPENROUTER_BASE_URL",
    "CEREBRAS_MODEL",
    "DEEPSEEK_API_KEY",
    "OPENROUTER_API_KEY",
    "OPENROUTER_MODEL",
    "HORIZON_HERMES_BASE_URL",
    "HORIZON_HERMES_API_KEY",
    "HORIZON_HERMES_MODEL",
    "HORIZON_OLLAMA_BASE_URL",
    "HORIZON_LM_STUDIO_BASE_URL",
    "HORIZON_VLLM_BASE_URL",
    "HORIZON_AI_ROUTING_PROVIDER",
    "HORIZON_AI_FALLBACK_PROVIDER",
    "HORIZON_AI_CREDENTIAL_KEYRING",
    "HORIZON_AI_CREDENTIAL_ACTIVE_KEY_ID",
    "WELCOME_DESK_TRANSLATION_ALLOWED_HOSTS",
    "WELCOME_DESK_DOCUMENT_AI_ALLOWED_HOSTS",
  ],
  email: [
    "HORIZON_SMTP_HOST",
    "HORIZON_SMTP_PORT",
    "HORIZON_SMTP_USER",
    "HORIZON_SMTP_PASSWORD",
    "HORIZON_SMTP_FROM",
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_USER",
    "SMTP_PASS",
    "SMTP_FROM",
    "LEAD_NOTIFY_EMAIL",
    "HORIZON_GOOGLE_CLIENT_ID",
    "HORIZON_GOOGLE_CLIENT_SECRET",
    "HORIZON_GOOGLE_REDIRECT_URI",
    "HORIZON_EMAIL_TOKEN_ENCRYPTION_KEY",
    "HORIZON_CONNECTOR_KEYRING",
    "HORIZON_CONNECTOR_ACTIVE_KEY_ID",
  ],
  supabase: [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SECRET_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
  ],
  automation: [
    "AUTOMATION_WEBHOOK_URL",
    "AUTOMATION_WEBHOOK_SECRET",
    "WELCOME_DESK_WEBHOOK_URL",
    "WELCOME_DESK_WEBHOOK_SECRET",
    "AGENT_RUNS_WORKER_SECRET",
    "NOTIFICATIONS_CRON_SECRET",
  ],
  affiliate: [
    "AWIN_API_TOKEN",
    "AWIN_PUBLISHER_ID",
    "AFFILIATE_OPERATOR_SECRET",
    "AFFILIATE_ENERGY_URL",
    "AFFILIATE_KFZ_URL",
    "AFFILIATE_CREDIT_URL",
    "AFFILIATE_SCHUFA_URL",
    "AFFILIATE_BUSINESS_INSURANCE_URL",
  ],
  site: ["NEXT_PUBLIC_SITE_URL", "EDITOR_ADMIN_EMAILS", "HORIZON_BUILD_MODE"],
  gates: [
    "HORIZON_CHAT_RUNS_ENABLED",
    "WELCOME_DESK_TRANSLATION_ENABLED",
    "WELCOME_DESK_DOCUMENT_AI_ENABLED",
    "WELCOME_DESK_TRAINING_AI_TRANSLATION",
  ],
} as const

export type EnvGroup = keyof typeof ENV_PRESENCE_GROUPS

/** Gates whose open/closed state is reported, as `gateEnabled` resolves them. */
export const GATE_ENV_NAMES = [
  "HORIZON_CHAT_RUNS_ENABLED",
  "WELCOME_DESK_TRANSLATION_ENABLED",
  "WELCOME_DESK_DOCUMENT_AI_ENABLED",
  "WELCOME_DESK_TRAINING_AI_TRANSLATION",
] as const

/** The tables the agent-runs engine needs (read-only existence check). */
export const ENGINE_TABLES = ["agent_runs", "agent_steps", "agent_run_events"] as const
export type EngineTable = (typeof ENGINE_TABLES)[number]

/**
 * `ready`   the table answered a SELECT;
 * `missing` Postgres/PostgREST said a table or column is absent (the same codes the
 *           chat route turns into ENGINE_MIGRATION_NOT_APPLIED);
 * `unknown` no database is configured here, or the probe failed for another reason.
 */
export type TableState = "ready" | "missing" | "unknown"

export type EngineReadiness = {
  /** `missing` is what makes `POST /api/horizon/chat` answer ENGINE_MIGRATION_NOT_APPLIED. */
  state: TableState
  migrationApplied: boolean | null
  tables: Record<EngineTable, TableState>
}

export type AdminStatusReport = {
  status: "ok"
  revision: string
  environment: string
  buildMode: boolean
  env: Record<EnvGroup, Record<string, boolean>>
  gates: Record<(typeof GATE_ENV_NAMES)[number], boolean>
  engine: EngineReadiness
  ai: WelcomeDeskAiStatus & {
    /** Chat-answer providers that are configured and host-allowed, in the order they are tried (ids only). */
    chain: string[]
  }
  platform: PlatformStatus
}

export type TableProbe = (table: EngineTable) => Promise<TableState>

/** Present means set to something other than whitespace. */
export function isPresent(env: Env, name: string): boolean {
  return (env[name] ?? "").trim().length > 0
}

export function readEnvPresence(env: Env = process.env): Record<EnvGroup, Record<string, boolean>> {
  const out = {} as Record<EnvGroup, Record<string, boolean>>
  for (const group of Object.keys(ENV_PRESENCE_GROUPS) as EnvGroup[]) {
    out[group] = Object.fromEntries(ENV_PRESENCE_GROUPS[group].map((name) => [name, isPresent(env, name)]))
  }
  return out
}

export function readGateStates(env: Env = process.env): AdminStatusReport["gates"] {
  return Object.fromEntries(GATE_ENV_NAMES.map((name) => [name, gateEnabled(env[name], env)])) as AdminStatusReport["gates"]
}

export async function readEngineReadiness(probe: TableProbe | null): Promise<EngineReadiness> {
  const tables = { agent_runs: "unknown", agent_steps: "unknown", agent_run_events: "unknown" } as Record<EngineTable, TableState>
  if (probe) {
    const results = await Promise.all(
      ENGINE_TABLES.map(async (table) => {
        try {
          return [table, await probe(table)] as const
        } catch {
          return [table, "unknown"] as const
        }
      }),
    )
    for (const [table, state] of results) tables[table] = state
  }
  const states = Object.values(tables)
  const state: TableState = states.includes("missing") ? "missing" : states.every((s) => s === "ready") ? "ready" : "unknown"
  return { state, migrationApplied: state === "ready" ? true : state === "missing" ? false : null, tables }
}

export async function buildAdminStatusReport(
  env: Env,
  options: { probe: TableProbe | null; send?: { configured: boolean; source: PlatformStatus["sendSource"] } },
): Promise<AdminStatusReport> {
  const platform = readPlatformStatus(env as Record<string, string | undefined>, options.send)
  return {
    status: "ok",
    revision: platform.revision,
    environment: platform.environment,
    buildMode: isBuildMode(env),
    env: readEnvPresence(env),
    gates: readGateStates(env),
    engine: await readEngineReadiness(options.probe),
    ai: { ...welcomeDeskAiStatus(), chain: resolveChatProviders(env).map((provider) => provider.id) },
    platform,
  }
}

/** The bearer token from an `Authorization` header, or null. */
export function readBearerToken(header: string | null): string | null {
  const match = /^Bearer[ \t]+(\S+)[ \t]*$/i.exec(header ?? "")
  return match ? match[1] : null
}

/**
 * Constant-time comparison. Both sides are hashed first so the comparison runs over
 * equal-length buffers and neither the length nor the content of the expected token
 * shows up in the timing.
 */
export function tokenMatches(provided: string | null, expected: string): boolean {
  if (!provided) return false
  const a = createHash("sha256").update(provided).digest()
  const b = createHash("sha256").update(expected).digest()
  return timingSafeEqual(a, b)
}

export type AdminStatusAuth = { ok: true } | { ok: false; status: 404 | 401 }

/** 404 when the endpoint is disabled (token unset), 401 for a missing or wrong token. */
export function authorizeAdminStatus(request: Request, env: Env = process.env): AdminStatusAuth {
  const expected = (env[ADMIN_STATUS_TOKEN_ENV] ?? "").trim()
  if (!expected) return { ok: false, status: 404 }
  if (!tokenMatches(readBearerToken(request.headers.get("authorization")), expected)) return { ok: false, status: 401 }
  return { ok: true }
}
