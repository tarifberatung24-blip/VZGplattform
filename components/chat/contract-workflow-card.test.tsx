import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({
  sync: vi.fn(),
  prepare: vi.fn(),
  updateRecipient: vi.fn(),
}))

vi.mock("@/lib/horizon/kuendigung/actions", () => ({
  syncChatContractFields: mocks.sync,
  prepareChatKuendigung: mocks.prepare,
  updateChatKuendigungRecipient: mocks.updateRecipient,
}))

import { LanguageProvider } from "@/lib/i18n/language-context"
import { getDictionary } from "@/lib/i18n/dictionaries"
import { emailConnectionCopy } from "@/lib/horizon/email/connect-copy"
import { ContractWorkflowCard, KuendigungResultCard } from "./contract-workflow-card"

const bg = getDictionary("bg")
const de = getDictionary("de")

const fields = {
  provider: "Stadtwerke GmbH",
  contractNumber: "V-1",
  customerName: "Ana Petrova",
  startDate: "2024-01-01",
  endDate: "2026-12-31",
  noticePeriod: "3 Monate",
  cancellationDeadline: "2026-11-30",
}

const kuendigung = {
  status: "ready" as const,
  caseId: "case-1",
  draftId: "draft-1",
  subject: "Kündigung V-1",
  letter: "Sehr geehrte Damen und Herren,\n\nhiermit kündige ich den Vertrag.",
  recipient: "service@stadtwerke.de",
  timingKind: "documented" as const,
  timingDate: "2026-12-31",
  requiresUserVerification: false,
}

describe("ContractWorkflowCard", () => {
  it("renders editable contract fields and the save button", () => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLocale="bg">
        <ContractWorkflowCard
          documentId="doc-1"
          filename="vertrag.pdf"
          fields={fields}
          holderName="Ana Petrova"
          holderDiffers={false}
          acknowledged={false}
          onAcknowledge={() => undefined}
          getCaseId={() => "case-1"}
          gmailConnected={false}
          connectHref="/api/integrations/google/connect?returnTo=%2Fbg%2Fdashboard"
        />
      </LanguageProvider>,
    )
    expect(html).toContain(bg.chat.contractFlow.editTitle)
    expect(html).toContain(bg.chat.contractFlow.save)
    expect(html).toMatch(/<input[^>]*value="Stadtwerke GmbH"/)
    expect(html).toMatch(/<input[^>]*value="V-1"/)
    expect(html).toMatch(/<input[^>]*value="Ana Petrova"/)
    expect(html).toContain("2026-11-30")
  })
})

describe("KuendigungResultCard", () => {
  it("shows the German letter and the Gmail connect pill when not connected", () => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLocale="bg">
        <KuendigungResultCard
          result={kuendigung}
          gmailConnected={false}
          connectHref="/api/integrations/google/connect?returnTo=%2Fbg%2Fdashboard%3Fcase%3Dcase-1"
        />
      </LanguageProvider>,
    )
    expect(html).toContain("hiermit kündige ich den Vertrag.")
    expect(html).toContain(bg.chat.contractFlow.copy)
    expect(html).toContain(bg.chat.contractFlow.downloadPdf)
    expect(html).toContain(emailConnectionCopy.bg.connect)
    expect(html).toContain("/api/integrations/google/connect?returnTo=%2Fbg%2Fdashboard%3Fcase%3Dcase-1")
    expect(html).not.toContain(bg.chat.contractFlow.sendGmail)
    expect(html).not.toContain('name="sendConfirmed"')
  })

  it("shows the recipient and send button when connected, but no send form before explicit confirmation", () => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLocale="de">
        <KuendigungResultCard
          result={kuendigung}
          gmailConnected
          connectHref="/api/integrations/google/connect?returnTo=%2Fde%2Fdashboard"
        />
      </LanguageProvider>,
    )
    expect(html).toContain(de.chat.contractFlow.sendGmail)
    expect(html).toContain(de.chat.contractFlow.recipientLabel)
    expect(html).toMatch(/<input[^>]*type="email"[^>]*value="service@stadtwerke\.de"/)
    expect(html).toContain(de.chat.contractFlow.notSentNote)
    // The existing SendPanel (with its confirm checkboxes) only appears after the explicit prepare click.
    expect(html).not.toContain('name="sendConfirmed"')
    expect(html).not.toContain('name="recipientConfirmed"')
  })
})
