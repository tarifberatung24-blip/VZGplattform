import { guideTopics, type GuideLocaleContent, type GuideSource } from "@/lib/ratgeber"
import type { Locale } from "@/lib/i18n/dictionaries"

export type AssistantQuestionClassification = "APPROVED_CONTENT" | "HUMAN_HANDOFF"
export type AssistantAnswerMode = "GROUNDED_CONTENT" | "NO_APPROVED_CONTENT" | "HUMAN_HANDOFF"

export type ApprovedContentMatch = {
  slug: string
  title: string
  content: GuideLocaleContent
  sources: GuideSource[]
  score: number
}

export type ApprovedContext = {
  matches: ApprovedContentMatch[]
  answerMode: Exclude<AssistantAnswerMode, "HUMAN_HANDOFF"> | "HUMAN_HANDOFF"
  promptContext: string
}

export type AssistantReply = {
  mode: AssistantAnswerMode
  answer: string
  sources: GuideSource[]
  matchedTopics: string[]
}

const HANDOFF_PATTERNS = [
  /persönlich|meine? (police|versicherung|vertrag|schaden)|welche(r|s)? .* (für mich|soll ich)/i,
  /recht|anwalt|klage|widerspruch|bescheid|gesetzlich|legal/i,
  /medizin|arzt|diagnose|symptom|krank|behandlung/i,
  /steuer|finanzamt|steuererklärung|tax/i,
  /entscheiden|empfehlen.*(police|tarif)|individuell|mein fall/i,
]

function normalize(value: string) {
  return value.toLocaleLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
}

export function classifyAssistantQuestion(question: string): AssistantQuestionClassification {
  return HANDOFF_PATTERNS.some((pattern) => pattern.test(question)) ? "HUMAN_HANDOFF" : "APPROVED_CONTENT"
}

function scoreTopic(question: string, locale: Locale, topic: (typeof guideTopics)[number]) {
  const normalizedQuestion = normalize(question)
  const questionTokens = new Set(normalizedQuestion.split(/[^a-z0-9]+/).filter((token) => token.length > 3))
  const terms = [
    ...topic.keywords[locale],
    topic.germanName,
    topic.content[locale].title,
    ...topic.content[locale].faq.flatMap((item) => [item.question]),
  ]
  return terms.reduce((score, term) => {
    const normalizedTerm = normalize(term)
    if (normalizedQuestion.includes(normalizedTerm)) return score + Math.max(1, normalizedTerm.split(/\s+/).length)
    const matchedTokens = normalizedTerm.split(/[^a-z0-9]+/).filter((token) => token.length > 3 && questionTokens.has(token)).length
    return score + (matchedTokens >= 1 ? matchedTokens : 0)
  }, 0)
}

export function findApprovedContent(question: string, locale: Locale, limit = 3): ApprovedContentMatch[] {
  if (classifyAssistantQuestion(question) === "HUMAN_HANDOFF") return []

  return guideTopics
    .map((topic) => ({
      slug: topic.slug,
      title: topic.content[locale].title,
      content: topic.content[locale],
      sources: topic.sources,
      score: scoreTopic(question, locale, topic),
    }))
    .filter((match) => match.score > 0)
    .sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug))
    .slice(0, limit)
}

function formatMatch(match: ApprovedContentMatch) {
  const { content } = match
  return [
    `TOPIC: ${match.title} (${match.slug})`,
    `SUMMARY: ${content.summary}`,
    `INTRO: ${content.intro}`,
    `SCOPE: ${content.scope.join("; ")}`,
    `STEPS: ${content.steps.map((step) => `${step.title}: ${step.body}`).join(" | ")}`,
    `DOCUMENTS: ${content.documents.join("; ")}`,
    `FAQ: ${content.faq.map((item) => `${item.question} — ${item.answer}`).join(" | ")}`,
    `SOURCES: ${match.sources.map((source) => `${source.label}: ${source.url}`).join("; ")}`,
  ].join("\n")
}

export function buildApprovedContext(question: string, locale: Locale): ApprovedContext {
  const classification = classifyAssistantQuestion(question)
  if (classification === "HUMAN_HANDOFF") {
    return {
      matches: [],
      answerMode: "HUMAN_HANDOFF",
      promptContext: "No personal, legal, medical, tax, or individual policy advice is permitted. Ask a human adviser to review this question.",
    }
  }

  const matches = findApprovedContent(question, locale)
  return {
    matches,
    answerMode: matches.length ? "GROUNDED_CONTENT" : "NO_APPROVED_CONTENT",
    promptContext: matches.length
      ? matches.map(formatMatch).join("\n\n")
      : "No approved company content matches this question. Do not answer from model memory. Say that a human adviser can help.",
  }
}

export function buildAssistantReply(question: string, locale: Locale): AssistantReply {
  const context = buildApprovedContext(question, locale)
  if (context.answerMode === "HUMAN_HANDOFF") {
    return {
      mode: "HUMAN_HANDOFF",
      answer: locale === "de"
        ? "Diese Frage betrifft eine persönliche oder beratungsbedürftige Entscheidung. Ein menschlicher Berater sollte deinen konkreten Fall prüfen."
        : "Този въпрос изисква лична или професионална преценка. Човешки консултант трябва да провери конкретния ти случай.",
      sources: [],
      matchedTopics: [],
    }
  }

  if (!context.matches.length) {
    return {
      mode: "NO_APPROVED_CONTENT",
      answer: locale === "de"
        ? "Dazu habe ich keine geprüfte Unternehmensinformation. Ich möchte keine Tarif-, Preis- oder Deckungsangabe erfinden. Bitte frage einen menschlichen Berater."
        : "За това нямам проверена фирмена информация. Няма да измислям данни за тарифи, цени или покритие. Моля, обърни се към човешки консултант.",
      sources: [],
      matchedTopics: [],
    }
  }

  const match = context.matches[0]
  const steps = match.content.steps.slice(0, 3).map((step) => `${step.title}: ${step.body}`).join(" ")
  const sources = match.sources.filter((source, index, all) => all.findIndex((item) => item.url === source.url) === index)
  return {
    mode: "GROUNDED_CONTENT",
    answer: `${match.content.summary}\n\n${steps}`,
    sources,
    matchedTopics: context.matches.map((item) => item.slug),
  }
}
