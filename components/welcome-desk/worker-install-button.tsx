"use client"

import { useEffect, useState } from "react"
import { Download } from "lucide-react"

type InstallPrompt = Event & { prompt: () => Promise<void> }

/** Offers "Add to home screen": the native prompt on Android/Chrome, a one-line hint on iPhone. */
export function WorkerInstallButton({ label, iosHint }: { label: string; iosHint: string }) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null)
  const [ios, setIos] = useState(false)
  const [installed, setInstalled] = useState(false)

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
    setInstalled(standalone)
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent))
    const onPrompt = (event: Event) => {
      event.preventDefault()
      setPrompt(event as InstallPrompt)
    }
    window.addEventListener("beforeinstallprompt", onPrompt)
    return () => window.removeEventListener("beforeinstallprompt", onPrompt)
  }, [])

  if (installed) return null
  if (prompt) {
    return (
      <button
        type="button"
        onClick={() => void prompt.prompt().then(() => setPrompt(null))}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50"
      >
        <Download className="size-4" aria-hidden="true" />
        {label}
      </button>
    )
  }
  if (ios) return <p className="text-center text-xs text-slate-500">{iosHint}</p>
  return null
}
