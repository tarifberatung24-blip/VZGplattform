import { NextResponse } from "next/server"
import { authorizeAdminStatus, buildAdminStatusReport, type TableProbe } from "@/lib/admin/status-report"
import { createJourneyDb } from "@/lib/journey/db"
import { isMissingSchema } from "@/lib/horizon/agent-runs/repository"
import { resolveSmtpConfig } from "@/lib/horizon/connectors/store"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const NO_STORE = { "Cache-Control": "no-store" }

/**
 * Operator diagnostics: what this deployment has configured and what it is missing.
 *
 * Disabled (404) until `HORIZON_ADMIN_STATUS_TOKEN` is set; then it needs
 * `Authorization: Bearer <token>` (constant-time compare, 401 otherwise). The report
 * holds names, booleans and state words only — never a key, URL or host — and the
 * database check is a read-only SELECT of the agent-runs tables, the same probe that
 * makes the chat route answer ENGINE_MIGRATION_NOT_APPLIED.
 */
export async function GET(request: Request) {
  const auth = authorizeAdminStatus(request)
  if (!auth.ok) {
    return NextResponse.json({ code: auth.status === 404 ? "NOT_FOUND" : "UNAUTHORIZED" }, { status: auth.status, headers: NO_STORE })
  }

  const db = createJourneyDb()
  const probe: TableProbe | null = db
    ? async (table) => {
        const { error } = await db.from(table).select("id").limit(1)
        if (!error) return "ready"
        return isMissingSchema(error) ? "missing" : "unknown"
      }
    : null

  const smtp = await resolveSmtpConfig().catch(() => null)
  const report = await buildAdminStatusReport(process.env, {
    probe,
    send: smtp ? { configured: smtp.config.ok, source: smtp.source } : undefined,
  })
  return NextResponse.json(report, { headers: NO_STORE })
}
