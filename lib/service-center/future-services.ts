import type { Locale } from "@/lib/i18n/dictionaries"

/**
 * Extensible definitions for the administrative services that are not yet
 * self-service HORIZON workflows.
 *
 * These are NOT catalogue entries and they carry no route. They exist so that the
 * future work has one honest place to describe what each service would need
 * before it can be offered, instead of quietly appearing in the catalogue as if
 * it already worked. The rule this file protects is the same one the catalogue
 * test holds: a capability that does not exist must not be reachable.
 *
 * Two different things live here, and they must not be confused:
 *
 *  - `requestableToday` — a person can already send a short request and the team
 *    picks it up by hand. That is a real, working service today, and it is the
 *    `request` status in the catalogue.
 *  - the full workflow — evidence-driven preparation, official requirement
 *    checks and the integrations each authority needs. That is NOT built yet.
 *
 * A definition may only move out of this file when its real workflow, its
 * official requirements (confirmed against the responsible authority's own
 * source) and its required integrations all exist. Until then it stays here and
 * `status` stays `not_available`.
 */

export type FutureServiceAuthority =
  | "buergeramt"
  | "gewerbeamt"
  | "fahrerlaubnisbehoerde"
  | "auslaenderbehoerde"

export type FutureServiceIntegration = {
  /** Stable id, so a future integration can be tracked and tested by name. */
  id: string
  /** What the integration would have to do, in one line. */
  purpose: string
}

export type FutureServiceDefinition = {
  id: string
  authority: FutureServiceAuthority
  /**
   * Always `not_available`. The field exists so a reader cannot mistake this for
   * a catalogue status; the type does not allow any other value.
   */
  status: "not_available"
  name: Record<Locale, string>
  /** What the service would do for the person, in plain language. */
  outcome: Record<Locale, string>
  /**
   * The evidence a complete workflow would have to collect. This is a working
   * list, not a claim about official requirements — those are confirmed against
   * the authority's own source before the service is offered.
   */
  expectedEvidence: readonly string[]
  /**
   * True only once the requirements below have been confirmed against the
   * responsible authority's own published source. It is false for every entry
   * today, on purpose.
   */
  requirementsVerified: boolean
  /** Where the requirements must be confirmed before the service is offered. */
  requirementSource: string
  /** What has to be connected before the workflow can be end-to-end. */
  requiredIntegrations: readonly FutureServiceIntegration[]
}

export const futureServices: readonly FutureServiceDefinition[] = [
  {
    id: "wohnsitzanmeldung",
    authority: "buergeramt",
    status: "not_available",
    name: { bg: "Wohnsitzanmeldung / Ummeldung / Abmeldung", de: "Wohnsitzanmeldung / Ummeldung / Abmeldung" },
    outcome: {
      bg: "Пълна подготовка на регистрацията по адрес с проверка на документите и срока, преди да отидеш в Bürgeramt.",
      de: "Vollständige Vorbereitung der Adressanmeldung mit Unterlagen- und Fristprüfung, bevor du zum Bürgeramt gehst.",
    },
    expectedEvidence: [
      "identity_document",
      "wohnungsgeberbestaetigung",
      "move_date",
      "new_address",
      "previous_registration_if_any",
    ],
    requirementsVerified: false,
    requirementSource: "Bürgeramt / Einwohnermeldeamt (official source to be confirmed)",
    requiredIntegrations: [
      { id: "buergeramt_termin", purpose: "Terminbuchung oder Übergabe an das zuständige Bürgeramt" },
      { id: "form_fill_official", purpose: "Amtliches Meldeformular ausfüllen" },
    ],
  },
  {
    id: "gewerbeanmeldung",
    authority: "gewerbeamt",
    status: "not_available",
    name: { bg: "Gewerbeanmeldung", de: "Gewerbeanmeldung" },
    outcome: {
      bg: "Подготовка на Gewerbeanmeldung с проверка за допълнителни разрешения според дейността.",
      de: "Vorbereitung der Gewerbeanmeldung mit Prüfung, ob die Tätigkeit weitere Genehmigungen braucht.",
    },
    expectedEvidence: [
      "identity_document",
      "business_activity",
      "business_address",
      "start_date",
      "commercial_register_if_applicable",
    ],
    requirementsVerified: false,
    requirementSource: "Gewerbeamt / Ordnungsamt (official source to be confirmed)",
    requiredIntegrations: [
      { id: "gewerbeamt_submission", purpose: "Übermittlung oder Übergabe an das Gewerbeamt" },
      { id: "permit_check", purpose: "Prüfung erlaubnispflichtiger Tätigkeiten" },
    ],
  },
  {
    id: "fuehrerschein_umschreibung",
    authority: "fahrerlaubnisbehoerde",
    status: "not_available",
    name: { bg: "Führerschein-Umschreibung", de: "Führerschein-Umschreibung" },
    outcome: {
      bg: "Проверка на изискванията за преиздаване на чужда книжка и подготовка на нужните документи, включително превод.",
      de: "Prüfung der Voraussetzungen für die Umschreibung eines ausländischen Führerscheins und Vorbereitung der nötigen Unterlagen, inklusive Übersetzung.",
    },
    expectedEvidence: [
      "foreign_driving_licence",
      "identity_document",
      "nationality",
      "biometric_photo",
      "certified_translation_if_required",
      "first_aid_course_if_required",
    ],
    requirementsVerified: false,
    requirementSource: "Fahrerlaubnisbehörde (official source to be confirmed)",
    requiredIntegrations: [
      { id: "fahrerlaubnis_submission", purpose: "Übergabe an die Fahrerlaubnisbehörde" },
      { id: "translation_partner", purpose: "Beglaubigte Übersetzung über einen geprüften Partner" },
    ],
  },
  {
    id: "aufenthaltstitel",
    authority: "auslaenderbehoerde",
    status: "not_available",
    name: { bg: "Aufenthaltstitel — подготовка", de: "Aufenthaltstitel — Vorbereitung" },
    outcome: {
      bg: "Подготовка на заявление или продължаване на Aufenthaltstitel с ясно маркиране на критичните липси и срокове.",
      de: "Vorbereitung eines Antrags oder einer Verlängerung des Aufenthaltstitels mit klarer Markierung kritischer Lücken und Fristen.",
    },
    expectedEvidence: [
      "passport",
      "current_residence_title",
      "residence_purpose",
      "expiry_date",
      "biometric_photo",
      "income_or_sponsor_proof",
    ],
    requirementsVerified: false,
    requirementSource: "Ausländerbehörde (official source to be confirmed)",
    requiredIntegrations: [
      { id: "auslaenderbehoerde_submission", purpose: "Übergabe an die Ausländerbehörde" },
      { id: "deadline_watch", purpose: "Fristenüberwachung bis zum Ablauf des Titels" },
    ],
  },
]

/**
 * A service may only be offered once it is no longer in this list. The helper
 * keeps the rule in one place so a future change has one place to satisfy.
 */
export function isFutureService(id: string): boolean {
  return futureServices.some((service) => service.id === id)
}

/** Every entry is, by construction, not offered yet. */
export function offeredFutureServices(): readonly FutureServiceDefinition[] {
  return futureServices.filter((service) => service.status === "not_available")
}
