import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

vi.mock("next/navigation", () => ({
  usePathname: () => "/bg/dashboard",
  useSearchParams: () => new URLSearchParams(),
}))

import { LanguageProvider } from "@/lib/i18n/language-context"
import { getDictionary } from "@/lib/i18n/dictionaries"
import { ReplyDraftSend } from "./reply-draft-send"

const bg = getDictionary("bg")
const de = getDictionary("de")

const explanation = {
  senderType: "jobcenter" as const,
  senderName: "Jobcenter Saarlouis",
  subject: "Mitwirkung",
  meaning: "Искат документи.",
  deadline: null,
  deadlineEvidence: "",
  urgency: "medium" as const,
  consequences: "",
  legalBasis: "",
  options: [],
  nextSteps: ["Изпратете документите"],
  replyDraftDe: "Sehr geehrte Damen und Herren,\n\nanbei die Unterlagen.",
  confidence: 0.9,
}

const render = (props: Partial<React.ComponentProps<typeof ReplyDraftSend>> = {}, locale: "bg" | "de" = "bg") =>
  renderToStaticMarkup(
    <LanguageProvider initialLocale={locale}>
      <ReplyDraftSend documentId="doc-1" explanation={explanation} {...props} />
    </LanguageProvider>,
  )

describe("ReplyDraftSend", () => {
  it("prefills the suggested recipient in an editable input", () => {
    const html = render({ suggestedRecipient: "leistungen@jobcenter.de" })
    expect(html).toContain(bg.letterExplainer.reply.recipientLabel)
    expect(html).toMatch(/<input[^>]*type="email"[^>]*value="leistungen@jobcenter\.de"/)
    expect(html).toContain(bg.letterExplainer.reply.prepare)
  })

  it("shows the existing Gmail connect flow and a prefilled mailto fallback when Gmail is not connected", () => {
    const html = render({ suggestedRecipient: "leistungen@jobcenter.de", gmailConnected: false })
    expect(html).toContain(bg.letterExplainer.reply.connectGmail)
    expect(html).toContain('href="/bg/konto/integrationen/email"')
    expect(html).toContain(bg.letterExplainer.reply.mailto)
    expect(html).toMatch(/mailto:leistungen@jobcenter\.de\?subject=Mitwirkung&amp;body=Sehr%20geehrte/)
    expect(html).toContain(bg.letterExplainer.reply.noGmail)
  })

  it("hides the connect and mailto fallback when Gmail is connected", () => {
    const html = render({ suggestedRecipient: "leistungen@jobcenter.de", gmailConnected: true })
    expect(html).not.toContain(bg.letterExplainer.reply.connectGmail)
    expect(html).not.toContain(bg.letterExplainer.reply.mailto)
    expect(html).not.toContain("mailto:")
  })

  it("speaks German on the German page", () => {
    const html = render({ suggestedRecipient: "leistungen@jobcenter.de" }, "de")
    expect(html).toContain(de.letterExplainer.reply.connectGmail)
    expect(html).toContain(de.letterExplainer.reply.prepare)
    expect(html).not.toContain(bg.letterExplainer.reply.connectGmail)
  })
})
