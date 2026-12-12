import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { CHECKLIST_STEP_KEYS, CHECKLIST_STATUSES } from "@/lib/welcome-desk/checklist"
import { WORKER_LANGUAGES } from "@/lib/welcome-desk/checklist"

const root = process.cwd()
const migration = readFileSync(join(root, "supabase/migrations/20261114140000_welcome_desk_checklist.sql"), "utf8")
const rlsTest = readFileSync(join(root, "supabase/tests/rls/welcome_desk_checklist_ownership.sql"), "utf8")
// The step_key CHECK is widened by a later additive migration; applied migrations are never edited.
const permitMigration = readFileSync(
  join(root, "supabase/migrations/20261212110000_welcome_desk_checklist_permit_and_reminder_kinds.sql"),
  "utf8",
)
const executable = [migration, permitMigration]
  .map((sql) => sql.split("\n").map((line) => line.replace(/--[\s\S]*$/, "")).join("\n"))
  .join("\n")
  .toLowerCase()

describe("Welcome Desk checklist schema security contract", () => {
  it("is additive, owner-scoped and enables RLS", () => {
    expect(executable).toContain("create table if not exists public.welcome_desk_checklist_items")
    expect(executable).toContain("alter table public.welcome_desk_checklist_items enable row level security")
    expect(executable).toContain("(select auth.uid()) = owner_id")
    expect(executable).toContain("welcome_desk_checklist_owner_all")
    expect(executable).not.toMatch(/drop\s+(table|column|policy|index)/)
  })

  it("keys a step once per case and keeps the FK optional for the bare harness", () => {
    expect(executable).toContain("unique (case_id, step_key)")
    expect(executable).toContain("to_regclass('public.cases')")
    expect(executable).toContain("welcome_desk_checklist_items_case_fk")
  })

  it("constrains the step keys and statuses to the domain vocabulary", () => {
    for (const key of CHECKLIST_STEP_KEYS) expect(executable, key).toContain(`'${key}'`)
    for (const status of CHECKLIST_STATUSES) expect(executable, status).toContain(`'${status}'`)
    for (const language of WORKER_LANGUAGES) expect(executable, language).toContain(`'${language}'`)
  })

  it("stores no document bytes, OCR text or extracted value", () => {
    expect(executable).not.toMatch(/ocr_text|file_path|storage_path|document_bytes|extracted_value/)
    expect(executable).toContain("note text check")
  })

  it("keeps updated_at honest with a trigger, not the client", () => {
    expect(executable).toContain("create or replace function public.welcome_desk_checklist_touch()")
    expect(executable).toContain("create trigger welcome_desk_checklist_touch")
    expect(executable).toContain("new.updated_at := now()")
  })

  it("ships a prepared behavioral RLS test", () => {
    expect(rlsTest).toContain("welcome_desk_checklist_items")
    expect(rlsTest).toContain("rollback;")
  })
})
