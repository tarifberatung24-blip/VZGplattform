/**
 * Secret redaction for the Ops Console.
 *
 * The console renders data it read from GitHub, Supabase and Render into a page
 * a person looks at, and it writes a snapshot to disk. Anything that reaches
 * either has left the process, so redaction happens at one boundary rather than
 * at every call site: every string passes through `redact` before it is stored
 * or rendered.
 *
 * Two mechanisms, because they catch different leaks:
 *  - exact values of known secret environment variables, so a token copied into
 *    an error message is removed even though it has no recognizable shape;
 *  - shape patterns, so a credential that arrives inside an API response or a
 *    log line is removed even though it is not in this process's environment.
 *
 * Redaction is deliberately lossy. Over-redacting is cosmetic; under-redacting
 * is a disclosure.
 */

/** Environment variables whose *values* are always removed from output. */
const SECRET_ENV_NAMES = [
  "GITHUB_TOKEN",
  "GH_TOKEN",
  "GITHUB_PERSONAL_ACCESS_TOKEN",
  "OH_GIT_CREDENTIAL_ACCESS_TOKEN_GITHUB",
  "OPENROUTER_API_KEY",
  "SUPABASE_ACCESS_TOKEN",
  "SUPABASE_MANAGEMENT_TOKEN",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_SECRET_KEY",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "OPENHANDS_API_KEY",
  "OpenHands_LOKAL_KEY",
  "RENDER_API_KEY",
  "NOTIFICATIONS_CRON_SECRET",
  "CRON_SECRET",
  "AWIN_API_TOKEN",
  "SMTP_PASSWORD",
  "SMTP_URL",
]

/** Shape patterns for credentials that may arrive from outside this process. */
const PATTERNS = [
  [/\b(gh[pousr]_[A-Za-z0-9]{20,})/g, "«github-token»"],
  [/\b(sb[ps]_[A-Za-z0-9_-]{20,})/g, "«supabase-token»"],
  [/\b(sk-[A-Za-z0-9]{16,})/g, "«api-key»"],
  [/\b(eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})/g, "«jwt»"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, "«private-key»"],
  [/\b([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g, "«email»"],
]

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

/** Every non-empty secret value currently in the environment, longest first. */
export function secretValues(env = process.env) {
  const values = []
  for (const name of SECRET_ENV_NAMES) {
    const value = env[name]
    if (typeof value === "string" && value.length >= 6) values.push(value)
  }
  // Longest first so a token that contains a shorter one is replaced whole.
  return values.sort((a, b) => b.length - a.length)
}

/** Replace known secret values and credential shapes in one string. */
export function redact(value, env = process.env) {
  if (typeof value !== "string" || value.length === 0) return value
  let output = value
  for (const secret of secretValues(env)) {
    output = output.replace(new RegExp(escapeRegExp(secret), "g"), "«redacted»")
  }
  for (const [pattern, replacement] of PATTERNS) {
    output = output.replace(pattern, replacement)
  }
  return output
}

/**
 * Redact every string inside a JSON-like value, in place-safe fashion.
 *
 * Object *keys* are preserved (they are field names, not data), values are
 * redacted, and depth is bounded so a cyclic or pathological structure cannot
 * recurse forever.
 */
export function redactDeep(value, env = process.env, depth = 0) {
  if (depth > 12) return "«depth-limit»"
  if (typeof value === "string") return redact(value, env)
  if (value === null || typeof value !== "object") return value
  if (Array.isArray(value)) return value.map((item) => redactDeep(item, env, depth + 1))

  const output = {}
  for (const [key, item] of Object.entries(value)) {
    output[key] = redactDeep(item, env, depth + 1)
  }
  return output
}

/**
 * Whether a value is present without revealing it. Used by the Settings panel,
 * which may show that a key is configured but never the key.
 */
export function presence(env, names) {
  return names.map((name) => ({
    name,
    configured: typeof env[name] === "string" && env[name].length > 0,
  }))
}
