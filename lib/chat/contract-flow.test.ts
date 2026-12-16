import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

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

import {
  contractReviewFacts,
  createKuendigungInChat,
  prepareKuendigungSend,
  saveContractInChat,
  type EditableContractFields,
} from "./contract-flow"

const fields: EditableContractFields = {
  provider: "Stadtwerke Neu GmbH",
  contractNumber: "V-2026-9",
  customerName: "Ana Petrova",
  startDate: "2024-01-01",
  endDate: "2026-12-31",
  noticePeriod: "3 Monate",
  cancellationDeadline: "2026-11-30",
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })
}

beforeEach(() => {
  mocks.sync.mockReset().mockResolvedValue({ ok: true, caseId: "case-1" })
  mocks.prepare.mockReset().mockResolvedValue({
    status: "ready",
    caseId: "case-1",
    draftId: "draft-1",
    subject: "Kündigung V-2026-9",
    letter: "Sehr geehrte Damen und Herren, ...",
    recipient: null,
    timingKind: "documented",
    timingDate: "2026-12-31",
    requiresUserVerification: false,
  })
  mocks.updateRecipient.mockReset().mockResolvedValue({
    status: "ready",
    caseId: "case-1",
    draftId: "draft-2",
    recipient: "service@stadtwerke.de",
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("contract chat flow", () => {
  it("builds the same strict review facts payload from the edited fields", () => {
    expect(contractReviewFacts(fields, { filename: "vertrag.pdf" })).toEqual({
      title: "Stadtwerke Neu GmbH",
      category: "other",
      provider: "Stadtwerke Neu GmbH",
      contractNumber: "V-2026-9",
      monthlyAmount: null,
      startDate: "2024-01-01",
      endDate: "2026-12-31",
      cancellationDeadline: "2026-11-30",
      confidence: null,
      evidence: [],
    })
  })

  it("saves the edited contract with confirm:true, creates the reminder and syncs the case", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      void init
      const url = String(input)
      if (url === "/api/documents/review") {
        return json({
          contract: {
            id: "contract-1",
            title: "Stadtwerke Neu GmbH",
            provider: "Stadtwerke Neu GmbH",
            contract_number: "V-2026-9",
            end_date: "2026-12-31",
            cancellation_deadline: "2026-11-30",
          },
        })
      }
      if (url === "/api/contracts/contract-1/reminder") {
        return json({ reminder: { id: "rem-1", due_at: "2026-11-30T00:00:00.000Z" } }, 201)
      }
      throw new Error(`unexpected ${url}`)
    })
    vi.stubGlobal("fetch", fetchMock)

    const result = await saveContractInChat({
      documentId: "doc-1",
      filename: "vertrag.pdf",
      fields,
      caseId: "case-1",
      locale: "bg",
    })

    expect(result).toMatchObject({
      ok: true,
      contract: { id: "contract-1" },
      kuendigungTermin: "2026-11-30",
      reminderDueAt: "2026-11-30",
      caseSynced: true,
    })
    const reviewCall = fetchMock.mock.calls.find(([url]) => String(url) === "/api/documents/review")
    expect(reviewCall).toBeTruthy()
    const reviewBody = JSON.parse(String(reviewCall?.[1]?.body))
    expect(reviewBody).toMatchObject({
      documentId: "doc-1",
      confirm: true,
      facts: {
        title: "Stadtwerke Neu GmbH",
        category: "other",
        provider: "Stadtwerke Neu GmbH",
        contractNumber: "V-2026-9",
        cancellationDeadline: "2026-11-30",
        monthlyAmount: null,
        confidence: null,
        evidence: [],
      },
    })
    expect(reviewBody.facts).not.toHaveProperty("customerName")
    expect(reviewBody.facts).not.toHaveProperty("noticePeriod")
    const reminderCall = fetchMock.mock.calls.find(([url]) => String(url) === "/api/contracts/contract-1/reminder")
    expect(JSON.parse(String(reminderCall?.[1]?.body))).toEqual({ dueAt: "2026-11-30" })
    expect(mocks.sync).toHaveBeenCalledWith(expect.objectContaining({
      caseId: "case-1",
      locale: "bg",
      contractId: "contract-1",
      fields,
      addMessage: true,
    }))
  })

  it("calls the existing Kündigung action with the saved contract fields", async () => {
    const result = await createKuendigungInChat({
      caseId: "case-1",
      locale: "bg",
      contractId: "contract-1",
      fields,
    })
    expect(mocks.prepare).toHaveBeenCalledWith({
      caseId: "case-1",
      locale: "bg",
      contractId: "contract-1",
      fields,
    })
    expect(result).toMatchObject({ status: "ready", draftId: "draft-1", subject: "Kündigung V-2026-9" })
  })

  it("prepares the recipient for the existing send panel without sending", async () => {
    const result = await prepareKuendigungSend({
      caseId: "case-1",
      draftId: "draft-1",
      recipient: "service@stadtwerke.de",
    })
    expect(mocks.updateRecipient).toHaveBeenCalledWith({
      caseId: "case-1",
      draftId: "draft-1",
      recipient: "service@stadtwerke.de",
    })
    expect(result).toMatchObject({ status: "ready", draftId: "draft-2", recipient: "service@stadtwerke.de" })
  })
})
