import { NextResponse } from "next/server"
import { createClient as createSupabaseClient } from "@supabase/supabase-js"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { isAiConnectProviderId, testProviderWithCredential, testCustomProviderWithCredential } from "@/lib/horizon/ai-connect/providers"
import { isValidProviderId } from "@/lib/horizon/ai-connect/provider-types"
import { listCustomProviders, listRemovedProviderIds } from "@/lib/horizon/ai-connect/provider-store"
import { openAiCredential } from "@/lib/horizon/ai-connect/credentials"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

async function adminUser() {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user?.email) return null
  const allowed = (process.env.EDITOR_ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean)
  return allowed.includes(data.user.email.toLowerCase()) ? data.user : null
}

const schema = z.object({ provider: z.string() }).strict()

export async function POST(request: Request) {
  const user = await adminUser()
  if (!user) return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 })
  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ code: "INVALID_REQUEST" }, { status: 400 })
  const providerId = parsed.data.provider
  if (!isAiConnectProviderId(providerId) && !isValidProviderId(providerId)) {
    return NextResponse.json({ code: "INVALID_REQUEST" }, { status: 400 })
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return NextResponse.json({ code: "CREDENTIAL_STORE_UNAVAILABLE" }, { status: 503 })
  // A provider the owner removed is refused here too, so a stale console tab cannot
  // test an endpoint that is no longer in service.
  if ((await listRemovedProviderIds()).includes(providerId)) {
    return NextResponse.json({ code: "PROVIDER_REMOVED" }, { status: 409 })
  }
  try {
    const db = createSupabaseClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
    const { data, error } = await db.from("horizon_ai_provider_credentials")
      .select("encrypted_api_key").eq("owner_id", user.id).eq("provider_id", providerId).maybeSingle()
    if (error) throw error
    if (!data?.encrypted_api_key) return NextResponse.json({ code: "CREDENTIAL_NOT_FOUND" }, { status: 404 })
    const secret = openAiCredential(data.encrypted_api_key)

    if (isAiConnectProviderId(providerId)) {
      const result = await testProviderWithCredential(providerId, secret)
      return NextResponse.json({ provider: providerId, ...result }, { headers: { "Cache-Control": "no-store" } })
    }

    // A custom provider carries its own base URL and protocol, so it is tested
    // through the same discovery code with the definition loaded from the registry.
    const custom = (await listCustomProviders()).find((provider) => provider.id === providerId)
    if (!custom) return NextResponse.json({ code: "PROVIDER_NOT_CONFIGURED" }, { status: 409 })
    const result = await testCustomProviderWithCredential(custom, secret)
    return NextResponse.json({ provider: providerId, ...result }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    const code = error instanceof Error && /^(AI_CREDENTIAL_[A-Z_]+|PROVIDER_[A-Z_0-9]+)$/.test(error.message)
      ? error.message : "PROVIDER_CONNECTION_FAILED"
    return NextResponse.json({ code }, { status: 502 })
  }
}
