import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

/**
 * Contract for restoring owner-scoped RLS on `public.profiles`.
 *
 * `20261109000000_admin_rbac.sql` shipped a self-referential "Admin full access"
 * policy (42P17 on every authenticated read). A direct read against production on
 * 2026-11-09/10 showed the table was then not enforcing owner scope at all: a
 * signed-in user read every row and could insert and update rows it does not own,
 * while `public.cases` stayed correctly isolated. The RBAC column and enum are
 * unused by the application.
 *
 * A migration that is already applied cannot be un-applied by deleting its file, so
 * the fix is a new, forward migration. These assertions keep it complete: RLS on,
 * the three canonical owner policies present, and the recursive clause gone.
 */

const root = process.cwd()
const read = (relativePath: string) => readFileSync(join(root, relativePath), "utf8")

const migration = read("supabase/migrations/20261111000000_restore_profiles_owner_rls.sql")

// Prose quotes the recursive statement it removes, so assertions must inspect
// executable SQL rather than comments.
const stripSqlComments = (sql: string) =>
  sql
    .split("\n")
    .map((line) => line.replace(/--.*$/, ""))
    .join("\n")

const executable = stripSqlComments(migration)

describe("profiles owner RLS restoration", () => {
  it("enables row level security on public.profiles", () => {
    expect(executable).toMatch(
      /alter\s+table\s+public\.profiles\s+enable\s+row\s+level\s+security/i,
    )
  })

  it("drops every policy currently on public.profiles before recreating", () => {
    expect(executable).toMatch(/from\s+pg_policies/i)
    expect(executable).toMatch(/schemaname\s*=\s*'public'\s+and\s+tablename\s*=\s*'profiles'/i)
    expect(executable).toMatch(/drop\s+policy\s+if\s+exists\s+%I\s+on\s+public\.profiles/i)
  })

  it("recreates the three canonical owner policies with an owner predicate", () => {
    for (const name of ["profiles_read_own", "profiles_insert_own", "profiles_update_own"]) {
      expect(executable).toContain(name)
    }
    expect(executable).toMatch(/\(\s*select\s+auth\.uid\(\)\s*\)\s*=\s*id/i)
    expect(executable).toMatch(/to\s+authenticated/i)
  })

  it("removes the RBAC column and enum", () => {
    expect(executable).toMatch(
      /alter\s+table\s+public\.profiles\s+drop\s+column\s+if\s+exists\s+role/i,
    )
    expect(executable).toMatch(/drop\s+type\s+if\s+exists\s+user_role/i)
  })

  it("never recreates the self-referential admin policy", () => {
    // No executable statement may select `role` from profiles inside a policy.
    expect(executable).not.toMatch(/using\s*\(\s*\(\s*select\s+role\s+from\s+public\.profiles/i)
    expect(executable).not.toMatch(/create\s+policy\s+"admin\s+full\s+access"/i)
  })
})
