import { test } from "node:test"
import assert from "node:assert/strict"
import { parseNameStatus, validateMigrationChanges } from "./ci/check-migration-diff.mjs"

const base = ["20261201090000_first.sql", "20261202090000_second.sql"]

test("no migration changes is a valid no-op", () => {
  assert.deepEqual(validateMigrationChanges({ changes: [], baseMigrationFiles: base }), {
    hasChanges: false,
    added: [],
  })
})

test("accepts new append-only migration files", () => {
  const result = validateMigrationChanges({
    changes: [{ status: "A", path: "supabase/migrations/20261203090000_third.sql" }],
    baseMigrationFiles: base,
  })
  assert.equal(result.hasChanges, true)
  assert.deepEqual(result.added, ["20261203090000_third.sql"])
})

test("rejects changes to an existing migration", () => {
  assert.throws(() => validateMigrationChanges({
    changes: [{ status: "M", path: "supabase/migrations/20261202090000_second.sql" }],
    baseMigrationFiles: base,
  }), /migration history is immutable/)
})

test("rejects deletions and renames", () => {
  for (const status of ["D", "R100"]) {
    assert.throws(() => validateMigrationChanges({
      changes: [{ status, path: "supabase/migrations/20261202090000_second.sql" }],
      baseMigrationFiles: base,
    }), /migration history is immutable/)
  }
})

test("rejects an added migration whose version is not newer than base", () => {
  assert.throws(() => validateMigrationChanges({
    changes: [{ status: "A", path: "supabase/migrations/20261201500000_too_early.sql" }],
    baseMigrationFiles: base,
  }), /must sort after the latest base migration/)
})

test("rejects invalid filenames and duplicate versions", () => {
  assert.throws(() => validateMigrationChanges({
    changes: [{ status: "A", path: "supabase/migrations/not-a-migration.sql" }],
    baseMigrationFiles: base,
  }), /migration filename must be/)
  assert.throws(() => validateMigrationChanges({
    changes: [
      { status: "A", path: "supabase/migrations/20261203090000_third.sql" },
      { status: "A", path: "supabase/migrations/20261203090000_duplicate.sql" },
    ],
    baseMigrationFiles: base,
  }), /duplicate migration version/)
})

test("parses git name-status output without accepting malformed lines", () => {
  assert.deepEqual(parseNameStatus("A\tsupabase/migrations/20261203090000_third.sql\n"), [
    { status: "A", path: "supabase/migrations/20261203090000_third.sql" },
  ])
  assert.throws(() => parseNameStatus("malformed"), /invalid git --name-status line/)
})
