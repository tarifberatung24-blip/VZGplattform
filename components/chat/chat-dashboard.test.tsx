import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import { ChatDashboard, type ChatDashboardProps } from "./chat-dashboard"
import { LanguageProvider } from "@/lib/i18n/language-context"
import { getDictionary } from "@/lib/i18n/dictionaries"
import { firstTaskUiCopy } from "@/lib/onboarding/first-task"
import { emailConnectionCopy } from "@/lib/horizon/email/connect-copy"

const de = getDictionary("de")
const bg = getDictionary("bg")

vi.mock("next/navigation", () => ({
  usePathname: () => "/de/dashboard",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}))

const connection = {
  connected: false,
  email: null as string | null,
  available: true,
  reconnectRequired: false,
  unavailableReason: null as "oauth_not_configured" | "connection_lookup_failed" | null,
}

const base: ChatDashboardProps = { firstName: "Ana", recentCases: [], recentLetters: [] }

const render = (props: Partial<ChatDashboardProps> = {}, locale: "de" | "bg" = "de") =>
  renderToStaticMarkup(
    <LanguageProvider initialLocale={locale}>
      <ChatDashboard {...base} {...props} />
    </LanguageProvider>,
  )

describe("ChatDashboard", () => {
  it("is one chat: a labelled message box, camera and file buttons, and a send button", () => {
    const html = render()
    expect(html).toContain(`aria-label="${de.chat.inputLabel}"`)
    expect(html).toContain(de.chat.camera)
    expect(html).toContain(de.chat.attach)
    expect(html).toContain(`aria-label="${de.chat.send}"`)
    expect(html).toContain('role="log"')
    expect(html).toContain(`${de.dashboard.greeting}, Ana`)
  })

  it("starts directly with the first onboarding task and its needed data", () => {
    const html = render({ startServiceId: "contracts" })
    expect(html).toContain(firstTaskUiCopy.de.taskEyebrow)
    expect(html).toContain("Fotografiere oder lade den Vertrag hoch.")
    expect(html).toContain("Vertragsnummer")
    expect(html).toContain(firstTaskUiCopy.de.camera)
    expect(html).toContain(firstTaskUiCopy.de.upload)
  })

  it("shows the email generator with recipient pills and a description field", () => {
    const html = render({ startServiceId: "email-generator" }, "bg")
    for (const recipient of ["Finanzamt", "Jobcenter", "Familienkasse", "Health Insurance", "Other"]) {
      expect(html).toContain(recipient)
    }
    expect(html).toContain("<textarea")
    expect(html).toContain(bg.chat.emailGenerator.descriptionPlaceholder)
    expect(html).toContain(bg.chat.emailGenerator.generate)
  })

  it("shows the Gmail connect control in the email task and returns to the chat", () => {
    const html = render({ startServiceId: "email", emailConnection: connection }, "bg")
    expect(html).toContain(emailConnectionCopy.bg.connect)
    expect(html).toContain("/api/integrations/google/connect?returnTo=%2Fbg%2Fdashboard%3Fstart%3Demail")
  })

  it("shows the connected Gmail address and the disconnect control", () => {
    const html = render(
      { startServiceId: "email", emailConnection: { ...connection, connected: true, email: "ana@gmail.com" } },
      "bg",
    )
    expect(html).toContain("ana@gmail.com")
    expect(html).toContain(bg.chat.emailConnect.disconnect)
  })

  it("shows the existing reconnect and not-configured copy", () => {
    const reconnect = render(
      { startServiceId: "email", emailConnection: { ...connection, reconnectRequired: true } },
      "de",
    )
    expect(reconnect).toContain(emailConnectionCopy.de.reconnectRequired)
    expect(reconnect).toContain(emailConnectionCopy.de.reconnect)
    const notConfigured = render(
      {
        startServiceId: "email",
        emailConnection: { ...connection, available: false, unavailableReason: "oauth_not_configured" },
      },
      "de",
    )
    expect(notConfigured).toContain(emailConnectionCopy.de.notConfiguredNotice)
    expect(notConfigured).not.toContain("/api/integrations/google/connect")
  })

  it("shows the callback success card with the connected address", () => {
    const html = render(
      {
        emailConnection: { ...connection, connected: true, email: "ana@gmail.com" },
        emailCallback: { status: "google_connected" },
      },
      "bg",
    )
    expect(html).toContain(bg.chat.emailConnect.connectedTitle)
    expect(html).toContain("ana@gmail.com")
    expect(html).toContain(bg.chat.emailConnect.successNote)
  })

  it("shows the callback error card with a retry link", () => {
    const html = render({ emailConnection: connection, emailCallback: { error: "access_denied" } }, "de")
    expect(html).toContain(de.chat.emailConnect.errorTitle)
    expect(html).toContain(emailConnectionCopy.de.authorizationDeclined)
    expect(html).toContain(de.chat.emailConnect.retry)
    expect(html).toContain("/api/integrations/google/connect?returnTo=%2Fde%2Fdashboard")
  })

  it("shows the stored conversation of an opened case, answer included", () => {
    const html = render({
      initialCase: { id: "c1", title: "Jobcenter" },
      initialItems: [
        { id: "msg-1", kind: "user", text: "Was bedeutet das Schreiben?" },
        { id: "answer-2", kind: "assistant", text: "Es ist eine Einladung." },
        { id: "run-r1", kind: "run", runId: "r1", caseId: "c1", status: "failed", busy: false },
      ],
    })
    expect(html).toContain("Was bedeutet das Schreiben?")
    expect(html).toContain("Es ist eine Einladung.")
    expect(html).toContain(de.chat.run.failedHint)
    // A conversation is already there, so the starting points are gone.
    expect(html).not.toContain(de.chat.chips.deadline)
  })

  it("offers three starting points in an empty conversation", () => {
    const html = render()
    expect(html).toContain(de.chat.chips.letter)
    expect(html).toContain(de.chat.chips.deadline)
    expect(html).toContain(de.chat.chips.contract)
  })

  it("has no stat tiles, next-step card or action grid any more", () => {
    const html = render({ recentCases: [{ id: "c1", title: "Fall" }] })
    expect(html).not.toContain(de.dashboard.stats.monthlyCosts)
    expect(html).not.toContain(de.dashboard.nextAction.eyebrow)
    expect(html).not.toContain(de.dashboard.actions.newCase)
  })

  it("keeps cases, letters, the overview and Mehr one tap away", () => {
    const html = render({
      recentCases: [{ id: "c1", title: "Kündigung Strom" }],
      recentLetters: [{ id: "d1", original_filename: "brief.pdf" }],
    })
    expect(html).toContain("Kündigung Strom")
    expect(html).toContain("/de/dashboard?case=c1")
    expect(html).toContain("brief.pdf")
    expect(html).toContain("view=brief&amp;doc=d1")
    expect(html).toContain("view=overview")
    expect(html).toContain("view=mehr")
  })

  it("shows the case a user continues, linked to its guide", () => {
    const html = render({ initialCase: { id: "c9", title: "Steuer 2024" } })
    expect(html).toContain("Steuer 2024")
    expect(html).toContain("/de/guide/c9")
  })

  it("speaks Bulgarian on the Bulgarian page, with no German interface words", () => {
    const html = render({ recentLetters: [{ id: "d1", original_filename: "brief.pdf" }] }, "bg")
    expect(html).toContain(bg.chat.camera)
    expect(html).toContain(bg.chat.placeholder)
    expect(html).not.toContain(de.chat.camera)
    expect(html).not.toContain(de.chat.send)
  })

  it("opens the file pickers from real buttons with a name, not from a label over a hidden input", () => {
    const html = render()
    for (const name of [de.chat.camera, de.chat.attach, de.chat.chips.letter]) {
      expect(html).toMatch(new RegExp(`<button[^>]*type="button"[^>]*aria-label="${name}"`))
    }
    // The hidden inputs are out of the tab order and out of the accessibility tree.
    expect(html).toMatch(/<input[^>]*type="file"[^>]*tabindex="-1"[^>]*aria-hidden="true"/)
    expect(html).not.toMatch(/<label[^>]*>[^]*?type="file"/)
  })

  it("shows the explained letter in full: legal basis with its book, options, steps and the German draft with a copy button", () => {
    const html = render({
      initialItems: [
        {
          id: "letter-1",
          kind: "letter",
          filename: "jobcenter.pdf",
          documentId: "d1",
          phase: "ready",
          failure: null,
          uploadCode: null,
          result: {
            kind: "letter_explanation",
            version: 1,
            locale: "de",
            provider: "test",
            explanation: {
              senderType: "jobcenter", senderName: "Jobcenter", subject: "Mitwirkung", meaning: "Unterlagen fehlen.", deadline: null,
              deadlineEvidence: "", urgency: "medium", consequences: "", legalBasis: "§ 60 SGB I, § 66 SGB I",
              options: ["Unterlagen senden", "Frist verlängern lassen"], nextSteps: ["Lohnabrechnungen suchen", "Per Post senden"],
              replyDraftDe: "Sehr geehrte Damen und Herren,\n\nanbei die Unterlagen.", confidence: 0.9,
            },
          },
        },
      ],
    })
    expect(html).toContain("§ 60 SGB I, § 66 SGB I")
    expect(html).toContain("Frist verlängern lassen")
    expect(html).toContain("Per Post senden")
    expect(html).toContain("anbei die Unterlagen.")
    expect(html).toContain(de.letterExplainer.reply.copy)
  })

  it("does not announce a claim result when there is no claim", () => {
    expect(render()).not.toContain("verbunden")
  })
})
