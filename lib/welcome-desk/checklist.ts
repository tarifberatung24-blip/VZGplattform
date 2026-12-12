import type { Locale } from "@/lib/i18n/dictionaries"

/**
 * The EU-Workforce Welcome Desk onboarding checklist.
 *
 * One new employee from Bulgaria or Romania is one checklist: administrative
 * steps around the first working day, an optional work-permit step, and
 * Kindergeld, which is listed but never advised on. The model is pure data and
 * pure functions — the persistence layer (`welcome_desk_checklist_items`)
 * stores the state, this module decides what the steps are and how far a person
 * has come.
 *
 * Two boundaries are structural, not cosmetic:
 *
 * 1. **A step carries administrative information, never advice.** `explain` says
 *    what a step *is* and which papers it needs. It never says which Steuerklasse
 *    to pick or how to file a return — that is the assistant's job to refuse and
 *    escalate (see `scope-guard.ts`).
 * 2. **Kindergeld is referral-only.** It is a family-benefit question under the
 *    EStG, so it appears as a step so the worker knows where to go, and is marked
 *    `referralOnly` so nothing in the app ever files or evaluates it.
 *
 * The worker-facing copy is written in the three languages the offer names —
 * Bulgarian, Romanian and German — independently, not translated word for word.
 * The administrative UI itself stays on the app's two UI locales (`bg`, `de`).
 */

export const WORKER_LANGUAGES = ["bg", "ro", "de"] as const
export type WorkerLanguage = (typeof WORKER_LANGUAGES)[number]

export function isWorkerLanguage(value: unknown): value is WorkerLanguage {
  return typeof value === "string" && (WORKER_LANGUAGES as readonly string[]).includes(value)
}

export const CHECKLIST_STEP_KEYS = [
  "anmeldung",
  "arbeitserlaubnis",
  "steuer_id",
  "sv_nummer",
  "krankenkasse",
  "bankkonto",
  "kindergeld",
] as const
export type ChecklistStepKey = (typeof CHECKLIST_STEP_KEYS)[number]

export function isChecklistStepKey(value: unknown): value is ChecklistStepKey {
  return typeof value === "string" && (CHECKLIST_STEP_KEYS as readonly string[]).includes(value)
}

export const CHECKLIST_STATUSES = ["todo", "in_progress", "done", "blocked", "not_applicable"] as const
export type ChecklistStatus = (typeof CHECKLIST_STATUSES)[number]

export function isChecklistStatus(value: unknown): value is ChecklistStatus {
  return typeof value === "string" && (CHECKLIST_STATUSES as readonly string[]).includes(value)
}

export const CHECKLIST_DOCUMENT_KEYS = [
  "id_document",
  "work_permit",
  "wohnungsgeberbestaetigung",
  "anmeldung_confirmation",
  "employment_confirmation",
  "sv_bescheinigung",
  "bank_confirmation",
] as const
export type ChecklistDocumentKey = (typeof CHECKLIST_DOCUMENT_KEYS)[number]

export function isChecklistDocumentKey(value: unknown): value is ChecklistDocumentKey {
  return typeof value === "string" && (CHECKLIST_DOCUMENT_KEYS as readonly string[]).includes(value)
}

export const checklistDocumentLabels: Record<ChecklistDocumentKey, Record<WorkerLanguage, string>> = {
  id_document: {
    bg: "Документ за самоличност",
    ro: "Act de identitate",
    de: "Ausweisdokument",
  },
  work_permit: {
    bg: "Разрешение за работа",
    ro: "Permis de muncă",
    de: "Arbeitserlaubnis",
  },
  wohnungsgeberbestaetigung: {
    bg: "Потвърждение от наемодателя (Wohnungsgeberbestätigung)",
    ro: "Confirmarea proprietarului (Wohnungsgeberbestätigung)",
    de: "Wohnungsgeberbestätigung",
  },
  anmeldung_confirmation: {
    bg: "Потвърждение за регистрация (Meldebescheinigung)",
    ro: "Confirmarea de înregistrare (Meldebescheinigung)",
    de: "Meldebescheinigung",
  },
  employment_confirmation: {
    bg: "Потвърждение за работа от работодателя",
    ro: "Confirmarea angajării de la angajator",
    de: "Arbeitgeberbestätigung",
  },
  sv_bescheinigung: {
    bg: "Документ за социалноосигурителния номер",
    ro: "Document privind numărul de asigurare socială",
    de: "Nachweis der Sozialversicherungsnummer",
  },
  bank_confirmation: {
    bg: "Потвърждение за банкова сметка (IBAN)",
    ro: "Confirmarea contului bancar (IBAN)",
    de: "Bankbestätigung (IBAN)",
  },
}

