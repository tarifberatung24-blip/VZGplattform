"use client"

import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { Building2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { normalizeOrganizationName, organizationCopy } from "@/lib/welcome-desk/organization-copy"

/** First-run step for an employer without a company: create it and become its owner. */
export function CreateOrganizationPanel({ locale }: { locale: string }) {
  const copy = locale === "bg" ? organizationCopy.bg : locale === "ro" ? organizationCopy.ro : organizationCopy.de
  const router = useRouter()
  const [name, setName] = useState("")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    if (!normalizeOrganizationName(name)) {
      setError(copy.errors.invalid)
      return
    }
    setPending(true)
    setError(null)
    try {
      const response = await fetch("/api/horizon/welcome-desk/organization", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name }),
      })
      // 409 means the company already exists (double click): just reload into it.
      if (response.ok || response.status === 409) {
        router.refresh()
        return
      }
      setError(
        response.status === 400
          ? copy.errors.invalid
          : response.status === 429
            ? copy.errors.rateLimited
            : response.status >= 500
              ? copy.errors.unavailable
              : copy.errors.failed,
      )
    } catch {
      setError(copy.errors.unavailable)
    }
    setPending(false)
  }

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md items-center px-4 py-12">
      <section className="w-full space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" aria-labelledby="horizon-create-org-title">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700" aria-hidden="true">
            <Building2 className="size-5" />
          </span>
          <h1 id="horizon-create-org-title" className="text-xl font-semibold text-slate-900">{copy.title}</h1>
        </div>
        <p className="text-sm text-slate-600">{copy.intro}</p>
        <form className="space-y-4" onSubmit={submit} noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="horizon-create-org-name">{copy.nameLabel}</Label>
            <Input
              id="horizon-create-org-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={copy.namePlaceholder}
              maxLength={200}
              autoComplete="organization"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "horizon-create-org-error" : undefined}
              required
            />
          </div>
          {error ? <p id="horizon-create-org-error" role="alert" className="text-sm text-red-600">{error}</p> : null}
          <p className="text-xs text-slate-500">{copy.ownerNote}</p>
          <Button type="submit" disabled={pending} className="w-full">{pending ? copy.pending : copy.submit}</Button>
        </form>
      </section>
    </main>
  )
}
