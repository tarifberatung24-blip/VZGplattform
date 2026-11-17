import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import path from "node:path"
import { test } from "node:test"

const script = path.join(process.cwd(), "scripts", "ci", "apply-pending-migrations.sh")

function run(env) {
  return spawnSync("bash", [script], {
    env: { ...process.env, ...env },
    encoding: "utf8",
  })
}

test("refuses to run when SUPABASE_DB_URL is missing", () => {
  const result = run({ DB_URL: "" })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /SUPABASE_DB_URL is not set/)
  assert.doesNotMatch(`${result.stdout}\n${result.stderr}`, /postgres(ql)?:\/\//)
})

test("refuses a URL that is not a Postgres connection string", () => {
  const result = run({ DB_URL: "not-a-url" })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /not a usable Postgres URL/)
  assert.doesNotMatch(result.stderr, /not-a-url/)
})
