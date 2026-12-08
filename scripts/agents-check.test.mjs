import { test } from "node:test"
import assert from "node:assert/strict"
import { validateAgentConfigs, validateMcpDocument, PROJECT_REF } from "./agents-check.mjs"

const validConfig = (overrides = {}) => ({
  mcpServers: {
    supabase: {
      type: "http",
      url: `https://mcp.supabase.com/mcp?project_ref=${PROJECT_REF}&read_only=true&features=database,docs`,
    },
    ...overrides,
  },
})

test("accepts a project-scoped read-only Supabase MCP configuration", () => {
  assert.deepEqual(validateMcpDocument(validConfig(), ".mcp.json"), [])
})

test("rejects an unscoped or writable Supabase MCP configuration", () => {
  const config = validConfig()
  config.mcpServers.supabase.url = "https://mcp.supabase.com/mcp"
  const errors = validateMcpDocument(config, ".vscode/mcp.json")
  assert.ok(errors.some((error) => error.includes("scoped to project")))
  assert.ok(errors.some((error) => error.includes("read_only=true")))
})

test("rejects broad Supabase feature sets and skipped confirmations", () => {
  const config = validConfig()
  config.mcpServers.supabase.url += "&features=database,docs,account"
  const errors = validateMcpDocument(config, ".mcp.json")
  assert.ok(errors.some((error) => error.includes("features must be exactly")))
  config.mcpServers.supabase.url = `https://mcp.supabase.com/mcp?project_ref=${PROJECT_REF}&read_only=true&features=database,docs&skip_elicitations=apply_migration`
  assert.ok(validateMcpDocument(config).some((error) => error.includes("skip_elicitations")))
})

test("rejects floating Playwright MCP versions", () => {
  const config = validConfig({
    playwright: { command: "npx", args: ["-y", "@playwright/mcp@latest"] },
  })
  const errors = validateMcpDocument(config, ".mcp.json")
  assert.ok(errors.some((error) => error.includes("floating @latest")))
  assert.ok(errors.some((error) => error.includes("must be pinned")))
})

test("repository MCP configurations comply with the governance guard", () => {
  assert.deepEqual(validateAgentConfigs(process.cwd()), [])
})
