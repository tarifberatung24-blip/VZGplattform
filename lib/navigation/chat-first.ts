/**
 * Chat-first consumer dashboard — which consumer UI paths now land on the chat.
 *
 * The chat at `/dashboard` is the only consumer entry point. The routes below
 * used to be separate consumer screens for functions the chat now covers
 * (case assistant / service selection, the home-office assistant). They redirect
 * to the chat; their server logic and APIs are untouched.
 *
 * `/documents` is deliberately NOT here: it is the only place that lists every
 * letter and deletes one. It leaves the navigation but stays reachable from the
 * chat ("Alle Briefe").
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
}

// The `/dashboard?view=` screens (`brief`, `mehr`, `overview`, `agency`) are NOT
// redirected: each still carries a function the chat links to (the full letter
// answer with deadline tracking, reminders and contracts, the worker's agency
// view), so they stay views of the same page.
