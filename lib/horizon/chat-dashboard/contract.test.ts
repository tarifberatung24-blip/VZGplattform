import { describe, expect, it } from "vitest"
import { buildChatObjective, chatRunsEnabled, parseChatAnswer } from "./contract"
import { sanitizeFieldAnswers } from "./fields"

describe("parseChatAnswer — exactly three next steps", () => {
  it("splits prose and a numbered list", () => {
    const answer = parseChatAnswer(
      "Das Finanzamt fordert eine Nachzahlung.\n\nNächste Schritte:\n1. Bescheid prüfen\n2. Frist notieren\n3. Betrag überweisen",
      "de",
    )
    expect(answer.explanation).toBe("Das Finanzamt fordert eine Nachzahlung.")
    expect(answer.nextSteps).toEqual(["Bescheid prüfen", "Frist notieren", "Betrag überweisen"])
  })

  it("cuts more than three steps to the first three", () => {
    const answer = parseChatAnswer("Писмо от Jobcenter.\n- едно\n- две\n- три\n- четири\n- пет", "bg")
    expect(answer.nextSteps).toEqual(["едно", "две", "три"])
  })

  it("fills fewer than three steps with safe generic steps in the client's language", () => {
    const answer = parseChatAnswer("Писмо от банката.\n1) Обади се в банката", "bg")
    expect(answer.nextSteps).toHaveLength(3)
    expect(answer.nextSteps[0]).toBe("Обади се в банката")
    expect(answer.nextSteps[1]).toMatch(/оригинала|срок/)
  })

  it("always returns three steps, even for an answer without a list", () => {
    const answer = parseChatAnswer("Only prose.", "de")
    expect(answer.nextSteps).toHaveLength(3)
    expect(new Set(answer.nextSteps).size).toBe(3)
  })

  it("accepts a JSON answer", () => {
    const answer = parseChatAnswer(JSON.stringify({ explanation: "Mahnung.", nextSteps: ["a", "b", "c", "d"] }), "de")
    expect(answer).toEqual({ explanation: "Mahnung.", nextSteps: ["a", "b", "c"] })
  })

  it("strips markdown emphasis", () => {
    const answer = parseChatAnswer("**Wichtig**: Frist.\n1. **Zahlen**\n2. b\n3. c", "de")
    expect(answer.explanation).toBe("Wichtig: Frist.")
    expect(answer.nextSteps[0]).toBe("Zahlen")
  })
})

describe("chat flags and inputs", () => {
  it("creates runs only when HORIZON_CHAT_RUNS_ENABLED is exactly true", () => {
    expect(chatRunsEnabled({})).toBe(false)
    expect(chatRunsEnabled({ HORIZON_CHAT_RUNS_ENABLED: "1" })).toBe(false)
    expect(chatRunsEnabled({ HORIZON_CHAT_RUNS_ENABLED: "true" })).toBe(true)
  })

  it("asks the assistant for exactly three steps in the client's language", () => {
    expect(buildChatObjective("bg", true)).toMatch(/Bulgarian/)
    expect(buildChatObjective("de", false)).toMatch(/German/)
    expect(buildChatObjective("de", true)).toMatch(/exactly 3/)
  })

  it("keeps only known fact keys with short string values", () => {
    expect(sanitizeFieldAnswers({ tax_year: " 2025 ", owner_id: "x", contract_provider: "", claim_type: 5 })).toEqual([
      { key: "tax_year", value: "2025" },
    ])
    expect(sanitizeFieldAnswers(null)).toEqual([])
    expect(sanitizeFieldAnswers(["tax_year"])).toEqual([])
  })
})
