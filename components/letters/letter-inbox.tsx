"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Camera, ChevronRight, FileText, Trash2, Upload } from "lucide-react"

import { cn } from "@/lib/utils"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"
import { Badge, GlassCard, PillButton, pillClassName } from "@/components/ui/desk"
import { DocumentScanner } from "@/components/scanner/document-scanner"
import { cameraSupport } from "@/lib/scanner/camera"
import type { ScanPage } from "@/lib/scanner/session"
import { scannerCopy } from "@/lib/horizon/vollmacht/scanner-copy"
import { scanPagesToPdf } from "@/lib/letters/scan-to-pdf"

export type InboxLetter = {
  id: string
  original_filename: string
  created_at: string | null
  explained: boolean
}

const ACCEPT = "application/pdf,image/jpeg,image/png"
// Image-only, so Android Chrome opens the rear camera instead of a file chooser.
const CAMERA_ACCEPT = "image/jpeg,image/png"

/**
 * The B2C entry: photograph or upload a letter, then the explanation opens on
 * its own. One action per card; no copy about how it works behind the scenes.
 */
export function LetterInbox({ initialLetters, loadError }: { initialLetters: InboxLetter[]; loadError?: string | null }) {
  const { locale, t } = useLanguage()
  const copy = t.letterInbox
  const router = useRouter()
  const [letters, setLetters] = useState(initialLetters)
  const [message, setMessage] = useState(loadError ?? "")
  const [busy, setBusy] = useState<"idle" | "uploading" | "opening">("idle")
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const errorText = (code?: string) => (code && code in copy.errors ? copy.errors[code as keyof typeof copy.errors] : copy.errors.generic)
  const letterHref = (id: string) => `${localizedPath("/dashboard", locale)}?view=brief&doc=${id}`
  const dateFormat = new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "bg-BG", { day: "2-digit", month: "2-digit", year: "numeric" })

  const [scanning, setScanning] = useState(false)

  async function sendScan(pages: ScanPage[]) {
    setScanning(false)
    if (pages.length === 0) return
    setBusy("uploading")
    try {
      const day = new Date().toISOString().slice(0, 10)
      await upload(await scanPagesToPdf(pages, `scan-${day}.pdf`))
    } catch {
      setMessage(copy.errors.generic)
      setBusy("idle")
    }
  }

  async function upload(file?: File) {
    if (!file) return
    setBusy("uploading")
    setMessage("")
    const form = new FormData()
    form.append("file", file)
    try {
      const response = await fetch("/api/documents/upload", { method: "POST", body: form })
      const payload = await response.json().catch(() => ({})) as { code?: string; document?: { id: string } }
      if (!response.ok || !payload.document) {
        setMessage(errorText(payload.code))
        setBusy("idle")
        return
      }
      setBusy("opening")
      router.push(letterHref(payload.document.id))
    } catch {
      setMessage(copy.errors.generic)
      setBusy("idle")
    }
  }

  async function remove(id: string) {
    setDeletingId(id)
    setMessage("")
    try {
      const response = await fetch(`/api/documents/${id}`, { method: "DELETE" })
      const payload = await response.json().catch(() => ({})) as { code?: string }
      if (response.ok || payload.code === "DOCUMENT_NOT_FOUND") {
        setLetters((current) => current.filter((item) => item.id !== id))
        setMessage(copy.deleted)
      } else {
        setMessage(errorText(payload.code === "DELETE_NOT_AUTHENTICATED" ? "UPLOAD_NOT_AUTHENTICATED" : "DELETE_FAILED"))
      }
    } catch {
      setMessage(copy.errors.DELETE_FAILED)
    } finally {
      setDeletingId(null)
      setConfirmingId(null)
    }
  }

  const disabled = busy !== "idle"
  const picker = (capture: boolean) => (
    <input
      className="sr-only"
      type="file"
      accept={capture ? CAMERA_ACCEPT : ACCEPT}
      {...(capture ? { capture: "environment" as const } : {})}
      disabled={disabled}
      onChange={(event) => {
        void upload(event.target.files?.[0])
        event.target.value = ""
      }}
    />
  )

  if (scanning) {
    return (
      <DocumentScanner
        copy={{ ...scannerCopy[locale], cameraTitle: copy.camera }}
        persist={false}
        onComplete={(pages) => void sendScan(pages)}
        onClose={() => setScanning(false)}
      />
    )
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      <GlassCard hover={false} className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[color:var(--text)]">{copy.title}</h1>
          <p className="mt-1 text-sm text-[color:var(--text-muted)]">{copy.lead}</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <label
            // The live scanner (edge detection, straightening) where the browser
            // has a camera API; otherwise the phone's own camera via the input.
            onClick={(event) => {
              if (disabled || cameraSupport() !== null) return
              event.preventDefault()
              setMessage("")
              setScanning(true)
            }}
            className={pillClassName("accent", cn("min-h-14 cursor-pointer text-base has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--accent)]"))}>
            <Camera className="size-5" aria-hidden="true" />
            {busy === "uploading" ? copy.uploading : busy === "opening" ? copy.opening : copy.camera}
            {picker(true)}
          </label>
          <label className={pillClassName("glass", "min-h-14 cursor-pointer text-base has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--accent)]")}>
            <Upload className="size-5" aria-hidden="true" />
            {copy.file}
            {picker(false)}
          </label>
        </div>
        {message ? <p role="status" aria-live="polite" className="rounded-xl bg-white/70 px-3 py-2 text-sm text-[color:var(--text)]">{message}</p> : null}
      </GlassCard>

      <GlassCard hover={false} className="p-2 sm:p-3">
        {letters.length === 0 ? (
          <p className="px-3 py-4 text-sm text-[color:var(--text-muted)]">{copy.empty}</p>
        ) : (
          <ul className="divide-y divide-white/50">
            {letters.map((letter) => (
              <li key={letter.id} className="flex flex-wrap items-center gap-2 px-2 py-2">
                <Link href={letterHref(letter.id)} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl px-1 hover:bg-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]">
                  <FileText className="size-4 shrink-0 text-[color:var(--accent)]" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-[color:var(--text)]">{letter.original_filename}</span>
                    {letter.created_at ? <span className="block text-xs tabular-nums text-[color:var(--text-muted)]">{dateFormat.format(new Date(letter.created_at))}</span> : null}
                  </span>
                  <Badge tone={letter.explained ? "positive" : "accent"}>{letter.explained ? copy.explained : copy.new}</Badge>
                  <ChevronRight className="size-4 shrink-0 text-[color:var(--text-muted)]" aria-hidden="true" />
                </Link>
                {confirmingId === letter.id ? (
                  <div className="flex w-full flex-wrap items-center justify-end gap-2" role="group" aria-label={copy.confirmDelete}>
                    <p className="mr-auto text-xs text-[color:var(--text-muted)]">{copy.confirmDelete}</p>
                    <PillButton variant="glass" disabled={deletingId === letter.id} onClick={() => setConfirmingId(null)}>{copy.cancel}</PillButton>
                    <PillButton variant="accent" disabled={deletingId === letter.id} onClick={() => void remove(letter.id)}>{deletingId === letter.id ? copy.deleting : copy.delete}</PillButton>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-label={`${copy.delete}: ${letter.original_filename}`}
                    disabled={deletingId !== null}
                    onClick={() => setConfirmingId(letter.id)}
                    className="grid size-11 place-items-center rounded-full text-[color:var(--text-muted)] hover:bg-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-50"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </GlassCard>
    </div>
  )
}
