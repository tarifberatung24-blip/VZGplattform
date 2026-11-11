import { NextResponse } from "next/server"
import { createClient as createSupabaseClient } from "@supabase/supabase-js"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { isAiConnectProviderId } from "@/lib/horizon/ai-connect/providers"
import { isValidProviderId } from "@/lib/horizon/ai-connect/provider-types"
import { listRemovedProviderIds } from "@/lib/horizon/ai-connect/provider-store"
import { sealAiCredential } from "@/lib/horizon/ai-connect/credentials"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

// A built-in id or a valid custom slug. The vault is keyed by provider id.
function isKnownProviderId(value: unknown): value is string {
  return isAiConnectProviderId(value) || isValidProviderId(value)
}

async function authorizedAdmin() {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user?.email) return null
  const allowed = (process.env.EDITOR_ADMIN_EMAILS || "")
    .split(",").map((email) => email.trim().toLowerCase()).filter(Boolean)
  return allowed.includes(data.user.email.toLowerCase()) ? data.user : null
}

function adminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error("CREDENTIAL_STORE_UNAVAILABLE")
  return createSupabaseClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
}

export async function GET() {
  const user = await authorizedAdmin()
  if (!user) return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 })
  try {
    const db = adminDb()
    const { data, error } = await db.from("horizon_ai_provider_credentials")
      .select("provider_id, model_hint, enabled, encrypted_api_key, updated_at")
      .eq("owner_id", user.id)
    if (error) throw error
    return NextResponse.json({
      credentials: (data ?? []).map((row) => ({
        provider: row.provider_id,
        modelHint: row.model_hint,
        enabled: row.enabled,
        hasKey: Boolean(row.encrypted_api_key),
        updatedAt: row.updated_at,
      })),
    }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ code: "CREDENTIAL_STORE_UNAVAILABLE" }, { status: 503 })
  }
}

const saveSchema = z.object({
  provider: z.string(),
  apiKey: z.string().max(8192).optional(),
  modelHint: z.string().trim().max(160).optional().nullable(),
  enabled: z.boolean().default(true),
}).strict()

export async function POST(request: Request) {
  const user = await authorizedAdmin()
  if (!user) return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 })
  const parsed = saveSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success || !isKnownProviderId(parsed.data.provider)) {
    return NextResponse.json({ code: "INVALID_REQUEST" }, { status: 400 })
  }
  const { provider, apiKey, modelHint, enabled } = parsed.data
  if (apiKey !== undefined && (!apiKey.trim() || apiKey.length > 8192)) {
    return NextResponse.json({ code: "INVALID_API_KEY" }, { status: 400 })
  }
  // A removed provider has no key to save or rotate; restore it first.
  if ((await listRemovedProviderIds()).includes(provider)) {
    return NextResponse.json({ code: "PROVIDER_REMOVED" }, { status: 409 })
  }
  try {
    const db = adminDb()
    const { data: existing, error: readError } = await db.from("horizon_ai_provider_credentials")
      .select("encrypted_api_key").eq("owner_id", user.id).eq("provider_id", provider).maybeSingle()
    if (readError) throw readError
    const encrypted = apiKey === undefined ? existing?.encrypted_api_key ?? null : sealAiCredential(apiKey.trim())
    const { error } = await db.from("horizon_ai_provider_credentials").upsert({
      owner_id: user.id,
      provider_id: provider,
      encrypted_api_key: encrypted,
      model_hint: modelHint?.trim() || null,
      enabled,
      updated_at: new Date().toISOString(),
    }, { onConflict: "owner_id,provider_id" })
    if (error) throw error
    return NextResponse.json({ ok: true, provider, hasKey: Boolean(encrypted), enabled, modelHint: modelHint?.trim() || null }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    const code = error instanceof Error && error.message.startsWith("AI_CREDENTIAL_")
      ? error.message
      : "CREDENTIAL_SAVE_FAILED"
    return NextResponse.json({ code }, { status: 503 })
  }
}

const deleteSchema = z.object({ provider: z.string() }).strict()

export async function DELETE(request: Request) {
  const user = await authorizedAdmin()
  if (!user) return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 })
  const parsed = deleteSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success || !isKnownProviderId(parsed.data.provider)) {
    return NextResponse.json({ code: "INVALID_REQUEST" }, { status: 400 })
  }
  try {
    const db = adminDb()
    const { error } = await db.from("horizon_ai_provider_credentials")
      .delete().eq("owner_id", user.id).eq("provider_id", parsed.data.provider)
    if (error) throw error
    return NextResponse.json({ ok: true, provider: parsed.data.provider })
  } catch {
    return NextResponse.json({ code: "CREDENTIAL_DELETE_FAILED" }, { status: 503 })
  }
}
