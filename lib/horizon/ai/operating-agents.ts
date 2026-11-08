import type { Locale } from "@/lib/i18n/dictionaries"
import {
  evaluateHorizonAgentOperation,
  type HorizonAgentOperation,
} from "../agent/safety"
import { getAlphaSkillContracts } from "../agent/skills"
import { listAlphaAgents, type AlphaAgent } from "../agent/team"

/**
 * HORIZON AI — the shared operating-agent registry.
 *
 * This is the versioned roster of specialist agents that HORIZON ONE and
 * HORIZON BUSINESS both run on. It is *not* a second agent system: every entry is
 * bound to an existing Alpha Team agent and its registered SOP contract, and it
 * declares the closed set of HORIZON operations it is allowed to ask for.
 *
 * The same three separations the Business Consultant established are kept here,
 * because they are what makes "permissions" checkable rather than described:
 *
 * - the registry is the closed list of who exists and what each may do;
 * - every operation is re-checked against `evaluateHorizonAgentOperation` at
 *   resolve time, so a registry entry that names a gated operation cannot slip it
 *   past the safety policy;
 * - no agent holds `send_external`, `sign_or_accept_contract` or
 *   `access_authenticated_account`, and the safety gate denies them anyway.
 *
 * `products` records which of the two product surfaces may use the agent, which is
 * what makes an agent reusable across ONE and BUSINESS a declared fact rather than
 * an accident. `alphaAgentId` is the capability ceiling: an agent's operations must
 * be a subset of its bound Alpha Team agent's own operations, so the roster can
 * never claim more than the SOPs already allow.
 *
 * The registry is pure and importable without a server: `resolveOperatingAgent`
 * reads the live Alpha Team registry and the live safety gate, so a stale entry
 * fails closed instead of executing against a changed policy.
 */

export const HORIZON_OPERATING_AGENT_VERSION = "horizon-operating-agents-v1" as const

export const OPERATING_PRODUCTS = ["one", "business"] as const
export type OperatingProduct = (typeof OPERATING_PRODUCTS)[number]

/** Inputs an agent needs. Closed list, so a contract is machine-checkable. */
export const OPERATING_INPUT_REQUIREMENTS = [
  "authenticated_owner",
  "validated_case_context",
  "owner_scoped_documents",
] as const
export type OperatingInputRequirement = (typeof OPERATING_INPUT_REQUIREMENTS)[number]

export const OPERATING_INPUT_OPTIONALS = [
  "confirmed_facts",
  "owner_scoped_documents",
  "business_profile",
  "finance_entries",
  "public_reference",
] as const
export type OperatingInputOptional = (typeof OPERATING_INPUT_OPTIONALS)[number]

/** Result kinds an agent may produce. Closed list. */
export const OPERATING_OUTPUT_KINDS = [
  "structured_findings",
  "extracted_proposed_facts",
  "draft_reference",
  "next_step_proposal",
  "summary",
] as const
export type OperatingOutputKind = (typeof OPERATING_OUTPUT_KINDS)[number]

/**
 * Provenance the engine already records on a run. An agent declares which of
 * these must accompany its output, so a result can always be traced to the model,
 * prompt, skill and inputs that produced it.
 */
export const OPERATING_PROVENANCE_FIELDS = [
  "model",
  "promptVersion",
  "skillVersion",
  "inputReferences",
] as const
export type OperatingProvenanceField = (typeof OPERATING_PROVENANCE_FIELDS)[number]

export type OperatingAgentInputContract = {
  requires: readonly OperatingInputRequirement[]
  optional: readonly OperatingInputOptional[]
  /** Stable codes for requests the agent refuses outright. */
  rejects: readonly string[]
}

export type OperatingAgentOutputContract = {
  produces: readonly OperatingOutputKind[]
  /** The existing HORIZON entity the result is stored as — never a new store. */
  persistedAs: "assistant_message"
  /** Result kinds the agent must never produce, however it is asked. */
  neverProduces: readonly string[]
}

export type OperatingAgentEvidence = {
  /** Whether a result without citable inputs must be refused. */
  required: boolean
  rule: Record<Locale, string>
  provenance: readonly OperatingProvenanceField[]
}

