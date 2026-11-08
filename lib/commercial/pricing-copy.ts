import type { Locale } from "@/lib/i18n/dictionaries"

/**
 * Pricing and billing copy, in both UI languages.
 *
 * Two rules shape the wording:
 * - **No invented price.** Until the owner sets a number, the checkout says the
 *   price is on request. There is no placeholder amount, no "starting from" and
 *   no currency symbol next to a number this file does not own.
 * - **No fake confirmation.** The copy never says a payment succeeded. It says
 *   the plan is active only when the subscription state is `active`, which the
 *   model only allows with a provider reference.
 */
export type PricingCopy = {
  eyebrow: string
  title: string
  intro: string
  priceOnRequest: string
  perMonth: string
  perYear: string
  monthly: string
  annual: string
  included: string
  notIncluded: string
  unlimited: string
  currentPlan: string
  choosePlan: string
  contactSales: string
  featuresHeading: string
  entitlementsHeading: string
  entitlementLabels: {
    active_cases: string
    business_workspaces: string
    agent_runs_per_month: string
    documents_per_month: string
    seats: string
    finance_integrations: string
  }
  featureLabels: {
    business_workspace: string
    business_diagnosis: string
    invoice_reconciliation: string
    team_management: string
    role_permissions: string
    audit_export: string
    advanced_integrations: string
  }
  billingNote: string
  consentNote: string
}

export const pricingCopy: Record<Locale, PricingCopy> = {
  bg: {
    eyebrow: "HORIZON · ПЛАНОВЕ",
    title: "Избери своя план",
    intro: "Три нива за три продукта: личен, бизнес и екипен. Цените се определят от собственика и се показват при запитване.",
    priceOnRequest: "Цена при запитване",
    perMonth: "на месец",
    perYear: "на година",
    monthly: "Месечно",
    annual: "Годишно",
    included: "Включено",
    notIncluded: "Не е включено",
    unlimited: "Без ограничение",
    currentPlan: "Текущ план",
    choosePlan: "Избери план",
    contactSales: "Свържи се с нас",
    featuresHeading: "Възможности",
    entitlementsHeading: "Лимити",
    entitlementLabels: {
      active_cases: "Активни дела",
      business_workspaces: "Бизнес пространства",
      agent_runs_per_month: "Изпълнения на агенти / месец",
      documents_per_month: "Документи / месец",
      seats: "Потребители",
      finance_integrations: "Финансови интеграции",
    },
    featureLabels: {
      business_workspace: "Бизнес пространство",
      business_diagnosis: "Бизнес диагноза",
      invoice_reconciliation: "Съпоставяне на фактури",
      team_management: "Управление на екип",
      role_permissions: "Права по роли",
      audit_export: "Експорт на одитен дневник",
      advanced_integrations: "Разширени интеграции",
    },
    billingNote: "Плащането се потвърждава само от доставчика на плащания. HORIZON не показва потвърждение, преди то да е реално получено.",
    consentNote: "Промяна или отказ на плана е възможна по всяко време от настройките на акаунта.",
  },
  de: {
    eyebrow: "HORIZON · TARIFE",
    title: "Wähle deinen Tarif",
    intro: "Drei Stufen für drei Produkte: persönlich, geschäftlich und für Teams. Die Preise legt der Eigentümer fest und werden auf Anfrage gezeigt.",
    priceOnRequest: "Preis auf Anfrage",
    perMonth: "pro Monat",
    perYear: "pro Jahr",
    monthly: "Monatlich",
    annual: "Jährlich",
    included: "Enthalten",
    notIncluded: "Nicht enthalten",
    unlimited: "Unbegrenzt",
    currentPlan: "Aktueller Tarif",
    choosePlan: "Tarif wählen",
    contactSales: "Kontakt aufnehmen",
    featuresHeading: "Funktionen",
    entitlementsHeading: "Limits",
    entitlementLabels: {
      active_cases: "Aktive Vorgänge",
      business_workspaces: "Unternehmensbereiche",
      agent_runs_per_month: "Agenten-Ausführungen / Monat",
      documents_per_month: "Dokumente / Monat",
      seats: "Nutzer",
      finance_integrations: "Finanz-Integrationen",
    },
    featureLabels: {
      business_workspace: "Unternehmensbereich",
      business_diagnosis: "Unternehmensdiagnose",
      invoice_reconciliation: "Rechnungsabgleich",
      team_management: "Teamverwaltung",
      role_permissions: "Rollenrechte",
      audit_export: "Audit-Export",
      advanced_integrations: "Erweiterte Integrationen",
    },
    billingNote: "Die Zahlung wird nur vom Zahlungsanbieter bestätigt. HORIZON zeigt keine Bestätigung, bevor sie tatsächlich eingegangen ist.",
    consentNote: "Tarifwechsel oder Kündigung sind jederzeit in den Kontoeinstellungen möglich.",
  },
}
