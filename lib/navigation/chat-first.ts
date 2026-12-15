/**
 * Chat-first consumer dashboard — which consumer UI paths now land on the chat.
 *
 * The chat at `/dashboard` is the only consumer entry point. The routes below
 * used to be separate consumer screens for functions the chat now covers
 * (case assistant / service selection, the home-office assistant, the document
 * list). They redirect to the chat; their server logic and APIs are untouched.
 *
 * Deliberately not redirected:
 * - `/guide/{caseId}`: the case workspace Control Tower (admin/B2B) links to;
 * - `/control-tower`, `/welcome-desk/*`, `/admin/*`: the admin/B2B layer;
 * - public pages (`/customer-assistant`, `/pruefung` landing, …), so an
 *   anonymous visitor is never pushed into the sign-in wall.
 */
export const CHAT_DASHBOARD_PATH = "/dashboard"

export const chatFirstRedirects: Readonly<Record<string, string>> = {
  "/guide": CHAT_DASHBOARD_PATH,
  "/assistant": CHAT_DASHBOARD_PATH,
  "/documents": CHAT_DASHBOARD_PATH,
}

/**
 * `/dashboard?view=…` values that are still real screens of the same page:
 * `overview` is the older dashboard (kept on purpose), `brief` the full letter
 * answer the chat and Control Tower link to, `mehr` its menu, `agency` the
 * worker's agency view. Every other value was a screen the chat replaced.
 */
const KEPT_VIEWS: ReadonlySet<string> = new Set(["overview", "brief", "mehr", "agency"])

/** A former `/dashboard?view=…` screen lands on the chat; a kept view returns `null`. */
export function consumerDashboardViewRedirect(view: unknown, locale: string): string | null {
  if (typeof view !== "string" || view.length === 0 || KEPT_VIEWS.has(view)) return null
  return `/${locale}${CHAT_DASHBOARD_PATH}`
}
