import { describe, expect, it } from "vitest"
import {
  buildOperatingObjective,
  deriveOperatingIntent,
  OPERATING_INTENTS,
  selectOperatingAgent,
} from "./operating-router"

/**
 * The router names the operating agent for a request. These tests pin the two
 * properties that matter: intent is derived from the request's own words, and the
 * selection can only ever return a registered agent — never a guess.
 */

describe("deriveOperatingIntent", () => {
  it("recognizes each intent from its own words", () => {
    expect(deriveOperatingIntent("Analysiere mein Unternehmen")).toBe("business_analysis")
    expect(deriveOperatingIntent("Erkläre die Rechnung vom Finanzamt")).toBe("finance")
    expect(deriveOperatingIntent("Kündigungsfrist im Vertrag")).toBe("contracts")
    expect(deriveOperatingIntent("Recherchiere die Quelle")).toBe("research")
    expect(deriveOperatingIntent("Brief vom Jobcenter")).toBe("personal_administration")
    expect(deriveOperatingIntent("Welche Frist gilt hier?")).toBe("workflow")
    expect(deriveOperatingIntent("Lies dieses PDF")).toBe("documents")
  })

  it("recognizes Bulgarian wording", () => {
    expect(deriveOperatingIntent("Анализ на фирмата")).toBe("business_analysis")
    expect(deriveOperatingIntent("Прочети този документ")).toBe("documents")
  })

  it("falls back to documents for an unmatched request", () => {
    expect(deriveOperatingIntent("hallo")).toBe("documents")
  })

  it("only ever returns a declared intent", () => {
    for (const text of ["x", "finanz", "vertrag", "irgendwas"]) {
      expect(OPERATING_INTENTS).toContain(deriveOperatingIntent(text))
    }
  })
})

describe("selectOperatingAgent", () => {
  it("selects the agent that matches the intent", () => {
    expect(selectOperatingAgent({ objective: "Analysiere mein Unternehmen" }).agent?.id).toBe("business-consultant")
    expect(selectOperatingAgent({ objective: "Erkläre die Rechnung" }).agent?.id).toBe("financial-analysis")
    expect(selectOperatingAgent({ objective: "Kündigungsfrist im Vertrag" }).agent?.id).toBe("contract-management")
    expect(selectOperatingAgent({ objective: "Recherchiere die Quelle" }).agent?.id).toBe("research")
    expect(selectOperatingAgent({ objective: "Brief vom Jobcenter" }).agent?.id).toBe("personal-administration")
    expect(selectOperatingAgent({ objective: "Welche Frist gilt hier?" }).agent?.id).toBe("workflow-coordination")
  })

  it("always returns a registered agent, never a guess", () => {
    for (const text of ["hallo", "finanz", "документ", "irgendwas"]) {
      const selection = selectOperatingAgent({ objective: text })
      expect(selection.code, text).toBeNull()
      expect(selection.agent, text).not.toBeNull()
    }
  })

  it("refuses honestly when the agent is not available to the product", () => {
    const selection = selectOperatingAgent({ objective: "Analysiere mein Unternehmen", product: "one" })
    expect(selection.agent).toBeNull()
    expect(selection.code).toBe("OPERATING_AGENT_NOT_AVAILABLE_FOR_PRODUCT")
  })

  it("serves a shared agent to both products", () => {
    expect(selectOperatingAgent({ objective: "Lies dieses PDF", product: "one" }).agent?.id).toBe("document-intelligence")
    expect(selectOperatingAgent({ objective: "Lies dieses PDF", product: "business" }).agent?.id).toBe("document-intelligence")
  })
})

describe("buildOperatingObjective", () => {
  it("names the selected agent and bounds the focus", () => {
    const objective = buildOperatingObjective({ agentId: "research", focus: "  Quelle prüfen  " })
    expect(objective).toBe("HORIZON AI · research — Quelle prüfen")
    expect(objective.length).toBeLessThanOrEqual(2000)
  })

  it("bounds an oversized focus", () => {
    const objective = buildOperatingObjective({ agentId: "research", focus: "x".repeat(5000) })
    expect(objective.length).toBeLessThanOrEqual(2000)
  })
})
