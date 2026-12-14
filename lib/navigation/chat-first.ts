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

/** Former `/dashboard?view=…` screens (`mehr`, `brief`, `agency`, …): all land on the chat. */
export function consumerDashboardViewRedirect(view: unknown, locale: string): string | null {
  if (typeof view !== "string" || view.length === 0) return null
  return `/${locale}${CHAT_DASHBOARD_PATH}`
}
