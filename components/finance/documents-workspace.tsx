"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { FileText, Trash2, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useLanguage } from "@/lib/i18n/language-context"
import { localizedPath } from "@/lib/i18n/routing"

type StoredDocument = {
  id: string
  original_filename: string
  mime_type: string | null
  size_bytes: number | null
  processing_status: string | null
  created_at: string | null
}

const statusLabel: Record<string, { bg: string; de: string }> = {
  uploaded: { bg: "Качено", de: "Hochgeladen" },
  awaiting_analysis: { bg: "В опашка за ръчна проверка", de: "Wartet auf manuelle Prüfung" },
  needs_review: { bg: "Нужна е проверка", de: "Prüfung erforderlich" },
  processed: { bg: "Обработено", de: "Verarbeitet" },
  failed: { bg: "Неуспешно", de: "Fehlgeschlagen" },
  analysis_not_configured: { bg: "Проверката не е конфигурирана", de: "Prüfung nicht konfiguriert" },
}

const errorLabel: Record<string, { bg: string; de: string }> = {
  FILE_TYPE_NOT_ALLOWED: { bg: "Позволени са само PDF, JPG или PNG.", de: "Nur PDF, JPG oder PNG sind erlaubt." },
  FILE_TOO_LARGE: { bg: "Файлът е по-голям от 10 MB.", de: "Die Datei ist größer als 10 MB." },
  FILE_EMPTY: { bg: "Файлът е празен.", de: "Die Datei ist leer." },
  FILE_INVALID_SIGNATURE: { bg: "Файлът не съвпада с очаквания формат.", de: "Die Datei passt nicht zum erwarteten Format." },
  STORAGE_NOT_CONFIGURED: { bg: "Хранилището за документи не е свързано правилно.", de: "Der Dokumentenspeicher ist nicht korrekt verbunden." },
  SCHEMA_NOT_VERIFIED: { bg: "Обработката на документи не е налична в момента.", de: "Die Dokumentenverarbeitung ist derzeit nicht verfügbar." },
  DOCUMENT_NOT_FOUND: { bg: "Документът вече не съществува.", de: "Das Dokument existiert nicht mehr." },
  DELETE_FAILED: { bg: "Документът не можа да бъде изтрит. Опитай пак след малко.", de: "Das Dokument konnte nicht gelöscht werden. Bitte versuche es gleich noch einmal." },
  DELETE_NOT_AUTHENTICATED: { bg: "Влез отново, за да изтриеш документа.", de: "Bitte melde dich erneut an, um das Dokument zu löschen." },
}

