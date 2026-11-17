import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { test } from "node:test"

const script = path.join(process.cwd(), "scripts", "ci", "apply-pending-migrations.sh")

function run(env) {
  return spawnSync("bash", [script], {
    env: { ...process.env, ...env },
    encoding: "utf8",
  })
}

test("refuses to run when both database secrets are missing", () => {
  const result = run({ DB_URL: "", VZG_DB_PASSWORD: "" })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /SUPABASE_DB_URL is not set and VZG_DB_PASSWORD is not set/)
  assert.doesNotMatch(`${result.stdout}\n${result.stderr}`, /postgres(ql)?:\/\//)
})

test("falls back to the backup pooler without printing the password", () => {
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), "psql-stub-"))
  fs.writeFileSync(path.join(bin, "psql"), "#!/bin/sh\nexit 1\n")
  fs.chmodSync(path.join(bin, "psql"), 0o755)
  const result = run({
    DB_URL: "",
    VZG_DB_PASSWORD: "not-the-real-password",
    PATH: `${bin}:${process.env.PATH}`,
  })
  fs.rmSync(bin, { recursive: true, force: true })
  assert.notEqual(result.status, 0)
  assert.match(result.stdout, /backup session-pooler connection/)
  assert.doesNotMatch(`${result.stdout}\n${result.stderr}`, /not-the-real-password/)
  assert.doesNotMatch(`${result.stdout}\n${result.stderr}`, /postgres(ql)?:\/\//)
})

test("refuses a URL that is not a Postgres connection string", () => {
  const result = run({ DB_URL: "not-a-url" })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /not a usable Postgres URL/)
  assert.doesNotMatch(result.stderr, /not-a-url/)
})
