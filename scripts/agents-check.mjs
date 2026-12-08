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
    console.log("Agent configuration governance passed: 2 MCP configs, scoped read-only Supabase, pinned MCP dependencies, and committable .agents/.")
  }
}
