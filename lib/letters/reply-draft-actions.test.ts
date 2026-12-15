import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

const state = vi.hoisted(() => ({
  signedIn: true,
  userId: "user-1",
  household: "household-1",
  documentFound: true,
  stored: {
    kind: "letter_explanation",
    version: 1,
    locale: "bg",
    provider: "test",
    explanation: {
      senderType: "jobcenter",
      senderName: "Jobcenter Saarlouis",
      subject: "Mitwirkung",
      meaning: "Искат документи.",
      deadline: "2026-12-20",
      deadlineEvidence: "",
      urgency: "medium",
      consequences: "",
      legalBasis: "",
      options: [],
      nextSteps: ["Изпратете документите"],
      replyDraftDe: "Sehr geehrte Damen und Herren,\n\nanbei die Unterlagen.",
      confidence: 0.9,
    },
  } as unknown,
  linkedCase: null as { id: string } | null,
  drafts: [] as Array<Record<string, unknown>>,
  approvals: new Set<string>(),
}))

const repository = vi.hoisted(() => ({
  getMine: vi.fn(),
  findCaseByFact: vi.fn(),
  createCase: vi.fn(),
  addFacts: vi.fn(),
  listDrafts: vi.fn(),
  saveDraft: vi.fn(),
  getApprovalState: vi.fn(),
  getMissingInformation: vi.fn(),
  recordApproval: vi.fn(),
}))

vi.mock("@/lib/horizon/case", () => ({
  createCaseEngine: async () => ({
    userId: state.signedIn ? state.userId : null,
    repository: state.signedIn ? repository : null,
    configured: true,
  }),
}))

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.signedIn ? { id: state.userId } : null } }) },
    from: () => {
      const filters: Record<string, unknown> = {}
      const chain: Record<string, unknown> = {}
      Object.assign(chain, {
        select: () => chain,
        eq: (column: string, value: unknown) => {
          filters[column] = value
          return chain
        },
        maybeSingle: async () => ({
          data: state.documentFound && filters.id === DOC_ID && filters.household_id === state.household ? { id: DOC_ID } : null,
          error: null,
        }),
      })
      return chain
    },
  }),
}))

vi.mock("@/lib/supabase/household", () => ({ ensureHousehold: async () => state.household }))
vi.mock("@/lib/letters/stored", () => ({
  CASE_LETTER_FACT_KEY: "letter_document_id",
  loadStoredLetterExplanation: async () => ({ data: state.stored, error: false }),
}))

import { prepareLetterReplyDraft } from "./reply-draft-actions"
import { planSend } from "@/lib/horizon/send/send-plan"

const DOC_ID = "d0000000-0000-4000-8000-0000000000d1"
const CASE_ID = "c0000000-0000-4000-8000-0000000000c1"

beforeEach(() => {
  state.signedIn = true
  state.userId = "user-1"
  state.household = "household-1"
  state.documentFound = true
  state.linkedCase = null
  state.drafts = []
  state.approvals = new Set()
  for (const fn of Object.values(repository)) fn.mockReset()
  repository.getMine.mockResolvedValue({ data: { id: CASE_ID }, error: null })
  repository.findCaseByFact.mockResolvedValue({ data: null, error: null })
  repository.createCase.mockResolvedValue({ data: { id: CASE_ID }, error: null })
  repository.addFacts.mockResolvedValue({ data: [], error: null })
  repository.listDrafts.mockImplementation(async () => ({ data: state.drafts, error: null }))
  repository.saveDraft.mockImplementation(async (caseId: string, input: Record<string, unknown>) => {
    const draft = {
      id: `draft-${state.drafts.length + 1}`,
      caseId,
      version: state.drafts.length + 1,
      ...input,
      recipient: input.recipient ?? null,
      contentHash: `hash-${input.recipient ?? ""}-${state.drafts.length + 1}`,
      reviewStatus: "pending",
      createdAt: "2026-12-15T00:00:00Z",
    }
    state.drafts.unshift(draft)
    return { data: draft, error: null }
  })
  repository.getApprovalState.mockImplementation(async (draftId: string) => ({ data: { approved: state.approvals.has(draftId) }, error: null }))
  repository.getMissingInformation.mockResolvedValue({ data: { missingFactKeys: [], unconfirmedCriticalFactKeys: [], complete: true }, error: null })
  repository.recordApproval.mockImplementation(async (draftId: string) => {
    state.approvals.add(draftId)
    return { data: { id: "a1", draftId }, error: null }
  })
})

