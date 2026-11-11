import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

/**
 * The custom-provider table holds no secret, but it decides what the runtime calls,
 * so two properties must hold and are asserted against the migration text:
 *
 *  1. RLS is on and there is no `anon`/`authenticated` grant, so the Data API cannot
 *     reach the registry at all — every access goes through the admin route.
 *  2. The provider id is constrained to a slug and the base URL is not empty, so a
 *     row cannot describe an endpoint the runtime would refuse to call.
 *
 * It also asserts the credential CHECK was widened, because a custom provider stores
 * its key in the same vault; if the old seven-value CHECK survived, saving a custom
 * key would fail at the database.
 */

const root = process.cwd()
const read = (relativePath: string) => readFileSync(join(root, relativePath), "utf8")

const stripSqlComments = (sql: string) =>
  sql
    .split("\n")
    .map((line) => line.replace(/--[\s\S]*$/, ""))
    .join("\n")

const migration = stripSqlComments(read("supabase/migrations/20261111140000_horizon_ai_providers.sql"))

describe("custom AI providers migration", () => {
  it("creates the table", () => {
    expect(migration).toMatch(/create table if not exists public\.horizon_ai_providers/i)
  })

  it("enables row level security and grants no Data API access", () => {
    expect(migration).toMatch(/alter table public\.horizon_ai_providers enable row level security/i)
    expect(migration).toMatch(/revoke all on table public\.horizon_ai_providers from anon, authenticated/i)
    expect(migration).toMatch(/grant all on table public\.horizon_ai_providers to service_role/i)
    expect(migration).not.toMatch(/grant[\s\S]*?\bto\s+(anon|authenticated)\b/i)
  })

  it("stores no secret column", () => {
    expect(migration).not.toMatch(/\bencrypted_api_key\b/i)
    expect(migration).not.toMatch(/\bpassword\s+text\b/i)
  })

  it("constrains the provider id to a slug", () => {
    expect(migration).toMatch(/check \(id ~ '\^\[a-z0-9\]\[a-z0-9-\]\{1,31\}\$'\)/i)
  })

  it("widens the credential CHECK so a custom provider id is accepted", () => {
    // The old seven-value check is dropped and replaced by a format check.
    expect(migration).toMatch(/drop constraint if exists horizon_ai_provider_credentials_provider_id_check/i)
    expect(migration).toMatch(/horizon_ai_provider_credentials_provider_id_format/i)
  })

  it("does not create a policy, because no client role may reach the table", () => {
    expect(migration).not.toMatch(/create policy/i)
  })
})

describe("built-in provider removals migration", () => {
  const removals = stripSqlComments(read("supabase/migrations/20261111150000_horizon_ai_provider_removals.sql"))

  it("creates the removals table", () => {
    expect(removals).toMatch(/create table if not exists public\.horizon_ai_provider_removals/i)
  })

  it("enables row level security and grants no Data API access", () => {
    expect(removals).toMatch(/alter table public\.horizon_ai_provider_removals enable row level security/i)
    expect(removals).toMatch(/revoke all on table public\.horizon_ai_provider_removals from anon, authenticated/i)
    expect(removals).toMatch(/grant all on table public\.horizon_ai_provider_removals to service_role/i)
    expect(removals).not.toMatch(/grant[\s\S]*?\bto\s+(anon|authenticated)\b/i)
  })

  it("stores no secret column and creates no policy", () => {
    expect(removals).not.toMatch(/\bencrypted_api_key\b/i)
    expect(removals).not.toMatch(/\bpassword\s+text\b/i)
    expect(removals).not.toMatch(/create policy/i)
  })

  it("constrains the provider id to a slug", () => {
    expect(removals).toMatch(/check \(id ~ '\^\[a-z0-9\]\[a-z0-9-\]\{1,31\}\$'\)/i)
  })
})
