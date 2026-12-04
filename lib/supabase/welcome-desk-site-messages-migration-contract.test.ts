import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const sql = readFileSync(
  join(process.cwd(), "supabase/migrations/20261204121500_welcome_desk_site_messages.sql"),
  "utf8",
).toLowerCase()

describe("Welcome Desk Live Ops migration contract", () => {
  it("stores translated messages and pulses on owner-bound cases", () => {
    expect(sql).toContain("create table if not exists public.welcome_desk_site_messages")
    expect(sql).toContain("foreign key (case_id, owner_id)")
    expect(sql).toContain("references public.cases(id, owner_id) on delete cascade")
    expect(sql).toContain("sender_role in ('manager', 'worker')")
    expect(sql).toContain("status_tag in ('on_site', 'issue', 'done')")
    expect(sql).toContain("original_lang in ('bg', 'ro', 'de')")
    expect(sql).toContain("translated_text_de")
    expect(sql).toContain("translated_text_worker")
  })

  it("enforces owner-scoped manager RLS and idempotent Realtime membership", () => {
    expect(sql).toContain("enable row level security")
    expect(sql).toContain("(select auth.uid()) = owner_id")
    expect(sql).toContain("sender_role = 'manager'")
    expect(sql).toContain("alter publication supabase_realtime add table public.welcome_desk_site_messages")
    expect(sql).toContain("when duplicate_object then null")
    expect(sql).toContain("revoke all on public.welcome_desk_site_messages from anon, authenticated")
  })
})
