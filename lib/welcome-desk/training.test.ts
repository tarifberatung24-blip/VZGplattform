import { describe, expect, it } from "vitest"
import {
  detectLanguage,
  evidenceCsv,
  nextDueDate,
  parseSourceQuiz,
  parseTrainingInput,
  parseTranslatedQuiz,
  publicQuiz,
  scoreAnswers,
  summarizeAssignments,
  workerNameFromCaseTitle,
  wrongQuestionIndexes,
  isValidDateOnly,
  type QuizQuestion,
} from "./training"

const quiz: QuizQuestion[] = [
  { question: "Darf man ohne Staplerschein fahren?", options: ["Ja", "Nein"], correct: 1 },
  { question: "Was tun bei einem Defekt?", options: ["Weiterfahren", "Melden und stoppen", "Ignorieren"], correct: 1 },
]

describe("detectLanguage", () => {
  it("recognises a German safety instruction", () => {
    const result = detectLanguage("Der Gabelstapler darf nur mit gültigem Fahrausweis gefahren werden. Vor der Fahrt ist die Bremse zu prüfen und Mängel sind sofort zu melden.")
    expect(result.language).toBe("de")
    expect(result.confidence).toBeGreaterThan(0.3)
  })

  it("recognises Bulgarian, Romanian and Ukrainian", () => {
    expect(detectLanguage("Мотокарът се управлява само с валидна книжка. Преди тръгване проверете спирачките.").language).toBe("bg")
    expect(detectLanguage("Motostivuitorul se conduce doar cu permis valabil și trebuie verificat înainte de pornire.").language).toBe("ro")
    expect(detectLanguage("Навантажувач можна керувати лише з дійсним посвідченням. Перевірте гальма перед їздою, це є обов'язково.").language).toBe("uk")
  })

  it("returns unknown for too little text", () => {
    expect(detectLanguage("OK").language).toBe("unknown")
  })
})

describe("quiz", () => {
  it("accepts a valid source quiz and strips the key for workers", () => {
    const parsed = parseSourceQuiz(quiz)
    expect(parsed.ok).toBe(true)
    expect(publicQuiz(quiz)[0]).toEqual({ question: quiz[0].question, options: ["Ja", "Nein"] })
    expect(JSON.stringify(publicQuiz(quiz))).not.toContain("correct")
  })

  it("rejects a missing or out-of-range answer key, duplicate options and empty quizzes", () => {
    expect(parseSourceQuiz([{ question: "Q?", options: ["a", "b"] }])).toEqual({ ok: false, error: "QUIZ_CORRECT_INVALID" })
    expect(parseSourceQuiz([{ question: "Q?", options: ["a", "b"], correct: 2 }])).toEqual({ ok: false, error: "QUIZ_CORRECT_INVALID" })
    expect(parseSourceQuiz([{ question: "Q?", options: ["a", "A"], correct: 0 }])).toEqual({ ok: false, error: "QUIZ_OPTIONS_INVALID" })
    expect(parseSourceQuiz([])).toEqual({ ok: false, error: "QUIZ_TOO_SHORT" })
    expect(parseSourceQuiz("x")).toEqual({ ok: false, error: "QUIZ_INVALID" })
  })

  it("requires a translated quiz to mirror the source shape", () => {
    const ok = parseTranslatedQuiz([
      { question: "Може ли без книжка?", options: ["Да", "Не"], correct: 0 },
      { question: "Какво при дефект?", options: ["Продължавам", "Спирам и съобщавам", "Игнорирам"] },
    ], quiz)
    expect(ok.ok).toBe(true)
    if (ok.ok) expect(ok.quiz[0]).not.toHaveProperty("correct")
    expect(parseTranslatedQuiz([{ question: "Q", options: ["a", "b"] }], quiz).ok).toBe(false)
    expect(parseTranslatedQuiz([
      { question: "Q1", options: ["a", "b", "c"] },
      { question: "Q2", options: ["a", "b", "c"] },
    ], quiz)).toEqual({ ok: false, error: "QUIZ_OPTIONS_INVALID" })
  })

  it("scores on the server and applies the pass threshold", () => {
    expect(scoreAnswers(quiz, [1, 1], 80)).toMatchObject({ ok: true, scorePercent: 100, passed: true })
    expect(scoreAnswers(quiz, [0, 1], 80)).toMatchObject({ ok: true, scorePercent: 50, passed: false })
    expect(scoreAnswers(quiz, [0, 1], 50)).toMatchObject({ ok: true, passed: true })
    expect(scoreAnswers(quiz, [1], 80)).toEqual({ ok: false, error: "ANSWERS_INVALID" })
    expect(scoreAnswers(quiz, [1, 7], 80)).toEqual({ ok: false, error: "ANSWERS_INVALID" })
    expect(scoreAnswers(quiz, ["1", 1], 80)).toEqual({ ok: false, error: "ANSWERS_INVALID" })
    expect(wrongQuestionIndexes(quiz, [0, 1])).toEqual([0])
  })
})

