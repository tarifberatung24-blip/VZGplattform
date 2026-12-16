import type { ContractExtractedData } from "@/lib/onboarding/contract-extraction"
import {
  prepareChatKuendigung,
  syncChatContractFields,
  updateChatKuendigungRecipient,
  type ChatKuendigungResult,
  type ChatKuendigungSendPreparation,
} from "@/lib/horizon/kuendigung/actions"

type Json = Record<string, unknown>
const asJson = (value: unknown): Json => (value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {})

export type EditableContractFields = {
  provider: string
  contractNumber: string
  customerName: string
  startDate: string
  endDate: string
  noticePeriod: string
  cancellationDeadline: string
}

export type ChatKuendigungReady = Extract<ChatKuendigungResult, { status: "ready" }>

export type SavedChatContract = {
  id: string
  title?: string | null
  provider?: string | null
  contract_number?: string | null
  start_date?: string | null
  end_date?: string | null
  cancellation_deadline?: string | null
  review_status?: string | null
}

export type SaveChatContractOutcome =
  | {
      ok: true
      contract: SavedChatContract
      kuendigungTermin: string | null
      reminderDueAt: string | null
      caseSynced: boolean
    }
  | { ok: false; code: string }

export function toEditableContractFields(
  fields: ContractExtractedData | null | undefined,
  holderName?: string | null,
): EditableContractFields {
  return {
    provider: fields?.provider ?? "",
    contractNumber: fields?.contractNumber ?? "",
    customerName: fields?.customerName ?? holderName ?? "",
    startDate: fields?.startDate ?? "",
    endDate: fields?.endDate ?? "",
    noticePeriod: fields?.noticePeriod ?? "",
    cancellationDeadline: fields?.cancellationDeadline ?? "",
  }
}

/**
 * The same review payload shape `contracts-workspace` sends to
 * `/api/documents/review` on confirm: only fields the existing route accepts.
 */
export function contractReviewFacts(
  fields: EditableContractFields,
  input: { title?: string | null; filename?: string | null } = {},
) {
  const provider = fields.provider.trim()
  const title = input.title?.trim() || provider || input.filename?.trim() || "Vertrag"
  return {
    title: title.slice(0, 180),
    category: "other" as const,
    provider: provider.slice(0, 180),
    contractNumber: fields.contractNumber.trim().slice(0, 180),
    monthlyAmount: null,
    startDate: fields.startDate.trim().slice(0, 40),
    endDate: fields.endDate.trim().slice(0, 40),
    cancellationDeadline: fields.cancellationDeadline.trim().slice(0, 40),
    confidence: null,
    evidence: [] as string[],
  }
}

export function kuendigungTerminFor(contract: SavedChatContract): string | null {
  const cancellation = typeof contract.cancellation_deadline === "string" ? contract.cancellation_deadline.trim() : ""
  if (cancellation) return cancellation
  const end = typeof contract.end_date === "string" ? contract.end_date.trim() : ""
  return end || null
}

export async function saveContractInChat(input: {
  documentId: string
  filename?: string | null
  fields: EditableContractFields
  caseId?: string | null
  locale: "bg" | "de"
  title?: string | null
}): Promise<SaveChatContractOutcome> {
  let response: Response
  try {
    response = await fetch("/api/documents/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        documentId: input.documentId,
        facts: contractReviewFacts(input.fields, { title: input.title, filename: input.filename }),
        confirm: true,
      }),
    })
  } catch {
    return { ok: false, code: "REVIEW_FAILED" }
  }
  const payload = asJson(await response.json().catch(() => null))
  const contract = asJson(payload.contract) as unknown as SavedChatContract
  if (!response.ok || typeof contract.id !== "string") {
    return { ok: false, code: typeof payload.code === "string" ? payload.code : "REVIEW_FAILED" }
  }

  const kuendigungTermin = kuendigungTerminFor(contract)
  let reminderDueAt: string | null = null
  if (kuendigungTermin) {
    try {
      const reminder = await fetch(`/api/contracts/${contract.id}/reminder`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dueAt: kuendigungTermin }),
      })
      const reminderPayload = asJson(await reminder.json().catch(() => null))
      const deadline = asJson(reminderPayload.reminder)
      if (reminder.ok && typeof deadline.due_at === "string") reminderDueAt = deadline.due_at.slice(0, 10)
    } catch {
      // The reminder route is best-effort; the saved contract remains valid.
    }
  }

  let caseSynced = false
  if (input.caseId) {
    try {
      const synced = await syncChatContractFields({
        caseId: input.caseId,
        locale: input.locale,
        title: typeof contract.title === "string" ? contract.title : undefined,
        contractId: contract.id,
        fields: input.fields,
        addMessage: true,
      })
      caseSynced = synced.ok
    } catch {
      caseSynced = false
    }
  }

  return { ok: true, contract, kuendigungTermin, reminderDueAt, caseSynced }
}

export async function createKuendigungInChat(input: {
  caseId: string
  locale: "bg" | "de"
  contractId?: string | null
  fields: EditableContractFields
}): Promise<ChatKuendigungResult> {
  return prepareChatKuendigung({
    caseId: input.caseId,
    locale: input.locale,
    fields: input.fields,
    contractId: input.contractId ?? undefined,
  })
}

export async function prepareKuendigungSend(input: {
  caseId: string
  draftId: string
  recipient: string
}): Promise<ChatKuendigungSendPreparation> {
  return updateChatKuendigungRecipient(input)
}
