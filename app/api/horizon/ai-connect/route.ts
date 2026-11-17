import { NextResponse } from "next/server"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { isAiConnectProviderId, listProviderStatuses, testProvider } from "@/lib/horizon/ai-connect/providers"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

async function authorizedAdmin() {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user?.email) return false
  const allowed = (process.env.EDITOR_ADMIN_EMAILS || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
  return allowed.includes(data.user.email.toLowerCase())
}

export async function GET() {
  if (!(await authorizedAdmin())) {
    return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 })
  }
  return NextResponse.json({
    providers: await listProviderStatuses(),
    capabilities: {
      modelDiscovery: true,
      connectionTest: true,
      userManagedCredentials: false,
      mcpRuntime: false,
    },
  }, { headers: { "Cache-Control": "no-store" } })
}

const testSchema = z.object({ action: z.literal("test"), provider: z.string() }).strict()

export async function POST(request: Request) {
  if (!(await authorizedAdmin())) {
    return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 })
  }
  const parsed = testSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success || !isAiConnectProviderId(parsed.data.provider)) {
    return NextResponse.json({ code: "INVALID_REQUEST" }, { status: 400 })
  }
  try {
    const result = await testProvider(parsed.data.provider)
    return NextResponse.json({ provider: parsed.data.provider, ...result }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    const message = error instanceof Error ? error.message : "PROVIDER_CONNECTION_FAILED"
    const safeCode = /^(PROVIDER_NOT_CONFIGURED|INVALID_PROVIDER_URL|PROVIDER_HTTP_\d{3}|PROVIDER_UNAUTHORIZED|PROVIDER_NOT_PROVISIONED|PROVIDER_WARMING)$/.test(message)
      ? message
      : "PROVIDER_CONNECTION_FAILED"
    return NextResponse.json({ code: safeCode }, { status: safeCode === "PROVIDER_NOT_CONFIGURED" ? 409 : 502 })
  }
}
