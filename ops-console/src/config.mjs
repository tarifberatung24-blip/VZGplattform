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
  supabase: ["SUPABASE_SECRET_KEY", "SUPABASE_MANAGEMENT_TOKEN", "SUPABASE_ACCESS_TOKEN", "NEXT_PUBLIC_SUPABASE_URL"],
  render: ["RENDER_API_KEY", "RENDER_SERVICE_ID"],
  platform: ["HORIZON_PRODUCTION_URL"],
}

const DEFAULT_PRODUCTION_URL = "https://vzgplattform.onrender.com"

function firstEnv(env, names) {
  for (const name of names) {
    if (typeof env[name] === "string" && env[name].length > 0) return env[name]
  }
  return null
}

/** `https://abc.supabase.co` -> `abc`. Used to label the project and build URLs. */
export function supabaseProjectRef(url) {
  if (typeof url !== "string" || url.length === 0) return null
  try {
    return new URL(url).hostname.split(".")[0] || null
  } catch {
    return null
  }
}

/**
 * Build the run configuration.
 *
 * Two Supabase credential paths are supported because they have different
 * lifespans in practice: the project REST + Auth admin API (secret key, works
 * today) and the Management API (a personal access token that has returned 401
 * in this environment). The project path is preferred; the Management API is
 * only used for the auth-log endpoint when its token is present.
 */
export function loadConfig(env = process.env) {
  const productionUrl = env.HORIZON_PRODUCTION_URL || DEFAULT_PRODUCTION_URL
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || null
  return {
    github: {
      token: firstEnv(env, CONFIG_KEYS.github),
      repo: env.HORIZON_REPO || "tarifberatung24-blip/VZGplattform",
      baseBranch: env.HORIZON_BASE_BRANCH || "main",
    },
    supabase: {
      url: supabaseUrl,
      secretKey: env.SUPABASE_SECRET_KEY || null,
      managementToken: env.SUPABASE_MANAGEMENT_TOKEN || env.SUPABASE_ACCESS_TOKEN || null,
      projectRef: supabaseProjectRef(supabaseUrl),
    },
    render: {
      token: env.RENDER_API_KEY || null,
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
