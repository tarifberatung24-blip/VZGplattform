/**
 * HORIZON Business Consultant — invoice reconciliation (Module I).
 *
 * This matches an issued invoice against the finance entry that is supposed to
 * represent it, and reports the difference. It is a *proposal*, not a posting:
 * the module never writes a finance entry, never edits an amount and never
 * marks anything as paid. A human confirms the match.
 *
 * The one rule that matters: a difference is reported, never rounded away. When
 * the invoice and the entry disagree the module says by how much, and it says
 * when it could not compare at all, rather than reporting a false match.
 */

export type ReconciliationInvoice = {
  id: string
  invoiceNumber?: string | null
  issuer?: string | null
  grossCents?: number | null
  /** `YYYY-MM-DD`, when readable. */
  issueDate?: string | null
}

export type ReconciliationEntry = {
  id: string
  /** The invoice number the entry claims, when it records one. */
  invoiceNumber?: string | null
  counterparty?: string | null
  amountCents: number
  /** `YYYY-MM` or `YYYY-MM-DD`, the period the entry belongs to. */
  periodMonth: string
}

/** Closed list. Never a free string, so the UI cannot invent a status. */
export const RECONCILIATION_STATUSES = [
  /** Same number and same amount. */
  "matched",
  /** Same identity but the amounts differ. */
  "amount_mismatch",
  /** The invoice has no counterpart entry. */
  "missing_entry",
  /** Nothing to compare — the invoice carries neither a number nor an issuer. */
  "insufficient_data",
] as const
export type ReconciliationStatus = (typeof RECONCILIATION_STATUSES)[number]

export type ReconciliationLine = {
  invoiceId: string
  status: ReconciliationStatus
  /** The entry this invoice was matched to, when there is one. */
  entryId: string | null
  invoiceCents: number | null
  entryCents: number | null
  /** `invoice − entry`, in cents. Present only when both amounts are known. */
  differenceCents: number | null
}

export type ReconciliationReport = {
  lines: ReconciliationLine[]
  summary: Record<ReconciliationStatus, number>
  /** True when there were no invoices to reconcile. */
  empty: boolean
}

function normalise(value: string | null | undefined): string | null {
  const trimmed = value?.trim().toLowerCase().replace(/\s+/g, " ")
  return trimmed ? trimmed : null
}

function monthOf(value: string): string | null {
  const match = /^(\d{4})-(\d{2})/.exec(value)
  if (!match) return null
  const month = Number(match[2])
  if (month < 1 || month > 12) return null
  return `${match[1]}-${match[2]}`
}

/**
 * Finds the entry an invoice belongs to. An entry matches when it records the
 * same invoice number, or — when neither side has a number — the same
 * counterparty in the same month. Returns null when no entry fits.
 */
function findEntry(invoice: ReconciliationInvoice, entries: readonly ReconciliationEntry[]): ReconciliationEntry | null {
  const number = normalise(invoice.invoiceNumber)
  if (number) {
    return entries.find((entry) => normalise(entry.invoiceNumber) === number) ?? null
  }
  const issuer = normalise(invoice.issuer)
  const month = invoice.issueDate ? monthOf(invoice.issueDate) : null
  if (!issuer || !month) return null
  return entries.find((entry) => normalise(entry.counterparty) === issuer && monthOf(entry.periodMonth) === month) ?? null
}

/**
 * Reconciles each invoice against the entries. Deterministic and total: the
 * same input always yields the same lines, in the same order, and a missing
 * amount is reported as such instead of being treated as zero.
 */
export function reconcileInvoices(
  invoices: readonly ReconciliationInvoice[],
  entries: readonly ReconciliationEntry[],
): ReconciliationReport {
  const lines: ReconciliationLine[] = invoices.map((invoice) => {
    const entry = findEntry(invoice, entries)
    const invoiceCents = typeof invoice.grossCents === "number" ? invoice.grossCents : null

    if (!entry) {
      // No identity at all is a different thing from an invoice we could not
      // find a match for; the two must not be reported the same way.
      const identifiable = normalise(invoice.invoiceNumber) ?? normalise(invoice.issuer)
      return {
        invoiceId: invoice.id,
        status: identifiable ? "missing_entry" : "insufficient_data",
        entryId: null,
        invoiceCents,
        entryCents: null,
        differenceCents: null,
      }
    }

    const differenceCents = invoiceCents === null ? null : invoiceCents - entry.amountCents
    return {
      invoiceId: invoice.id,
      status: differenceCents === 0 ? "matched" : "amount_mismatch",
      entryId: entry.id,
      invoiceCents,
      entryCents: entry.amountCents,
      differenceCents,
    }
  })

  const summary = Object.fromEntries(RECONCILIATION_STATUSES.map((status) => [status, 0])) as Record<ReconciliationStatus, number>
  for (const line of lines) summary[line.status] += 1

  return { lines, summary, empty: invoices.length === 0 }
}
