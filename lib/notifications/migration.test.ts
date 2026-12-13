import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const sql = readFileSync(join(process.cwd(), "supabase/migrations/20261011120000_user_notifications.sql"), "utf8")
const guard = readFileSync(join(process.cwd(), "supabase/migrations/20261213140000_letter_deadline_guard.sql"), "utf8")
const guardRollback = readFileSync(join(process.cwd(), "supabase/rollback/20261213140000_letter_deadline_guard.rollback.sql"), "utf8")
const route = readFileSync(join(process.cwd(), "app/api/notifications/run/route.ts"), "utf8")

describe("notifications migration and cron route", () => {
  it("enables RLS and lets owners only read and mark as read", () => {
    expect(sql).toMatch(/alter table public\.user_notifications enable row level security/)
    expect(sql).toMatch(/alter table public\.notification_preferences enable row level security/)
    expect(sql).toMatch(/grant update \(read_at\) on table public\.user_notifications to authenticated/)
    expect(sql).not.toMatch(/grant (all|insert|delete)[^;]*user_notifications to authenticated/)
    expect(sql).toMatch(/revoke all on table public\.user_notifications from anon/)
  })

  it("keeps one notification per rule and occasion", () => {
    expect(sql).toMatch(/unique \(user_id, dedupe_key\)/)
  })

  it("is disabled without a strong secret and compares it in constant time", () => {
    expect(route).toMatch(/NOTIFICATIONS_CRON_NOT_CONFIGURED/)
    expect(route).toMatch(/value\.length >= 16/)
    expect(route).toMatch(/secretMatches\(/)
  })

  it("letter deadline guard: owner-only status table and the wider kind check", () => {
    expect(guard).toMatch(/alter table public\.letter_deadline_status enable row level security/)
    expect(guard).toMatch(/references public\.documents \(id\) on delete cascade/)
    expect(guard).toMatch(/h\.owner_id = \(select auth\.uid\(\)\)/)
    expect(guard).toMatch(/revoke all on table public\.letter_deadline_status from anon/)
    expect(guard).not.toMatch(/grant (all|delete)[^;]*letter_deadline_status/)
    for (const kind of ["first_win", "report_day14", "report_monthly", "inactive_nudge", "deadline_30", "deadline_7", "letter_deadline_7", "letter_deadline_2", "letter_deadline_0", "letter_deadline_missed"]) {
      expect(guard).toContain(`'${kind}'`)
    }
    expect(guardRollback).toMatch(/drop table if exists public\.letter_deadline_status/)
    expect(guardRollback).toContain("check (kind in ('first_win', 'report_day14', 'report_monthly', 'inactive_nudge', 'deadline_30', 'deadline_7'))")
  })
})
