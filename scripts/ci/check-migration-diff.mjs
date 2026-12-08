#!/usr/bin/env node
/**
 * Pull-request-time migration history guard.
 * Existing migrations are immutable; new migration files must append after the
 * newest migration on the PR base. This check is independent of production access.
 */
import fs from "node:fs"
import path from "node:path"
import process from "node:process"
import { execFileSync } from "node:child_process"
import { fileURLToPath } from "node:url"

const FILENAME = /^(\d{14})_([a-z0-9_]+)\.sql$/

export function parseNameStatus(output) {
  return output.split(/\r?\n/).filter(Boolean).map((line) => {
    const tab = line.indexOf("\t")
    if (tab < 1) throw new Error("invalid git --name-status line: " + line)
    return { status: line.slice(0, tab), path: line.slice(tab + 1) }
  })
}

export function validateMigrationChanges({ changes, baseMigrationFiles }) {
  if (!Array.isArray(changes) || !Array.isArray(baseMigrationFiles)) {
    throw new TypeError("changes and baseMigrationFiles must be arrays")
  }
  if (changes.length === 0) return { hasChanges: false, added: [] }

  const baseVersions = baseMigrationFiles.map((file) => {
    const name = path.posix.basename(file)
    const match = FILENAME.exec(name)
    if (!match) throw new Error("base contains an invalid migration filename: " + name)
    return match[1]
  })
  const latestBaseVersion = baseVersions.sort().at(-1) ?? ""
  const additions = []
  const seenVersions = new Set()

  for (const change of changes) {
    if (change.status !== "A") {
      throw new Error(
        "migration history is immutable: expected only added files, found status " +
        change.status + " for " + change.path,
      )
    }
    const prefix = "supabase/migrations/"
    if (!change.path.startsWith(prefix) || change.path.includes("..")) {
      throw new Error("migration path is invalid: " + change.path)
    }
    const file = change.path.slice(prefix.length)
    const match = FILENAME.exec(file)
    if (!match || file.includes("/")) {
      throw new Error("migration filename must be YYYYMMDDHHMMSS_snake_case.sql: " + change.path)
    }
    const version = match[1]
    if (seenVersions.has(version)) {
      throw new Error("PR adds duplicate migration version " + version)
    }
    seenVersions.add(version)
    if (latestBaseVersion && version <= latestBaseVersion) {
      throw new Error(
        "new migration " + file + " must sort after the latest base migration " + latestBaseVersion,
      )
    }
    additions.push(file)
  }

  additions.sort()
  return { hasChanges: true, added: additions, latestBaseVersion }
}

export function inspectMigrationDiff(baseSha, headSha, cwd = process.cwd()) {
  if (!/^[0-9a-f]{40}$/i.test(baseSha) || !/^[0-9a-f]{40}$/i.test(headSha)) {
    throw new Error("base and head must be full 40-character commit SHAs")
  }
  const changesText = execFileSync(
    "git",
    ["diff", "--name-status", "--no-renames", baseSha, headSha, "--", "supabase/migrations"],
    { cwd, encoding: "utf8" },
  )
  const baseText = execFileSync(
    "git",
    ["ls-tree", "-r", "--name-only", baseSha, "--", "supabase/migrations"],
    { cwd, encoding: "utf8" },
  )
  const changes = parseNameStatus(changesText)
  const baseMigrationFiles = baseText.split(/\r?\n/).filter((line) => line.endsWith(".sql"))
  return validateMigrationChanges({ changes, baseMigrationFiles })
}

function main() {
  const [baseSha, headSha] = process.argv.slice(2)
  if (!baseSha || !headSha) {
    throw new Error("usage: node scripts/ci/check-migration-diff.mjs <base-sha> <head-sha>")
  }
  const result = inspectMigrationDiff(baseSha, headSha)
  const output = [
    "has_changes=" + result.hasChanges,
    "migration_count=" + result.added.length,
    "added_migrations=" + result.added.join(","),
  ]
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, output.join("\n") + "\n", "utf8")
  }
  if (process.env.GITHUB_STEP_SUMMARY) {
    const lines = [
      "### PR migration history check",
      "",
      "- Migration history changes: **append-only**",
      "- New migration files: **" + result.added.length + "**",
    ]
    if (result.added.length) {
      lines.push("", ...result.added.map((file) => "- " + file))
    } else {
      lines.push("- No migration files changed.")
    }
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n\n", "utf8")
  }
  console.log(result.hasChanges
    ? "Append-only migration check passed: " + result.added.length + " new file(s)."
    : "Append-only migration check passed: no migration files changed.")
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirect) {
  try {
    main()
  } catch (error) {
    console.error("::error::" + error.message)
    process.exitCode = 1
  }
}
