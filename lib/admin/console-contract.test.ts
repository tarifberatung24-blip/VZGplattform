import { readFileSync, readdirSync, statSync } from "node:fs"
import { join, relative as relativeToRoot } from "node:path"
import { describe, expect, it } from "vitest"
import { isAdminPath, isKintexWorkspacePath } from "@/lib/kintex-navigation"
import { isProtectedAppPath } from "@/lib/supabase/auth-routing"
import { ADMIN_NAV, isChromelessAdminPath } from "./nav"

/**
 * Contract for the admin console.
 *
 * The admin subtree is an authenticated surface with its own chrome. Three things
 * break it silently and are asserted here:
 *
 * 1. A new admin route that is missing from `proxy.ts` `localizedStaticPaths` answers
 *    404 before it ever renders — the page builds cleanly and still disappears.
 * 2. An admin page without the `getAdmin()` gate is readable by any signed-in user.
 * 3. A service-role key reaching a client component ships it to the browser.
 */

const root = process.cwd()
const read = (relativePath: string) => readFileSync(join(root, relativePath), "utf8")

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) walk(full, out)
    else out.push(full)
  }
  return out
}

const adminPages = walk(join(root, "app/[locale]/admin")).filter((file) => file.endsWith("page.tsx"))

describe("admin console contract", () => {
  it("has a page for every navigation destination", () => {
    const relative = adminPages.map((file) => relativeToRoot(root, file).split("\\").join("/"))
    for (const item of ADMIN_NAV) {
      const page = item.href === "/admin" ? "app/[locale]/admin/page.tsx" : `app/[locale]/admin${item.href.slice("/admin".length)}/page.tsx`
      expect(relative, `${item.id} (${item.href}) has no page`).toContain(page)
    }
  })

  it("keeps the editor chromeless in the layout", () => {
    // The layout must withhold its chrome for the editor, or a full-screen Puck
    // surface renders beside the admin rail.
    const layout = read("app/[locale]/admin/layout.tsx")
    expect(layout).toContain("isChromelessAdminPath")
    expect(isChromelessAdminPath("/admin/editor")).toBe(true)
    expect(isChromelessAdminPath("/admin/logs")).toBe(false)
  })

  it("gates every admin page with an admin check and answers notFound", () => {
    // The shared layout gates the subtree, so a page may rely on it — but every page
    // must still call an admin check (defence in depth) and notFound() for a non-admin.
    // The editor uses the narrower `getEditorEmail()`; it is a subset of the admins.
    const layout = read("app/[locale]/admin/layout.tsx")
    expect(layout).toContain("getAdmin()")
    expect(layout).toContain("notFound()")
    for (const page of adminPages) {
      const source = readFileSync(page, "utf8")
      expect(source, `${page} must gate on an admin check`).toMatch(/getAdmin\(\)|getEditorEmail\(\)/)
      expect(source, `${page} must answer notFound`).toContain("notFound()")
    }
  })

  it("lists every static admin route in the proxy static allowlist", () => {
    // A missing entry 404s before the page renders. This is the most common miss.
    // Dynamic segments (`[id]`) are matched by a dedicated rule in the proxy instead.
    const proxy = read("proxy.ts")
    const paths = [...proxy.matchAll(/"(\/admin(?:\/[a-z-]+)*)"/g)].map((match) => match[1])
    for (const page of adminPages) {
      const slug = relativeToRoot(root, page).split("\\").join("/").replace("app/[locale]", "").replace(/\/page\.tsx$/, "")
      if (slug.includes("[")) continue
      const path = slug === "" ? "/admin" : slug
      expect(paths, `${path} missing from proxy localizedStaticPaths`).toContain(path)
    }
  })

  it("keeps /admin inside the authentication boundary but out of the customer shell", () => {
    for (const path of ["/bg/admin", "/de/admin/logs"]) {
      expect(isProtectedAppPath(path)).toBe(true)
      expect(isAdminPath(path)).toBe(true)
      expect(isKintexWorkspacePath(path)).toBe(false)
    }
    // A customer route must not be mistaken for admin.
    expect(isAdminPath("/bg/dashboard")).toBe(false)
  })

  it("never imports a service-role client from a client component", () => {
    const clientFiles = walk(join(root, "components/admin")).filter((file) => file.endsWith(".tsx"))
    for (const file of clientFiles) {
      const source = readFileSync(file, "utf8")
      if (!source.startsWith('"use client"')) continue
      expect(source, `${file} must not import the service-role client`).not.toMatch(/createJourneyDb|createAdminClient|SUPABASE_SECRET_KEY|SUPABASE_SERVICE_ROLE_KEY/)
    }
  })

  it("renders the desktop shell from the layout, with the mobile rail coming from the primitive", () => {
    // The layout must mount AdminShell. The shell wraps the sidebar primitive, whose
    // below-md behaviour is a drawer, so the old bespoke AdminMobileNav strip is gone
    // and there is no second navigation tree to keep in sync.
    const layout = read("app/[locale]/admin/layout.tsx")
    expect(layout).toContain("AdminShell")
    expect(layout).not.toContain("AdminMobileNav")

    const shell = read("components/admin/admin-shell.tsx")
    expect(shell.startsWith('"use client"')).toBe(true)
    expect(shell).toContain("SidebarProvider")
    expect(shell).toContain("AdminSidebar")
    expect(shell).toContain("AdminTopBar")
    expect(shell).toContain("AdminCommand")
  })

  it("drives the command palette from the same navigation source as the rail", () => {
    // A palette entry that is not a real destination would navigate to a 404, so the
    // palette must read ADMIN_NAV rather than carry its own list.
    const palette = read("components/admin/admin-command.tsx")
    expect(palette).toContain("ADMIN_NAV")
    expect(palette).not.toMatch(/const\s+COMMAND_ITEMS/)
  })
})
