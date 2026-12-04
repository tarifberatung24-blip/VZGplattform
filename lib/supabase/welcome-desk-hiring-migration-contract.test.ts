import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const root = process.cwd()
const realtimeMigration = readFileSync(
  join(root, "supabase/migrations/20261204113000_welcome_desk_realtime_and_cases_owner_module_idx.sql"),
  "utf8",
).toLowerCase()
const hiringMigration = readFileSync(
  join(root, "supabase/migrations/20261204114500_welcome_desk_hiring_candidates.sql"),
  "utf8",
).toLowerCase()

describe("Horizon Manager migration contract", () => {
  it("guards Realtime publication membership and keeps the case index idempotent", () => {
    expect(realtimeMigration).toContain("do $$")
    expect(realtimeMigration).toContain("alter publication supabase_realtime add table public.welcome_desk_checklist_items")
    expect(realtimeMigration).toContain("when duplicate_object then null")
    expect(realtimeMigration).toContain("create index if not exists cases_owner_module_idx")
  })

  it("keeps hiring records additive and restricted to their owner", () => {
    expect(hiringMigration).toContain("create table if not exists public.welcome_desk_hiring_candidates")
    expect(hiringMigration).toContain("on delete cascade")
    expect(hiringMigration).toContain("foreign key (onboarding_case_id, owner_id)")
    expect(hiringMigration).toContain("references public.cases(id, owner_id) on delete cascade")
    expect(hiringMigration).toContain("alter table public.welcome_desk_hiring_candidates enable row level security")
    expect(hiringMigration).toContain("(select auth.uid()) = owner_id")
    expect(hiringMigration).toContain("set search_path = ''")
    expect(hiringMigration).toContain("create trigger welcome_desk_hiring_candidates_touch")
    expect(hiringMigration).toContain("language in ('bg', 'ro', 'de')")
    expect(hiringMigration).toContain("stage in ('new', 'screening', 'offer', 'hired', 'onboarding')")
    expect(hiringMigration).not.toMatch(/drop\s+(table|column|policy)/)
  })
})
