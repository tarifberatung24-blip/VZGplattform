import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

/**
 * Contract for removing the admin RBAC surface.
 *
 * `20261109000000_admin_rbac.sql` was applied to production and shipped a
 * self-referential policy on `public.profiles`: its USING clause selects `role`
 * from the same table the policy protects. Postgres rejects that at plan time with
 * 42P17 (infinite recursion in policy), so every authenticated read of `profiles`
 * failed — production recorded `[onboarding-gate] ... code: '42P17'` from
 * 2026-11-09 02:44. The dashboard that motivated the migration was mock data and has
 * been deleted, so the whole surface goes with it.
 *
 * A migration that is already applied cannot be un-applied by deleting its file, so
 * the fix is a new, forward migration. These assertions keep it complete and keep the
 * recursion from coming back.
 */

const root = process.cwd()
const read = (relativePath: string) => readFileSync(join(root, relativePath), "utf8")

const removal = read("supabase/migrations/20261110000000_remove_admin_rbac.sql")

// Prose in the migration quotes the exact recursive statement it removes, so
// security assertions must inspect executable SQL rather than comments.
const stripSqlComments = (sql: string) =>
  sql
    .split("\n")
    .map((line) => line.replace(/--[\s\S]*$/, ""))
    .join("\n")

const executable = stripSqlComments(removal)

describe("admin RBAC removal migration", () => {
  it("drops the policy that recursed on public.profiles", () => {
    expect(executable).toMatch(/drop\s+policy\s+if\s+exists\s+"Admin full access"\s+on\s+public\.profiles/i)
  })

  it("drops the column and the enum the migration introduced", () => {
    expect(executable).toMatch(/alter\s+table\s+public\.profiles\s+drop\s+column\s+if\s+exists\s+role/i)
    expect(executable).toMatch(/drop\s+type\s+if\s+exists\s+user_role/i)
  })

  it("does not add any policy that reads public.profiles from inside itself", () => {
    const policies = executable.match(/create\s+policy[\s\S]*?;/gi) ?? []
    for (const policy of policies) {
      const onProfiles = /on\s+public\.profiles/i.test(policy)
      const selfSelect = /select[\s\S]*?from\s+public\.profiles/i.test(policy)
      expect(onProfiles && selfSelect, `recursive policy reintroduced: ${policy}`).toBe(false)
    }
  })
})
