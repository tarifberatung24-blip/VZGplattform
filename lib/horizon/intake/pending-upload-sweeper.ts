import "server-only"

import type { createAdminClient } from "@/lib/office/supabase/admin"

type AdminClient = NonNullable<ReturnType<typeof createAdminClient>>

const BUCKET = "source-documents"
const TABLE = "pending_document_uploads"
/** Terminal records carry a path (user id + file name): keep them briefly only. */
export const PENDING_UPLOAD_RECORD_RETENTION_MS = 30 * 24 * 60 * 60 * 1000

export type SweepResult = {
  scanned: number
  expired: number
  repaired: number
  failed: number
  purgedRecords: number
}

/**
 * Removes objects of direct uploads that were issued but never finalized.
 *
 * For every pending/finalizing record past its expiry:
 *   * if a `source_documents` row references the path, the object is real
 *     case content: it is never deleted and the record is repaired to
 *     `finalized`;
 *   * otherwise the object is removed (a missing object is not an error) and
 *     the record becomes `expired`; a failed removal is counted and retried on
 *     the next run.
 * Terminal records older than the retention window are then deleted
 * (GDPR data minimisation). Counts only are returned — no paths, no ids.
 */
export async function sweepExpiredPendingUploads(
  admin: AdminClient,
  options: { now?: Date; limit?: number } = {},
): Promise<SweepResult> {
  const now = options.now ?? new Date()
  const limit = Math.min(Math.max(options.limit ?? 200, 1), 1000)
  const result: SweepResult = { scanned: 0, expired: 0, repaired: 0, failed: 0, purgedRecords: 0 }

  const due = await admin
    .from(TABLE)
    .select("id, owner_id, path, status")
    .in("status", ["pending", "finalizing"])
    .lt("expires_at", now.toISOString())
    .order("expires_at", { ascending: true })
    .limit(limit)
  if (due.error) throw new Error("PENDING_UPLOADS_UNAVAILABLE")

  for (const row of due.data ?? []) {
    result.scanned += 1
    const recorded = await admin
      .from("source_documents")
      .select("id")
      .eq("path", row.path)
      .eq("owner_id", row.owner_id)
      .maybeSingle()
    if (recorded.error) {
      result.failed += 1
      continue
    }
    if (recorded.data) {
      const repaired = await admin
        .from(TABLE)
        .update({ status: "finalized", source_document_id: recorded.data.id, updated_at: now.toISOString() })
        .eq("id", row.id)
      if (repaired.error) result.failed += 1
      else result.repaired += 1
      continue
    }
    const removed = await admin.storage.from(BUCKET).remove([row.path])
    if (removed.error) {
      console.error("[pending-upload-sweeper] storage removal failed", { pendingUploadId: row.id })
      result.failed += 1
      continue
    }
    const marked = await admin
      .from(TABLE)
      .update({ status: "expired", updated_at: now.toISOString() })
      .eq("id", row.id)
      .in("status", ["pending", "finalizing"])
    if (marked.error) result.failed += 1
    else result.expired += 1
  }

  const purged = await admin
    .from(TABLE)
    .delete()
    .in("status", ["finalized", "rejected", "expired"])
    .lt("updated_at", new Date(now.getTime() - PENDING_UPLOAD_RECORD_RETENTION_MS).toISOString())
    .select("id")
  if (purged.error) result.failed += 1
  else result.purgedRecords = purged.data?.length ?? 0

  return result
}
