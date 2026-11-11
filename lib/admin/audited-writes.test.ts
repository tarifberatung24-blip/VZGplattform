import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

/**
 * Admin writes must leave an audit row. Reads were audited while writes were not,
 * which is the wrong way round: a moderation or a page publish changes what a
 * customer sees, so it has to be traceable.
 *
 * This is asserted at the source level because the write paths are server actions
 * reached through a service-role client, which a unit test cannot exercise without a
 * database. The check is narrow on purpose: the action name and the call must be
 * present in the file that performs the write.
 */

const root = process.cwd()
const read = (relativePath: string) => readFileSync(join(root, relativePath), "utf8")

describe("admin write auditing", () => {
  it("records forum moderation", () => {
    const source = read("lib/forum/actions.ts")
    expect(source).toContain("recordAdminAudit")
    expect(source).toContain('"admin.moderate_forum_post"')
  })

  it("records a published page save", () => {
    const source = read("lib/puck/pages.ts")
    expect(source).toContain("recordAdminAudit")
    expect(source).toContain('"admin.save_page"')
  })
})