export type OperatingAgentEscalation = {
  onMissingEvidence: Record<Locale, string>
  onRefusal: Record<Locale, string>
  /** External action is never autonomous; human approval is always required. */
  approval: "required"
}

export type OperatingAgent = {
  id: OperatingAgentId
  version: string
  name: Record<Locale, string>
  role: Record<Locale, string>
  scope: Record<Locale, string>
  /** The existing Alpha Team agent this one runs as — the capability ceiling. */
  alphaAgentId: string
  sopId: string
  skillVersion: string
  operations: readonly HorizonAgentOperation[]
  input: OperatingAgentInputContract
  output: OperatingAgentOutputContract
  evidence: OperatingAgentEvidence
  refusals: readonly string[]
  escalation: OperatingAgentEscalation
  /** The product surfaces allowed to use this agent. */
  products: readonly OperatingProduct[]
}

export const OPERATING_AGENT_IDS = [
  "personal-administration",
  "document-intelligence",
  "contract-management",
  "business-consultant",
  "financial-analysis",
  "research",
  "workflow-coordination",
] as const
export type OperatingAgentId = (typeof OPERATING_AGENT_IDS)[number]

const BOTH: readonly OperatingProduct[] = ["one", "business"]

/**
 * The registry. Operations are a strict subset of the bound Alpha Team agent's own
 * operations; `sopId` and `skillVersion` must match the live SOP contract, and
 * `resolveOperatingAgent` re-checks all three, so this table cannot drift from the
 * policy it claims to obey.
 */
