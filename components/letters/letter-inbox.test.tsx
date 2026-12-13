import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import { LetterInbox, type InboxLetter } from "./letter-inbox"
import { LanguageProvider } from "@/lib/i18n/language-context"

vi.mock("next/navigation", () => ({
  usePathname: () => "/bg/documents",
  useRouter: () => ({ push: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}))

const letter = (id: string, explained: boolean): InboxLetter => ({ id, original_filename: `pismo-${id}.jpg`, created_at: "2026-12-12T10:00:00Z", explained })

const render = (letters: InboxLetter[], locale: "bg" | "de" = "bg") =>
  renderToStaticMarkup(
    <LanguageProvider initialLocale={locale}>
      <LetterInbox initialLetters={letters} />
    </LanguageProvider>,
  )

describe("LetterInbox", () => {
  it("offers the camera and a file picker for photos and PDFs", () => {
    const markup = render([])
    expect(markup).toContain("Снимай писмо")
    expect(markup).toContain("Качи файл")
    expect(markup).toContain('capture="environment"')
    expect(markup).toMatch(/accept="image\/jpeg,image\/png" capture="environment"/)
    expect(markup.match(/accept="application\/pdf,image\/jpeg,image\/png"/g)).toHaveLength(1)
    expect(markup).toContain("Още нямаш писма.")
  })

  it("links every letter to its explanation and marks the explained ones", () => {
    const markup = render([letter("a", true), letter("b", false)])
    expect(markup).toContain('href="/bg/dashboard?view=brief&amp;doc=a"')
    expect(markup).toContain('href="/bg/dashboard?view=brief&amp;doc=b"')
    expect(markup).toContain("Обяснено")
    expect(markup).toContain("Ново")
  })

  it("has no German on the Bulgarian page", () => {
    const markup = render([])
    for (const word of ["Brief", "hochladen", "Datei", "fotografieren"]) expect(markup).not.toContain(word)
    expect(render([], "de")).toContain("Brief fotografieren")
  })
})
