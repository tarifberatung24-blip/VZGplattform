import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { isSharedDocumentKind, parseShareForm, pendingReceipts, sharedDocumentStatus } from "./shared-documents"
import { buildWorkerFeed } from "./worker-app"

const CASE = "a9300000-0000-4000-8000-000000000001"

function form(entries: Record<string, string | File>): FormData {
  const data = new FormData()
  for (const [key, value] of Object.entries(entries)) data.set(key, value)
  return data
}

describe("shared documents", () => {
  const file = new File([new Uint8Array([37, 80, 68, 70])], "vertrag.pdf", { type: "application/pdf" })

  it("reads a share form", () => {
    const parsed = parseShareForm(form({ caseId: CASE, title: "  Arbeits   vertrag ", kind: "contract", file }))
    expect(parsed).toMatchObject({ ok: true, caseId: CASE, title: "Arbeits vertrag", kind: "contract", requiresAck: true })
    expect(parseShareForm(form({ caseId: CASE, title: "Lohn", kind: "payslip", requiresAck: "false", file }))).toMatchObject({ ok: true, requiresAck: false })
  })

  it("rejects bad input", () => {
    expect(parseShareForm(form({ caseId: "x", title: "a", file }))).toEqual({ ok: false, error: "CASE_INVALID" })
    expect(parseShareForm(form({ caseId: CASE, title: " ", file }))).toEqual({ ok: false, error: "TITLE_INVALID" })
    expect(parseShareForm(form({ caseId: CASE, title: "a", kind: "secret", file }))).toEqual({ ok: false, error: "KIND_INVALID" })
    expect(parseShareForm(form({ caseId: CASE, title: "a" }))).toEqual({ ok: false, error: "FILE_REQUIRED" })
    expect(isSharedDocumentKind("contract")).toBe(true)
  })

  it("derives the receipt status", () => {
    expect(sharedDocumentStatus({ requiresAck: true, acknowledgedAt: null })).toBe("pending")
    expect(sharedDocumentStatus({ requiresAck: false, acknowledgedAt: null })).toBe("info")
    expect(sharedDocumentStatus({ requiresAck: true, acknowledgedAt: "2026-12-13T00:00:00Z" })).toBe("acknowledged")
    expect(pendingReceipts([{ requiresAck: true, acknowledgedAt: null }, { requiresAck: false, acknowledgedAt: null }])).toBe(1)
  })

  it("shows open receipts in the worker feed", () => {
    const feed = buildWorkerFeed({ trainings: [], deadlines: [], messages: [], steps: [], pendingReceipts: 2, today: "2026-12-13" })
    expect(feed).toEqual([{ kind: "receipts_pending", id: "receipts", count: 2, tab: "documents" }])
  })
})

describe("shared documents migration contract", () => {
  const migration = fs.readFileSync(path.resolve("supabase/migrations/20261213020000_welcome_desk_shared_documents.sql"), "utf8")
  const rls = fs.readFileSync(path.resolve("supabase/tests/rls/welcome_desk_shared_documents.sql"), "utf8")

  it("keeps the receipt server-written and the file in source_documents", () => {
    expect(migration).toContain("references public.source_documents (id)")
    expect(migration).toContain("enable row level security")
    expect(migration).not.toMatch(/grant (insert|update) \([^)]*acknowledged_at[^)]*\)/)
    expect(migration).toContain("receipt is recorded by the server only")
    expect(migration).toContain("acknowledged_at is null);")
    expect(migration).not.toMatch(/^\s*(update|delete from|insert into)\s/im)
  })

  it("has a disposable-DB RLS test that ends in rollback", () => {
    expect(rls.trim().endsWith("rollback;")).toBe(true)
    expect(rls).toContain("RLS_TEST_FAILED: another tenant can read shares")
  })
})
