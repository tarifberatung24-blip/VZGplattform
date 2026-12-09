"use client"

import { useCallback, useEffect, useState } from "react"
import { Bell } from "lucide-react"

type InboxNotification = {
  id: string
  kind: string
  title: string
  body: string
  read_at: string | null
  created_at: string
}

type InboxState =
  | { status: "loading" }
  | { status: "ready"; notifications: InboxNotification[]; unread: number }
  | { status: "unavailable"; code: string }

const COPY = {
  de: {
    title: "Benachrichtigungen",
    empty: "Keine Benachrichtigungen.",
    unread: (n: number) => `${n} ungelesen`,
    markRead: "Alle als gelesen markieren",
    notProvisioned: "Benachrichtigungen sind in dieser Umgebung noch nicht eingerichtet.",
    unavailable: "Benachrichtigungen konnten nicht geladen werden.",
    loading: "Wird geladen …",
  },
  bg: {
    title: "Известия",
    empty: "Няма известия.",
    unread: (n: number) => `${n} непрочетени`,
    markRead: "Маркирай всички като прочетени",
    notProvisioned: "Известията още не са настроени в тази среда.",
    unavailable: "Известията не можаха да се заредят.",
    loading: "Зареждане …",
  },
} as const

/**
 * Manager inbox for Welcome Desk in-app notifications (audit M6). Shows the real
 * state: loading, unavailable (with reason), empty, or the list with unread count.
 */
export function NotificationsInbox({ locale }: { locale: string }) {
  const copy = locale === "bg" ? COPY.bg : COPY.de
  const [state, setState] = useState<InboxState>({ status: "loading" })
  const [pending, setPending] = useState(false)

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/horizon/welcome-desk/notifications", { cache: "no-store" })
      const body = (await response.json().catch(() => ({}))) as { notifications?: InboxNotification[]; unread?: number; code?: string }
      if (!response.ok) {
        setState({ status: "unavailable", code: body.code ?? "NOTIFICATIONS_UNAVAILABLE" })
        return
      }
      setState({ status: "ready", notifications: body.notifications ?? [], unread: body.unread ?? 0 })
    } catch {
      setState({ status: "unavailable", code: "NOTIFICATIONS_UNAVAILABLE" })
    }
  }, [])

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load()
    }, 60_000)
    return () => window.clearInterval(timer)
  }, [load])

  async function markAllRead() {
    if (state.status !== "ready") return
    const ids = state.notifications.filter((row) => !row.read_at).map((row) => row.id)
    if (ids.length === 0) return
    setPending(true)
    try {
      await fetch("/api/horizon/welcome-desk/notifications", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids }),
      })
      await load()
    } finally {
      setPending(false)
    }
  }

  const dateFormat = new Intl.DateTimeFormat(locale === "bg" ? "bg-BG" : "de-DE", { dateStyle: "short", timeStyle: "short" })

  return (
    <section className="rounded-xl border border-slate-200 bg-white" aria-labelledby="wd-inbox-title">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2.5">
        <h2 id="wd-inbox-title" className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Bell className="size-4 text-slate-500" aria-hidden="true" />
          {copy.title}
          {state.status === "ready" && state.unread > 0 ? (
            <span className="rounded-full bg-red-500 px-1.5 text-[10px] font-semibold text-white">{copy.unread(state.unread)}</span>
          ) : null}
        </h2>
        {state.status === "ready" && state.unread > 0 ? (
          <button type="button" onClick={() => void markAllRead()} disabled={pending} className="text-xs font-medium text-slate-600 hover:text-slate-900 disabled:opacity-50">
            {copy.markRead}
          </button>
        ) : null}
      </div>
      <div className="max-h-64 overflow-y-auto px-3 py-2 text-sm">
        {state.status === "loading" ? <p className="text-slate-500">{copy.loading}</p> : null}
        {state.status === "unavailable" ? (
          <p role="status" className="text-amber-700">{state.code === "NOTIFICATIONS_NOT_PROVISIONED" ? copy.notProvisioned : copy.unavailable}</p>
        ) : null}
        {state.status === "ready" && state.notifications.length === 0 ? <p className="text-slate-500">{copy.empty}</p> : null}
        {state.status === "ready" && state.notifications.length > 0 ? (
          <ul className="divide-y divide-slate-100">
            {state.notifications.map((row) => (
              <li key={row.id} className="py-2">
                <div className="flex items-start justify-between gap-3">
                  <p className={row.read_at ? "text-slate-600" : "font-semibold text-slate-900"}>{row.title}</p>
                  <time dateTime={row.created_at} className="shrink-0 text-xs tabular-nums text-slate-400">{dateFormat.format(new Date(row.created_at))}</time>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">{row.body}</p>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  )
}
