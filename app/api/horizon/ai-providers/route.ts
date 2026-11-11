import { NextResponse } from "next/server"
import { z } from "zod"
import { getAdmin } from "@/lib/admin/access"
import { recordAdminAudit } from "@/lib/admin/audit"
import { createJourneyDb } from "@/lib/journey/db"
import { AI_PROVIDER_PROTOCOLS } from "@/lib/horizon/ai-connect/provider-types"
import { addCustomProvider, listCustomProviders, listRemovedProviderIds, removeProvider, restoreProvider } from "@/lib/horizon/ai-connect/provider-store"

/**
 * The admin write path for the custom AI provider registry.
 *
 * This is the route behind the "+" and "−" in the control center: the owner adds an
 * OpenAI-compatible endpoint (or removes one) without a code change or a deploy.
 * It is admin-gated the same way every admin route is (`getAdmin`, a plain 403 for
 * anyone else), the body is validated with a strict schema, and every change writes
 * an `audit_events` row.
 *
 * The provider's API key is never sent here — it is saved separately through
 * `/api/horizon/ai-credentials`, which seals it in the encrypted vault under the
 * same id. This route only manages the non-secret definition.
 */

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET() {
  const admin = await getAdmin()
  if (!admin) return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 })
  const [providers, removed] = await Promise.all([listCustomProviders(), listRemovedProviderIds()])
  return NextResponse.json({ providers, removed }, { headers: { "Cache-Control": "no-store" } })
}

const addSchema = z.object({
  action: z.literal("add"),
  id: z.string().trim().min(1).max(32),
  label: z.string().trim().min(1).max(80),
  protocol: z.enum(AI_PROVIDER_PROTOCOLS),
  baseUrl: z.string().trim().min(1).max(2048),
  modelHint: z.string().trim().max(160).optional().nullable(),
}).strict()

const removeSchema = z.object({ action: z.literal("remove"), id: z.string().trim().min(1).max(32) }).strict()
const restoreSchema = z.object({ action: z.literal("restore"), id: z.string().trim().min(1).max(32) }).strict()

const requestSchema = z.union([addSchema, removeSchema, restoreSchema])

export async function POST(request: Request) {
  const admin = await getAdmin()
  if (!admin) return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 })

  const parsed = requestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ code: "INVALID_REQUEST" }, { status: 400 })

  const db = createJourneyDb()

  if (parsed.data.action === "restore") {
    const result = await restoreProvider(parsed.data.id)
    if (!result.ok) return NextResponse.json({ code: result.code }, { status: result.code === "PROVIDER_NOT_BUILT_IN" || result.code === "PROVIDER_ID_INVALID" ? 400 : 503 })
    if (db) await recordAdminAudit(db, admin, "admin.ai_provider_restored", { provider: parsed.data.id })
    return NextResponse.json({ ok: true, providers: await listCustomProviders(), removed: await listRemovedProviderIds() }, { headers: { "Cache-Control": "no-store" } })
  }

  if (parsed.data.action === "remove") {
    const result = await removeProvider(admin.id, parsed.data.id)
    if (!result.ok) return NextResponse.json({ code: result.code }, { status: result.code === "PROVIDER_ID_INVALID" ? 400 : 503 })
    if (db) await recordAdminAudit(db, admin, "admin.ai_provider_removed", { provider: parsed.data.id, kind: result.kind })
    return NextResponse.json({ ok: true, providers: await listCustomProviders(), removed: await listRemovedProviderIds() }, { headers: { "Cache-Control": "no-store" } })
  }

  const result = await addCustomProvider(admin.id, {
    id: parsed.data.id,
    label: parsed.data.label,
    protocol: parsed.data.protocol,
    baseUrl: parsed.data.baseUrl,
    modelHint: parsed.data.modelHint ?? null,
  })
  if (!result.ok) {
    const clientError = /^PROVIDER_(ID|LABEL|PROTOCOL|MODEL|URL)_/.test(result.code)
    return NextResponse.json({ code: result.code }, { status: clientError ? 400 : 503 })
  }
  if (db) {
    await recordAdminAudit(db, admin, "admin.ai_provider_added", {
      provider: result.provider.id,
      protocol: result.provider.protocol,
    })
  }
  return NextResponse.json({ ok: true, provider: result.provider, providers: await listCustomProviders(), removed: await listRemovedProviderIds() }, { headers: { "Cache-Control": "no-store" } })
}
