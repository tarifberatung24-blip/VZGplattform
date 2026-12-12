import { describe, expect, it } from "vitest"
import { BUILTIN_TEMPLATES, renderTemplate, templateVariables } from "./message-templates"

describe("Welcome Desk built-in message templates", () => {
  it("extracts unique variables", () => {
    expect(templateVariables("Hi {name}, welcome to {site}, {name}.")).toEqual(["name", "site"])
  })

  it("renders trimmed values capped at 100 characters and strips braces", () => {
    const value = ` {${"A".repeat(110)}} `
    const result = renderTemplate("Hi {name}", { name: value })
    expect(result).toEqual({ ok: true, text: `Hi ${"A".repeat(100)}` })
  })

  it("returns missing variables and rejects unknown or unresolved placeholders", () => {
    expect(renderTemplate("Hi {name}", {})).toEqual({ ok: false, missing: ["name"] })
    expect(renderTemplate("Hi {unknown}", {})).toEqual({ ok: false, missing: ["unknown"] })
    expect(renderTemplate("Hi {name", { name: "Ana" })).toEqual({
      ok: false,
      missing: ["invalid_placeholder"],
    })
  })

  it("keeps all built-in copy under 600 characters and uses only known variables", () => {
    for (const template of BUILTIN_TEMPLATES) {
      const variables = templateVariables(template.body.de)
      for (const language of ["bg", "ro", "de"] as const) {
        expect(template.title[language].length).toBeGreaterThan(0)
        expect(template.body[language].length).toBeLessThanOrEqual(600)
        expect(templateVariables(template.body[language])).toEqual(variables)
      }
    }
  })
})
