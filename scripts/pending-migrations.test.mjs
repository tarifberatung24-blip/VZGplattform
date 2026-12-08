import { test } from "node:test"
import assert from "node:assert/strict"
import { parseLedgerTsv, planPendingMigrations } from "./ci/plan-pending-migrations.mjs"

const files = [
  "20261201090000_first.sql",
  "20261202090000_second.sql",
  "20261203090000_third.sql",
]

test("returns only migrations absent from the ledger", () => {
  const plan = planPendingMigrations({
    migrationFiles: files,
    ledgerRows: [
      { version: "20261201090000", name: "first" },
      { version: "20261202090000", name: "second" },
    ],
  })
  assert.deepEqual(plan.pending.map((item) => item.file), ["20261203090000_third.sql"])
  assert.equal(plan.latestAppliedVersion, "20261202090000")
})

test("empty pending list means no approval or apply is needed", () => {
  const plan = planPendingMigrations({
    migrationFiles: files,
    ledgerRows: files.map((file) => {
      const match = /^(\d{14})_([a-z0-9_]+)\.sql$/.exec(file)
      return { version: match[1], name: match[2] }
    }),
  })
  assert.deepEqual(plan.pending, [])
})

test("rejects a missing migration older than the latest applied version", () => {
  assert.throws(() => planPendingMigrations({
    migrationFiles: files,
    ledgerRows: [
      { version: "20261201090000", name: "first" },
      { version: "20261203090000", name: "third" },
    ],
  }), /out-of-order pending migration 20261202090000_second\.sql/)
})

test("rejects same-version name drift between repo and ledger", () => {
  assert.throws(() => planPendingMigrations({
    migrationFiles: files,
    ledgerRows: [{ version: "20261201090000", name: "renamed" }],
  }), /recorded as 'renamed', not 'first'/)
})

test("rejects conflicting duplicate ledger rows", () => {
  assert.throws(() => planPendingMigrations({
    migrationFiles: files,
    ledgerRows: [
      { version: "20261201090000", name: "first" },
      { version: "20261201090000", name: "different" },
    ],
  }), /conflicting names/)
})

test("tolerates and reports legacy ledger-only rows", () => {
  const plan = planPendingMigrations({
    migrationFiles: files,
    ledgerRows: [
      { version: "20261101090000", name: "legacy_migration" },
      { version: "20261201090000", name: "first" },
      { version: "20261202090000", name: "second" },
    ],
  })
  assert.deepEqual(plan.legacyLedgerRows, [
    { version: "20261101090000", name: "legacy_migration" },
  ])
  assert.deepEqual(plan.pending.map((item) => item.file), ["20261203090000_third.sql"])
})

test("parses PostgreSQL TSV output and rejects malformed rows", () => {
  assert.deepEqual(parseLedgerTsv("20261201090000\tfirst\n20261202090000\tsecond\n"), [
    { version: "20261201090000", name: "first" },
    { version: "20261202090000", name: "second" },
  ])
  assert.throws(() => parseLedgerTsv("20261201090000 only-one-column"), /exactly version<TAB>name/)
})