export function DocumentsWorkspace({ initialDocuments, loadError }: { initialDocuments: StoredDocument[]; loadError?: string | null }) {
  const { locale, t } = useLanguage()
  const router = useRouter()
  const de = locale === "de"
  const [documents, setDocuments] = useState(initialDocuments)
  const [message, setMessage] = useState(loadError ?? "")
  const [uploading, setUploading] = useState(false)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  function localize(labels: Record<string, { bg: string; de: string }>, code: string) {
    return labels[code]?.[de ? "de" : "bg"] ?? code
  }

  async function upload(file?: File) {
    if (!file) return
    setUploading(true)
    setMessage("")
    const form = new FormData()
    form.append("file", file)
    try {
      const response = await fetch("/api/documents/upload", { method: "POST", body: form })
      const payload = await response.json().catch(() => ({})) as { code?: string; document?: { id: string; name: string; type: string; size: number; status: string } }
      if (!response.ok || !payload.document) {
        setMessage(errorLabel[payload.code ?? ""] ? localize(errorLabel, payload.code ?? "") : (payload.code ?? "UPLOAD_FAILED"))
        return
      }
      setDocuments((current) => [{ id: payload.document!.id, original_filename: payload.document!.name, mime_type: payload.document!.type, size_bytes: payload.document!.size, processing_status: payload.document!.status, created_at: new Date().toISOString() }, ...current])
      setMessage(de ? "Gespeichert. Wir erklären dir den Brief jetzt…" : "Запазено. Сега ти обясняваме писмото…")
      // Upload is the first of the three steps; the explanation is the reason the
      // user came, so it starts right away instead of behind a small link.
      router.push(`${localizedPath("/dashboard", locale)}?view=brief&doc=${payload.document.id}`)
    } catch {
      setMessage("UPLOAD_NETWORK_ERROR")
    } finally {
      setUploading(false)
    }
  }

  async function remove(id: string) {
    setDeletingId(id)
    setMessage("")
    try {
      const response = await fetch(`/api/documents/${id}`, { method: "DELETE" })
      const payload = await response.json().catch(() => ({})) as { code?: string }
      if (response.ok || payload.code === "DOCUMENT_NOT_FOUND") {
        setDocuments((current) => current.filter((item) => item.id !== id))
        setMessage(response.ok
          ? (de ? "Dokument und Datei wurden gelöscht." : "Документът и файлът са изтрити.")
          : localize(errorLabel, "DOCUMENT_NOT_FOUND"))
      } else {
        setMessage(errorLabel[payload.code ?? ""] ? localize(errorLabel, payload.code ?? "") : localize(errorLabel, "DELETE_FAILED"))
      }
    } catch {
      setMessage(localize(errorLabel, "DELETE_FAILED"))
    } finally {
      setDeletingId(null)
      setConfirmingId(null)
    }
  }

  return (
    <section className="paper p-6" aria-labelledby="documents-workspace-title">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{de ? "Dokumente" : "Документи"}</p>
          <h2 id="documents-workspace-title" className="mt-2 text-2xl font-semibold text-foreground">{de ? "Dokumentenbereich" : "Документна зона"}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{de ? "Lade einen Brief hoch, als Foto oder PDF. Wir erklären dir sofort, was er bedeutet, bis wann du handeln musst und was du tun kannst." : "Качи писмо като снимка или PDF. Веднага ти обясняваме какво означава, до кога трябва да действаш и какво да направиш."}</p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
          <Upload className="size-4" aria-hidden="true" />{uploading ? (de ? "Wird hochgeladen…" : "Качване…") : (de ? "Brief hochladen" : "Качи писмо")}
          <input className="sr-only" type="file" accept="application/pdf,image/jpeg,image/png" disabled={uploading} onChange={(event) => upload(event.target.files?.[0])} />
        </label>
      </div>
      {message && <p role="status" className="paper paper-inset mt-5 p-3 text-sm text-muted-foreground">{message}</p>}
      <div className="mt-6 divide-y divide-border border-y border-border">
        {documents.length === 0 ? <p className="py-6 text-sm text-muted-foreground">{de ? "Es wurden noch keine Dokumente hochgeladen." : "Все още няма качени документи."}</p> : documents.map((document) => (
          <div key={document.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-4">
            <div className="flex min-w-0 items-center gap-3"><FileText className="size-4 shrink-0 text-primary" aria-hidden="true" /><div className="min-w-0"><p className="truncate text-sm font-medium text-foreground">{document.original_filename}</p><p className="text-xs text-muted-foreground">{document.size_bytes ? `${Math.round(document.size_bytes / 1024)} KB` : (de ? "Größe unbekannt" : "размерът е неизвестен")}</p></div></div>
            <Link href={`${localizedPath("/dashboard", locale)}?view=brief&doc=${document.id}`} className="shrink-0 text-xs font-semibold text-foreground underline-offset-4 hover:underline">{t.letterExplainer.open}</Link>
            <span className="shrink-0 border border-border px-2 py-1 text-xs text-muted-foreground">{localize(statusLabel, document.processing_status ?? "") === (document.processing_status ?? "") ? (de ? "Hochgeladen" : "Качено") : localize(statusLabel, document.processing_status ?? "")}</span>
            {confirmingId === document.id ? (
              <div className="flex w-full flex-wrap items-center justify-end gap-2" role="group" aria-label={de ? "Löschen bestätigen" : "Потвърди изтриването"}>
                <p className="mr-auto text-xs text-muted-foreground">{de ? "Dokument und Datei endgültig löschen?" : "Да изтрия ли документа и файла завинаги?"}</p>
                <Button type="button" variant="outline" size="sm" disabled={deletingId === document.id} onClick={() => setConfirmingId(null)}>{de ? "Abbrechen" : "Отказ"}</Button>
                <Button type="button" variant="destructive" size="sm" disabled={deletingId === document.id} onClick={() => remove(document.id)}>{deletingId === document.id ? (de ? "Wird gelöscht…" : "Изтриване…") : (de ? "Endgültig löschen" : "Изтрий завинаги")}</Button>
              </div>
            ) : (
              <Button type="button" variant="outline" size="sm" aria-label={`${de ? "Löschen" : "Изтрий"}: ${document.original_filename}`} disabled={deletingId !== null} onClick={() => setConfirmingId(document.id)}>
                <Trash2 className="size-4" aria-hidden="true" />{de ? "Löschen" : "Изтрий"}
              </Button>
            )}
          </div>
        ))}
      </div>
      <Button asChild className="mt-5 h-auto max-w-full whitespace-normal py-2.5 text-center"><Link href={localizedPath("/guide", locale)}>{de ? "Dokument im HORIZON Guide verstehen" : "Разбери документ в HORIZON Guide"}</Link></Button>
    </section>
  )
}
