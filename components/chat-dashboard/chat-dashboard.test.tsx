import { readFileSync } from "node:fs"
import path from "node:path"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { ChatDashboard } from "./chat-dashboard"
import { trackMounted } from "./track-mounted"
import { LanguageProvider } from "@/lib/i18n/language-context"

const css = readFileSync(path.join(process.cwd(), "components/chat-dashboard/chat-dashboard.module.css"), "utf8")

function render(locale: "bg" | "de") {
  return renderToStaticMarkup(
    <LanguageProvider initialLocale={locale}>
      <ChatDashboard firstName="Demo" />
    </LanguageProvider>,
  )
}

describe("trackMounted — chat polling under React strict mode", () => {
  it("is mounted again after strict mode's simulated mount → cleanup → mount", () => {
    const ref = { current: false }
    const cleanup = trackMounted(ref)
    expect(ref.current).toBe(true)
    cleanup()
    expect(ref.current).toBe(false)
    trackMounted(ref)
    expect(ref.current).toBe(true)
  })
})

describe("ChatDashboard — theme and glass", () => {
  it("offers the shared HORIZON theme toggle in the chat header", () => {
    expect(render("bg")).toMatch(/aria-label="(Тъмна тема|Светла тема)"/)
    expect(render("de")).toMatch(/aria-label="(Dunkles Design|Helles Design)"/)
  })

  it("shows the Control Tower's Berlin day and night photos behind the chat", () => {
    const markup = render("bg")
    expect(markup).toContain("berlin-night.webp")
    expect(markup).toContain("berlin-day.webp")
  })

  it("follows the next-themes class on <html>: dark by default, light under html:not(.dark)", () => {
    expect(css).toMatch(/:global\(html:not\(\.dark\)\) \.stage \{[^}]*--chat-text: #0f172a/)
    expect(css).toMatch(/\.stage \{[^}]*--chat-text: #ffffff/)
    expect(css).toMatch(/:global\(html:not\(\.dark\)\) \.photoDay/)
  })

  it("declares the blur in the CSS module, where the build keeps it", () => {
    expect(css).toMatch(/\.panel \{[^}]*backdrop-filter: blur\(/)
    expect(css).toMatch(/-webkit-backdrop-filter/)
  })

  it("uses no red accent in the chat and neutralises the shell's maroon accent on this page", () => {
    const source = readFileSync(path.join(process.cwd(), "components/chat-dashboard/chat-dashboard.tsx"), "utf8")
    expect(source).not.toMatch(/var\(--accent/)
    expect(css).not.toMatch(/#6e2b2d|#5a2325|#e5a9a6/i)
    // Both theme overrides of the shell accent are neutral (white glass / slate), never maroon.
    expect(css).toMatch(/:global\(\.horizon-light\):has\(\.stage\) \{[^}]*--accent: rgba\(255, 255, 255/)
    expect(css).toMatch(/:global\(html:not\(\.dark\)\) :global\(\.horizon-light\):has\(\.stage\) \{[^}]*--accent: #0f172a/)
  })
})
