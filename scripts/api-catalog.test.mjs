import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { test } from "node:test"

import { buildCatalog, renderModule } from "./api-catalog.mjs"

const OUTPUT = path.join(process.cwd(), "lib", "admin", "api-catalog.generated.ts")

/**
 * The committed catalog must match what the generator produces right now. If this
 * fails, a route was added or removed under `app/api` without regenerating the
 * catalog; run `node scripts/api-catalog.mjs`.
 */
test("committed API catalog matches the app/api tree", () => {
  const expected = renderModule(buildCatalog())
  // Compare content, not the checkout's line endings: on Windows `core.autocrlf`
  // rewrites the committed file to CRLF while the generator emits LF.
  const actual = fs.readFileSync(OUTPUT, "utf8").replace(/\r\n/g, "\n")
  assert.equal(
    actual,
    expected.replace(/\r\n/g, "\n"),
    "lib/admin/api-catalog.generated.ts is stale — run `node scripts/api-catalog.mjs`",
  )
})

test("the generator finds routes and assigns methods", () => {
  const routes = buildCatalog()
  assert.ok(routes.length > 0, "expected at least one route")
  for (const route of routes) {
    assert.ok(route.path.startsWith("/api/"), `unexpected path ${route.path}`)
    assert.ok(route.methods.length > 0, `route ${route.path} has no methods`)
  }
})
