import type { Locale } from "@/lib/i18n/dictionaries"

/**
 * The scope guard for the Welcome Desk assistant.
 *
 * The offer draws a hard line: the assistant may explain administrative
 * procedures, but it must never cross into Rechtsdienstleistung (RDG §2) or
 * Steuerberatung (StBerG §2), and it must never make a decision on the worker's
 * behalf. This module is that line as code — the copy on the public page says
 * what the service does not do, and this function is what actually refuses to do
 * it.
 *
 * The design is an allowlist, not a blocklist: a question is answered only when
 * it matches a known administrative topic, and everything else escalates to a
 * human. That is the safe default — an unknown question about a tax form must
 * escalate, and a blocklist would let it through.
 *
 * Three outcomes:
 * - `answer`  — a known administrative topic; the assistant may explain it.
 * - `refer`   — a topic that belongs to someone else by law (Familienkasse,
 *               Lohnsteuerhilfeverein, Faire Mobilität, an Anwalt); the assistant
 *               points there and does not answer the substance.
 * - `escalate`— anything else, including anything that reads like a request for
 *               legal or tax advice; a human takes over.
 *
 * Every outcome carries the disclosure that the assistant is an AI (AI Act
 * Art. 50(1)), so a caller cannot forget to show it.
 */

export const SCOPE_OUTCOMES = ["answer", "refer", "escalate"] as const
export type ScopeOutcome = (typeof SCOPE_OUTCOMES)[number]

/** Topics the assistant may explain: administrative procedure, never advice. */
export const SCOPE_ALLOWED_TOPICS = [
  "anmeldung",
  "abmeldung",
  "ummeldung",
  "steuer_id",
  "sv_nummer",
  "krankenkasse",
  "bankkonto",
  "unterlagen",
  "beglaubigung",
  "uebersetzung",
  "termin",
] as const
export type ScopeAllowedTopic = (typeof SCOPE_ALLOWED_TOPICS)[number]

/**
 * The words a worker actually uses for each allowed topic, in the three
 * languages. A topic matches on any of its fragments; the topic key itself is
 * the canonical name reported in the decision.
 */
export const scopeTopicAliases: Record<ScopeAllowedTopic, readonly string[]> = {
  anmeldung: ["anmeldung", "wohnsitz", "melde", "регистр", "адрес", "înregistr", "domiciliu"],
  abmeldung: ["abmeldung", "отпис", "radiere"],
  ummeldung: ["ummeldung", "пререгистр", "schimbarea adresei"],
  steuer_id: ["steuer-id", "steuer_id", "steuerid", "steuernummer", "данъчен номер", "данъчна карта", "număr fiscal"],
  sv_nummer: ["sv-nummer", "sv_nummer", "sozialversicherung", "социално осигур", "asigurare social"],
  krankenkasse: ["krankenkasse", "здравна каса", "asigurare de sănătate"],
  bankkonto: ["bankkonto", "girokonto", "банкова", "cont bancar", "iban"],
  unterlagen: ["unterlagen", "документи", "documente", "papers"],
  beglaubigung: ["beglaubig", "заверк", "legaliz"],
  uebersetzung: ["übersetzung", "uebersetzung", "превод", "traducere"],
  termin: ["termin", "среща", "programare", "appointment"],
}

/**
 * A trigger is a phrase that names a topic we must not handle ourselves. The
 * list is deliberately blunt: it catches the words a worker would actually use,
 * and a false positive only means a human answers, which is the safe direction.
 */
export type ScopeTrigger = {
  /** The rule this trigger enforces, for the audit note. */
  basis: "RDG §2" | "StBerG §2" | "out_of_scope"
  /** Where the assistant sends the question instead. */
  referTo: "familienkasse" | "lohnsteuerhilfeverein" | "faire_mobilitaet" | "anwalt" | "hr" | "none"
  /** Lower-case fragments; a match on any one triggers the rule. */
  fragments: readonly string[]
  outcome: ScopeOutcome
}

