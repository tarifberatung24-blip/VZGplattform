import { describe, expect, it } from "vitest"
import {
  buildApprovedContext,
  buildAssistantReply,
  classifyAssistantQuestion,
  findApprovedContent,
} from "@/lib/customer-assistant"

describe("customer assistant safety contract", () => {
  it("retrieves source-linked approved content for a supported question", () => {
    const matches = findApprovedContent("Wie melde ich meinen Wohnsitz an?", "de")

    expect(matches.length).toBeGreaterThan(0)
    expect(matches[0]).toMatchObject({ slug: "anmeldung" })
    expect(matches[0].sources.length).toBeGreaterThan(0)
  })

  it("fails closed when approved content does not cover a tariff question", () => {
    const context = buildApprovedContext("Wie viel kostet Tarif X mit Vollkasko?", "de")

    expect(context.matches).toHaveLength(0)
    expect(context.answerMode).toBe("NO_APPROVED_CONTENT")
  })

  it("hands personal, legal, medical and tax questions to a human", () => {
    expect(classifyAssistantQuestion("Welche Police soll ich für meinen Schaden wählen?")).toBe("HUMAN_HANDOFF")
    expect(classifyAssistantQuestion("Kann ich gegen diesen Bescheid rechtlich vorgehen?")).toBe("HUMAN_HANDOFF")
    expect(classifyAssistantQuestion("Welche Diagnose habe ich?")).toBe("HUMAN_HANDOFF")
    expect(classifyAssistantQuestion("Wie viel Steuer muss ich persönlich zahlen?")).toBe("HUMAN_HANDOFF")
  })

  it("includes source URLs in grounded context", () => {
    const context = buildApprovedContext("Was ist die Anmeldung?", "de")

    expect(context.promptContext).toContain("https://www.gesetze-im-internet.de/bmg/")
  })

  it("returns an explicit human handoff instead of advice for sensitive questions", () => {
    const reply = buildAssistantReply("Welche Police soll ich für meinen Schaden wählen?", "de")

    expect(reply.mode).toBe("HUMAN_HANDOFF")
    expect(reply.answer).toContain("Berater")
    expect(reply.sources).toHaveLength(0)
  })
})
