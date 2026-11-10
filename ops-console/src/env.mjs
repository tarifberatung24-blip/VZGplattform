/**
 * Minimal .env loader. Node built-ins only.
 *
 * The console reads its credentials from the environment. On a laptop it is
 * convenient to keep them in `ops-console/.env.local`, which is gitignored — the
 * same convention the app itself uses. This loader never overrides a value that
 * is already set in the real environment, so `VAR=x node …` still wins.
 */

import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const DEFAULT_ENV_FILE = path.join(HERE, "..", ".env.local")

/** Parse KEY=VALUE lines. Quotes are stripped; `#` comments and blanks ignored. */
export function parseEnvFile(text) {
  const out = {}
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith("#")) continue
    const eq = trimmed.indexOf("=")
    if (eq <= 0) continue
    const key = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    out[key] = value
  }
  return out
}

/**
 * Load a .env file into `env`, without overriding existing keys.
 *
 * Returns the list of keys that were newly set — names only, never values, so a
 * caller can log what it picked up without leaking a credential.
 */
export function loadEnvFile(env = process.env, file = DEFAULT_ENV_FILE) {
  let text
  try {
    text = fs.readFileSync(file, "utf8")
  } catch {
    return { loaded: [], file, found: false }
  }

  const parsed = parseEnvFile(text)
  const loaded = []
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof env[key] === "string" && env[key].length > 0) continue
    env[key] = value
    loaded.push(key)
  }
  return { loaded, file, found: true }
}