export const scopeTriggers: readonly ScopeTrigger[] = [
  {
    basis: "StBerG §2",
    referTo: "lohnsteuerhilfeverein",
    outcome: "refer",
    fragments: [
      "steuerklasse", "steuererklärung", "steuererklarung", "steuerbescheid", "einkommensteuer",
      "werbungskosten", "steuererstattung", "данъка", "данък ", "данъчна декларация",
      "върна данък", "declarați", "declaratia", "impozit",
    ],
  },
  {
    basis: "StBerG §2",
    referTo: "familienkasse",
    outcome: "refer",
    fragments: ["kindergeld", "kinderfreibetrag", "kinderzuschlag", "familienkasse", "детски", "alocați"],
  },
  {
    basis: "RDG §2",
    referTo: "anwalt",
    outcome: "refer",
    fragments: [
      "kündigung", "kuendigung", "abmahnung", "widerspruch", "klage", "vertrag prüf",
      "arbeitsvertrag", "aufhebungsvertrag", "prüf bitte", "уволн", "предупрежд", "обжалв",
      "провери договор", "concedier", "preaviz", "contestați",
    ],
  },
  {
    basis: "RDG §2",
    referTo: "anwalt",
    outcome: "refer",
    fragments: [
      "lohn nicht", "lohn aussteht", "lohnausfall", "arbeitszeitbetrug", "mobbing", "gemobbt", "diskriminier",
      "не плаща", "забавена заплата", "nu plăte", "salariu neplătit",
    ],
  },
  {
    basis: "out_of_scope",
    referTo: "hr",
    outcome: "escalate",
    fragments: ["aufenthaltstitel", "visum", "abschiebung", "asyl", "staatsangehörigkeit", "einbürgerung"],
  },
]

/**
 * The escalation envelope every outcome carries. `disclosure` is mandatory
 * (AI Act Art. 50(1)) and `boundary` names the law that forced a `refer` or an
 * `escalate`, so the UI can show why the assistant did not answer.
 */
export type ScopeDecision = {
  outcome: ScopeOutcome
  /** The matched topic, when the outcome is `answer`. */
  topic: ScopeAllowedTopic | null
  /** The legal basis that forced the outcome, when it is not `answer`. */
  basis: ScopeTrigger["basis"] | null
  /** Where to send the question, when it is not answered here. */
  referTo: ScopeTrigger["referTo"] | null
  /** True when a human must take over (always true for `escalate`). */
  escalateToHuman: boolean
  /** Always present: the assistant is an AI. */
  disclosure: string
}

/** The AI disclosure, per UI locale. Kept here so no caller can omit it. */
export const aiDisclosure: Record<Locale, string> = {
  bg: "Отговаря асистент с изкуствен интелект. Той обяснява административни стъпки и не дава правен или данъчен съвет.",
  de: "Es antwortet ein Assistent mit künstlicher Intelligenz. Er erklärt Verwaltungsschritte und gibt keine rechtliche oder steuerliche Beratung.",
}

const romanianDisclosure = "Răspunde un asistent cu inteligență artificială. Explică pași administrativi și nu dă consultanță juridică sau fiscală."

/** Disclosure in the worker's language. Romanian is a checklist language, not an app locale. */
export function workerDisclosure(language: string): string {
  if (language === "de") return aiDisclosure.de
  if (language === "ro") return romanianDisclosure
  return aiDisclosure.bg
}

function normalize(text: string): string {
  return text.toLocaleLowerCase("de-DE")
}

/**
 * Classifies one worker question.
 *
 * The order is fixed and matters: the professional-law triggers are checked
 * first, so a question that mentions both a safe topic and a forbidden one
 * ("Krankenkasse und Steuerklasse") is refused rather than answered.
 */
export function classifyWorkerQuestion(question: string): ScopeDecision {
  const text = normalize(question ?? "")

  for (const trigger of scopeTriggers) {
    if (trigger.fragments.some((fragment) => text.includes(fragment))) {
      return {
        outcome: trigger.outcome,
        topic: null,
        basis: trigger.basis,
        referTo: trigger.referTo,
        escalateToHuman: trigger.outcome === "escalate",
        disclosure: aiDisclosure.bg,
      }
    }
  }

  const topic = SCOPE_ALLOWED_TOPICS.find((allowed) => scopeTopicAliases[allowed].some((alias) => text.includes(alias))) ?? null
  if (topic) {
    return {
      outcome: "answer",
      topic,
      basis: null,
      referTo: null,
      escalateToHuman: false,
      disclosure: aiDisclosure.bg,
    }
  }

  // Unknown: escalate. An unrecognized question about a form may well be a tax
  // question, and the allowlist means we never guess.
  return {
    outcome: "escalate",
    topic: null,
    basis: "out_of_scope",
    referTo: "hr",
    escalateToHuman: true,
    disclosure: aiDisclosure.bg,
  }
}

/** Whether the assistant may produce any substantive answer at all. */
export function mayAnswerSubstantively(decision: ScopeDecision): boolean {
  return decision.outcome === "answer" && decision.topic !== null
}
