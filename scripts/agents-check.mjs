#!/usr/bin/env node
/**
 * HORIZON agent configuration guard.
 * Ensures repository MCP configs do not expose an unscoped or writable Supabase
 * connection and do not install floating Playwright MCP package versions.
 * Node built-ins only.
 */
import fs from "node:fs"
import path from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"

export const PROJECT_REF = "mteguzgbiuexmdcrqajj"
export const REQUIRED_FEATURES = "database,docs"
export const CONFIG_PATHS = [".mcp.json", ".vscode/mcp.json"]
export const CANONICAL_SKILLS_ROOT = ".agents/skills"
export const SKILL_MIRRORS = [".claude/skills", ".clinerules/skills"]

export function validateMcpDocument(document, filePath = "<config>") {
  const errors = []
  const servers = document?.mcpServers ?? document?.servers
  if (!servers || typeof servers !== "object" || Array.isArray(servers)) {
    return [`${filePath}: expected an object at mcpServers or servers`]
  }

  const supabase = servers.supabase
  if (!supabase || typeof supabase.url !== "string") {
    errors.push(`${filePath}: missing Supabase HTTP server URL`)
  } else {
    let url
    try {
      url = new URL(supabase.url)
    } catch {
      errors.push(`${filePath}: Supabase URL is invalid`)
    }
    if (url) {
      if (url.protocol !== "https:" || url.hostname !== "mcp.supabase.com" || url.pathname !== "/mcp") {
        errors.push(`${filePath}: Supabase URL must use https://mcp.supabase.com/mcp`)
      }
      if (url.searchParams.get("project_ref") !== PROJECT_REF) {
        errors.push(`${filePath}: Supabase must be scoped to project ${PROJECT_REF}`)
      }
      if (url.searchParams.get("read_only") !== "true") {
        errors.push(`${filePath}: Supabase MCP must set read_only=true`)
      }
      const featureValues = url.searchParams.getAll("features")
      if (featureValues.length !== 1 || featureValues[0] !== REQUIRED_FEATURES) {
        errors.push(`${filePath}: Supabase features must be exactly ${REQUIRED_FEATURES}`)
      }
      if (url.searchParams.has("skip_elicitations")) {
        errors.push(`${filePath}: skip_elicitations is not allowed in the shared repository config`)
      }
    }
  }

  for (const [name, server] of Object.entries(servers)) {
    const values = [server?.command, ...(Array.isArray(server?.args) ? server.args : [])]
      .filter((value) => typeof value === "string")
    if (values.some((value) => value.includes("@latest"))) {
      errors.push(`${filePath}: MCP server '${name}' must not use a floating @latest package`)
    }
    if (name === "playwright") {
      const packageRef = values.find((value) => value.startsWith("@playwright/mcp@"))
      if (packageRef !== "@playwright/mcp@0.0.86") {
        errors.push(`${filePath}: Playwright MCP must be pinned to @playwright/mcp@0.0.86`)
      }
    }
  }

  return errors
}



/** List every regular file below a directory using slash-normalized paths. */
export function collectRelativeFiles(directory) {
  const result = []
  function walk(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const absolute = path.join(current, entry.name)
      if (entry.isDirectory()) {
        walk(absolute)
      } else if (entry.isFile()) {
        result.push(path.relative(directory, absolute).split(path.sep).join("/"))
      } else {
        throw new Error("unsupported non-file entry in skills tree: " + absolute)
      }
    }
  }
  walk(directory)
  return result.sort()
}

/** Require every generated agent adapter to be byte-identical to the canonical skill tree. */
export function validateSkillMirrors(root = process.cwd()) {
  const errors = []
  const canonical = path.join(root, CANONICAL_SKILLS_ROOT)
  if (!fs.existsSync(canonical)) {
    return [CANONICAL_SKILLS_ROOT + ": canonical skill tree is missing"]
  }

  let canonicalFiles
  try {
    canonicalFiles = collectRelativeFiles(canonical)
  } catch (error) {
    return [CANONICAL_SKILLS_ROOT + ": " + error.message]
  }

  const skillCount = canonicalFiles.filter((file) => path.posix.basename(file) === "SKILL.md").length
  if (skillCount === 0) errors.push(CANONICAL_SKILLS_ROOT + ": no SKILL.md files found")

  for (const mirrorRoot of SKILL_MIRRORS) {
    const mirror = path.join(root, mirrorRoot)
    if (!fs.existsSync(mirror)) {
      errors.push(mirrorRoot + ": generated mirror is missing; run pnpm agents:sync")
      continue
    }

    let mirrorFiles
    try {
      mirrorFiles = collectRelativeFiles(mirror)
    } catch (error) {
      errors.push(mirrorRoot + ": " + error.message)
      continue
    }

    const canonicalSet = new Set(canonicalFiles)
    const mirrorSet = new Set(mirrorFiles)
    for (const file of canonicalFiles) {
      if (!mirrorSet.has(file)) {
        errors.push(mirrorRoot + ": missing " + file + "; run pnpm agents:sync")
        continue
      }
      const source = fs.readFileSync(path.join(canonical, file))
      const target = fs.readFileSync(path.join(mirror, file))
      if (!source.equals(target)) {
        errors.push(mirrorRoot + ": byte mismatch for " + file + "; run pnpm agents:sync")
      }
    }
    for (const file of mirrorFiles) {
      if (!canonicalSet.has(file)) {
        errors.push(mirrorRoot + ": extra file " + file + "; remove it or run pnpm agents:sync")
      }
    }
  }

  return errors
}

export function validateAgentConfigs(root = process.cwd()) {
  const errors = []
  for (const relativePath of CONFIG_PATHS) {
    const absolutePath = path.join(root, relativePath)
    if (!fs.existsSync(absolutePath)) {
      errors.push(`${relativePath}: required committed MCP configuration is missing`)
      continue
    }
    try {
      const document = JSON.parse(fs.readFileSync(absolutePath, "utf8"))
      errors.push(...validateMcpDocument(document, relativePath))
    } catch (error) {
      errors.push(`${relativePath}: invalid JSON (${error.message})`)
    }
  }

  const ignorePath = path.join(root, ".gitignore")
  if (fs.existsSync(ignorePath)) {
    const ignored = fs.readFileSync(ignorePath, "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .some((line) => [".agents/", "/.agents/", ".agents/**", "/.agents/**"].includes(line))
    if (ignored) errors.push(".gitignore: .agents/ must not be ignored; canonical agent skills must be committable")
  }

  errors.push(...validateSkillMirrors(root))
  return errors
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirect) {
  const errors = validateAgentConfigs()
  if (errors.length) {
    for (const error of errors) console.error(`FAIL ${error}`)
    console.error(`Agent configuration governance failed with ${errors.length} error(s).`)
    process.exitCode = 1
  } else {
    console.log("Agent governance passed: 2 scoped read-only MCP configs and exact Claude/Cline mirrors of the canonical .agents/skills tree.")
  }
}
