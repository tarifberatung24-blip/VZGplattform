"use client"

import { useEffect } from "react"

/**
 * Last line of defence for the admin subtree: a page that throws shows a short message
 * and a retry button instead of Next's blank "This page couldn't load" screen.
 * The digest lets the owner match the failure to the server log.
 */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[admin] page error", error)
  }, [error])

  return (
    <div role="alert" className="mx-auto max-w-xl px-4 py-10">
      <h1 className="text-xl font-semibold">Diese Admin-Seite konnte nicht geladen werden · Тази страница не се зареди</h1>
      {error.digest ? <p className="mt-2 text-xs text-muted-foreground">Ref: {error.digest}</p> : null}
      <button type="button" onClick={reset} className="mt-4 rounded-md border border-border px-3 py-2 text-sm">
        Erneut versuchen · Опитай пак
      </button>
    </div>
  )
}
