import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import { LightAppShell } from "./app-shell"
import { LanguageProvider } from "@/lib/i18n/language-context"

/**
 * The shell is the only chrome that mounts the light theme, so it must render
 * standalone: the scoped root class, the skip-link target and the slot the
 * workspace fills with the real inbox are what Part 2 depends on.
 */
vi.mock("next/navigation", () => ({
  usePathname: () => "/de/dashboard",
  useSearchParams: () => new URLSearchParams(),
}))

function render(node: React.ReactNode) {
  return renderToStaticMarkup(<LanguageProvider initialLocale="de">{node}</LanguageProvider>)
}

describe("LightAppShell", () => {
  it("mounts the light theme on its root and exposes the skip-link target", () => {
    const markup = render(<LightAppShell>inhalt</LightAppShell>)

    expect(markup).toMatch(/class="horizon-light/)
    expect(markup).toContain('id="workspace-content"')
    expect(markup).toContain("Hauptnavigation")
  })

  it("renders the caller's inbox instead of the placeholder bell", () => {
    const markup = render(<LightAppShell notifications={<span data-slot="inbox" />}>inhalt</LightAppShell>)

    expect(markup).toContain('data-slot="inbox"')
    expect(markup).not.toContain('aria-label="Benachrichtigungen"')
  })

  it("marks the current destination and localizes every link", () => {
    const markup = render(<LightAppShell>inhalt</LightAppShell>)

    expect(markup).toMatch(/aria-current="page"[^>]*href="\/de\/dashboard"/)
    expect(markup).not.toContain('href="/dashboard"')
  })
})
