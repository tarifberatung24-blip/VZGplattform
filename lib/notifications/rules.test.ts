import { describe, expect, it } from "vitest"
import { buildReport, computeDueNotifications, DAY_MS, featuresUsed, firstWinAt, letterDeadlineDrafts, type ActivitySnapshot, type SnapshotLetter } from "./rules"

const now = new Date("2026-10-11T08:00:00Z")
const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS).toISOString()
const base = (overrides: Partial<ActivitySnapshot> = {}): ActivitySnapshot => ({
  accountCreatedAt: daysAgo(3),
  contracts: [],
  documentCount: 0,
  caseModules: [],
  optimizeSessionCount: 0,
  sentLetterDates: [],
  savings: [],
  ...overrides,
})
const kinds = (snapshot: ActivitySnapshot) => computeDueNotifications(snapshot, now).map((draft) => draft.kind)

describe("notification rules", () => {
  it("sends nothing to a brand-new, inactive account", () => {
    expect(kinds(base())).toEqual([])
  })

  it("keeps the first weeks quiet, then sends one report per month", () => {
    expect(kinds(base({ accountCreatedAt: daysAgo(14) }))).toEqual([])
    expect(kinds(base({ accountCreatedAt: daysAgo(43) }))).not.toContain("report_monthly")
    const later = computeDueNotifications(base({ accountCreatedAt: daysAgo(60), documentCount: 1 }), now)
    expect(later.map((draft) => draft.dedupeKey)).toEqual(["report_monthly:2026-10"])
  })

  it("nudges an account with no activity at all from day 25, once", () => {
    const due = computeDueNotifications(base({ accountCreatedAt: daysAgo(25) }), now)
    expect(due.map((draft) => draft.dedupeKey)).toContain("inactive_nudge")
    expect(kinds(base({ accountCreatedAt: daysAgo(25), documentCount: 1 }))).not.toContain("inactive_nudge")
  })

  it("confirms the first win 24 hours after an evidenced saving or a sent letter", () => {
    const fresh = base({ savings: [{ status: "secured", annualSavingCents: 29400, createdAt: daysAgo(0.5) }] })
    expect(kinds(fresh)).not.toContain("first_win")
    const ready = base({ savings: [{ status: "secured", annualSavingCents: 29400, createdAt: daysAgo(1.5) }] })
    expect(kinds(ready)).toContain("first_win")
    expect(kinds(base({ sentLetterDates: [daysAgo(2)] }))).toContain("first_win")
    expect(firstWinAt(base({ savings: [{ status: "cancelled", annualSavingCents: 100, createdAt: daysAgo(5) }] }))).toBeNull()
  })

  it("reminds 30 and 7 days before a cancellation deadline, each once per deadline", () => {
    const in20 = new Date(now.getTime() + 20 * DAY_MS).toISOString().slice(0, 10)
    const in5 = new Date(now.getTime() + 5 * DAY_MS).toISOString().slice(0, 10)
    const past = new Date(now.getTime() - 2 * DAY_MS).toISOString().slice(0, 10)
    const due = computeDueNotifications(
      base({
        contracts: [
          { id: "a", title: "Strom", cancellationDeadline: in20 },
          { id: "b", title: "Handy", cancellationDeadline: in5 },
          { id: "c", title: "Alt", cancellationDeadline: past },
          { id: "d", title: "Ohne", cancellationDeadline: null },
        ],
      }),
      now,
    )
    expect(due.map((draft) => draft.dedupeKey)).toEqual([`deadline_7:b:${in5}`, `deadline_30:a:${in20}`])
    expect(due.find((draft) => draft.kind === "deadline_7")?.payload).toMatchObject({ title: "Handy", daysLeft: 5 })
  })

  it("counts used functions against the catalogue and only evidenced savings", () => {
    const snapshot = base({
      documentCount: 2,
      contracts: [{ id: "a", title: "Strom", cancellationDeadline: null }],
      caseModules: ["kuendigung", "jobcenter", "general"],
      optimizeSessionCount: 1,
      sentLetterDates: [daysAgo(3)],
      savings: [
        { status: "secured", annualSavingCents: 29400, createdAt: daysAgo(4) },
        { status: "realized", annualSavingCents: 12000, createdAt: daysAgo(30) },
        { status: "cancelled", annualSavingCents: 99900, createdAt: daysAgo(10) },
      ],
    })
    expect(featuresUsed(snapshot)).toEqual(["documents", "contracts", "cancellation", "benefits", "tariff_compare", "letter_sent"])
    expect(buildReport(snapshot, now)).toMatchObject({ featureTotal: 8, securedSavingsCents: 29400, realizedSavingsCents: 12000, sentLetters: 1 })
  })

  it("never produces two drafts with the same dedupe key", () => {
    const due = computeDueNotifications(base({ accountCreatedAt: daysAgo(30), sentLetterDates: [daysAgo(3)] }), now)
    expect(new Set(due.map((draft) => draft.dedupeKey)).size).toBe(due.length)
  })
})

