import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

/**
 * The connector-credentials table holds plaintext-equivalent secrets: an encrypted
 * envelope whose key lives in the server environment. Two properties must hold and
 * are asserted here against the migration text, because they are the difference
 * between "the console can configure mail" and "a customer can read the mail
 * password":
 *
 *  1. RLS is on and there is no `anon`/`authenticated` grant, so the Data API
 *     cannot reach the table at all — every access goes through the admin route.
 *  2. `connector_key` is unique, so a save updates one row instead of accumulating
 *     conflicting configurations.
 */

const root = process.cwd()
const read = (relativePath: string) => readFileSync(join(root, relativePath), "utf8")

/** Strip `--` comments so the assertions inspect executable SQL, not prose. */
const stripSqlComments = (sql: string) =>
  sql
    .split("\n")
    .map((line) => line.replace(/--[\s\S]*$/, ""))
    .join("\n")

const migration = read("supabase/migrations/20261111120000_horizon_connector_credentials.sql")
const sql = stripSqlComments(migration)

describe("connector credentials migration", () => {
  it("creates the table", () => {
    expect(sql).toMatch(/create table if not exists public\.horizon_connector_credentials/i)
  })

  it("enables row level security", () => {
    expect(sql).toMatch(/alter table public\.horizon_connector_credentials enable row level security/i)
  })

  it("grants no Data API access to anon or authenticated", () => {
    // The only grant is to service_role; the revoke must name both client roles.
    expect(sql).toMatch(/revoke all on table public\.horizon_connector_credentials from anon, authenticated/i)
    expect(sql).toMatch(/grant all on table public\.horizon_connector_credentials to service_role/i)
    // No stray grant to a client role anywhere in the file.
    expect(sql).not.toMatch(/grant[\s\S]*?\bto\s+(anon|authenticated)\b/i)
  })

  it("makes the connector key unique so a save is an update, not a new row", () => {
    expect(sql).toMatch(/unique \(connector_key\)/i)
  })

  it("stores the secret only as a versioned envelope column, never as plaintext", () => {
    expect(sql).toMatch(/encrypted_secret text/i)
    // The word "plaintext" may appear in a comment (stripped) but no column may be
    // named as a plaintext secret.
    expect(sql).not.toMatch(/\bpassword\s+text\b/i)
    expect(sql).not.toMatch(/\bsecret\s+text\b(?!\s*;)/i)
  })

  it("does not create a policy, because no client role may reach the table", () => {
    expect(sql).not.toMatch(/create policy/i)
  })
})