export type ChecklistStep = {
  key: ChecklistStepKey
  /** Short title for the step. */
  label: Record<WorkerLanguage, string>
  /** What the step is and which papers it needs — administrative, never advice. */
  explain: Record<WorkerLanguage, string>
  /** Papers the step needs, as language-neutral keys. */
  documents: readonly ChecklistDocumentKey[]
  /** True when the app only points to the right place and never evaluates the case. */
  referralOnly: boolean
  /** Where the step is handled, shown as a hint (office, employer, insurer, bank). */
  channel: "authority" | "employer" | "insurer" | "bank" | "referral"
}

export const checklistSteps: readonly ChecklistStep[] = [
  {
    key: "anmeldung",
    channel: "authority",
    referralOnly: false,
    documents: ["id_document", "wohnungsgeberbestaetigung"],
    label: {
      bg: "Регистрация по адрес",
      ro: "Înregistrarea domiciliului",
      de: "Wohnsitzanmeldung",
    },
    explain: {
      bg: "Регистрираш адреса си в Bürgeramt най-късно 14 дни след нанасяне. Носи документ за самоличност и потвърждение от наемодателя. След това получаваш Meldebescheinigung.",
      ro: "Îți înregistrezi adresa la Bürgeramt în cel mult 14 zile de la mutare. Ai nevoie de act de identitate și de confirmarea proprietarului. Apoi primești Meldebescheinigung.",
      de: "Anmeldung beim Bürgeramt innerhalb von 14 Tagen nach Einzug. Nötig: Ausweis und Wohnungsgeberbestätigung. Danach gibt es die Meldebescheinigung.",
    },
  },
  {
    key: "arbeitserlaubnis",
    channel: "employer",
    referralOnly: false,
    documents: ["work_permit"],
    label: {
      bg: "Разрешение за работа",
      ro: "Permis de muncă",
      de: "Arbeitserlaubnis",
    },
    explain: {
      bg: "Ако в твоя случай е необходимо, представи на работодателя документ за разрешение за работа. Ако не се изисква, отбележи стъпката като неприложима.",
      ro: "Dacă este necesar în cazul tău, prezintă angajatorului dovada dreptului de muncă. Dacă nu este necesară, marchează pasul ca neaplicabil.",
      de: "Falls es in deinem Fall erforderlich ist, lege dem Arbeitgeber einen Nachweis der Arbeitserlaubnis vor. Wenn keine erforderlich ist, markiere den Schritt als nicht zutreffend.",
    },
  },
  {
    key: "steuer_id",
    channel: "authority",
    referralOnly: false,
    documents: ["id_document", "anmeldung_confirmation"],
    label: {
      bg: "Данъчен номер (Steuer-ID)",
      ro: "Numărul fiscal (Steuer-ID)",
      de: "Steuer-ID",
    },
    explain: {
      bg: "Steuer-ID се издава автоматично след регистрацията по адрес и пристига по пощата. Не се кандидатства отделно; номерът е нужен на работодателя за ведомостта.",
      ro: "Steuer-ID se emite automat după înregistrarea domiciliului și sosește prin poștă. Nu se depune cerere separată; angajatorul are nevoie de număr pentru statul de plată.",
      de: "Die Steuer-ID wird nach der Anmeldung automatisch vergeben und kommt per Post. Es gibt keinen eigenen Antrag; die Nummer braucht der Arbeitgeber für die Lohnabrechnung.",
    },
  },
  {
    key: "sv_nummer",
    channel: "employer",
    referralOnly: false,
    documents: ["id_document", "sv_bescheinigung"],
    label: {
      bg: "Номер за социално осигуряване (SV-Nummer)",
      ro: "Numărul de asigurare socială (SV-Nummer)",
      de: "Sozialversicherungsnummer",
    },
    explain: {
      bg: "Работодателят те регистрира в социалното осигуряване при постъпване. Номерът идва от Deutsche Rentenversicherung; ако вече имаш такъв, кажи го на работодателя.",
      ro: "Angajatorul te înregistrează în asigurările sociale la angajare. Numărul vine de la Deutsche Rentenversicherung; dacă ai deja unul, comunică-l angajatorului.",
      de: "Der Arbeitgeber meldet dich bei der Sozialversicherung an. Die Nummer kommt von der Deutschen Rentenversicherung; eine bereits vorhandene Nummer dem Arbeitgeber mitteilen.",
    },
  },
  {
    key: "krankenkasse",
    channel: "insurer",
    referralOnly: false,
    documents: ["id_document", "employment_confirmation"],
    label: {
      bg: "Здравна каса (Krankenkasse)",
      ro: "Asigurarea de sănătate (Krankenkasse)",
      de: "Krankenkasse",
    },
    explain: {
      bg: "Избираш законна здравна каса; членството започва с работата. Картата идва по пощата. Не обещаваме прием и не избираме каса вместо теб.",
      ro: "Alegi o casă de asigurări de sănătate legală; calitatea de membru începe cu angajarea. Cardul sosește prin poștă. Nu promitem acceptarea și nu alegem casa în locul tău.",
      de: "Wahl einer gesetzlichen Krankenkasse; die Mitgliedschaft beginnt mit der Beschäftigung. Die Karte kommt per Post. Wir sagen keine Aufnahme zu und wählen die Kasse nicht aus.",
    },
  },
  {
    key: "bankkonto",
    channel: "bank",
    referralOnly: false,
    documents: ["id_document", "anmeldung_confirmation"],
    label: {
      bg: "Банкова сметка (Bankkonto)",
      ro: "Cont bancar (Bankkonto)",
      de: "Bankkonto",
    },
    explain: {
      bg: "Отваряш немска сметка (Girokonto), за да получаваш заплатата. Обикновено е нужен документ за самоличност и регистрация по адрес. IBAN се дава на работодателя.",
      ro: "Deschizi un cont german (Girokonto) pentru salariu. De obicei sunt necesare actul de identitate și înregistrarea domiciliului. IBAN-ul se comunică angajatorului.",
      de: "Ein deutsches Girokonto für das Gehalt eröffnen. Meist nötig: Ausweis und Meldebescheinigung. Die IBAN geht an den Arbeitgeber.",
    },
  },
  {
    key: "kindergeld",
    channel: "referral",
    referralOnly: true,
    documents: [],
    label: {
      bg: "Детски надбавки (Kindergeld)",
      ro: "Alocația pentru copii (Kindergeld)",
      de: "Kindergeld",
    },
    explain: {
      bg: "Само ако имаш право: тук само те насочваме към Familienkasse. Не изчисляваме и не подаваме заявление — това е извън обхвата ни.",
      ro: "Doar dacă ai dreptul: aici doar te îndrumăm către Familienkasse. Nu calculăm și nu depunem cererea — aceasta este în afara competenței noastre.",
      de: "Nur bei Anspruch: wir verweisen an die Familienkasse. Wir rechnen nichts aus und stellen keinen Antrag — das ist außerhalb unseres Umfangs.",
    },
  },
] as const

