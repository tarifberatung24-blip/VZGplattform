#!/usr/bin/env node
/**
 * HORIZON Ops Console — CLI entry point.
 *
 * Usage:
 *   node ops-console/src/cli.mjs serve             start the local console
 *   node ops-console/src/cli.mjs snapshot [file]   write one snapshot to a file
 *   node ops-console/src/cli.mjs radar             print the radar as text
 *   node ops-console/src/cli.mjs check             exit 1 if a critical alert exists
 *
 * `check` is the hook for a local cron or a git hook: it turns the console into a
 * watchdog without a running server.
 */

import fs from "node:fs"
import path from "node:path"

import { buildSnapshot } from "./snapshot.mjs"
import { startServer } from "./server.mjs"
import { loadEnvFile } from "./env.mjs"

// Pick up ops-console/.env.local (gitignored) before reading config. Names only
// are reported, never values.
const envReport = loadEnvFile()
if (envReport.found && envReport.loaded.length > 0) {
  console.log(`Loaded ${envReport.loaded.length} key(s) from ${path.relative(process.cwd(), envReport.file)}: ${envReport.loaded.join(", ")}`)
}

const SEVERITY_ICON = { critical: "🔴", warning: "🟠", unknown: "⚪", ok: "🟢" }

function printRadar(snapshot) {
  const { radar, unavailable, unconfigured } = snapshot
  console.log(`\nHORIZON Ops Console — ${snapshot.generatedAt} (${snapshot.durationMs} ms)`)
  console.log(`Status: ${SEVERITY_ICON[radar.status] || "•"} ${radar.status.toUpperCase()}  ` +
    `critical=${radar.counts.critical} warning=${radar.counts.warning} new=${radar.newCount}`)
  console.log(`Repo: ${snapshot.targets.repo}@${snapshot.targets.baseBranch}  Prod: ${snapshot.targets.productionUrl}`)

  if (radar.alerts.length === 0) {
    console.log("No alerts.")
  } else {
    console.log("\nAlerts:")
    for (const alert of radar.alerts) {
      const tag = alert.isNew ? " [NEW]" : ""
      console.log(`  ${SEVERITY_ICON[alert.severity] || "•"} ${alert.code}: ${alert.title}${tag}`)
      if (alert.detail) console.log(`      ${alert.detail}`)
    }
  }

  if (unavailable.length) {
    console.log("\nUnavailable sources:")
    for (const source of unavailable) console.log(`  ⚠ ${source.name}: ${source.reason}`)
  }
  if (unconfigured.length) {
    console.log("\nNot configured:")
    for (const source of unconfigured) console.log(`  · ${source.name}: ${source.reason}`)
  }
  console.log()
}

async function main() {
  const [command = "radar", ...args] = process.argv.slice(2)

  if (command === "serve") {
    startServer()
    return
  }

  if (command === "snapshot") {
    const snapshot = await buildSnapshot()
    const target = args[0] || path.join("ops-console", "data", "snapshot.json")
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, JSON.stringify(snapshot, null, 2))
    console.log(`Wrote ${target}`)
    return
  }

  const snapshot = await buildSnapshot()

  if (command === "radar") {
    printRadar(snapshot)
    return
  }

  if (command === "check") {
    printRadar(snapshot)
    if (snapshot.radar.counts.critical > 0) process.exit(1)
    return
  }

  console.error(`Unknown command: ${command}. Use serve | snapshot | radar | check.`)
  process.exit(2)
}

main().catch((error) => {
  console.error(`ops-console failed: ${error?.message || error}`)
  process.exit(1)
})
