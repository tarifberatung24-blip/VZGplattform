/**
 * Snapshot orchestrator — one refresh, one immutable result.
 *
 * A refresh reads every source concurrently, builds the radar, redacts the whole
 * result at this single boundary, and returns a plain object the server can send
 * and the console can store. Nothing here writes to any remote system.
 */

import { loadConfig, configPresence } from "./config.mjs"
import { redactDeep } from "./redact.mjs"
import { collectGitHub, collectGitHubSecurity } from "./collectors/github.mjs"
import { collectSupabase } from "./collectors/supabase.mjs"
import { collectRender } from "./collectors/render.mjs"
import { collectPlatformHealth } from "./collectors/platform.mjs"
import { buildRadar, unavailableSources, unconfiguredSources } from "./radar.mjs"

export const OPS_SNAPSHOT_VERSION = "ops-console-snapshot-v1"

/**
 * Read every source and return one snapshot.
 *
 * `previousRadar` lets the radar mark newly-appeared alerts; pass the alerts of
 * the last snapshot, or `[]` for a cold start.
 */
export async function buildSnapshot({ env = process.env, now = new Date(), previousRadar = [] } = {}) {
  const config = loadConfig(env)
  const started = Date.now()

  // GitHub runs first because its main sha is a comparison input for Render and
  // the health endpoint; the rest run concurrently afterwards.
  const github = await collectGitHub(config)
  const mainSha = github.data?.main?.sha ?? null

  const [githubSecurity, supabase, render, platform] = await Promise.all([
    collectGitHubSecurity(config),
    collectSupabase(config, now),
    collectRender(config, mainSha),
    collectPlatformHealth(config, mainSha),
  ])

  const sections = { github, githubSecurity, supabase, render, platform }
  const radar = buildRadar(sections, previousRadar)

  const snapshot = {
    version: OPS_SNAPSHOT_VERSION,
    generatedAt: now.toISOString(),
    durationMs: Date.now() - started,
    config: configPresence(env),
    targets: {
      repo: config.github.repo,
      baseBranch: config.github.baseBranch,
      productionUrl: config.platform.productionUrl,
    },
    radar,
    unavailable: unavailableSources(sections),
    unconfigured: unconfiguredSources(sections),
    sections: {
      github: github.data,
      githubSecurity: githubSecurity.data,
      supabase: supabase.data,
      render: render.data,
      platform: platform.data,
    },
    sectionStatus: {
      github: { configured: github.configured, available: github.available, reason: github.reason },
      githubSecurity: { configured: githubSecurity.configured, available: githubSecurity.available, reason: githubSecurity.reason },
      supabase: { configured: supabase.configured, available: supabase.available, reason: supabase.reason },
      render: { configured: render.configured, available: render.available, reason: render.reason },
      platform: { configured: platform.configured, available: platform.available, reason: platform.reason },
    },
  }

  // One redaction boundary: nothing leaves this function unredacted.
  return redactDeep(snapshot, env)
}