export function checklistStep(key: ChecklistStepKey): ChecklistStep {
  const step = checklistSteps.find((entry) => entry.key === key)
  if (!step) throw new Error(`unknown checklist step: ${key}`)
  return step
}

/** The step keys in the order the checklist presents them. */
export const CHECKLIST_ORDER: readonly ChecklistStepKey[] = checklistSteps.map((step) => step.key)

export type ChecklistItemState = {
  key: ChecklistStepKey
  status: ChecklistStatus
  /** Set when the status is `blocked`, so the reason travels with the state. */
  note?: string | null
}

/**
 * Steps that are optional: until staff mark them as needed they start as
 * `not_applicable`, so they neither count toward progress nor make an existing
 * case look unfinished. EU workers from Bulgaria and Romania need no work permit.
 */
export const OPTIONAL_STEP_DEFAULTS: Partial<Record<ChecklistStepKey, ChecklistStatus>> = {
  arbeitserlaubnis: "not_applicable",
}

function defaultStatus(key: ChecklistStepKey): ChecklistStatus {
  return OPTIONAL_STEP_DEFAULTS[key] ?? "todo"
}

/** A fresh checklist: every required step to do, optional steps not applicable. */
export function initialChecklistState(): ChecklistItemState[] {
  return CHECKLIST_ORDER.map((key) => ({ key, status: defaultStatus(key) }))
}

