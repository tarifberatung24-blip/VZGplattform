/**
 * Chat-first consumer dashboard — the pure contract.
 *
 * The consumer dashboard is a single chat window. A turn either uploads a
 * document, sends a text message, or answers an inline "missing data" prompt.
 * The server answers with one of the structured responses below, and the chat
 * renders each one in place. Nothing here reads a database or calls a model.
 */

export type ChatLocale = "bg" | "de"

/** A document explanation, always with exactly three next steps. */
export type ChatAnswer = {
  explanation: string
  nextSteps: [string, string, string]
}

/** Why the chat cannot produce an explanation right now. Rendered as a calm in-chat message. */
export type ChatFallbackReason =
  | "CHAT_RUNS_DISABLED"
  | "ENGINE_MIGRATION_NOT_APPLIED"
  | "ENGINE_NOT_CONFIGURED"
  | "NO_ANSWER"

export type ChatMissingField = { key: string }

export type ChatTurnResponse =
  | { status: "processing"; caseId: string; runId: string }
  | { status: "missing_fields"; caseId: string; fields: ChatMissingField[] }
  | { status: "fallback"; caseId: string | null; reason: ChatFallbackReason }

export type ChatPollResponse =
  | { status: "processing"; runId: string }
  | { status: "awaiting_approval"; runId: string }
  | { status: "answered"; runId: string; answer: ChatAnswer }
  | { status: "failed"; runId: string }
  | { status: "fallback"; runId: string; reason: ChatFallbackReason }

/** File types the chat accepts: exactly the case document bucket allowlist. */
export const CHAT_ACCEPT = "image/jpeg,image/png,application/pdf"

/** Text the chat accepts in one message. */
export const CHAT_MESSAGE_MAX_LENGTH = 4000

/**
 * Feature flag for creating agent runs from the chat. Off unless set to "true".
 *
 * Off by default because a run's assistant step sends the case context to the
 * configured model provider. With the flag off the document is still stored
 * under the client's account and the chat shows a calm fallback message.
 */
export function chatRunsEnabled(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return env.HORIZON_CHAT_RUNS_ENABLED?.trim().toLowerCase() === "true"
}

/**
 * The run objective. The case assistant treats it as data, not instructions,
 * and answers from the owner-validated case context only.
 */
export function buildChatObjective(locale: ChatLocale, hasDocument: boolean): string {
  const language = locale === "de" ? "simple German" : "Bulgarian"
  const subject = hasDocument ? "the document the client just uploaded" : "the client's latest message"
  return [
    `Explain ${subject} in plain ${language} (2-4 short sentences).`,
    "Then list exactly 3 concrete next steps as a numbered list (1., 2., 3.).",
    "If information is missing, say which information is missing.",
  ].join(" ")
}

const DEFAULT_STEPS: Record<ChatLocale, [string, string, string]> = {
  bg: [
    "Провери дали в документа има срок и го запиши.",
    "Запази оригинала на документа.",
    "Задай въпрос тук в чата, ако нещо не е ясно.",
  ],
  de: [
    "Prüfe, ob das Schreiben eine Frist nennt, und notiere sie.",
    "Bewahre das Original des Schreibens auf.",
    "Stell hier im Chat eine Frage, wenn etwas unklar ist.",
  ],
}

const LIST_ITEM = /^\s*(?:\d{1,2}[.)]|[-*•–])\s+(.+)$/
const STEP_HEADING = /^\s*(?:#+\s*)?(?:next steps|nächste schritte|следващи стъпки)\s*:?\s*$/i

function clean(value: string, max: number): string {
  const text = value.replace(/\*\*/g, "").replace(/\s+/g, " ").trim()
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text
}

/**
 * Turns an assistant answer into an explanation plus exactly three next steps.
 *
 * Accepts a JSON object (`{ explanation, nextSteps }`) or free text with a
 * numbered or bulleted list. More than three steps are cut to the first three;
 * fewer are filled with safe, generic steps in the client's language, so the
 * chat always shows three.
 */
export function parseChatAnswer(raw: string, locale: ChatLocale): ChatAnswer {
  const text = raw.trim()
  let explanation = ""
  let steps: string[] = []

  const json = text.startsWith("{") ? safeJson(text) : null
  if (json && typeof json === "object" && !Array.isArray(json)) {
    const record = json as Record<string, unknown>
    explanation = typeof record.explanation === "string" ? record.explanation : typeof record.meaning === "string" ? record.meaning : ""
    steps = Array.isArray(record.nextSteps) ? record.nextSteps.filter((step): step is string => typeof step === "string") : []
  } else {
    const prose: string[] = []
    for (const line of text.split(/\r?\n/)) {
      if (STEP_HEADING.test(line)) continue
      const item = LIST_ITEM.exec(line)
      if (item) steps.push(item[1])
      else if (line.trim()) prose.push(line.trim())
    }
    explanation = prose.join(" ")
  }

  const cleaned = steps.map((step) => clean(step, 300)).filter(Boolean)
  const chosen = cleaned.slice(0, 3)
  for (const fallback of DEFAULT_STEPS[locale]) {
    if (chosen.length >= 3) break
    if (!chosen.includes(fallback)) chosen.push(fallback)
  }
  return {
    explanation: clean(explanation, 1500),
    nextSteps: [chosen[0], chosen[1], chosen[2]],
  }
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}
