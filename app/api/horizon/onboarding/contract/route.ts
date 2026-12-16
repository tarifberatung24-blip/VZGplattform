import { NextResponse } from "next/server"
import { z } from "zod"
import { createCaseEngine } from "@/lib/horizon/case"
import { KUENDIGUNG_FACT_KEYS } from "@/lib/horizon/kuendigung/facts"
import { extractLetterText } from "@/lib/letters/letter-text"
import { repairLawBookNumerals } from "@/lib/letters/legal-basis"
import { extractContractData, hasContractData, type ContractExtractedData } from "@/lib/onboarding/contract-extraction"
import { holderDiffersFromProfile } from "@/lib/onboarding/first-task"
import { checkRateLimit } from "@/lib/rate-limit"
import { createClient } from "@/lib/supabase/server"
import { ensureHousehold } from "@/lib/supabase/household"

export const runtime = "nodejs"
export const maxDuration = 60

const requestSchema = z
  .object({
    documentId: z.string().trim().uuid(),
    caseId: z.string().trim().uuid().optional(),
    locale: z.enum(["bg", "de"]).optional(),
  })
  .strict()

const json = (body: Record<string, unknown>, status: number) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })

function factEntries(data: ContractExtractedData): Array<{ key: string; value: string; critical: boolean }> {
  const entries: Array<{ key: string; value: string | null; critical: boolean }> = [
    { key: KUENDIGUNG_FACT_KEYS.provider, value: data.provider, critical: true },
    { key: KUENDIGUNG_FACT_KEYS.reference, value: data.contractNumber, critical: true },
    { key: KUENDIGUNG_FACT_KEYS.customerName, value: data.customerName, critical: false },
    { key: KUENDIGUNG_FACT_KEYS.startDate, value: data.startDate, critical: false },
    { key: KUENDIGUNG_FACT_KEYS.documentedEndDate, value: data.endDate, critical: false },
    { key: KUENDIGUNG_FACT_KEYS.noticePeriod, value: data.noticePeriod, critical: false },
  ]
  return entries
    .filter((entry): entry is { key: string; value: string; critical: boolean } =>
      typeof entry.value === "string" && entry.value.trim().length > 0,
    )
    .map((entry) => ({ ...entry, value: entry.value.trim() }))
}

/**
 * Reads an uploaded contract for the onboarding first task, shows extracted data
 * and seeds the caller's Kündigung case facts. The contract holder is stored as
 * `contract_customer_name` automatically and compared with the profile name; a
 * mismatch is reported to the UI, never used to overwrite the profile.
 */
export async function POST(request: Request) {
  const engine = await createCaseEngine()
  if (!engine.userId || !engine.repository) return json({ code: "AUTHENTICATION_REQUIRED" }, 401)

  const rate = checkRateLimit(`onboarding-contract:user:${engine.userId}`, { limit: 10, windowMs: 10 * 60_000 })
  if (!rate.allowed) {
    return NextResponse.json(
      { code: "RATE_LIMITED", retryAfter: rate.retryAfter },
      { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": String(rate.retryAfter) } },
    )
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return json({ code: "INVALID_CONTRACT_REQUEST" }, 400)
  const { documentId } = parsed.data
  const locale = parsed.data.locale ?? "bg"

  let caseId: string
  if (parsed.data.caseId) {
    const owned = await engine.repository.getMine(parsed.data.caseId)
    if (owned.error || !owned.data) return json({ code: "CASE_NOT_FOUND" }, 404)
    caseId = owned.data.id
  } else {
    const created = await engine.repository.createCase({
      title: "Vertrag kündigen",
      module: "kuendigung",
      intent: "cancellation",
      uiLocale: locale,
      conversationLocale: locale,
    })
    if (created.error || !created.data) return json({ code: "CASE_UNAVAILABLE" }, 502)
    caseId = created.data.id
  }

  try {
    const supabase = await createClient()
    const householdId = await ensureHousehold(supabase)
    const { data: document, error: documentError } = await supabase
      .from("documents")
      .select("id,mime_type,storage_path,extracted_text,original_filename")
      .eq("id", documentId)
      .eq("household_id", householdId)
      .maybeSingle()
    if (documentError) return json({ code: "SCHEMA_NOT_VERIFIED" }, 503)
    if (!document) return json({ code: "DOCUMENT_ACCESS_DENIED" }, 403)

    let text = typeof document.extracted_text === "string" ? document.extracted_text.trim() : ""
    if (!text && document.storage_path && ["application/pdf", "image/jpeg", "image/png"].includes(String(document.mime_type))) {
      const { data: file } = await supabase.storage.from("documents").download(document.storage_path)
      if (file) {
        const extracted = await extractLetterText(new Uint8Array(await file.arrayBuffer()), String(document.mime_type))
        if (extracted.status === "too_many_pages") {
          return json({ code: "CONTRACT_TOO_MANY_PAGES", scannedPages: extracted.scannedPages, caseId }, 422)
        }
        if (extracted.status === "extracted") {
          text = extracted.text
          await supabase
            .from("documents")
            .update({ extracted_text: text, extraction_status: "extracted" })
            .eq("id", document.id)
            .eq("household_id", householdId)
            .is("extracted_text", null)
        }
      }
    }
    if (!text) return json({ code: "CONTRACT_TEXT_UNAVAILABLE", caseId }, 422)
    text = repairLawBookNumerals(text)

    const extracted = extractContractData(text)
    if (!hasContractData(extracted)) return json({ code: "CONTRACT_NO_FIELDS", caseId }, 422)

    const { data: profile } = await supabase
      .from("profiles")
      .select("first_name,last_name")
      .eq("id", engine.userId)
      .maybeSingle()
    const holderDiffers = holderDiffersFromProfile({
      holderName: extracted.customerName,
      firstName: profile?.first_name ?? null,
      lastName: profile?.last_name ?? null,
    })

    const facts = factEntries(extracted)
    if (facts.length > 0) {
      const added = await engine.repository.addFacts(
        caseId,
        facts.map((fact) => ({
          key: fact.key,
          value: fact.value,
          critical: fact.critical,
          evidence: `Vertrag: ${document.original_filename ?? document.id}`,
          confidence: 0.8,
        })),
      )
      if (added.data) {
        for (const fact of added.data) {
          await engine.repository.confirmFact(fact.id)
        }
      }
    }
    await engine.repository.appendAudit(caseId, "contract_extracted", {
      document_id: document.id,
      fields: facts.map((fact) => fact.key),
      holder_differs: holderDiffers,
    })
    await supabase
      .from("documents")
      .update({ processing_status: "needs_review" })
      .eq("id", document.id)
      .eq("household_id", householdId)

    return json(
      {
        status: "ready",
        caseId,
        fields: extracted,
        holderName: extracted.customerName,
        holderDiffers,
      },
      200,
    )
  } catch {
    return json({ code: "CONTRACT_EXTRACTION_FAILED", caseId }, 503)
  }
}
