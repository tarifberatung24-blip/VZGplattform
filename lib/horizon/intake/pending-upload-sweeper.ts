import "server-only"

import type { createAdminClient } from "@/lib/office/supabase/admin"

type AdminClient = NonNullable<ReturnType<typeof createAdminClient>>

const BUCKET = "source-documents"
const TABLE = "pending_document_uploads"
/** Terminal records carry a path (user id + file name): keep them briefly only. */
export const PENDING_UPLOAD_RECORD_RETENTION_MS = 30 * 24 * 60 * 60 * 1000

/** How long an in-flight finalize owns a `finalizing` record. */
export const FINALIZING_GRACE_MS = 10 * 60 * 1000

export type SweepResult = {
  scanned: number
  skipped: number
  expired: number
  repaired: number
  failed: number
  purgedRecords: number
}

/**
 * Removes objects of direct uploads that were issued but never finalized.
 *
 * For every `pending` record past its expiry, and every `finalizing` record
 * past its expiry whose claim (updated_at) is older than FINALIZING_GRACE_MS:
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
  const result: SweepResult = { scanned: 0, skipped: 0, expired: 0, repaired: 0, failed: 0, purgedRecords: 0 }

  const nowIso = now.toISOString()
  // A `finalizing` record is owned by an in-flight finalize (claim sets
  // updated_at). Leave it alone for a grace period, or the sweeper could delete
  // the object while finalize is verifying it and then records a row for it.
  const claimCutoff = new Date(now.getTime() - FINALIZING_GRACE_MS).toISOString()

  const duePending = await admin
    .from(TABLE)
    .select("id, owner_id, path, status, updated_at, expires_at")
    .eq("status", "pending")
    .lt("expires_at", nowIso)
    .order("expires_at", { ascending: true })
    .limit(limit)
  const dueStale = await admin
    .from(TABLE)
    .select("id, owner_id, path, status, updated_at, expires_at")
    .eq("status", "finalizing")
    .lt("expires_at", nowIso)
    .lt("updated_at", claimCutoff)
    .order("expires_at", { ascending: true })
    .limit(limit)
  if (duePending.error || dueStale.error) throw new Error("PENDING_UPLOADS_UNAVAILABLE")
  const due = [...(duePending.data ?? []), ...(dueStale.data ?? [])]
    .sort((a, b) => String(a.expires_at).localeCompare(String(b.expires_at)))
    .slice(0, limit)

  for (const row of due) {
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
        .update({ status: "finalized", source_document_id: recorded.data.id, updated_at: nowIso })
        .eq("id", row.id)
      if (repaired.error) result.failed += 1
      else result.repaired += 1
      continue
    }

    // Claim before deleting, conditioned on the state we selected: if a
    // finalize claimed (or re-claimed) the record meanwhile, the update matches
    // nothing and the object is left alone. Once `expired`, finalize can no
    // longer claim it (it requires `pending`).
    let claim = admin
      .from(TABLE)
      .update({ status: "expired", updated_at: nowIso })
      .eq("id", row.id)
      .eq("status", row.status)
    if (row.status === "finalizing") claim = claim.lt("updated_at", claimCutoff)
    const claimed = await claim.select("id")
    if (claimed.error) {
      result.failed += 1
      continue
    }
    if (!claimed.data || claimed.data.length === 0) {
      result.skipped += 1
      continue
    }

    const removed = await admin.storage.from(BUCKET).remove([row.path])
    if (removed.error) {
      console.error("[pending-upload-sweeper] storage removal failed", { pendingUploadId: row.id })
      // Hand it back so the next run retries; keep the original timestamp.
      await admin.from(TABLE).update({ status: row.status, updated_at: row.updated_at }).eq("id", row.id)
      result.failed += 1
      continue
    }
    result.expired += 1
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
