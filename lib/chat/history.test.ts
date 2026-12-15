import { describe, expect, it } from "vitest"
import { buildChatHistory } from "./history"

const CASE = "c1"

describe("buildChatHistory", () => {
  it("rebuilds the conversation in time order, with the answer after its question", () => {
    const items = buildChatHistory({
      caseId: CASE,
      messages: [
        { id: "m2", role: "assistant", content: "Отговор", createdAt: "2026-12-15T10:00:30Z" },
        { id: "m1", role: "user", content: "Въпрос", createdAt: "2026-12-15T10:00:00Z" },
      ],
      runs: [{ id: "r1", caseId: CASE, status: "completed", createdAt: "2026-12-15T10:00:01Z" }],
    })
    expect(items.map((item) => item.id)).toEqual(["msg-m1", "answer-m2"])
    expect(items[1]).toMatchObject({ kind: "assistant", text: "Отговор" })
  })

  it("keeps a card for a run that still needs the user and drops finished ones", () => {
    const items = buildChatHistory({
      caseId: CASE,
      messages: [{ id: "m1", role: "user", content: "Q", createdAt: "2026-12-15T10:00:00Z" }],
      runs: [
        { id: "wait", caseId: CASE, status: "awaiting_approval", createdAt: "2026-12-15T10:00:00Z" },
        { id: "bad", caseId: CASE, status: "failed", createdAt: "2026-12-15T10:05:00Z" },
        { id: "gone", caseId: CASE, status: "cancelled", createdAt: "2026-12-15T10:06:00Z" },
      ],
    })
    expect(items.map((item) => item.id)).toEqual(["msg-m1", "run-wait", "run-bad"])
    expect(items[1]).toMatchObject({ kind: "run", runId: "wait", caseId: CASE, status: "awaiting_approval", busy: false })
  })

  it("is empty for a case with nothing stored", () => {
    expect(buildChatHistory({ caseId: CASE, messages: [], runs: [] })).toEqual([])
  })
})
