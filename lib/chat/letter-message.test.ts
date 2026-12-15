import { describe, expect, it } from "vitest"
import { formatLetterMessage } from "./letter-message"
import type { LetterExplanation } from "@/lib/letters/explanation"

const base: LetterExplanation = {
  senderType: "jobcenter",
  senderName: "Jobcenter Saarlouis",
  subject: "Fehlende Unterlagen",
  meaning: "Те искат фишовете ви за заплата.",
  deadline: "2026-12-20",
  deadlineEvidence: "bis zum 20.12.2026",
  urgency: "high",
  consequences: "Помощта може да бъде спряна.",
  legalBasis: "§ 60 SGB I",
  options: ["Изпратете документите", "Поискайте още време"],
  nextSteps: ["Намерете фишовете", "Изпратете ги по пощата"],
  replyDraftDe: "Sehr geehrte Damen und Herren,\n\nanbei ...",
  confidence: 0.9,
}
const today = new Date("2026-12-15T10:00:00Z")

describe("formatLetterMessage", () => {
  it("lays the answer out in the fixed order, draft last before the disclaimer", () => {
    const text = formatLetterMessage(base, "bg", today)
    const order = ["Подател:", "Какво искат от вас:", "Срок:", "Правно основание:", "Вашите варианти:", "Какво да направите сега:", "Чернова на отговор", "Това е ориентация"]
    const positions = order.map((label) => text.indexOf(label))
    expect(positions.every((position) => position >= 0)).toBe(true)
    expect([...positions].sort((a, b) => a - b)).toEqual(positions)
    expect(text).toContain("20.12.2026 (остават 5 дни) Внимание")
    expect(text).toContain("1. Намерете фишовете")
    expect(text).toContain("• Поискайте още време")
  })

  it("warns about a missed deadline and omits what the letter does not give", () => {
    const text = formatLetterMessage({ ...base, deadline: "2026-12-10", legalBasis: "", options: [], replyDraftDe: null }, "de", today)
    expect(text).toContain("vor 5 Tagen abgelaufen")
    expect(text).not.toContain("Rechtsgrundlage:")
    expect(text).not.toContain("Ihre Möglichkeiten")
    expect(text).not.toContain("Antwortentwurf")
    expect(text).toContain("keine Rechtsberatung")
  })

  it("says so when the letter names no deadline", () => {
    expect(formatLetterMessage({ ...base, deadline: null }, "bg", today)).toContain("Писмото не посочва срок.")
  })

  it("asks to check the original when the reading was unsure", () => {
    expect(formatLetterMessage({ ...base, confidence: 0.3 }, "bg", today)).toContain("Сравнете датите")
  })
})
