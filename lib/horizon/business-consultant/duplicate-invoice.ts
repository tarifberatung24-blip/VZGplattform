/**
 * HORIZON Business Consultant — duplicate invoice detection (Module H).
 *
 * Two invoices are the same when they identify the same invoice from the same
 * issuer: the same invoice number, or — when no number is readable — the same
 * (issuer, date, gross total) triple. Everything here is a *candidate*: the
 * module reports which invoices look like the same one and why, and a human
 * decides. It never deletes, merges or pays anything.
 *
 * The comparison is deterministic and total. Missing fields narrow the check
 * instead of guessing: two invoices with no number and no issuer are not
 * reported as duplicates, because the module cannot tell them apart from two
 * genuinely different invoices.
 */

export type InvoiceRecord = {
  /** The owner's own id for the invoice (a finance entry or document id). */
  id: string
  /** The invoice number as printed on the document, when it is readable. */
  invoiceNumber?: string | null
  /** Who issued it. Used as part of the fallback identity. */
  issuer?: string | null
  /** Issue date, `YYYY-MM-DD`, when it is readable. */
  issueDate?: string | null
  /** Gross total in integer cents. */
  grossCents?: number | null
}

/** Why two invoices are considered the same. Closed list — never a free string. */
export const DUPLICATE_REASONS = ["same_invoice_number", "same_issuer_date_amount"] as const
export type DuplicateReason = (typeof DUPLICATE_REASONS)[number]

export type DuplicateGroup = {
  reason: DuplicateReason
  /** The invoices in the group, ascending by id so the output is stable. */
  invoiceIds: string[]
}

export type DuplicateReport = {
  groups: DuplicateGroup[]
  /** Ids that appear in at least one group. Everything else is unique. */
  duplicateIds: string[]
  /** True when there was nothing to compare. */
  empty: boolean
}

function normalise(value: string | null | undefined): string | null {
  const trimmed = value?.trim().toLowerCase().replace(/\s+/g, " ")
  return trimmed ? trimmed : null
}

function identityKeys(invoice: InvoiceRecord): { key: string; reason: DuplicateReason }[] {
  const keys: { key: string; reason: DuplicateReason }[] = []
  const number = normalise(invoice.invoiceNumber)
  const issuer = normalise(invoice.issuer)
  if (number) {
    keys.push({ key: `number:${number}`, reason: "same_invoice_number" })
  }
  // The fallback needs all three parts. With any of them missing the identity is
  // too weak to call two invoices the same, so no key is produced.
  if (issuer && invoice.issueDate && typeof invoice.grossCents === "number") {
    keys.push({ key: `trip:${issuer}:${invoice.issueDate}:${invoice.grossCents}`, reason: "same_issuer_date_amount" })
  }
  return keys
}

/**
 * Groups invoices that appear to be the same one. Deterministic and total: the
 * same input always yields the same groups, in the same order.
 */
export function findDuplicateInvoices(invoices: readonly InvoiceRecord[]): DuplicateReport {
  const byKey = new Map<string, { reason: DuplicateReason; ids: Set<string> }>()

  for (const invoice of invoices) {
    for (const { key, reason } of identityKeys(invoice)) {
      const bucket = byKey.get(key) ?? { reason, ids: new Set<string>() }
      bucket.ids.add(invoice.id)
      byKey.set(key, bucket)
    }
  }

  // `same_invoice_number` is the stronger identity, so it is considered first
  // when one pair matches on both keys.
  const REASON_ORDER: Record<DuplicateReason, number> = { same_invoice_number: 0, same_issuer_date_amount: 1 }
  const candidates = [...byKey.values()]
    .filter((bucket) => bucket.ids.size >= 2)
    .map((bucket) => ({ reason: bucket.reason, invoiceIds: [...bucket.ids].sort() }))
    .sort((a, b) => REASON_ORDER[a.reason] - REASON_ORDER[b.reason] || a.invoiceIds[0].localeCompare(b.invoiceIds[0]))

  const groups: DuplicateGroup[] = []
  const seen = new Set<string>()
  for (const candidate of candidates) {
    const groupKey = candidate.invoiceIds.join("|")
    if (seen.has(groupKey)) continue
    seen.add(groupKey)
    groups.push(candidate)
  }

  groups.sort((a, b) => a.invoiceIds[0].localeCompare(b.invoiceIds[0]))
  const duplicateIds = [...new Set(groups.flatMap((group) => group.invoiceIds))].sort()

  return { groups, duplicateIds, empty: invoices.length === 0 }
}
