import { createHash, randomBytes } from "node:crypto"
import type { WorkerLanguage } from "./checklist"
import { isWorkerLanguage } from "./checklist"
import { classifyWorkerQuestion, mayAnswerSubstantively, workerDisclosure, type ScopeDecision } from "./scope-guard"

/** Title prefix written by `buildEmployerCase`. The assistant gate keys off it. */
export const WELCOME_DESK_TITLE_PREFIX = "Welcome Desk ·"

export const WELCOME_DESK_FACT = "welcome_desk"
export const WELCOME_DESK_INVITE_FACT = "welcome_desk_invite_sha256"
export const WELCOME_DESK_ART9_FACT = "welcome_desk_art9_consent"
export const ART9_CONSENT_VERSION = "welcome-desk-art9-v1"
export const INVITE_TTL_MS = 30 * 24 * 60 * 60 * 1000

const TOKEN_BYTES = 32

export function isWelcomeDeskTitle(title: unknown): boolean {
  return typeof title === "string" && title.startsWith(WELCOME_DESK_TITLE_PREFIX)
}

export type OrgMembership = { organizationId: string; role: string }

/**
 * Decides which organization a new Welcome Desk case is shared with.
 *
 * `memberships === null` means the organizations table is not on this database.
 * The case is then created private. A requested id that the caller does not
 * belong to is refused. With no request and exactly one membership, that site
 * is used. Several memberships and no request stay private, so we do not guess.
 */
export function resolveOrganizationShare(input: {
  requestedId: string | null
  memberships: readonly OrgMembership[] | null
}): { organizationId: string | null; error: "NOT_A_MEMBER" | null } {
  if (input.memberships === null) return { organizationId: null, error: null }
  if (input.requestedId) {
    const member = input.memberships.some((row) => row.organizationId === input.requestedId)
    return member ? { organizationId: input.requestedId, error: null } : { organizationId: null, error: "NOT_A_MEMBER" }
  }
  if (input.memberships.length === 1) return { organizationId: input.memberships[0].organizationId, error: null }
  return { organizationId: null, error: null }
}

export function createInviteToken(): { token: string; hash: string } {
  const token = randomBytes(TOKEN_BYTES).toString("base64url")
  return { token, hash: hashInviteToken(token) }
}

export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex")
}

/** 32 bytes of base64url, no padding. Anything else is not a token we issued. */
export function isInviteToken(value: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(value)
}

export function isInviteExpired(createdAt: string | null, now = Date.now()): boolean {
  if (!createdAt) return false
  const issued = Date.parse(createdAt)
  if (Number.isNaN(issued)) return true
  return now - issued > INVITE_TTL_MS
}

export function workerLanguageOf(value: unknown): WorkerLanguage {
  return isWorkerLanguage(value) ? value : "bg"
}

/** Krankenkasse is health data. No other checklist step is. */
export function stepNeedsArt9(step: string): boolean {
  return step === "krankenkasse"
}

export function art9ConsentGiven(value: unknown): boolean {
  return value === "yes"
}

export type WelcomeDeskGate =
  | { apply: false }
  | { apply: true; allow: true; disclosure: string; topic: string; language: WorkerLanguage }
  | { apply: true; allow: false; disclosure: string; text: string; outcome: ScopeDecision["outcome"]; language: WorkerLanguage }

const referralName: Record<NonNullable<ScopeDecision["referTo"]>, string> = {
  familienkasse: "Familienkasse",
  lohnsteuerhilfeverein: "Lohnsteuerhilfeverein",
  faire_mobilitaet: "Faire Mobilität",
  anwalt: "Anwalt",
  hr: "HR",
  none: "HR",
}

function refusalText(decision: ScopeDecision, language: WorkerLanguage): string {
  const place = referralName[decision.referTo ?? "hr"]
  const body =
    language === "de"
      ? decision.outcome === "refer"
        ? `Diese Frage wird hier nicht beantwortet. Dafür ist ${place} zuständig. Ein Mensch aus dem Team übernimmt sie.`
        : "Das liegt außerhalb dieses Schreibtischs. Ein Mensch aus dem Team übernimmt die Frage."
      : language === "ro"
        ? decision.outcome === "refer"
          ? `Întrebarea nu se rezolvă aici. Este de competența ${place}. O preia un om din echipă.`
          : "Întrebarea este în afara acestui birou. O preia un om din echipă."
        : decision.outcome === "refer"
          ? `Този въпрос не се решава тук. За него отговаря ${place}. Поема го човек от екипа.`
          : "Това е извън това бюро. Въпросът поема човек от екипа."
  return `${decision.disclosure}\n\n${body}`
}

/**
 * Scope guard for one Welcome Desk case. Other cases are unchanged.
 * The disclosure is always the sentence for the worker's language.
 */
export function gateWelcomeDeskQuestion(input: {
  title: unknown
  question: string
  language: unknown
}): WelcomeDeskGate {
  if (!isWelcomeDeskTitle(input.title)) return { apply: false }
  const language = workerLanguageOf(input.language)
  const decision = classifyWorkerQuestion(input.question)
  const disclosure = workerDisclosure(language)
  const withDisclosure: ScopeDecision = { ...decision, disclosure }
  if (!mayAnswerSubstantively(withDisclosure) || !withDisclosure.topic) {
    return {
      apply: true,
      allow: false,
      disclosure,
      text: refusalText(withDisclosure, language),
      outcome: withDisclosure.outcome,
      language,
    }
  }
  return { apply: true, allow: true, disclosure, topic: withDisclosure.topic, language }
}
