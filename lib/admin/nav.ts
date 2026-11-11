/**
 * The admin navigation model. Pure data — imported by both the server layout and
 * the client shell, so it carries no icons and no React.
 *
 * Admin routes are their own route files under `app/[locale]/admin/…`, not entries
 * in the public catch-all `pages` map. Each new destination also has to be added to
 * `proxy.ts` `localizedStaticPaths`, or it 404s before it renders.
 */
export type AdminNavId = "overview" | "logs" | "agents" | "security" | "users" | "forum" | "editor"
export type AdminNavGroupId = "ops" | "people" | "content"

export type AdminNavItem = {
  id: AdminNavId
  /** Unlocalized path. */
  href: string
  group: AdminNavGroupId
}

export const ADMIN_NAV: readonly AdminNavItem[] = [
  { id: "overview", href: "/admin", group: "ops" },
  { id: "logs", href: "/admin/logs", group: "ops" },
  { id: "agents", href: "/admin/agents", group: "ops" },
  { id: "security", href: "/admin/security", group: "ops" },
  { id: "users", href: "/admin/users", group: "people" },
  { id: "forum", href: "/admin/forum", group: "content" },
  { id: "editor", href: "/admin/editor", group: "content" },
]

export const ADMIN_NAV_GROUPS: readonly AdminNavGroupId[] = ["ops", "people", "content"]

/** `/admin` matches only itself; every other entry matches its subtree. */
export function isAdminNavActive(path: string, href: string) {
  if (href === "/admin") return path === "/admin"
  return path === href || path.startsWith(`${href}/`)
}

/** The editor is a full-screen Puck surface and must not receive the admin chrome. */
export function isChromelessAdminPath(path: string) {
  return path === "/admin/editor"
}