/**
 * The rows worth persisting for a fresh checklist. An optional step still at its
 * default is not stored: a missing row already reads back as that default, and
 * this keeps case creation working before the migration that allows the
 * optional step key has been applied.
 */
export function persistableChecklistState(items: readonly ChecklistItemState[]): ChecklistItemState[] {
  return items.filter((item) => OPTIONAL_STEP_DEFAULTS[item.key] !== item.status)
}

/**
 * Normalizes stored rows into a full checklist in canonical order: a known key
 * keeps its status, an unknown status degrades to `todo`, and a missing key is
 * added with its default status (`todo`, or `not_applicable` for optional steps). The result is always the complete ordered list, so a partial
 * or stale set of rows never hides a step. A missing optional step takes its
 * optional default instead.
 */
export function normalizeChecklistState(items: readonly ChecklistItemState[]): ChecklistItemState[] {
  const byKey = new Map<ChecklistStepKey, ChecklistItemState>()
  for (const item of items) {
    if (!isChecklistStepKey(item.key)) continue
    byKey.set(item.key, {
      key: item.key,
      status: isChecklistStatus(item.status) ? item.status : "todo",
      note: typeof item.note === "string" && item.note.length > 0 ? item.note : null,
    })
  }
  return CHECKLIST_ORDER.map((key) => byKey.get(key) ?? { key, status: defaultStatus(key), note: null })
}

export type ChecklistProgress = {
  /** Every step, including `not_applicable` ones. */
  total: number
  /** Steps that count toward completion (everything but `not_applicable`). */
  applicable: number
  done: number
  blocked: number
  /** 0–100, rounded. 100 only when every applicable step is done. */
  percent: number
  complete: boolean
  /** The first applicable step that is not done, in canonical order. */
  nextStep: ChecklistStepKey | null
}

/**
 * Summarizes a checklist. `not_applicable` steps are excluded from the count, so
 * a worker who has no children can still reach 100% without a Kindergeld entry.
 */
export function summarizeChecklist(items: readonly ChecklistItemState[]): ChecklistProgress {
  const normalized = normalizeChecklistState(items)
  const applicable = normalized.filter((item) => item.status !== "not_applicable")
  const done = applicable.filter((item) => item.status === "done").length
  const blocked = normalized.filter((item) => item.status === "blocked").length
  const next = applicable.find((item) => item.status !== "done") ?? null
  const percent = applicable.length === 0 ? 100 : Math.round((done / applicable.length) * 100)
  return {
    total: normalized.length,
    applicable: applicable.length,
    done,
    blocked,
    percent,
    complete: applicable.length > 0 && done === applicable.length,
    nextStep: next?.key ?? null,
  }
}

/** Worker-facing view of one step: the label, the explanation and its papers. */
export type ChecklistStepView = {
  key: ChecklistStepKey
  status: ChecklistStatus
  note: string | null
  label: string
  explain: string
  documents: readonly string[]
  referralOnly: boolean
  channel: ChecklistStep["channel"]
}

/**
 * Renders the checklist for a worker in their own language. The order is the
 * canonical one and every step is present, so the view is safe to hand to a
 * worker even when the stored state is partial.
 */
export function renderChecklist(items: readonly ChecklistItemState[], language: WorkerLanguage): ChecklistStepView[] {
  const state = new Map(normalizeChecklistState(items).map((item) => [item.key, item]))
  return checklistSteps.map((step) => {
    const item = state.get(step.key) ?? { key: step.key, status: "todo" as const, note: null }
    return {
      key: step.key,
      status: item.status,
      note: item.note ?? null,
      label: step.label[language],
      explain: step.explain[language],
      documents: step.documents.map((key) => checklistDocumentLabels[key][language]),
      referralOnly: step.referralOnly,
      channel: step.channel,
    }
  })
}

/** The two administrative UI locales this module's own labels are written for. */
export type ChecklistUiLocale = Locale
