import { NextResponse } from "next/server"
import type { SupabaseClient } from "@supabase/supabase-js"
import { secretMatches } from "@/lib/affiliate/operator-auth"
import { publicOrigin } from "@/lib/http/public-origin"
import { SCAN_PAGES_BUCKET } from "@/lib/scanner/pages"
import {
  createNotificationsServiceClient,
  emailPendingNotifications,
  notificationLocale,
  syncNotifications,
} from "@/lib/notifications/service"

/**
 * Daily notifications run (GitHub Actions cron, see .github/workflows/notifications.yml).
 *
 * For every user: write the due notifications, then e-mail the fresh ones when
 * SMTP is configured. Auth: `x-horizon-cron-secret` must equal
 * NOTIFICATIONS_CRON_SECRET (at least 16 characters); without the secret the
 * route is disabled (503), never open.
 */

const CRON_SECRET_HEADER = "x-horizon-cron-secret"
const PAGE_SIZE = 200
const MAX_USERS_PER_RUN = 2000

function readCronSecret(): string | null {
  const value = process.env.NOTIFICATIONS_CRON_SECRET?.trim()
  return value && value.length >= 16 ? value : null
}

/**
 * Removes scanner page images older than the retention window.
 *
 * Two steps, in this order, so a transient Storage error cannot orphan a file:
 * list the expired paths (read-only), delete the objects, and only then delete
 * the rows whose objects are gone. If the object delete fails, the rows stay and
 * the next run retries them — a lost row never leaves a file behind.
 *
 * Best effort: a missing table or function (migration not yet applied) yields
 * `null`, never a failed run, so this route keeps working before it lands.
 */
async function purgeScanPages(client: SupabaseClient): Promise<number | null> {
  const listed = await client.rpc("list_expired_vollmacht_scan_pages")
  if (listed.error) return null
  const paths = Array.isArray(listed.data) ? (listed.data as string[]) : []
  if (paths.length === 0) return 0
  const { error: removeError } = await client.storage.from(SCAN_PAGES_BUCKET).remove(paths)
  if (removeError) return null
  const removed = await client.rpc("delete_vollmacht_scan_pages", { paths })
  if (removed.error) return null
  return Number(removed.data ?? paths.length)
}

export async function POST(request: Request) {
  const expected = readCronSecret()
  if (!expected) return NextResponse.json({ code: "NOTIFICATIONS_CRON_NOT_CONFIGURED" }, { status: 503 })
  if (!secretMatches(request.headers.get(CRON_SECRET_HEADER), expected)) {
    return NextResponse.json({ code: "UNAUTHORIZED" }, { status: 401 })
  }

  const client = createNotificationsServiceClient()
  if (!client) return NextResponse.json({ code: "SERVICE_CLIENT_UNAVAILABLE" }, { status: 503 })

  const origin = publicOrigin(request)
  const now = new Date()
  const retention = await client.rpc("purge_vollmacht_request_evidence")
  const scanPagesPurged = await purgeScanPages(client)
  const totals = { users: 0, due: 0, emailed: 0, emailUnavailable: false, failures: 0, privacyEvidencePurged: retention.error ? null : Number(retention.data ?? 0), scanPagesPurged }

  for (let page = 1; totals.users < MAX_USERS_PER_RUN; page += 1) {
    const { data, error } = await client.auth.admin.listUsers({ page, perPage: PAGE_SIZE })
    if (error) return NextResponse.json({ code: "USER_LIST_FAILED", ...totals }, { status: 502 })
    const users = data?.users ?? []
    for (const user of users) {
      totals.users += 1
      try {
        totals.due += await syncNotifications(client, user.id, now)
        if (!totals.emailUnavailable) {
          const locale = await notificationLocale(client, user.id)
          const mail = await emailPendingNotifications(client, { id: user.id, email: user.email, locale }, origin, now)
          totals.emailed += mail.sent
          if (mail.result === "unavailable") totals.emailUnavailable = true
          if (mail.result === "failed") totals.failures += 1
        }
      } catch {
        totals.failures += 1
      }
    }
    if (users.length < PAGE_SIZE) break
  }

  return NextResponse.json(totals, { status: 200, headers: { "Cache-Control": "no-store" } })
}
