import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const read = (name: string) => readFileSync(join(process.cwd(), "supabase/migrations", name), "utf8")

describe("rate limit migration (audit L4)", () => {
  const sql = read("20261209170000_rate_limit_buckets.sql")
  it("keeps the buckets private to the service role", () => {
    expect(sql).toContain("enable row level security")
    expect(sql).toMatch(/revoke all on public\.rate_limit_buckets from public, anon, authenticated/)
    expect(sql).toMatch(/revoke all on function public\.check_rate_limit\(text, integer, integer\) from public, anon, authenticated/)
    expect(sql).toMatch(/grant execute on function public\.check_rate_limit\(text, integer, integer\) to service_role/)
  })
  it("is a security definer with a pinned search_path", () => {
    expect(sql).toMatch(/security definer\s+set search_path = public, pg_temp/)
  })
})

describe("cases.module migration (audit L8)", () => {
  const sql = read("20261209171000_cases_module_column.sql")
  it("backfills before the guard exists and makes the column immutable for ordinary roles", () => {
    expect(sql.indexOf("update public.cases set module = 'welcome_desk'")).toBeLessThan(sql.indexOf("create trigger cases_module_guard"))
    expect(sql).toContain("new.module := old.module")
    expect(sql).not.toMatch(/grant (insert|update)[^;]*\(module\)/i)
  })
})
