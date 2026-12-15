/**
 * Build/test mode.
 *
 * The project is in a build/test phase with NO real user data. Data-protection
 * gates (GDPR / DPA: "may personal data be forwarded to an AI provider?") must
 * not block development and tests, so they open automatically outside production.
 *
 * Resolution order for `isBuildMode`:
 *  1. `HORIZON_BUILD_MODE` = on | 1 | true   -> true  (also in production)
 *  2. `HORIZON_BUILD_MODE` = off | 0 | false -> false (also in dev/test)
 *  3. unset: production -> false; dev, test and preview -> true.
 *     Preview = `VERCEL_ENV` is "preview"/"development" or `IS_PULL_REQUEST` is "true" (Render).
 *     `VERCEL_ENV=production` always counts as production.
 *
 * Production therefore keeps every gate closed unless the operator explicitly
 * sets `HORIZON_BUILD_MODE=on`.
 *
 * This only covers data-protection gates. Secrets, provider keys, hosts and the
 * production database are NOT affected: a missing key or host still falls back
 * gracefully exactly as before.
 */
type Env = Readonly<Record<string, string | undefined>>

const ON = new Set(["on", "1", "true"])
const OFF = new Set(["off", "0", "false"])

/** `true` / `false` for an explicit value, `undefined` when unset or unrecognised. */
export function parseFlag(value: string | undefined | null): boolean | undefined {
  const normalized = (value ?? "").trim().toLowerCase()
  if (ON.has(normalized)) return true
  if (OFF.has(normalized)) return false
  return undefined
}

export function isBuildMode(env: Env = process.env): boolean {
  const explicit = parseFlag(env.HORIZON_BUILD_MODE)
  if (explicit !== undefined) return explicit

  const vercelEnv = (env.VERCEL_ENV ?? "").trim().toLowerCase()
  if (vercelEnv === "production") return false
  if (vercelEnv === "preview" || vercelEnv === "development") return true
  if ((env.IS_PULL_REQUEST ?? "").trim().toLowerCase() === "true") return true

  return (env.NODE_ENV ?? "").trim().toLowerCase() !== "production"
}

/**
 * Is a data-protection gate open?
 *  - the specific flag is explicitly on  -> open
 *  - the specific flag is explicitly off -> closed (an explicit "false"/"0"/"off" on the flag always wins)
 *  - the flag is unset or unrecognised   -> open exactly when `isBuildMode(env)`
 */
export function gateEnabled(flagValue: string | undefined | null, env: Env = process.env): boolean {
  const explicit = parseFlag(flagValue)
  if (explicit !== undefined) return explicit
  return isBuildMode(env)
}
