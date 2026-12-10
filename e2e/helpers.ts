import type { Page } from "playwright/test"

/** Collects console errors, page errors and CSP violations for the lifetime of a page. */
export function watchBrowserErrors(page: Page) {
  const problems: string[] = []
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`))
  page.on("console", (message) => {
    if (message.type() !== "error") return
    const text = message.text()
    // Third-party/network noise (blocked trackers, favicon) is not an app regression.
    if (/Failed to load resource|favicon|net::ERR_/i.test(text)) return
    problems.push(`console: ${text}`)
  })
  return problems
}

export const env = {
  email: process.env.E2E_USER_EMAIL?.trim() ?? "",
  password: process.env.E2E_USER_PASSWORD ?? "",
  allowWrites: process.env.E2E_ALLOW_WRITES === "1",
}
