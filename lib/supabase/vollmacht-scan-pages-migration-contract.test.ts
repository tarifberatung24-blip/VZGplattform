import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const root = process.cwd()
const migration = readFileSync(join(root, "supabase/migrations/20261114130000_vollmacht_scan_pages.sql"), "utf8")
const rlsTest = readFileSync(join(root, "supabase/tests/rls/vollmacht_scan_pages_ownership.sql"), "utf8")
const executable = migration.split("\n").map((line) => line.replace(/--[\s\S]*$/, "")).join("\n").toLowerCase()

describe("Vollmacht scan-page schema security contract", () => {
  it("is additive, owner-scoped and enables RLS", () => {
    expect(executable).toContain("create table if not exists public.vollmacht_scan_pages")
    expect(executable).toContain("alter table public.vollmacht_scan_pages enable row level security")
    expect(executable).toContain("(select auth.uid()) = user_id")
    expect(executable).toContain("vollmacht_scan_pages_owner_all")
    expect(executable).not.toMatch(/drop\s+(table|column|policy|trigger|index)/)
  })

  it("keeps the FK optional so the file applies on the bare harness", () => {
    // The document table may not exist when the harness has only roles + auth.
    expect(executable).toContain("to_regclass('public.vollmacht_documents')")
    expect(executable).toContain("vollmacht_scan_pages_document_fk")
  })

  it("uses a dedicated private bucket, never the PDF-only generated-documents bucket", () => {
    expect(executable).toContain("'vollmacht-scan-pages'")
    expect(executable).toContain("false, 10485760")
    expect(executable).toContain("array['image/jpeg','image/png']")
    expect(executable).not.toContain("bucket_id = 'generated-documents'")
    expect(executable).not.toContain("insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)\nvalues ('generated-documents'")
  })

  it("identifies a page by its key, not by its position, so a reorder never moves an object", () => {
    expect(executable).toContain("page_key uuid not null")
    expect(executable).toContain("unique (user_id, session_id, page_key)")
    expect(executable).not.toContain("unique (user_id, session_id, page_no)")
    expect(executable).toContain("position integer not null")
  })

  it("stores no OCR text and no extracted field", () => {
    expect(executable).not.toMatch(/ocr_text|first_name|last_name|customer_number|meter_number/)
    expect(executable).toContain("page_sha256")
  })

  it("retains in two steps: object first, row after, service-role only", () => {
    expect(executable).toContain("list_expired_vollmacht_scan_pages")
    expect(executable).toContain("delete_vollmacht_scan_pages")
    expect(executable).toContain("current_user <> 'service_role'")
    expect(executable).toContain("returns text[]")
    expect(executable).toContain("revoke all on function public.list_expired_vollmacht_scan_pages(integer) from public, anon, authenticated")
    expect(executable).toContain("revoke all on function public.delete_vollmacht_scan_pages(text[]) from public, anon, authenticated")
    // The one-step purge is superseded because it deleted rows before objects.
    expect(executable).toContain("drop function if exists public.purge_vollmacht_scan_pages()")
  })

  it("ships a prepared behavioral RLS test", () => {
    expect(rlsTest).toContain("vollmacht_scan_pages")
    expect(rlsTest).toContain("rollback;")
  })
})