describe("letter deadline guard", () => {
  // now = 2026-10-11
  const letter = (overrides: Partial<SnapshotLetter> = {}): SnapshotLetter => ({
    documentId: "doc-1",
    deadline: "2026-10-16",
    hasEvidence: true,
    confidence: 0.9,
    senderType: "tax_office",
    done: false,
    overrideDate: null,
    ...overrides,
  })
  const at = (iso: string, letters: SnapshotLetter[]) =>
    letterDeadlineDrafts(base({ letters }), new Date(`${iso}T06:00:00Z`)).map((draft) => draft.dedupeKey)

  it("reminds once in the last week, once in the last 2 days, on the day and the day after", () => {
    const one = [letter()]
    expect(at("2026-10-08", one)).toEqual([])
    expect(at("2026-10-09", one)).toEqual(["letter_deadline_7:doc-1:2026-10-16"])
    expect(at("2026-10-13", one)).toEqual(["letter_deadline_7:doc-1:2026-10-16"])
    expect(at("2026-10-14", one)).toEqual(["letter_deadline_2:doc-1:2026-10-16"])
    expect(at("2026-10-16", one)).toEqual(["letter_deadline_0:doc-1:2026-10-16"])
    expect(at("2026-10-17", one)).toEqual(["letter_deadline_missed:doc-1:2026-10-16"])
    expect(at("2026-10-18", one)).toEqual([])
  })

  it("counts calendar days in UTC, whatever the hour of the run", () => {
    const late = letterDeadlineDrafts(base({ letters: [letter()] }), new Date("2026-10-15T23:30:00Z"))
    expect(late[0].payload.daysLeft).toBe(1)
  })

  it("stops after done and needs evidence for a date the letter gave", () => {
    expect(at("2026-10-14", [letter({ done: true })])).toEqual([])
    expect(at("2026-10-14", [letter({ hasEvidence: false })])).toEqual([])
  })

  it("follows a date the user corrected, with a new key", () => {
    expect(at("2026-10-14", [letter({ hasEvidence: false, overrideDate: "2026-10-20" })])).toEqual(["letter_deadline_7:doc-1:2026-10-20"])
  })

  it("asks to check the date only for an unsure machine reading", () => {
    const [unsure] = letterDeadlineDrafts(base({ letters: [letter({ confidence: 0.5 })] }), now)
    expect(unsure.payload).toMatchObject({ lowConfidence: true, documentId: "doc-1", date: "2026-10-16", senderType: "tax_office" })
    const [corrected] = letterDeadlineDrafts(base({ letters: [letter({ confidence: 0.5, overrideDate: "2026-10-16" })] }), now)
    expect(corrected.payload.lowConfidence).toBe(false)
  })

  it("is part of the daily rules and works without the letters field", () => {
    expect(kinds(base({ letters: [letter()] }))).toContain("letter_deadline_7")
    expect(kinds(base())).toEqual([])
  })
})