describe("prepareLetterReplyDraft", () => {
  it("hands the stored reply draft to the existing send flow with the editable recipient", async () => {
    const result = await prepareLetterReplyDraft({ documentId: DOC_ID, recipient: "leistungen@jobcenter.de", locale: "bg" })
    expect(result).toEqual({ status: "ready", caseId: CASE_ID, draftId: "draft-1", recipient: "leistungen@jobcenter.de" })
    expect(repository.saveDraft).toHaveBeenCalledWith(CASE_ID, expect.objectContaining({
      subject: "Mitwirkung",
      body: "Sehr geehrte Damen und Herren,\n\nanbei die Unterlagen.",
      recipient: "leistungen@jobcenter.de",
    }))
    expect(repository.recordApproval).toHaveBeenCalledWith("draft-1")
  })

  it("reuses the same approved draft when prepared again with the same recipient", async () => {
    await prepareLetterReplyDraft({ documentId: DOC_ID, recipient: "leistungen@jobcenter.de", locale: "bg" })
    const again = await prepareLetterReplyDraft({ documentId: DOC_ID, recipient: "leistungen@jobcenter.de", locale: "bg" })
    expect(again).toEqual({ status: "ready", caseId: CASE_ID, draftId: "draft-1", recipient: "leistungen@jobcenter.de" })
    expect(repository.saveDraft).toHaveBeenCalledTimes(1)
  })

  it("does not trust a malformed recipient and does not send anything", async () => {
    expect(await prepareLetterReplyDraft({ documentId: DOC_ID, recipient: "not-an-email", locale: "bg" }))
      .toEqual({ status: "invalid_recipient" })
    expect(repository.saveDraft).not.toHaveBeenCalled()
  })

  it("reports a foreign document or missing session without touching the case", async () => {
    state.documentFound = false
    expect(await prepareLetterReplyDraft({ documentId: DOC_ID, recipient: "a@b.de", locale: "bg" }))
      .toEqual({ status: "not_found" })
    state.documentFound = true
    state.signedIn = false
    expect(await prepareLetterReplyDraft({ documentId: DOC_ID, recipient: "a@b.de", locale: "bg" }))
      .toEqual({ status: "unauthorized" })
    expect(repository.saveDraft).not.toHaveBeenCalled()
  })

  it("keeps the send pipeline's recipient and explicit send confirmations required", () => {
    const draft = {
      id: "draft-1",
      contentHash: "hash-1",
      reviewStatus: "pending",
      recipient: "leistungen@jobcenter.de",
      model: "horizon-letter-reply",
    }
    const base = {
      draft,
      approved: true,
      approvalInvalidated: false,
      missingComplete: true,
      unconfirmedCriticalFactKeys: [],
      expectedAttachments: [],
      selectedAttachmentPaths: [],
      actualAttachments: [],
      alreadySent: false,
      resendConfirmed: false,
      providerAvailable: true,
    }
    const unconfirmed = planSend({ ...base, recipientConfirmed: false, sendConfirmed: false })
    expect(unconfirmed.ok).toBe(false)
    if (unconfirmed.ok) throw new Error("expected refusal")
    expect(unconfirmed.blockers).toContain("RECIPIENT_NOT_CONFIRMED")
    expect(unconfirmed.blockers).toContain("SEND_NOT_CONFIRMED")
    expect(planSend({ ...base, recipientConfirmed: true, sendConfirmed: true }).ok).toBe(true)
  })
})
