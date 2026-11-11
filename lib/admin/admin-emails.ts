/** Parses a comma-separated e-mail allowlist. */
export function parseAdminEmails(raw: string | undefined): string[] {
  return (raw ?? "").split(",").map((entry) => entry.trim().toLowerCase()).filter(Boolean)
}

/**
 * `ADMIN_EMAILS`, or the page-editor list until `ADMIN_EMAILS` is set.
 *
 * Two lists exist on purpose. `EDITOR_ADMIN_EMAILS` predates the console and already
 * grants the Puck editor; `ADMIN_EMAILS` is the wider admin allow-list. Falling back
 * to the editor list keeps the console reachable on a deployment where only the
 * editor list was ever configured (that is the current production state) instead of
 * locking the owner out. Setting `ADMIN_EMAILS` makes the two independent.
 */
export function adminEmailsFromEnv(env: Record<string, string | undefined> = process.env): string[] {
  return parseAdminEmails(env.ADMIN_EMAILS || env.EDITOR_ADMIN_EMAILS)
}
