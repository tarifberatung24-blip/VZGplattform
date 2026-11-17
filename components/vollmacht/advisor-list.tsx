"use client"

import { useCallback, useEffect, useState } from "react"
import { vollmachtMvpCopy } from "@/lib/horizon/vollmacht/mvp-copy"

type Item = {
  id: string
  providerName: string
  reference: string
  status: "draft" | "signed" | "revoked" | "expired" | "unknown"
  sendStatus: string
  purpose: string | null
  customerName: string
}

export function VollmachtAdvisorList({ locale }: { locale: string }) {
  const copy = locale === "de" ? vollmachtMvpCopy.de : vollmachtMvpCopy.bg
  const [items, setItems] = useState<Item[]>([])
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const response = await fetch("/api/horizon/vollmacht/advisor", { cache: "no-store" })
    if (!response.ok) {
      setError(copy.empty)
      return
    }
    const body = await response.json() as { documents?: Item[] }
    setItems(body.documents ?? [])
  }, [copy.empty])

  useEffect(() => { void load() }, [load])

  async function download(id: string) {
    const response = await fetch(`/api/vollmacht/documents/${id}`)
    const body = await response.json() as { downloadUrl?: string }
    if (body.downloadUrl) {
      const anchor = document.createElement("a")
      anchor.href = body.downloadUrl
      anchor.rel = "noopener"
      anchor.click()
    }
  }

  async function revoke(id: string) {
    const response = await fetch(`/api/vollmacht/documents/${id}/revoke`, { method: "POST" })
    if (response.ok) await load()
  }

  async function ready(id: string) {
    const response = await fetch(`/api/vollmacht/documents/${id}/ready`, { method: "POST" })
    if (response.ok) await load()
  }

  return (
    <div className="space-y-4">
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {items.length === 0 ? <p className="text-sm text-muted-foreground">{copy.empty}</p> : null}
      <ul className="divide-y divide-border">
        {items.map((item) => (
          <li key={item.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">{item.customerName || item.reference} · {item.providerName}</p>
              <p className="text-sm text-muted-foreground">
                {item.status === "unknown" ? item.status : copy.statuses[item.status]}
                {item.purpose && item.purpose in copy.purposes ? ` · ${copy.purposes[item.purpose as keyof typeof copy.purposes]}` : ""}
                {item.sendStatus === "ready_to_send" ? ` · ${copy.readyDone}` : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="rounded-md border px-2 py-1 text-xs" onClick={() => void download(item.id)}>{copy.download}</button>
              {item.status === "signed" && item.sendStatus === "not_sent" ? (
                <button type="button" className="rounded-md border px-2 py-1 text-xs" onClick={() => void ready(item.id)}>{copy.ready}</button>
              ) : null}
              {item.status === "signed" ? (
                <button type="button" className="rounded-md border px-2 py-1 text-xs" onClick={() => void revoke(item.id)}>{copy.revoke}</button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
