import "server-only"
import { createAdminClient } from "@/lib/office/supabase/admin"
import type { FeedDeadline, FeedMessage } from "./worker-app"

/**
 * Reads for the worker app, with the service role, after the page resolved the
 * invite token to one case. Every query is pinned to that case and owner.
 * A missing table or read error yields an empty list: the app still opens.
 */
export async function loadWorkerAppData(caseId: string, ownerId: string): Promise<{ deadlines: FeedDeadline[]; messages: FeedMessage[] }> {
  const admin = createAdminClient()
  if (!admin) return { deadlines: [], messages: [] }
  const [deadlines, messages] = await Promise.all([
    admin
      .from("welcome_desk_worker_deadlines")
      .select("kind, due_date, status")
      .eq("case_id", caseId)
      .eq("owner_id", ownerId)
      .order("due_date", { ascending: true })
      .limit(20),
    admin
      .from("welcome_desk_site_messages")
      .select("id, sender_role, created_at")
      .eq("case_id", caseId)
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false })
      .limit(30),
  ])
  return {
    deadlines: deadlines.error ? [] : ((deadlines.data ?? []) as Array<{ kind: string; due_date: string; status: FeedDeadline["status"] }>).map((row) => ({ kind: row.kind, dueDate: row.due_date, status: row.status })),
    messages: messages.error ? [] : ((messages.data ?? []) as Array<{ id: string; sender_role: "manager" | "worker"; created_at: string }>).map((row) => ({ id: row.id, senderRole: row.sender_role, createdAt: row.created_at })),
  }
}
