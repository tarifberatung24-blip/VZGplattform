"use client"

import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import type { DocumentIntakeState } from "@/lib/horizon/intake/document-actions"
import { CASE_DOCUMENT_MAX_BYTES } from "@/lib/horizon/intake/document"
import { storageUnavailable } from "@/lib/guide/shared-errors"

const initialState: DocumentIntakeState = { error: null, ok: false }

/**
 * P6 file intake: the single interactive upload field for a document or image.
 *
 * The only upload affordance on this surface is the file picker — no kind
 * selection, no drag-and-drop, no paste, no alternative transport. Every failure
 * code the action can return has its own localized message — a raw storage or
 * database error is never shown.
 */
export function DocumentIntakeForm({ caseId, locale }: { caseId: string; locale: string }) {
  const router = useRouter()
  const [state, setState] = useState<DocumentIntakeState>(initialState)
  const [pending, setPending] = useState(false)
  const de = locale === "de"
  const maxMb = Math.round(CASE_DOCUMENT_MAX_BYTES / (1024 * 1024))

  const copy = de
    ? {
        label: "Datei anhängen",
        submit: "Anhängen",
        pending: "Wird angehängt …",
        ok: "Angehängt.",
        missingFile: "Bitte eine Datei auswählen.",
        missingCase: "Vorgang nicht gefunden.",
        empty: "Die Datei ist leer.",
        tooLarge: `Die Datei ist zu groß (max. ${maxMb} MB).`,
        typeNotAllowed: "Dieser Dateityp wird nicht unterstützt (PDF, JPEG, PNG).",
        invalidSignature: "Die Datei entspricht nicht ihrem angegebenen Typ.",
        invalidName: "Der Dateiname ist ungültig.",
        caseNotFound: "Vorgang nicht gefunden.",
        unauthorized: "Anmeldung erforderlich.",
        storage: storageUnavailable.de,
        uploadFailed: "Anhängen fehlgeschlagen. Bitte erneut versuchen.",
      }
    : {
        label: "Прикачи файл",
        submit: "Прикачи",
        pending: "Прикачва се …",
        ok: "Прикачено.",
        missingFile: "Моля, избери файл.",
        missingCase: "Случаят не е намерен.",
        empty: "Файлът е празен.",
        tooLarge: `Файлът е твърде голям (макс. ${maxMb} MB).`,
        typeNotAllowed: "Този тип файл не се поддържа (PDF, JPEG, PNG).",
        invalidSignature: "Файлът не съответства на посочения тип.",
        invalidName: "Името на файла е невалидно.",
        caseNotFound: "Случаят не е намерен.",
        unauthorized: "Изисква се вход.",
        storage: storageUnavailable.bg,
        uploadFailed: "Прикачването не успя. Опитай отново.",
      }

  const errorText = (() => {
    switch (state.error) {
      case null:
        return null
      case "missing_file":
        return copy.missingFile
      case "missing_case":
        return copy.missingCase
      case "FILE_EMPTY":
        return copy.empty
      case "FILE_TOO_LARGE":
        return copy.tooLarge
      case "FILE_TYPE_NOT_ALLOWED":
        return copy.typeNotAllowed
      case "FILE_INVALID_SIGNATURE":
        return copy.invalidSignature
      case "FILE_NAME_INVALID":
        return copy.invalidName
      case "CASE_NOT_FOUND":
        return copy.caseNotFound
      case "UNAUTHORIZED":
        return copy.unauthorized
      case "STORAGE_NOT_CONFIGURED":
        return copy.storage
      case "UPLOAD_FAILED":
        return copy.uploadFailed
      default:
        return copy.uploadFailed
    }
  })()

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setPending(true)
    setState(initialState)
    try {
      const data = new FormData(form)
      const response = await fetch(`/api/horizon/cases/${caseId}/documents`, {
        method: "POST",
        body: data,
      })
      const payload = await response.json().catch(() => null) as DocumentIntakeState | null
      const nextState: DocumentIntakeState = payload && typeof payload.ok === "boolean"
        ? payload
        : { error: "UPLOAD_FAILED" as const, ok: false }
      setState(nextState)
      if (nextState.ok) {
        form.reset()
        router.refresh()
      }
    } catch {
      setState({ error: "UPLOAD_FAILED", ok: false })
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={upload} className="space-y-3">

      <div>
        <label htmlFor="document-intake-file" className="text-xs font-medium">
          {copy.label}
        </label>
        <input
          id="document-intake-file"
          name="file"
          type="file"
          accept="application/pdf,image/jpeg,image/png"
          className="mt-1 block w-full text-xs file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-1.5 file:text-xs file:font-medium"
        />
      </div>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-60"
        >
          {pending ? copy.pending : copy.submit}
        </button>
        {state.ok ? (
          <p role="status" className="text-xs text-muted-foreground">
            {copy.ok}
          </p>
        ) : null}
      </div>

      {errorText ? (
        <p role="alert" className="text-xs text-destructive">
          {errorText}
        </p>
      ) : null}
    </form>
  )
}
