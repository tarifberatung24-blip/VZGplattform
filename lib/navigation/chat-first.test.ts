import { describe, expect, it } from "vitest"
import { chatFirstRedirects, consumerDashboardViewRedirect } from "./chat-first"
import { legacyRedirectTarget } from "./legacy-redirects"

describe("chat-first consumer redirects", () => {
  it.each(["/guide", "/assistant", "/documents"])("sends %s to the chat in both locales and unprefixed", (path) => {
    expect(legacyRedirectTarget(`/bg${path}`)).toBe("/dashboard")
    expect(legacyRedirectTarget(`/de${path}`)).toBe("/dashboard")
    expect(legacyRedirectTarget(path)).toBe("/dashboard")
  })

  it("sends the legacy home-office path straight to the chat", () => {
    expect(legacyRedirectTarget("/bg/protected/home-office")).toBe("/dashboard")
  })

  it("keeps the case workspace, Control Tower, Welcome Desk and public pages reachable", () => {
    for (const path of ["/bg/guide/11111111-1111-4111-8111-111111111111", "/de/control-tower", "/bg/welcome-desk", "/bg/customer-assistant", "/de/pruefung", "/bg/dashboard"]) {
      expect(legacyRedirectTarget(path)).toBeNull()
    }
    expect(Object.keys(chatFirstRedirects)).not.toContain("/control-tower")
  })

  it("lands every former dashboard view on the chat", () => {
    for (const view of ["mehr", "brief", "agency"]) {
      expect(consumerDashboardViewRedirect(view, "de")).toBe("/de/dashboard")
    }
    expect(consumerDashboardViewRedirect(undefined, "bg")).toBeNull()
    expect(consumerDashboardViewRedirect("", "bg")).toBeNull()
  })
})