describe("parseTrainingInput", () => {
  const base = {
    organizationId: "a7200000-0000-4000-8000-000000000001",
    title: "  Gabelstapler  ",
    body: "Zeile 1\r\n\r\n\r\n\r\nZeile 2",
    quiz,
  }

  it("normalises and applies defaults", () => {
    const parsed = parseTrainingInput(base)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.input).toMatchObject({ title: "Gabelstapler", body: "Zeile 1\n\nZeile 2", topic: "safety", legalBasis: "arbschg_12", passPercent: 80, recurrenceMonths: null, sourceLanguage: "de" })
  })

  it("rejects bad fields", () => {
    expect(parseTrainingInput({ ...base, organizationId: "x" })).toEqual({ ok: false, error: "ORGANIZATION_REQUIRED" })
    expect(parseTrainingInput({ ...base, title: " " })).toEqual({ ok: false, error: "TITLE_INVALID" })
    expect(parseTrainingInput({ ...base, body: "" })).toEqual({ ok: false, error: "BODY_INVALID" })
    expect(parseTrainingInput({ ...base, recurrenceMonths: 0 })).toEqual({ ok: false, error: "RECURRENCE_INVALID" })
    expect(parseTrainingInput({ ...base, passPercent: 40 })).toEqual({ ok: false, error: "PASS_PERCENT_INVALID" })
    expect(parseTrainingInput({ ...base, topic: "party" })).toEqual({ ok: false, error: "TOPIC_INVALID" })
    expect(parseTrainingInput({ ...base, sourceLanguage: "fr" })).toEqual({ ok: false, error: "LANGUAGE_INVALID" })
  })
})

describe("dates and progress", () => {
  it("computes the yearly repeat date and clamps month ends", () => {
    expect(nextDueDate("2026-12-12T10:00:00Z", 12)).toBe("2027-12-12")
    expect(nextDueDate("2027-01-31T10:00:00Z", 1)).toBe("2027-02-28")
    expect(nextDueDate("2026-12-12T10:00:00Z", null)).toBeNull()
    expect(isValidDateOnly("2027-02-30")).toBe(false)
    expect(isValidDateOnly("2027-02-28")).toBe(true)
  })

  it("counts open, passed, failed and overdue", () => {
    expect(summarizeAssignments([
      { status: "open", due_date: "2026-12-01" },
      { status: "open", due_date: null },
      { status: "failed", due_date: "2026-12-01" },
      { status: "passed", due_date: "2026-12-01" },
    ], "2026-12-12")).toEqual({ total: 4, open: 2, failed: 1, passed: 1, overdue: 2 })
  })
})

describe("evidenceCsv", () => {
  it("quotes fields, adds a BOM and neutralises formulas", () => {
    const csv = evidenceCsv([{
      worker: "=HYPERLINK(\"x\")",
      training: "Stapler, \"neu\"",
      version: 2,
      language: "bg",
      status: "passed",
      scorePercent: 100,
      attempts: 1,
      assignedAt: "2026-12-12T10:00:00Z",
      dueDate: null,
      completedAt: "2026-12-12T11:00:00Z",
      approvedBy: "Admin",
      approvedAt: "2026-12-12T09:00:00Z",
      contentSha256: "a".repeat(64),
    }])
    expect(csv.startsWith("﻿worker,training,")).toBe(true)
    expect(csv).toContain("\"'=HYPERLINK(\"\"x\"\")\"")
    expect(csv).toContain("\"Stapler, \"\"neu\"\"\"")
    expect(csv.endsWith("\r\n")).toBe(true)
  })

  it("reads the worker name from the case title", () => {
    expect(workerNameFromCaseTitle("Welcome Desk · Ivan Petrov · Berlin")).toBe("Ivan Petrov")
    expect(workerNameFromCaseTitle("Other")).toBe("Other")
  })
})
