/**
 * Ops Console configuration, read from the environment.
 *
 * The console is owner-only and local. Every credential is read from the
 * environment at run time and never written to disk; the snapshot stores only
 * whether a source is *configured*, never the value. A missing credential is a
 * first-class state: the matching panel reports "not configured" instead of
 * failing the whole refresh.
 */

import { presence } from "./redact.mjs"

/** Environment variables this console understands, grouped by the source they feed. */
export const CONFIG_KEYS = {
  github: ["GITHUB_TOKEN", "GITHUB_PERSONAL_ACCESS_TOKEN"],
  supabase: ["SUPABASE_ACCESS_TOKEN", "SUPABASE_MANAGEMENT_TOKEN"],
  render: ["RENDER_API_KEY"],
  platform: ["HORIZON_PRODUCTION_URL"],
}

const DEFAULT_PRODUCTION_URL = "https://vzgplattform.onrender.com"

function firstEnv(env, names) {
  for (const name of names) {
    if (typeof env[name] === "string" && env[name].length > 0) return env[name]
  }
  return null
}

/**
 * Build the run configuration.
 *
 * `targets` is the set of repositories/services under observation; it is data,
 * not policy, so it can be changed without touching a collector.
 */
export function loadConfig(env = process.env) {
  const productionUrl = env.HORIZON_PRODUCTION_URL || DEFAULT_PRODUCTION_URL
  return {
    github: {
      token: firstEnv(env, CONFIG_KEYS.github),
      repo: env.HORIZON_REPO || "tarifberatung24-blip/VZGplattform",
      baseBranch: env.HORIZON_BASE_BRANCH || "main",
    },
    supabase: {
      token: firstEnv(env, CONFIG_KEYS.supabase),
      projectRef: env.HORIZON_SUPABASE_PROJECT_REF || env.SUPABASE_PROJECT_REF || null,
    },
    render: {
      token: firstEnv(env, CONFIG_KEYS.render),
      serviceId: env.RENDER_SERVICE_ID || null,
    },
    platform: {
      productionUrl: productionUrl.replace(/\/+$/, ""),
      healthUrl: `${productionUrl.replace(/\/+$/, "")}/api/health`,
    },
    /** The console's own port; the sandbox exposes 12000 and 12001. */
    port: Number(env.OPS_CONSOLE_PORT || 12001),
    host: env.OPS_CONSOLE_HOST || "127.0.0.1",
  }
}

/** What is configured, without any value. Drives the Settings panel. */
export function configPresence(env = process.env) {
  return {
    github: presence(env, CONFIG_KEYS.github),
    supabase: presence(env, CONFIG_KEYS.supabase),
    render: presence(env, CONFIG_KEYS.render),
    platform: presence(env, CONFIG_KEYS.platform),
  }
}
