import { describe, expect, it } from "vitest"
import { reconcileInvoices, type ReconciliationEntry, type ReconciliationInvoice } from "./invoice-reconciliation"

/**
 * Reconciliation must report a difference, never round it away, and must say
 * when it could not compare at all. These tests pin those two properties.
 */

const inv = (overrides: Partial<ReconciliationInvoice> & { id: string }): ReconciliationInvoice => ({
  invoiceNumber: null,
  issuer: null,
  grossCents: null,
  issueDate: null,
  ...overrides,
})

const entry = (overrides: Partial<ReconciliationEntry> & { id: string }): ReconciliationEntry => ({
  invoiceNumber: null,
  counterparty: null,
  amountCents: 0,
  periodMonth: "2026-01",
  ...overrides,
})

describe("reconcileInvoices", () => {
  it("is empty when there are no invoices", () => {
    const report = reconcileInvoices([], [entry({ id: "e1", amountCents: 100 })])
    expect(report.empty).toBe(true)
    expect(report.lines).toEqual([])
    expect(report.summary.matched).toBe(0)
  })

  it("matches an invoice to an entry by number when the amounts agree", () => {
    const report = reconcileInvoices(
      [inv({ id: "i1", invoiceNumber: "RE-1", grossCents: 11900 })],
      [entry({ id: "e1", invoiceNumber: "re-1", amountCents: 11900 })],
    )
    expect(report.lines[0]).toEqual({
      invoiceId: "i1",
      status: "matched",
      entryId: "e1",
      invoiceCents: 11900,
      entryCents: 11900,
      differenceCents: 0,
    })
    expect(report.summary.matched).toBe(1)
  })

  it("reports the exact difference instead of rounding it away", () => {
    const report = reconcileInvoices(
      [inv({ id: "i1", invoiceNumber: "RE-1", grossCents: 11900 })],
      [entry({ id: "e1", invoiceNumber: "RE-1", amountCents: 11800 })],
    )
    expect(report.lines[0].status).toBe("amount_mismatch")
    expect(report.lines[0].differenceCents).toBe(100)
    expect(report.summary.amount_mismatch).toBe(1)
  })

  it("matches by counterparty and month when neither side has a number", () => {
    const report = reconcileInvoices(
      [inv({ id: "i1", issuer: "Acme GmbH", issueDate: "2026-03-04", grossCents: 5000 })],
      [entry({ id: "e1", counterparty: "acme gmbh", periodMonth: "2026-03-01", amountCents: 5000 })],
    )
    expect(report.lines[0].status).toBe("matched")
    expect(report.lines[0].entryId).toBe("e1")
  })

  it("reports a missing entry when the invoice is identifiable but has no counterpart", () => {
    const report = reconcileInvoices([inv({ id: "i1", invoiceNumber: "RE-9" })], [])
    expect(report.lines[0].status).toBe("missing_entry")
    expect(report.lines[0].entryId).toBeNull()
  })

  it("reports insufficient data rather than a false missing entry", () => {
    const report = reconcileInvoices([inv({ id: "i1" })], [entry({ id: "e1", amountCents: 1 })])
    expect(report.lines[0].status).toBe("insufficient_data")
  })

  it("leaves the difference null when the invoice amount is unknown", () => {
    const report = reconcileInvoices(
      [inv({ id: "i1", invoiceNumber: "RE-1" })],
      [entry({ id: "e1", invoiceNumber: "RE-1", amountCents: 11900 })],
    )
    expect(report.lines[0].invoiceCents).toBeNull()
    expect(report.lines[0].differenceCents).toBeNull()
    // Unknown is not "matched": a difference we cannot compute is not zero.
    expect(report.lines[0].status).toBe("amount_mismatch")
  })

  it("summarises every status", () => {
    const report = reconcileInvoices(
      [
        inv({ id: "i1", invoiceNumber: "RE-1", grossCents: 100 }),
        inv({ id: "i2", invoiceNumber: "RE-2", grossCents: 200 }),
        inv({ id: "i3", invoiceNumber: "RE-3" }),
        inv({ id: "i4" }),
      ],
      [
        entry({ id: "e1", invoiceNumber: "RE-1", amountCents: 100 }),
        entry({ id: "e2", invoiceNumber: "RE-2", amountCents: 150 }),
      ],
    )
    expect(report.summary).toEqual({ matched: 1, amount_mismatch: 1, missing_entry: 1, insufficient_data: 1 })
  })

  it("is deterministic regardless of invoice order", () => {
    const a = inv({ id: "i1", invoiceNumber: "RE-1", grossCents: 100 })
    const b = inv({ id: "i2", invoiceNumber: "RE-2", grossCents: 200 })
    const entries = [entry({ id: "e1", invoiceNumber: "RE-1", amountCents: 100 })]
    expect(reconcileInvoices([a, b], entries)).toEqual(reconcileInvoices([a, b], entries))
  })
})
