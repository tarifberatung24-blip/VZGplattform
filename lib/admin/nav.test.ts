import { describe, expect, it } from "vitest"
import { ADMIN_NAV, ADMIN_NAV_GROUPS, adminSectionFor, isAdminNavActive, isChromelessAdminPath } from "./nav"

describe("admin navigation model", () => {
  it("gives every destination a unique id and a path under /admin", () => {
    const ids = ADMIN_NAV.map((item) => item.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const item of ADMIN_NAV) {
      expect(item.href === "/admin" || item.href.startsWith("/admin/")).toBe(true)
    }
  })

  it("assigns every destination to a declared group", () => {
    for (const item of ADMIN_NAV) expect(ADMIN_NAV_GROUPS).toContain(item.group)
  })

  it("matches /admin only against itself, and every other entry against its subtree", () => {
    expect(isAdminNavActive("/admin", "/admin")).toBe(true)
    expect(isAdminNavActive("/admin/logs", "/admin")).toBe(false)
    expect(isAdminNavActive("/admin/logs", "/admin/logs")).toBe(true)
    expect(isAdminNavActive("/admin/users/abc", "/admin/users")).toBe(true)
    expect(isAdminNavActive("/admin/users-other", "/admin/users")).toBe(false)
  })

  it("treats only the editor as chromeless", () => {
    expect(isChromelessAdminPath("/admin/editor")).toBe(true)
    expect(isChromelessAdminPath("/admin")).toBe(false)
    expect(isChromelessAdminPath("/admin/users")).toBe(false)
  })

  it("resolves the breadcrumb section, falling back to the overview", () => {
    expect(adminSectionFor("/admin").id).toBe("overview")
    expect(adminSectionFor("/admin/logs").id).toBe("logs")
    expect(adminSectionFor("/admin/users/abc").id).toBe("users")
    // A path no destination claims still names a section rather than rendering blank.
    expect(adminSectionFor("/admin/unknown").id).toBe("overview")
  })
})
