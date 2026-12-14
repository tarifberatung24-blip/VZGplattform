"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Check } from "lucide-react"
import { Button } from "@/components/ui/button"

type Decision = "approve" | "reject"

type Labels = { approve: string; reject: string; working: string; failed: string }

/**
 * Approve or reject an agent run that waits for a human decision. Calls the same
 * endpoint the business workspace uses (`POST /api/horizon/agent-runs/[id]/decision`
 * with `{ decision }`) and refreshes the server-rendered tower afterwards, so the
 * run leaves the approval list. The approval boundary stays on the server.
 */
export function RunDecisionButtons({ runId, labels }: { runId: string; labels: Labels }) {
  const router = useRouter()
  const [busy, setBusy] = useState<Decision | null>(null)
  const [failed, setFailed] = useState(false)

  async function decide(decision: Decision) {
    setBusy(decision)
    setFailed(false)
    try {
      const response = await fetch(`/api/horizon/agent-runs/${encodeURIComponent(runId)}/decision`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      })
      if (!response.ok) throw new Error("DECISION_FAILED")
      router.refresh()
    } catch {
      setFailed(true)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={busy !== null} onClick={() => decide("approve")}>
          <Check className="mr-1 size-3" aria-hidden="true" />
          {busy === "approve" ? labels.working : labels.approve}
        </Button>
        <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => decide("reject")}>
          {busy === "reject" ? labels.working : labels.reject}
        </Button>
      </div>
      {failed ? <p role="alert" className="text-xs text-destructive">{labels.failed}</p> : null}
    </div>
  )
}
