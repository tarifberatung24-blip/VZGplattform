import { describe, expect, it } from "vitest"
import { findDuplicateInvoices, type InvoiceRecord } from "./duplicate-invoice"

/**
 * Duplicate detection must never invent a duplicate. These tests pin the two
 * honest properties: a strong identity (invoice number, or issuer + date +
 * amount) groups invoices, and a weak identity does not.
 */

const invoice = (overrides: Partial<InvoiceRecord> & { id: string }): InvoiceRecord => ({
  invoiceNumber: null,
  issuer: null,
  issueDate: null,
  grossCents: null,
  ...overrides,
})

describe("findDuplicateInvoices", () => {
  it("is empty when there are no invoices", () => {
    const report = findDuplicateInvoices([])
    expect(report.empty).toBe(true)
    expect(report.groups).toEqual([])
    expect(report.duplicateIds).toEqual([])
  })

  it("groups two invoices with the same number", () => {
    const report = findDuplicateInvoices([
      invoice({ id: "a", invoiceNumber: "RE-100" }),
      invoice({ id: "b", invoiceNumber: "re-100" }),
      invoice({ id: "c", invoiceNumber: "RE-101" }),
    ])
    expect(report.groups).toEqual([{ reason: "same_invoice_number", invoiceIds: ["a", "b"] }])
    expect(report.duplicateIds).toEqual(["a", "b"])
  })

  it("normalises case and whitespace in the invoice number", () => {
    const report = findDuplicateInvoices([
      invoice({ id: "a", invoiceNumber: "  RE  100 " }),
      invoice({ id: "b", invoiceNumber: "re 100" }),
    ])
    expect(report.duplicateIds).toEqual(["a", "b"])
  })

  it("falls back to issuer + date + amount when there is no number", () => {
    const report = findDuplicateInvoices([
      invoice({ id: "a", issuer: "Acme GmbH", issueDate: "2026-01-15", grossCents: 11900 }),
      invoice({ id: "b", issuer: "acme gmbh", issueDate: "2026-01-15", grossCents: 11900 }),
      invoice({ id: "c", issuer: "Acme GmbH", issueDate: "2026-01-16", grossCents: 11900 }),
    ])
    expect(report.groups).toEqual([{ reason: "same_issuer_date_amount", invoiceIds: ["a", "b"] }])
  })

  it("does not call two invoices duplicates when the identity is too weak", () => {
    // No number, and the fallback triple is incomplete: the module cannot tell
    // these apart from two genuinely different invoices, so it stays silent.
    const report = findDuplicateInvoices([
      invoice({ id: "a", issuer: "Acme GmbH" }),
      invoice({ id: "b", issuer: "Acme GmbH" }),
      invoice({ id: "c", grossCents: 11900 }),
      invoice({ id: "d", grossCents: 11900 }),
    ])
    expect(report.groups).toEqual([])
    expect(report.duplicateIds).toEqual([])
  })

  it("reports a pair matching on both keys only once, under the stronger reason", () => {
    const report = findDuplicateInvoices([
      invoice({ id: "a", invoiceNumber: "RE-1", issuer: "Acme", issueDate: "2026-01-15", grossCents: 100 }),
      invoice({ id: "b", invoiceNumber: "RE-1", issuer: "Acme", issueDate: "2026-01-15", grossCents: 100 }),
    ])
    expect(report.groups).toHaveLength(1)
    expect(report.groups[0].reason).toBe("same_invoice_number")
  })

  it("is deterministic regardless of input order", () => {
    const a = invoice({ id: "a", invoiceNumber: "RE-1" })
    const b = invoice({ id: "b", invoiceNumber: "RE-1" })
    expect(findDuplicateInvoices([a, b])).toEqual(findDuplicateInvoices([b, a]))
  })

  it("groups three invoices sharing one number", () => {
    const report = findDuplicateInvoices([
      invoice({ id: "c", invoiceNumber: "RE-1" }),
      invoice({ id: "a", invoiceNumber: "RE-1" }),
      invoice({ id: "b", invoiceNumber: "RE-1" }),
    ])
    expect(report.groups[0].invoiceIds).toEqual(["a", "b", "c"])
    expect(report.duplicateIds).toEqual(["a", "b", "c"])
  })
})