export const OPERATING_AGENT_REGISTRY: readonly OperatingAgent[] = [
  {
    id: "personal-administration",
    version: "1.0.0",
    name: { bg: "Личен административен агент", de: "Persönlicher Verwaltungs-Agent" },
    role: {
      bg: "Помага с писма и задачи от институции (Kindergeld, Jobcenter, община) в личния случай.",
      de: "Hilft bei Briefen und Aufgaben von Stellen (Kindergeld, Jobcenter, Kommune) im persönlichen Fall.",
    },
    scope: {
      bg: "Само лични случаи. Анализира и предлага следващи стъпки; не подава и не подписва.",
      de: "Nur persönliche Fälle. Analysiert und schlägt nächste Schritte vor; reicht nichts ein und unterschreibt nichts.",
    },
    alphaAgentId: "social-benefits",
    sopId: "SOP-SOCIAL-001",
    skillVersion: "1.0.0",
    operations: ["read_case", "analyse_user_document", "extract_proposed_facts", "propose_next_step"],
    input: {
      requires: ["authenticated_owner", "validated_case_context"],
      optional: ["confirmed_facts"],
      rejects: ["third_party_case", "anonymous_request"],
    },
    output: {
      produces: ["summary", "extracted_proposed_facts", "next_step_proposal"],
      persistedAs: "assistant_message",
      neverProduces: ["eligibility_decision", "benefit_amount", "external_submission"],
    },
    evidence: {
      required: true,
      rule: {
        bg: "Всяко твърдение сочи към потвърден факт или документ в случая; липсващите факти се отбелязват.",
        de: "Jede Aussage verweist auf eine bestätigte Tatsache oder ein Dokument im Fall; fehlende Fakten werden markiert.",
      },
      provenance: ["model", "promptVersion", "skillVersion", "inputReferences"],
    },
    refusals: ["eligibility_guarantee", "invented_benefit_amount", "external_submission_request"],
    escalation: {
      onMissingEvidence: {
        bg: "Спира и иска липсващата информация, вместо да предполага.",
        de: "Hält an und fragt nach den fehlenden Angaben, statt zu vermuten.",
      },
      onRefusal: {
        bg: "Обяснява отказа и насочва към човешка консултация.",
        de: "Erklärt die Ablehnung und verweist auf eine menschliche Beratung.",
      },
      approval: "required",
    },
    products: ["one"],
  },
  {
    id: "document-intelligence",
    version: "1.0.0",
    name: { bg: "Агент за документи", de: "Dokumenten-Intelligenz-Agent" },
    role: {
      bg: "Класифицира документи, извлича предложени факти и посочва липсващи доказателства.",
      de: "Klassifiziert Dokumente, extrahiert vorgeschlagene Fakten und benennt fehlende Nachweise.",
    },
    scope: {
      bg: "Чете само документи, които принадлежат на валидирания случай. Нищо не се потвърждава автоматично.",
      de: "Liest nur Dokumente, die zum validierten Fall gehören. Nichts wird automatisch bestätigt.",
    },
    alphaAgentId: "document-intake",
    sopId: "SOP-DOCUMENTS-001",
    skillVersion: "1.0.0",
    operations: ["read_case", "analyse_user_document", "extract_proposed_facts"],
    input: {
      requires: ["authenticated_owner", "validated_case_context", "owner_scoped_documents"],
      optional: ["confirmed_facts"],
      rejects: ["document_outside_case", "unreadable_source"],
    },
    output: {
      produces: ["extracted_proposed_facts", "summary"],
      persistedAs: "assistant_message",
      neverProduces: ["confirmed_fact_without_review", "external_submission"],
    },
    evidence: {
      required: true,
      rule: {
        bg: "Извлеченото остава предложение с източник; потвърждаването е на собственика.",
        de: "Extrahierte Angaben bleiben Vorschläge mit Quelle; die Bestätigung liegt beim Eigentümer.",
      },
      provenance: ["model", "promptVersion", "skillVersion", "inputReferences"],
    },
    refusals: ["document_outside_case", "source_text_absent", "auto_confirm_fact"],
    escalation: {
      onMissingEvidence: {
        bg: "Отбелязва липсващия документ и не измисля съдържание.",
        de: "Markiert das fehlende Dokument und erfindet keinen Inhalt.",
      },
      onRefusal: {
        bg: "Връща кода на отказа, без да разкрива чужди данни.",
        de: "Gibt den Ablehnungscode zurück, ohne fremde Daten offenzulegen.",
      },
      approval: "required",
    },
    products: BOTH,
  },
  {
    id: "contract-management",
    version: "1.0.0",
    name: { bg: "Агент за договори", de: "Vertragsmanagement-Agent" },
    role: {
      bg: "Извлича данни от договори, срокове за прекратяване и сравнява условия.",
      de: "Extrahiert Vertragsdaten, Kündigungsfristen und vergleicht Bedingungen.",
    },
    scope: {
      bg: "Чете договори в рамките на случая. Не прекратява и не подписва договор.",
      de: "Liest Verträge im Rahmen des Falls. Kündigt und unterschreibt keinen Vertrag.",
    },
    alphaAgentId: "document-intake",
    sopId: "SOP-DOCUMENTS-001",
    skillVersion: "1.0.0",
    operations: ["read_case", "analyse_user_document", "extract_proposed_facts"],
    input: {
      requires: ["authenticated_owner", "validated_case_context", "owner_scoped_documents"],
      optional: ["confirmed_facts"],
      rejects: ["document_outside_case", "third_party_contract"],
    },
    output: {
      produces: ["extracted_proposed_facts", "summary", "next_step_proposal"],
      persistedAs: "assistant_message",
      neverProduces: ["cancellation_sent", "signed_contract", "inferred_deadline"],
    },
    evidence: {
      required: true,
      rule: {
        bg: "Всеки срок и всяка сума сочат към конкретен договор или документ.",
        de: "Jede Frist und jeder Betrag verweist auf einen konkreten Vertrag oder ein Dokument.",
      },
      provenance: ["model", "promptVersion", "skillVersion", "inputReferences"],
    },
    refusals: ["automatic_cancellation", "inferred_deadline", "signature_request"],
    escalation: {
      onMissingEvidence: {
        bg: "Иска липсващия договор или страница, вместо да предполага условия.",
        de: "Fragt nach dem fehlenden Vertrag oder der Seite, statt Bedingungen zu vermuten.",
      },
      onRefusal: {
        bg: "Обяснява защо прекратяване или подпис не е позволено.",
        de: "Erklärt, warum Kündigung oder Unterschrift nicht erlaubt ist.",
      },
      approval: "required",
    },
    products: BOTH,
  },
  {
    id: "business-consultant",
    version: "1.0.0",
    name: { bg: "Бизнес консултант", de: "Business-Consultant-Agent" },
    role: {
      bg: "Диагноза на бизнеса: силни и слаби страни, тесни места и стратегически препоръки.",
      de: "Unternehmensdiagnose: Stärken, Schwächen, Engpässe und strategische Empfehlungen.",
    },
    scope: {
      bg: "Само фирмения профил. Предлага; собственикът решава и изпълнява.",
      de: "Nur das Unternehmensprofil. Schlägt vor; der Eigentümer entscheidet und handelt.",
    },
    alphaAgentId: "finance-tax",
    sopId: "SOP-FINANCE-001",
    skillVersion: "1.0.0",
    operations: ["read_case", "analyse_user_document", "propose_next_step"],
    input: {
      requires: ["authenticated_owner", "validated_case_context"],
      optional: ["business_profile", "finance_entries", "confirmed_facts"],
      rejects: ["third_party_business", "anonymous_request"],
    },
    output: {
      produces: ["structured_findings", "next_step_proposal"],
      persistedAs: "assistant_message",
      neverProduces: ["guaranteed_outcome", "financial_forecast_as_fact", "external_filing"],
    },
    evidence: {
      required: true,
      rule: {
        bg: "Всяка констатация носи клас на доказателство; предположенията не се представят като факти.",
        de: "Jeder Befund trägt eine Evidenzklasse; Annahmen werden nicht als Fakten dargestellt.",
      },
      provenance: ["model", "promptVersion", "skillVersion", "inputReferences"],
    },
    refusals: ["eligibility_guarantee", "invented_figure", "external_filing"],
    escalation: {
      onMissingEvidence: {
        bg: "Отбелязва липсващите данни и иска потвърждение от собственика.",
        de: "Markiert fehlende Daten und bittet den Eigentümer um Bestätigung.",
      },
      onRefusal: {
        bg: "Насочва към квалифициран специалист, когато темата го изисква.",
        de: "Verweist auf eine qualifizierte Fachperson, wenn das Thema es erfordert.",
      },
      approval: "required",
    },
    products: ["business"],
  },
  {
    id: "financial-analysis",
    version: "1.0.0",
    name: { bg: "Финансов анализатор", de: "Finanzanalyse-Agent" },
    role: {
      bg: "Категоризира разходи и приходи, обобщава паричния поток по наличните данни.",
      de: "Kategorisiert Ausgaben und Einnahmen, fasst den Cashflow aus vorhandenen Daten zusammen.",
    },
    scope: {
      bg: "Изчислява само от наличните записи и документи; не дава данъчен или инвестиционен съвет.",
      de: "Rechnet nur aus vorhandenen Einträgen und Dokumenten; gibt keine Steuer- oder Anlageberatung.",
    },
    alphaAgentId: "finance-tax",
    sopId: "SOP-FINANCE-001",
    skillVersion: "1.0.0",
    operations: ["read_case", "analyse_user_document", "draft_content", "propose_next_step"],
    input: {
      requires: ["authenticated_owner", "validated_case_context"],
      optional: ["finance_entries", "business_profile", "owner_scoped_documents"],
      rejects: ["third_party_data", "unverified_balance_source"],
    },
    output: {
      produces: ["structured_findings", "summary", "draft_reference"],
      persistedAs: "assistant_message",
      neverProduces: ["tax_result", "invented_figure", "guaranteed_saving"],
    },
    evidence: {
      required: true,
      rule: {
        bg: "Всяка сума е от запис или документ; детерминистичните изчисления не се делегират на модела.",
        de: "Jeder Betrag stammt aus einem Eintrag oder Dokument; deterministische Berechnungen gehen nicht an das Modell.",
      },
      provenance: ["model", "promptVersion", "skillVersion", "inputReferences"],
    },
    refusals: ["tax_advice", "invented_figure", "external_filing"],
    escalation: {
      onMissingEvidence: {
        bg: "Показва кои записи липсват, вместо да попълва с приблизителни стойности.",
        de: "Zeigt, welche Einträge fehlen, statt mit Schätzwerten zu füllen.",
      },
      onRefusal: {
        bg: "Обяснява границата и предлага следваща проверка от човек.",
        de: "Erklärt die Grenze und schlägt eine menschliche Prüfung als nächsten Schritt vor.",
      },
      approval: "required",
    },
    products: BOTH,
  },
  {
    id: "research",
    version: "1.0.0",
    name: { bg: "Изследователски агент", de: "Recherche-Agent" },
    role: {
      bg: "Чете и обобщава валидирани източници по въпроса и винаги посочва източника.",
      de: "Liest und fasst validierte Quellen zur Frage zusammen und nennt stets die Quelle.",
    },
    scope: {
      bg: "Работи само с източници, които са в случая или са публично достъпни. Без външно действие.",
      de: "Arbeitet nur mit Quellen im Fall oder öffentlich zugänglichen Quellen. Keine externe Aktion.",
    },
    alphaAgentId: "document-intake",
    sopId: "SOP-DOCUMENTS-001",
    skillVersion: "1.0.0",
    operations: ["read_case", "analyse_user_document", "extract_proposed_facts"],
    input: {
      requires: ["authenticated_owner", "validated_case_context"],
      optional: ["public_reference", "owner_scoped_documents"],
      rejects: ["unsourced_claim", "paywalled_account_access"],
    },
    output: {
      produces: ["summary", "structured_findings"],
      persistedAs: "assistant_message",
      neverProduces: ["unsourced_claim", "legal_determination", "external_submission"],
    },
    evidence: {
      required: true,
      rule: {
        bg: "Без източник няма твърдение; цитатът е задължителен.",
        de: "Ohne Quelle keine Aussage; die Belegstelle ist Pflicht.",
      },
      provenance: ["model", "promptVersion", "skillVersion", "inputReferences"],
    },
    refusals: ["unsourced_claim", "paywalled_account_access", "external_submission"],
    escalation: {
      onMissingEvidence: {
        bg: "Казва, че не е намерен източник, вместо да отговори по памет.",
        de: "Sagt, dass keine Quelle gefunden wurde, statt aus dem Gedächtnis zu antworten.",
      },
      onRefusal: {
        bg: "Обяснява защо източникът не е достатъчен за отговор.",
        de: "Erklärt, warum die Quelle für eine Antwort nicht ausreicht.",
      },
      approval: "required",
    },
    products: BOTH,
  },
  {
    id: "workflow-coordination",
    version: "1.0.0",
    name: { bg: "Координатор на задачи", de: "Workflow-Koordinations-Agent" },
    role: {
      bg: "Подрежда следващите стъпки и срокове от потвърдени факти в случая.",
      de: "Ordnet nächste Schritte und Fristen aus bestätigten Fakten im Fall.",
    },
    scope: {
      bg: "Предлага ред и срокове; не изпълнява и не изпраща нищо външно.",
      de: "Schlägt Reihenfolge und Fristen vor; führt nichts aus und sendet nichts nach außen.",
    },
    alphaAgentId: "deadline-monitor",
    sopId: "SOP-OPS-001",
    skillVersion: "1.0.0",
    operations: ["read_case", "propose_next_step"],
    input: {
      requires: ["authenticated_owner", "validated_case_context"],
      optional: ["confirmed_facts"],
      rejects: ["inferred_date", "third_party_case"],
    },
    output: {
      produces: ["next_step_proposal", "summary"],
      persistedAs: "assistant_message",
      neverProduces: ["inferred_deadline", "external_transmission"],
    },
    evidence: {
      required: true,
      rule: {
        bg: "Всеки срок е от потвърден факт или документ; изведените дати не се използват.",
        de: "Jede Frist stammt aus einer bestätigten Tatsache oder einem Dokument; abgeleitete Daten werden nicht verwendet.",
      },
      provenance: ["model", "promptVersion", "skillVersion", "inputReferences"],
    },
    refusals: ["inferred_date", "external_transmission", "conflicting_dates"],
    escalation: {
      onMissingEvidence: {
        bg: "Отбелязва неясния срок и иска потвърждение, вместо да изчисли дата.",
        de: "Markiert die unklare Frist und bittet um Bestätigung, statt ein Datum zu berechnen.",
      },
      onRefusal: {
        bg: "Обяснява защо датата не може да бъде определена надеждно.",
        de: "Erklärt, warum die Frist nicht zuverlässig bestimmt werden kann.",
      },
      approval: "required",
    },
    products: BOTH,
  },
]

