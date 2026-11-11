import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

/**
 * Every admin read of platform data leaves an audit row. This is asserted at the
 * source level because the loaders use a service-role client a unit test cannot
 * exercise without a database.
 *
 * The five screens added with the platform-monitoring work are covered here so a new
 * loader cannot be introduced without its `admin.view_*` action.
 */

const root = process.cwd()
const read = (relativePath: string) => readFileSync(join(root, relativePath), "utf8")

const LOADERS: Array<[string, string]> = [
  ["lib/admin/platform.ts", "admin.view_platform"],
  ["lib/admin/ai.ts", "admin.view_ai"],
  ["lib/admin/connectors.ts", "admin.view_connectors"],
  ["lib/admin/api.ts", "admin.view_api"],
  ["lib/admin/emails.ts", "admin.view_emails"],
]

describe("platform monitoring read auditing", () => {
  for (const [file, action] of LOADERS) {
    it(`${file} records ${action}`, () => {
      const source = read(file)
      expect(source).toContain("recordAdminAudit")
      expect(source).toContain(`"${action}"`)
    })
  }

  it("never reads a credential value in the connector loader", () => {
    // The connector screen may report whether a key is set, never what it is. An env
    // read in this loader must be wrapped in Boolean(...) and never dereferenced.
    const source = read("lib/admin/connectors.ts")
    const envReads = [...source.matchAll(/process\.env\[([^\]]+)\]/g)].map((match) => match[0])
    expect(envReads.length).toBeGreaterThan(0)
    for (const read of envReads) expect(source).toContain(`Boolean(${read})`)
  })
})
