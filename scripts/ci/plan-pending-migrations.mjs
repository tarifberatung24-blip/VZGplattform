#!/usr/bin/env node
/**
 * Compare repository migrations with the canonical Supabase migration ledger.
 * Legacy ledger-only rows are reported but tolerated. A pending migration that
 * sorts at or before the latest applied version is rejected as out-of-order.
 */
import fs from "node:fs"
import path from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"

const FILENAME = /^(\d{14})_([a-z0-9_]+)\.sql$/

export function parseLedgerTsv(source) {
  const rows = []
  for (const [index, rawLine] of source.split(/\r?\n/).entries()) {
    const line = rawLine.trim()
    if (!line) continue
    const columns = line.split("\t")
    if (columns.length !== 2) {
      throw new Error(`ledger line ${index + 1} must contain exactly version<TAB>name`)
    }
    rows.push({ version: columns[0], name: columns[1] })
  }
  return rows
}

export function planPendingMigrations({ migrationFiles, ledgerRows }) {
  if (!Array.isArray(migrationFiles) || !Array.isArray(ledgerRows)) {
    throw new TypeError("migrationFiles and ledgerRows must be arrays")
  }

  const repoByVersion = new Map()
  const migrations = migrationFiles.map((file) => {
    const match = FILENAME.exec(file)
    if (!match) throw new Error(`invalid migration filename: ${file}`)
    const [, version, name] = match
    if (repoByVersion.has(version)) {
      throw new Error(`repository contains duplicate migration version ${version}`)
    }
    repoByVersion.set(version, name)
    return { version, name, file }
  }).sort((a, b) => a.version.localeCompare(b.version))

  const appliedByVersion = new Map()
  for (const row of ledgerRows) {
    if (!row || !/^\d{14}$/.test(String(row.version)) || !/^[a-z0-9_]+$/.test(String(row.name))) {
      throw new Error("migration ledger contains an invalid version/name row")
    }
    const version = String(row.version)
    const name = String(row.name)
    const previous = appliedByVersion.get(version)
    if (previous && previous !== name) {
      throw new Error(`migration ledger contains conflicting names for version ${version}`)
    }
    appliedByVersion.set(version, name)
  }

  for (const migration of migrations) {
    const appliedName = appliedByVersion.get(migration.version)
    if (appliedName && appliedName !== migration.name) {
      throw new Error(`migration version ${migration.version} is recorded as '${appliedName}', not '${migration.name}'`)
    }
  }

  const ledgerVersions = [...appliedByVersion.keys()].sort()
  const latestAppliedVersion = ledgerVersions.at(-1) ?? ""
  const pending = migrations.filter((migration) => !appliedByVersion.has(migration.version))

  for (const migration of pending) {
    if (latestAppliedVersion && migration.version <= latestAppliedVersion) {
      throw new Error(
        `out-of-order pending migration ${migration.file}: latest applied ledger version is ${latestAppliedVersion}; manual reconciliation is required`,
      )
    }
  }

  const repositoryVersions = new Set(repoByVersion.keys())
  const legacyLedgerRows = [...appliedByVersion.entries()]
    .filter(([version]) => !repositoryVersions.has(version))
    .map(([version, name]) => ({ version, name }))

  return { pending, latestAppliedVersion, legacyLedgerRows }
}

function readArgument(name, fallback) {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : fallback
}

function appendOutput(file, lines) {
  if (!file) return
  fs.appendFileSync(file, `${lines.join("\n")}\n`, "utf8")
}

function writeSummary(file, plan) {
  if (!file) return
  const lines = [
    "### HORIZON production migration plan",
    "",
    `- Latest applied migration version: \`${plan.latestAppliedVersion || "none"}\``,
    `- Pending migrations: **${plan.pending.length}**`,
    `- Legacy ledger-only rows (tolerated): **${plan.legacyLedgerRows.length}**`,
    "",
  ]
  if (plan.pending.length) {
    lines.push("Pending files:", ...plan.pending.map((item) => `- \`${item.file}\``))
  } else {
    lines.push("No pending migrations; production apply and approval are not required.")
  }
  fs.appendFileSync(file, `${lines.join("\n")}\n\n`, "utf8")
}

function main() {
  const root = path.resolve(readArgument("--root", process.cwd()))
  const ledgerFile = readArgument("--ledger-file")
  if (!ledgerFile) throw new Error("usage: node scripts/ci/plan-pending-migrations.mjs --ledger-file <path> [--root <repo>] [--json]")
  const ledgerPath = path.resolve(ledgerFile)
  const migrationsPath = path.join(root, "supabase", "migrations")
  const migrationFiles = fs.readdirSync(migrationsPath).filter((file) => file.endsWith(".sql"))
  const ledgerRows = parseLedgerTsv(fs.readFileSync(ledgerPath, "utf8"))
  const plan = planPendingMigrations({ migrationFiles, ledgerRows })

  appendOutput(process.env.GITHUB_OUTPUT, [
    `has_pending=${plan.pending.length > 0}`,
    `pending_count=${plan.pending.length}`,
    `latest_applied_version=${plan.latestAppliedVersion}`,
    `pending_files=${plan.pending.map((item) => item.file).join(",")}`,
  ])
  writeSummary(process.env.GITHUB_STEP_SUMMARY, plan)

  if (process.argv.includes("--json")) {
    console.log(JSON.stringify({
      hasPending: plan.pending.length > 0,
      pendingFiles: plan.pending.map((item) => item.file),
      latestAppliedVersion: plan.latestAppliedVersion,
      legacyLedgerRows: plan.legacyLedgerRows.length,
    }))
  } else {
    console.log(`Migration plan valid: ${plan.pending.length} pending, ${plan.legacyLedgerRows.length} legacy ledger-only row(s).`)
    for (const item of plan.pending) console.log(`pending ${item.file}`)
  }
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirect) {
  try {
    main()
  } catch (error) {
    console.error(`::error::${error.message}`)
    process.exitCode = 1
  }
}