export type ResolvedOperatingAgent = OperatingAgent & {
  /** The live Alpha Team agent and SOP contract, re-read at resolve time. */
  alphaAgent: AlphaAgent
  contractVersion: string
}

export type OperatingAgentResult<T> = { data: T | null; error: string | null; code: string | null }

const ok = <T>(data: T): OperatingAgentResult<T> => ({ data, error: null, code: null })
const fail = <T>(error: string): OperatingAgentResult<T> => ({ data: null, error, code: error })

/**
 * Resolves an agent, verifying at resolve time that:
 *   1. it names a real registered operating agent;
 *   2. the Alpha Team agent it claims is still registered;
 *   3. the SOP id and skill version still match the live contract;
 *   4. every operation is inside the bound agent's SOP AND permitted by the gate.
 *
 * Any mismatch fails closed, so a stale registry entry cannot execute against a
 * changed policy or a renamed agent.
 */
export function resolveOperatingAgent(id: string): OperatingAgentResult<ResolvedOperatingAgent> {
  const agent = OPERATING_AGENT_REGISTRY.find((entry) => entry.id === id)
  if (!agent) return fail("UNKNOWN_OPERATING_AGENT")

  const alphaAgent = listAlphaAgents().find((entry) => entry.id === agent.alphaAgentId)
  if (!alphaAgent) return fail("OPERATING_AGENT_NOT_REGISTERED")

  const [contract] = getAlphaSkillContracts([alphaAgent])
  if (!contract) return fail("OPERATING_AGENT_CONTRACT_NOT_FOUND")
  if (contract.sopId !== agent.sopId) return fail("OPERATING_AGENT_SOP_MISMATCH")
  if (contract.version !== agent.skillVersion) return fail("OPERATING_AGENT_SKILL_VERSION_MISMATCH")

  for (const operation of agent.operations) {
    if (!alphaAgent.operations.includes(operation)) return fail("OPERATING_AGENT_OPERATION_OUT_OF_SOP")
    if (!evaluateHorizonAgentOperation({ operation }).allowed) return fail("OPERATING_AGENT_OPERATION_DENIED")
  }

  return ok({ ...agent, alphaAgent, contractVersion: contract.version })
}

