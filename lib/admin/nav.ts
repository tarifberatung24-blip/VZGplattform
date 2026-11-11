/**
 * The admin navigation model. Pure data — imported by both the server layout and
 * the client shell, so it carries no icons and no React.
 *
 * Admin routes are their own route files under `app/[locale]/admin/…`, not entries
 * in the public catch-all `pages` map. Each new destination also has to be added to
 * `proxy.ts` `localizedStaticPaths`, or it 404s before it renders.
 */
export type AdminNavId =
  | "overview"
  | "platform"
  | "logs"
  | "agents"
  | "ai"
  | "security"
  | "data"
  | "analytics"
  | "integrations"
  | "connectors"
  | "api"
  | "emails"
  | "users"
  | "forum"
  | "editor"
  | "settings"
  | "commercial"
export type AdminNavGroupId = "ops" | "data" | "people" | "content" | "system"

export type AdminNavItem = {
  id: AdminNavId
  /** Unlocalized path. */
  href: string
  group: AdminNavGroupId
}

export const ADMIN_NAV: readonly AdminNavItem[] = [
  { id: "overview", href: "/admin", group: "ops" },
  { id: "platform", href: "/admin/platform", group: "ops" },
  { id: "logs", href: "/admin/logs", group: "ops" },
  { id: "agents", href: "/admin/agents", group: "ops" },
  { id: "ai", href: "/admin/ai", group: "ops" },
  { id: "security", href: "/admin/security", group: "ops" },
  { id: "data", href: "/admin/data", group: "data" },
  { id: "analytics", href: "/admin/analytics", group: "data" },
  { id: "integrations", href: "/admin/integrations", group: "data" },
  { id: "connectors", href: "/admin/connectors", group: "data" },
  { id: "api", href: "/admin/api", group: "data" },
  { id: "emails", href: "/admin/emails", group: "system" },
  { id: "users", href: "/admin/users", group: "people" },
  { id: "forum", href: "/admin/forum", group: "content" },
  { id: "editor", href: "/admin/editor", group: "content" },
  { id: "settings", href: "/admin/settings", group: "system" },
  { id: "commercial", href: "/admin/commercial", group: "system" },
]

export const ADMIN_NAV_GROUPS: readonly AdminNavGroupId[] = ["ops", "data", "people", "content", "system"]

/** `/admin` matches only itself; every other entry matches its subtree. */
export function isAdminNavActive(path: string, href: string) {
  if (href === "/admin") return path === "/admin"
  return path === href || path.startsWith(`${href}/`)
}

/**
 * The editor is a full-screen Puck surface with its own header, so the admin layout
 * must stand aside and render only its children for it — otherwise the admin rail
 * and Puck's own chrome appear side by side.
 */
export function isChromelessAdminPath(path: string) {
  return path === "/admin/editor"
}

/**
 * The navigation entry a path belongs to, for the top-bar breadcrumb. Falls back to
 * the first entry (the overview) for a path no destination claims.
 */
export function adminSectionFor(path: string): AdminNavItem {
  return (
    ADMIN_NAV.find((item) => item.href !== "/admin" && isAdminNavActive(path, item.href)) ?? ADMIN_NAV[0]
  )
}
