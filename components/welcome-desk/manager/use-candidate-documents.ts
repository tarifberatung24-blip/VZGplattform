"use client"

import { useState } from "react"
import { createClient as createSupabaseBrowserClient } from "@/lib/supabase/client"
import type { Candidate, CandidateDocument } from "./types"

export type CandidateAgentEvent = {
  id: string
  candidate_id: string
  organization_id: string
  actor_id: string | null
  event_type: string
  idempotency_key: string
  source: string
  confidence: number | null
  evidence: Record<string, unknown>
  action: Record<string, unknown>
  approval: Record<string, unknown> | null
  outcome: Record<string, unknown>
  created_at: string
}

async function sha256Hex(file: File): Promise<string> {
  const buf = await file.arrayBuffer()
  const hash = await crypto.subtle.digest("SHA-256", buf)
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("")
}

export function useCandidateDocuments(onError: (message: string) => void, failedMessage: string) {
  const [open, setOpen] = useState(false)
  const [target, setTarget] = useState<Candidate | null>(null)
  const [documents, setDocuments] = useState<CandidateDocument[]>([])
  const [events, setEvents] = useState<CandidateAgentEvent[]>([])
  const [loading, setLoading] = useState(false)
  const [pending, setPending] = useState(false)

  async function load(candidateId: string) {
    setLoading(true)
    try {
      const [docsRes, eventsRes] = await Promise.all([
        fetch(`/api/horizon/welcome-desk/candidates/${encodeURIComponent(candidateId)}/documents`, { cache: "no-store" }),
        fetch(`/api/horizon/welcome-desk/candidates/${encodeURIComponent(candidateId)}/agent-events`, { cache: "no-store" }),
      ])
      if (!docsRes.ok) { onError(failedMessage); return }
      const docsBody = await docsRes.json() as { documents?: CandidateDocument[] }
      setDocuments(docsBody.documents ?? [])
      if (eventsRes.ok) {
        const eventsBody = await eventsRes.json() as { events?: CandidateAgentEvent[] }
        setEvents(eventsBody.events ?? [])
      } else {
        setEvents([])
      }
    } catch { onError(failedMessage) } finally { setLoading(false) }
  }

  async function openDialog(candidate: Candidate) {
    setTarget(candidate)
    setDocuments([])
    setEvents([])
    setOpen(true)
    await load(candidate.id)
  }

  async function upload(input: { file: File; documentKind: CandidateDocument["document_kind"]; sourceProvenance: string; paperSigned: boolean }) {
    if (!target) return
    setPending(true)
    try {
      const sha256 = await sha256Hex(input.file)
      const createRes = await fetch(`/api/horizon/welcome-desk/candidates/${encodeURIComponent(target.id)}/documents`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ documentKind: input.documentKind, mime: input.file.type, sizeBytes: input.file.size, sha256, fileName: input.file.name, sourceProvenance: input.sourceProvenance, paperSigned: input.paperSigned }),
      })
      if (!createRes.ok) { onError(failedMessage); return }
      const created = await createRes.json() as { document?: CandidateDocument; upload?: { signedUrl: string; token: string; path: string; bucket: string } }
      if (!created.document || !created.upload) { onError(failedMessage); return }
      const storage = createSupabaseBrowserClient().storage.from(created.upload.bucket)
      const uploadRes = await storage.uploadToSignedUrl(created.upload.path, created.upload.token, input.file, { contentType: input.file.type, upsert: false })
      if (uploadRes.error) {
        await fetch(`/api/horizon/welcome-desk/candidates/${encodeURIComponent(target.id)}/documents/${encodeURIComponent(created.document.id)}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "fail", safeErrorCode: "UPLOAD_FAILED" }) }).catch(() => null)
        onError(failedMessage)
        return
      }
      await fetch(`/api/horizon/welcome-desk/candidates/${encodeURIComponent(target.id)}/documents/${encodeURIComponent(created.document.id)}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "mark_uploaded" }) })
      // Best-effort AI extraction/review (provider-agnostic, deterministic fallback). No auto-approval/stage change.
      await fetch(`/api/horizon/welcome-desk/candidates/${encodeURIComponent(target.id)}/documents/${encodeURIComponent(created.document.id)}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "extract" }) }).catch(() => null)
      await load(target.id)
    } catch { onError(failedMessage) } finally { setPending(false) }
  }

  async function verify(documentId: string, note?: string) {
    if (!target) return
    setPending(true)
    try {
      const response = await fetch(`/api/horizon/welcome-desk/candidates/${encodeURIComponent(target.id)}/documents/${encodeURIComponent(documentId)}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "verify", verificationNote: note ?? "" }) })
      if (!response.ok) { onError(failedMessage); return }
      await load(target.id)
    } catch { onError(failedMessage) } finally { setPending(false) }
  }

  async function remove(documentId: string) {
    if (!target) return
    setPending(true)
    try {
      const response = await fetch(`/api/horizon/welcome-desk/candidates/${encodeURIComponent(target.id)}/documents/${encodeURIComponent(documentId)}`, { method: "DELETE" })
      if (!response.ok) { onError(failedMessage); return }
      await load(target.id)
    } catch { onError(failedMessage) } finally { setPending(false) }
  }

  async function requestReview() {
    if (!target) return
    setPending(true)
    try {
      const response = await fetch(`/api/horizon/welcome-desk/candidates/${encodeURIComponent(target.id)}/agent-events`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          eventType: "review_requested",
          idempotencyKey: `manual_review:${target.id}:${new Date().toISOString().slice(0, 16)}`,
          source: "manager_ui",
          confidence: null,
          evidence: { candidate_id: target.id, requested_by_role: "manager" },
          action: { type: "manual_review_request" },
        }),
      })
      if (!response.ok) { onError(failedMessage); return }
      await load(target.id)
    } catch { onError(failedMessage) } finally { setPending(false) }
  }

  async function decide(eventId: string, decision: "approve" | "reject") {
    if (!target) return
    setPending(true)
    try {
      const response = await fetch(`/api/horizon/welcome-desk/candidates/${encodeURIComponent(target.id)}/agent-events/${encodeURIComponent(eventId)}/decision`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision }),
      })
      if (!response.ok) { onError(failedMessage); return }
      await load(target.id)
    } catch { onError(failedMessage) } finally { setPending(false) }
  }

  return { open, setOpen, target, documents, events, loading, pending, openDialog, upload, verify, remove, requestReview, decide }
}
