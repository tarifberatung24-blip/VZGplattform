import { NextResponse } from "next/server"
import { z } from "zod"
import { getAdmin } from "@/lib/admin/access"
import { recordAdminAudit } from "@/lib/admin/audit"
import { createJourneyDb } from "@/lib/journey/db"
import {
  clearSmtpConnector,
  loadSmtpConnector,
  saveSmtpConnector,
  testSmtpConnector,
} from "@/lib/horizon/connectors/store"

/**
 * The admin write path for the SMTP connector.
 *
 * This is the route that turns "the console can only show numbers" into "the owner
 * can configure mail from the product". It is admin-gated the same way every admin
 * page is (`getAdmin`, a plain 403 for anyone else), the body is validated with a
 * strict schema, and every change writes an `audit_events` row.
 *
 * The password is accepted here, sealed by the store, and never returned. The GET
 * response reports only whether a password is stored.
 */

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const fieldsSchema = z.object({
  host: z.string().trim().max(255),
  port: z.string().trim().max(5),
  secure: z.string().trim().max(8),
  from: z.string().trim().max(320),
  user: z.string().trim().max(320),
  heloName: z.string().trim().max(255),
}).strict()

const saveSchema = z.object({
  action: z.literal("save"),
  fields: fieldsSchema,
  // Omitted or blank keeps the stored password, so the host can change alone.
  password: z.string().max(8192).optional(),
}).strict()

const testSchema = z.object({
  action: z.literal("test"),
  fields: fieldsSchema,
  password: z.string().max(8192).optional(),
}).strict()

const clearSchema = z.object({ action: z.literal("clear") }).strict()

const requestSchema = z.union([saveSchema, testSchema, clearSchema])

export async function GET() {
  const admin = await getAdmin()
  if (!admin) return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 })
  const state = await loadSmtpConnector()
  return NextResponse.json(
    {
      configured: Boolean(state),
      enabled: state?.enabled ?? false,
      fields: state?.fields ?? null,
      hasSecret: state?.hasSecret ?? false,
      updatedAt: state?.updatedAt ?? null,
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}

export async function POST(request: Request) {
  const admin = await getAdmin()
  if (!admin) return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 })

  const parsed = requestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ code: "INVALID_REQUEST" }, { status: 400 })

  const db = createJourneyDb()

  if (parsed.data.action === "clear") {
    const result = await clearSmtpConnector()
    if (!result.ok) return NextResponse.json({ code: result.code }, { status: 503 })
    if (db) await recordAdminAudit(db, admin, "admin.connector_smtp_cleared", {})
    return NextResponse.json({ ok: true, configured: false }, { headers: { "Cache-Control": "no-store" } })
  }

  if (parsed.data.action === "test") {
    const result = await testSmtpConnector(parsed.data.fields, parsed.data.password)
    if (db) await recordAdminAudit(db, admin, "admin.connector_smtp_tested", { ok: result.ok })
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } })
  }

  const result = await saveSmtpConnector(admin.id, parsed.data.fields, parsed.data.password)
  if (!result.ok) return NextResponse.json({ code: result.code }, { status: 503 })
  if (db) {
    await recordAdminAudit(db, admin, "admin.connector_smtp_saved", {
      configured: result.state.config.ok,
      hasSecret: result.state.hasSecret,
    })
  }
  return NextResponse.json(
    {
      ok: true,
      configured: result.state.config.ok,
      missing: result.state.config.ok ? [] : result.state.config.missing,
      invalid: result.state.config.ok ? [] : result.state.config.invalid,
      hasSecret: result.state.hasSecret,
      updatedAt: result.state.updatedAt,
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}
