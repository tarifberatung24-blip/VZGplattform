import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const root = process.cwd()
const migration = readFileSync(join(root, "supabase/migrations/20261114120000_vollmacht_approved_templates.sql"), "utf8")
const renderer = readFileSync(join(root, "lib/horizon/vollmacht/template.ts"), "utf8")
const executable = migration.split("\n").map((line) => line.replace(/--[\s\S]*$/, "")).join("\n").toLowerCase()

const rendererKeys = new Set(
  [...renderer.matchAll(/^\s{4}([A-Z_]+):/gm)].map((match) => match[1]),
)

describe("Vollmacht approved templates migration", () => {
  it("is additive and idempotent", () => {
    expect(executable).toContain("insert into public.vollmacht_templates")
    expect(executable).toContain("on conflict (template_key, version) do nothing")
    expect(executable).not.toMatch(/\b(drop|delete|update|alter)\b/)
  })

  it("publishes the owner's three categories as approved", () => {
    expect(migration).toContain("'vollmacht.mobilfunk.de', 'telecom'")
    expect(migration).toContain("'vollmacht.energie.de', 'energy'")
    expect(migration).toContain("'vollmacht.sozialbehoerden.de', 'authorities'")
    expect([...migration.matchAll(/'approved', 'Tarifberater24', now\(\)/g)]).toHaveLength(3)
  })

  it("uses only placeholders the renderer supports", () => {
    const placeholders = new Set([...migration.matchAll(/\{\{([A-Z_]+)\}\}/g)].map((match) => match[1]))
    expect(placeholders.size).toBeGreaterThan(0)
    for (const placeholder of placeholders) {
      expect(rendererKeys.has(placeholder), `unsupported placeholder ${placeholder}`).toBe(true)
    }
  })

  it("keeps every authority_scope inside the schema vocabulary", () => {
    const scopes = [...migration.matchAll(/array\[([^\]]+)\]/g)].flatMap((match) =>
      [...match[1].matchAll(/'([a-z_]+)'/g)].map((scope) => scope[1]),
    )
    expect(scopes.length).toBeGreaterThan(0)
    for (const scope of scopes) {
      expect(["provider_information", "existing_contract_information", "defined_existing_contract_change"]).toContain(scope)
    }
  })
})
