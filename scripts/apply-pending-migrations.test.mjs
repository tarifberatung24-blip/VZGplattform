import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { test } from "node:test"

const script = path.join(process.cwd(), "scripts", "ci", "apply-pending-migrations.sh")

// The script under test is POSIX shell. Windows agents have no `bash` on PATH,
// so the suite skips instead of failing on a tool that is absent by design.
const hasBash = spawnSync("bash", ["--version"], { encoding: "utf8" }).status === 0
const shellTest = hasBash ? test : (name) => test(name, { skip: "bash is not available on this platform" })

function run(env) {
  return spawnSync("bash", [script], {
    env: { ...process.env, ...env },
    encoding: "utf8",
  })
}

shellTest("refuses to run without the protected production database URL", () => {
  const result = run({ DB_URL: "", VZG_DB_PASSWORD: "" })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /DB_URL is not set\. A protected production database URL is required/)
  assert.doesNotMatch(`${result.stdout}\n${result.stderr}`, /postgres(ql)?:\/\//)
})

shellTest("does not fall back to the former repository-level backup password", () => {
  const result = run({
    DB_URL: "",
    VZG_DB_PASSWORD: "not-the-real-password",
  })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /protected production database URL is required/)
  assert.doesNotMatch(`${result.stdout}\n${result.stderr}`, /not-the-real-password/)
  assert.doesNotMatch(`${result.stdout}\n${result.stderr}`, /backup session-pooler connection/)
})

shellTest("parses a protected Postgres URL without printing its password", () => {
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), "psql-stub-"))
  const capture = path.join(bin, "capture.txt")
  const stub = [
    "#!/bin/sh",
    'printf "%s\\n" "$PGHOST" "$PGPORT" "$PGUSER" "$PGDATABASE" "$PGSSLMODE" > "$PSQL_CAPTURE"',
    'if [ "$PGPASSWORD" = "test-secret" ]; then echo "password-present" >> "$PSQL_CAPTURE"; fi',
    "exit 1",
    "",
  ].join("\n")
  fs.writeFileSync(path.join(bin, "psql"), stub)
  fs.chmodSync(path.join(bin, "psql"), 0o755)
  const result = run({
    DB_URL: "postgresql://horizon:test-secret@db.example.test:6543/horizon",
    VZG_DB_PASSWORD: "must-not-be-used",
    PSQL_CAPTURE: capture,
    PATH: `${bin}:${process.env.PATH}`,
  })
  const captured = fs.readFileSync(capture, "utf8")
  fs.rmSync(bin, { recursive: true, force: true })

  assert.notEqual(result.status, 0)
  assert.match(captured, /db\.example\.test/)
  assert.match(captured, /6543/)
  assert.match(captured, /horizon/)
  assert.match(captured, /password-present/)
  assert.match(result.stderr, /could not read supabase_migrations\.schema_migrations/)
  assert.doesNotMatch(`${result.stdout}\n${result.stderr}`, /test-secret|must-not-be-used/)
})

shellTest("refuses a URL that is not a Postgres connection string", () => {
  const result = run({ DB_URL: "not-a-url" })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /not a usable Postgres URL/)
  assert.doesNotMatch(result.stderr, /not-a-url/)
})
