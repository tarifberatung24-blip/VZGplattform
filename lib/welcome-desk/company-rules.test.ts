import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { isReadConfirmTopic, minQuestionsFor, parseSourceQuiz, parseTrainingInput, parseTranslatedQuiz, scoreAnswers } from "./training"
import { buildWorkerFeed } from "./worker-app"

const base = {
  organizationId: "a7200000-0000-4000-8000-000000000001",
  title: "Hausordnung",
  body: "Rauchen nur im Raucherbereich.",
}

describe("company rules (read-and-confirm)", () => {
  it("accepts company rules without a quiz, but not a safety instruction", () => {
    const rules = parseTrainingInput({ ...base, topic: "company_rules", legalBasis: "other" })
    expect(rules.ok).toBe(true)
    if (rules.ok) expect(rules.input.quiz).toEqual([])
    expect(parseTrainingInput({ ...base, topic: "safety" })).toEqual({ ok: false, error: "QUIZ_TOO_SHORT" })
    expect(parseTrainingInput({ ...base })).toEqual({ ok: false, error: "QUIZ_TOO_SHORT" })
  })

  it("keeps the topic minimum", () => {
    expect(isReadConfirmTopic("company_rules")).toBe(true)
    expect(isReadConfirmTopic("safety")).toBe(false)
    expect(minQuestionsFor("company_rules")).toBe(0)
    expect(minQuestionsFor("safety")).toBe(1)
    expect(parseSourceQuiz([])).toEqual({ ok: false, error: "QUIZ_TOO_SHORT" })
    expect(parseSourceQuiz([], 0)).toEqual({ ok: true, quiz: [] })
  })

  it("translates an empty quiz only when the source has none", () => {
    expect(parseTranslatedQuiz([], [])).toEqual({ ok: true, quiz: [] })
    expect(parseTranslatedQuiz([], [{ question: "q", options: ["a", "b"], correct: 0 }]).ok).toBe(false)
  })

  it("scores a confirmed read without questions as passed", () => {
    expect(scoreAnswers([], [], 80)).toEqual({ ok: true, answers: [], correct: 0, total: 0, scorePercent: 100, passed: true })
    expect(scoreAnswers([], [0], 80)).toEqual({ ok: false, error: "ANSWERS_INVALID" })
  })

  it("puts an open rule on the Conditions tab", () => {
    const feed = buildWorkerFeed({
      trainings: [
        { assignmentId: "r1", title: "Hausordnung", status: "open", dueDate: null, readConfirm: true },
        { assignmentId: "t1", title: "Gabelstapler", status: "open", dueDate: null },
      ],
      deadlines: [],
      messages: [],
      steps: [],
      today: "2026-12-13",
    })
    expect(feed.map((item) => [item.kind, item.tab])).toEqual([["rule_due", "conditions"], ["training_due", "trainings"]])
  })
})

describe("company rules migration contract", () => {
  const migration = fs.readFileSync(path.resolve("supabase/migrations/20261213010000_welcome_desk_company_rules.sql"), "utf8")
  const rollback = fs.readFileSync(path.resolve("supabase/rollback/20261213010000_welcome_desk_company_rules.rollback.sql"), "utf8")
  const rls = fs.readFileSync(path.resolve("supabase/tests/rls/welcome_desk_company_rules.sql"), "utf8")

  it("changes no row and keeps the quiz rule for every other topic", () => {
    expect(migration).not.toMatch(/^\s*(update|delete from|insert into)\s/im)
    expect(migration).not.toMatch(/drop (table|column)/i)
    expect(migration).toContain("'company_rules'")
    expect(migration).toContain("a training needs at least one quiz question")
    expect(migration).toMatch(/security invoker/)
  })

  it("rolls back without deleting data", () => {
    expect(rollback).not.toMatch(/delete from|drop table/i)
    expect(rollback).toMatch(/not valid;/)
    expect(rls.trim().endsWith("rollback;")).toBe(true)
  })

  it("sorts after the Training Center migration", () => {
    const files = fs.readdirSync(path.resolve("supabase/migrations")).sort()
    expect(files.indexOf("20261212200000_welcome_desk_training_center.sql")).toBeLessThan(files.indexOf("20261213010000_welcome_desk_company_rules.sql"))
  })
})