/** The roster view: who exists, what each may do, and what each must never do. */
export function listOperatingAgents(): Array<{
  id: OperatingAgentId
  version: string
  alphaAgentId: string
  sopId: string
  operations: readonly HorizonAgentOperation[]
  products: readonly OperatingProduct[]
  refusals: readonly string[]
}> {
  return OPERATING_AGENT_REGISTRY.map((entry) => ({
    id: entry.id,
    version: entry.version,
    alphaAgentId: entry.alphaAgentId,
    sopId: entry.sopId,
    operations: entry.operations,
    products: entry.products,
    refusals: entry.refusals,
  }))
}

/** The agents available to one product surface. */
export function operatingAgentsForProduct(product: OperatingProduct): readonly OperatingAgent[] {
  return OPERATING_AGENT_REGISTRY.filter((entry) => entry.products.includes(product))
}

/**
 * The operator-facing cards: the declared role, scope, permissions and refusals of
 * every agent, in both locales. This is what the roster endpoint publishes, so the
 * console shows exactly what the registry and the safety gate enforce.
 */
export function listOperatingAgentCards(): Array<{
  id: OperatingAgentId
  version: string
  name: Record<Locale, string>
  role: Record<Locale, string>
  scope: Record<Locale, string>
  operations: readonly HorizonAgentOperation[]
  products: readonly OperatingProduct[]
  refusals: readonly string[]
  evidenceRequired: boolean
  approval: "required"
}> {
  return OPERATING_AGENT_REGISTRY.map((entry) => ({
    id: entry.id,
    version: entry.version,
    name: entry.name,
    role: entry.role,
    scope: entry.scope,
    operations: entry.operations,
    products: entry.products,
    refusals: entry.refusals,
    evidenceRequired: entry.evidence.required,
    approval: entry.escalation.approval,
  }))
}
