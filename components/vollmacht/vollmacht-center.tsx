"use client"

import { useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CheckCircle2, ExternalLink, FileText, LoaderCircle, MapPin, Search, ShieldAlert, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { EmailConnectionCard } from "@/components/finance/email-connection-card"
import { vollmachtCopy, vollmachtSignatureConsent } from "@/lib/horizon/vollmacht/copy"
import { vollmachtWorkflowCopy } from "@/lib/horizon/vollmacht/workflow-copy"
import { scannerCopy } from "@/lib/horizon/vollmacht/scanner-copy"
import { VollmachtInputMethods } from "@/components/vollmacht/vollmacht-input-methods"
import type { ProfilePrefill } from "@/lib/scanner/profile-prefill"
import { VZG_REPRESENTATIVE } from "@/lib/horizon/vollmacht/representatives"
import { authorityScopes, type ProviderCategory } from "@/lib/horizon/vollmacht/schema"
import { vollmachtMvpCopy } from "@/lib/horizon/vollmacht/mvp-copy"
import { SignaturePad } from "@/components/vollmacht/signature-pad"
import type { EmailConnectionState } from "@/lib/horizon/email/connection"
import type { Locale } from "@/lib/i18n/dictionaries"

type Template = {
  id: string
  template_key: string
  provider_category: ProviderCategory
  provider_key: string | null
  version: number
  legal_text: string
  authority_scope: string[]
  review_status: string
  approved_at: string | null
  expires_at: string | null
}

type VollmachtDocument = {
  id: string
  document_reference: string
  provider_name: string
  provider_category: ProviderCategory
  provider_contact_email?: string | null
  template_version: number
  status: "draft" | "signed" | "revoked"
  document_sha256: string | null
  signed_at: string | null
  send_status: "not_sent" | "ready_to_send" | "sending" | "sent" | "failed" | "blocked" | "provider_unavailable"
  storage_path: string | null
}

type DraftPreview = { id: string; documentReference: string; draftSha256: string; legalText: string; templateVersion: number }
type SearchSource = { title: string; url: string; snippet?: string | null }
type CatalogProvider = { id: string; name: string; category: string }

export function VollmachtCenter({
  locale,
  userEmail,
  templates,
  templatesUnavailable,
  providers,
  documents,
  documentsUnavailable,
  emailConnection,
  profilePrefill,
  initialPurpose,
}: {
  locale: Locale
  userEmail: string
  templates: Template[]
  templatesUnavailable: boolean
  providers: CatalogProvider[]
  documents: VollmachtDocument[]
  documentsUnavailable: boolean
  emailConnection: EmailConnectionState
  profilePrefill: ProfilePrefill
  initialPurpose?: "tarifwechsel" | "kuendigung" | "auskunft"
}) {
  const router = useRouter()
  const copy = vollmachtCopy[locale]
  const signatureConsent = vollmachtSignatureConsent(locale)
  const flow = vollmachtWorkflowCopy[locale]
  const scan = scannerCopy[locale]
  const categoryEntries = Object.entries(copy.categories) as [ProviderCategory, string][]
  const [category, setCategory] = useState<ProviderCategory>("energy")
  const [categoryQuery, setCategoryQuery] = useState(categoryEntries.find(([key]) => key === "energy")?.[1] ?? "")
  const [selectedProviderId, setSelectedProviderId] = useState("")
  const [providerName, setProviderName] = useState("")
  const [selectedTemplateId, setSelectedTemplateId] = useState("")
  const [representativeKind, setRepresentativeKind] = useState<"vzg-consult" | "other">("vzg-consult")
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState("")
  const [activeDraft, setActiveDraft] = useState<DraftPreview | null>(null)
  const [reviewedPdf, setReviewedPdf] = useState(false)
  const [intentConfirmed, setIntentConfirmed] = useState(false)
  const [signatureConfirmed, setSignatureConfirmed] = useState(false)
  const [signatureName, setSignatureName] = useState("")
  const [signaturePng, setSignaturePng] = useState<string | null>(null)
  const [mandatePurpose, setMandatePurpose] = useState<"tarifwechsel" | "kuendigung" | "auskunft">(initialPurpose ?? "auskunft")
  const [gpsConsent, setGpsConsent] = useState(false)
  const [location, setLocation] = useState<{ latitude: number; longitude: number; accuracyM: number } | null>(null)
  const [sourceAnswer, setSourceAnswer] = useState("")
  const [sources, setSources] = useState<SearchSource[]>([])
  const [searching, setSearching] = useState(false)
  const [rows, setRows] = useState(documents)
  const [sendingDocument, setSendingDocument] = useState<VollmachtDocument | null>(null)
  const [recipient, setRecipient] = useState("")
  const [recipientSourceUrl, setRecipientSourceUrl] = useState("")
  const [subject, setSubject] = useState("")
  const [body, setBody] = useState("")
  const [recipientConfirmed, setRecipientConfirmed] = useState(false)
  const [sendConfirmed, setSendConfirmed] = useState(false)
  const [now, setNow] = useState<number | null>(null)

  useEffect(() => setNow(Date.now()), [])
  const mvp = locale === "de" ? vollmachtMvpCopy.de : vollmachtMvpCopy.bg
  const approvedTemplates = now === null ? [] : templates.filter((template) => template.review_status === "approved" && template.approved_at && (!template.expires_at || Date.parse(template.expires_at) > now))
  const categoryTemplates = approvedTemplates.filter((template) => template.provider_category === category)
  const categoryProviders = providers.filter((provider) => provider.category.trim().toLocaleLowerCase() === category)
  const selectedTemplate = categoryTemplates.find((template) => template.id === selectedTemplateId) ?? categoryTemplates[0] ?? null
  const hasTemplatesForCategory = categoryTemplates.length > 0
  const categoryIsValid = categoryEntries.some(([, label]) => label.toLocaleLowerCase(locale) === categoryQuery.trim().toLocaleLowerCase(locale))

  function changeCategory(value: string) {
    setCategoryQuery(value)
    const matched = categoryEntries.find(([, label]) => label.toLocaleLowerCase(locale) === value.trim().toLocaleLowerCase(locale))
    if (matched) {
      setCategory(matched[0])
      setSelectedProviderId("")
      setProviderName("")
      setSelectedTemplateId("")
      setActiveDraft(null)
    }
  }

  function resetReview() {
    setActiveDraft(null)
    setReviewedPdf(false)
    setIntentConfirmed(false)
    setSignatureConfirmed(false)
    setSignatureName("")
    setLocation(null)
    setGpsConsent(false)
  }

  async function createDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const selectedScopes = form.getAll("authorityScope").filter((value): value is string => typeof value === "string")
    if (!categoryIsValid || !hasTemplatesForCategory || !selectedTemplate) {
      setNotice(copy.unavailable)
      return
    }
    if (selectedScopes.length === 0) {
      setNotice(flow.error)
      return
    }
    setBusy(true)
    setNotice("")
    const representative = representativeKind === "vzg-consult"
      ? { kind: "vzg-consult" }
      : {
          kind: "other",
          firstName: String(form.get("representativeFirstName") ?? ""),
          lastName: String(form.get("representativeLastName") ?? ""),
          organization: String(form.get("representativeOrganization") ?? ""),
          address: String(form.get("representativeAddress") ?? ""),
          email: String(form.get("representativeEmail") ?? ""),
          phone: String(form.get("representativePhone") ?? ""),
          }
    const additionalIdentifiers = String(form.get("additionalIdentifiers") ?? "")
      .split(/\r?\n/)
      .map((line) => {
        const separator = line.indexOf(":")
        return separator > 0 ? { label: line.slice(0, separator).trim(), value: line.slice(separator + 1).trim() } : null
      })
      .filter((item): item is { label: string; value: string } => Boolean(item?.label && item.value))
      .slice(0, 8)
    const payload = {
      locale,
      templateId: selectedTemplate.id,
      providerId: selectedProviderId || null,
      providerCategory: category,
      providerName: String(form.get("providerName") ?? ""),
      providerContactEmail: String(form.get("providerContactEmail") ?? ""),
      representative,
      customer: {
        firstName: String(form.get("firstName") ?? ""),
        lastName: String(form.get("lastName") ?? ""),
        birthDate: String(form.get("birthDate") ?? ""),
        street: String(form.get("street") ?? ""),
        postalCode: String(form.get("postalCode") ?? ""),
        city: String(form.get("city") ?? ""),
        email: String(form.get("customerEmail") ?? ""),
        customerNumber: String(form.get("customerNumber") ?? ""),
        contractNumber: String(form.get("contractNumber") ?? ""),
        meterNumber: category === "energy" ? String(form.get("meterNumber") ?? "") : "",
        maloId: category === "energy" ? String(form.get("maloId") ?? "") : "",
        insuranceNumber: String(form.get("insuranceNumber") ?? ""),
        propertyAddress: category === "energy" ? String(form.get("propertyAddress") ?? "") : "",
        taskDescription: String(form.get("taskDescription") ?? ""),
        expiryDate: String(form.get("expiryDate") ?? ""),
        additionalIdentifiers,
      },
      authorityScope: selectedScopes,
      mandatePurpose,
    }
    try {
      const response = await fetch("/api/vollmacht/documents", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) })
      const result = await response.json() as { id?: string; documentReference?: string; draftSha256?: string; legalText?: string; templateVersion?: number; code?: string }
      if (!response.ok || !result.id || !result.draftSha256 || !result.legalText || !result.documentReference || !result.templateVersion) {
        setNotice(result.code === "VOLLMACT_TEMPLATE_NOT_APPROVED" ? copy.unavailable : flow.error)
        return
      }
      setActiveDraft({ id: result.id, documentReference: result.documentReference, draftSha256: result.draftSha256, legalText: result.legalText, templateVersion: result.templateVersion })
      setReviewedPdf(false)
      setIntentConfirmed(false)
      setSignatureConfirmed(false)
      setSignatureName("")
      setNotice(flow.saved)
      const created: VollmachtDocument = {
        id: result.id,
        document_reference: result.documentReference,
        provider_name: payload.providerName,
        provider_category: category,
        provider_contact_email: payload.providerContactEmail || null,
        template_version: result.templateVersion,
        status: "draft",
        document_sha256: null,
        signed_at: null,
        send_status: "not_sent",
        storage_path: null,
      }
      setRows((items) => [created, ...items.filter((item) => item.id !== created.id)])
    } catch {
      setNotice(flow.error)
    } finally {
      setBusy(false)
    }
  }

  async function openDocument(id: string) {
    setNotice("")
    const previewWindow = window.open("about:blank", "_blank")
    if (previewWindow) previewWindow.opener = null
    try {
      const response = await fetch(`/api/vollmacht/documents/${id}`)
      const result = await response.json() as { downloadUrl?: string; document?: { id: string; status: string; documentReference: string; draftSha256: string | null; templateVersion: number; legalText?: string }; code?: string }
      if (!response.ok || !result.downloadUrl || !result.document) throw new Error("document_unavailable")
      if (previewWindow) previewWindow.location.replace(result.downloadUrl)
      else window.location.assign(result.downloadUrl)
      if (result.document.status === "draft" && result.document.draftSha256 && result.document.legalText) {
        setActiveDraft({ id: result.document.id, documentReference: result.document.documentReference, draftSha256: result.document.draftSha256, legalText: result.document.legalText, templateVersion: result.document.templateVersion })
        setReviewedPdf(false)
        setIntentConfirmed(false)
        setSignatureConfirmed(false)
        setSignatureName("")
      }
    } catch {
      previewWindow?.close()
      setNotice(flow.error)
    }
  }

  async function markReady(id: string) {
    setBusy(true)
    const response = await fetch(`/api/vollmacht/documents/${id}/ready`, { method: "POST" })
    const result = await response.json().catch(() => null) as { sendStatus?: string } | null
    setBusy(false)
    if (result?.sendStatus === "ready_to_send") {
      setRows((items) => items.map((item) => item.id === id ? { ...item, send_status: "ready_to_send" } : item))
      setNotice(mvp.readyDone)
    }
  }

  async function uploadWetInk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeDraft) return
    const data = new FormData(event.currentTarget)
    data.set("signatureName", signatureName)
    setBusy(true)
    const response = await fetch(`/api/vollmacht/documents/${activeDraft.id}/wet-ink`, { method: "POST", body: data })
    const result = await response.json().catch(() => null) as { status?: string; sha256?: string } | null
    setBusy(false)
    if (result?.status === "signed" && result.sha256) {
      setRows((items) => items.map((item) => item.id === activeDraft.id ? { ...item, status: "signed", document_sha256: result.sha256 ?? null } : item))
      setActiveDraft(null)
      setNotice(flow.signatureSaved)
    }
  }

  async function signDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeDraft || !reviewedPdf || !intentConfirmed || !signatureConfirmed || !signaturePng) return
    setBusy(true)
    setNotice("")
    try {
      const response = await fetch(`/api/vollmacht/documents/${activeDraft.id}/sign`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ locale, reviewedSha256: activeDraft.draftSha256, signatureName, signaturePng, consentConfirmed: true, signatureConfirmed: true, locationConsent: Boolean(location && gpsConsent), location: location && gpsConsent ? location : undefined }),
      })
      const result = await response.json() as { status?: string; code?: string; signedAt?: string; sha256?: string }
      if (!response.ok || result.status !== "signed" || !result.signedAt || !result.sha256) throw new Error(result.code ?? "sign_failed")
      setRows((items) => items.map((item) => item.id === activeDraft.id ? { ...item, status: "signed", signed_at: result.signedAt ?? null, document_sha256: result.sha256 ?? null } : item))
      setActiveDraft(null)
      setNotice(flow.signatureSaved)
      router.refresh()
    } catch {
      setNotice(flow.error)
    } finally {
      setBusy(false)
    }
  }

  function addLocationEvidence() {
    if (!gpsConsent || !navigator.geolocation) {
      setNotice(flow.error)
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude, accuracyM: position.coords.accuracy })
        setNotice(flow.gpsStatus)
      },
      () => setNotice(flow.error),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 },
    )
  }

  async function searchOfficialSources() {
    const form = document.getElementById("vollmacht-provider-form") as HTMLFormElement | null
    if (!form) return
    const providerName = String(new FormData(form).get("providerName") ?? "").trim()
    if (!providerName) {
      setNotice(flow.error)
      return
    }
    setSearching(true)
    setSources([])
    setSourceAnswer("")
    setNotice("")
    try {
      const question = flow.searchPrompt.replace("{{provider}}", providerName)
      const response = await fetch("/api/ai/search", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question, locale }) })
      const result = await response.json() as { answer?: string; sources?: SearchSource[] }
      if (!response.ok) throw new Error("search_unavailable")
      setSourceAnswer(result.answer ?? "")
      setSources(result.sources ?? [])
    } catch {
      setNotice(flow.searchUnavailable)
    } finally {
      setSearching(false)
    }
  }

  function startSend(document: VollmachtDocument) {
    const defaultSubject = flow.defaultSubject.replace("{{provider}}", document.provider_name).replace("{{reference}}", document.document_reference)
    const defaultBody = flow.defaultBody.replace("{{customer}}", "")
    setSendingDocument(document)
    setRecipient(document.provider_contact_email ?? "")
    setRecipientSourceUrl("")
    setSubject(defaultSubject)
    setBody(defaultBody)
    setRecipientConfirmed(false)
    setSendConfirmed(false)
    setNotice("")
  }

  async function sendDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!sendingDocument || !recipientConfirmed || !sendConfirmed || !emailConnection.connected) return
    setBusy(true)
    setNotice("")
    try {
      const response = await fetch(`/api/vollmacht/documents/${sendingDocument.id}/send`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ locale, recipientEmail: recipient, recipientSourceUrl, subject, body, recipientConfirmed: true, sendConfirmed: true }),
      })
      const result = await response.json() as { status?: string; code?: string }
      if (result.status === "sent") {
        setNotice(flow.sent)
        setRows((items) => items.map((item) => item.id === sendingDocument.id ? { ...item, send_status: "sent" } : item))
        setSendingDocument(null)
      } else if (result.status === "provider_unavailable") {
        setNotice(flow.sendUnavailable)
      } else if (result.status === "failed") {
        setNotice(flow.sendFailed)
      } else if (result.status === "result_pending") {
        setNotice(flow.sendPending)
      } else {
        setNotice(flow.error)
      }
      router.refresh()
    } catch {
      setNotice(flow.error)
    } finally {
      setBusy(false)
    }
  }

  async function revokeDocument(id: string) {
    if (!window.confirm(flow.confirmRevoke)) return
    setBusy(true)
    try {
      const response = await fetch(`/api/vollmacht/documents/${id}/revoke`, { method: "POST" })
      if (!response.ok) throw new Error("revoke_failed")
      setRows((items) => items.map((item) => item.id === id ? { ...item, status: "revoked" } : item))
      setNotice(flow.revocationNotice)
      router.refresh()
    } catch {
      setNotice(flow.error)
    } finally {
      setBusy(false)
    }
  }

  async function deleteDocument(id: string) {
    if (!window.confirm(flow.confirmDelete)) return
    setBusy(true)
    try {
      const response = await fetch(`/api/vollmacht/documents/${id}`, { method: "DELETE" })
      if (!response.ok) throw new Error("delete_failed")
      setRows((items) => items.filter((item) => item.id !== id))
      if (activeDraft?.id === id) resetReview()
      if (sendingDocument?.id === id) setSendingDocument(null)
      setNotice(flow.removed)
      router.refresh()
    } catch {
      setNotice(flow.error)
    } finally {
      setBusy(false)
    }
  }

  const templateOptions = categoryTemplates

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-7 sm:px-6 sm:py-10">
      <header className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">HORIZON · {copy.freeLabel}</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{copy.protectedTitle}</h1>
        <p className="max-w-3xl text-sm leading-6 text-muted-foreground">{copy.description}</p>
      </header>

      {notice ? <p role="status" className="paper p-4 text-sm leading-6 text-primary">{notice}</p> : null}
      {templatesUnavailable ? <p role="status" className="paper p-4 text-sm text-muted-foreground">{flow.templateUnavailable}</p> : null}

      <VollmachtInputMethods
        copy={scan}
        profile={profilePrefill}
        formId="vollmacht-provider-form"
        scopes={authorityScopes.map((scope) => ({ value: scope, label: flow.scopes[scope] }))}
      />

      <section className="paper space-y-6 p-5 sm:p-7" aria-labelledby="vollmacht-form-title">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{copy.freeLabel}</p>
          <h2 id="vollmacht-form-title" className="mt-2 text-2xl font-semibold">{copy.start}</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{copy.providerPlaceholder}</p>
        </div>
        <form id="vollmacht-provider-form" onSubmit={createDraft} className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="provider-category">{copy.providerCategory}</Label>
              <select id="provider-category" value={categoryQuery} onChange={(event) => changeCategory(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" required>
                {categoryEntries.map(([key, label]) => <option key={key} value={label}>{label}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="provider-id">{copy.providerCatalogLabel}</Label>
              <select id="provider-id" value={selectedProviderId} onChange={(event) => {
                const id = event.target.value
                setSelectedProviderId(id)
                setProviderName(providers.find((provider) => provider.id === id)?.name ?? "")
              }} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="">{copy.providerManualLabel}</option>
                {categoryProviders.map((provider) => <option key={provider.id} value={provider.id}>{provider.name}</option>)}
              </select>
              <Label htmlFor="provider-name">{copy.providerName}</Label>
              <Input id="provider-name" name="providerName" value={providerName} onChange={(event) => {
                setProviderName(event.target.value)
                setSelectedProviderId("")
              }} required maxLength={240} autoComplete="organization" />
            </div>
            <Field id="provider-contact-email" name="providerContactEmail" label={flow.recipient} type="email" autoComplete="email" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="representative-kind">{copy.representative}</Label>
              <select id="representative-kind" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={representativeKind} onChange={(event) => setRepresentativeKind(event.target.value as "vzg-consult" | "other")}>
                <option value="vzg-consult">{flow.representativeVzg}</option>
                <option value="other">{flow.representativeOther}</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="template-id">{flow.template}</Label>
              <select id="template-id" name="templateId" value={selectedTemplate?.id ?? ""} onChange={(event) => setSelectedTemplateId(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" disabled={!hasTemplatesForCategory} required>
                {templateOptions.length ? templateOptions.map((template) => <option key={template.id} value={template.id}>{template.template_key} · v{template.version}</option>) : <option value="">{flow.templateDraft}</option>}
              </select>
            </div>
          </div>

          {representativeKind === "vzg-consult" ? (
            <div className="rounded-xl border border-border bg-secondary/40 p-4">
              <p className="font-medium">{VZG_REPRESENTATIVE.name} · {VZG_REPRESENTATIVE.organization}</p>
              <p className="mt-2 text-sm text-muted-foreground">{flow.representativeDetails}: {VZG_REPRESENTATIVE.address}</p>
              <p className="mt-1 text-sm text-muted-foreground">{flow.emailAddress}: {VZG_REPRESENTATIVE.email} · {flow.phone}: {VZG_REPRESENTATIVE.phone}</p>
            </div>
          ) : (
            <fieldset className="grid gap-4 rounded-xl border border-border p-4 sm:grid-cols-2">
              <legend className="px-1 text-sm font-medium">{flow.representativeDetails}</legend>
              <Field id="representative-first-name" name="representativeFirstName" label={copy.firstName} required autoComplete="given-name" />
              <Field id="representative-last-name" name="representativeLastName" label={copy.lastName} required autoComplete="family-name" />
              <Field id="representative-organization" name="representativeOrganization" label={flow.organization} autoComplete="organization" />
              <Field id="representative-address" name="representativeAddress" label={flow.address} required autoComplete="street-address" />
              <Field id="representative-email" name="representativeEmail" label={flow.emailAddress} required type="email" autoComplete="email" />
              <Field id="representative-phone" name="representativePhone" label={flow.phone} required type="tel" autoComplete="tel" />
            </fieldset>
          )}

          <fieldset className="grid gap-4 rounded-xl border border-border p-4 sm:grid-cols-2">
            <legend className="px-1 text-sm font-medium">{copy.customerDetails}</legend>
            <Field id="customer-first-name" name="firstName" label={copy.firstName} required autoComplete="given-name" />
            <Field id="customer-last-name" name="lastName" label={copy.lastName} required autoComplete="family-name" />
            <Field id="customer-email" name="customerEmail" label={copy.customerEmail} required type="email" defaultValue={userEmail} autoComplete="email" />
            <Field id="customer-birth-date" name="birthDate" label={copy.birthDate} placeholder={copy.datePlaceholder} />
            <Field id="customer-street" name="street" label={copy.street} required autoComplete="street-address" />
            <Field id="customer-postal-code" name="postalCode" label={copy.postalCode} required autoComplete="postal-code" />
            <Field id="customer-city" name="city" label={copy.city} required autoComplete="address-level2" />
            {category === "energy" ? <>
              <Field id="property-address" name="propertyAddress" label={copy.propertyAddress} />
              <Field id="meter-number" name="meterNumber" label={copy.meterNumber} />
              <Field id="malo-id" name="maloId" label={copy.maloId} />
            </> : null}
            {category === "telecom" ? <>
              <Field id="task-description" name="taskDescription" label={copy.taskDescription} />
              <Field id="expiry-date" name="expiryDate" label={copy.expiryDate} placeholder={copy.datePlaceholder} />
            </> : null}
            {category === "authorities" ? <>
              <Field id="insurance-number" name="insuranceNumber" label={copy.insuranceNumber} />
            </> : null}
            <details className="sm:col-span-2">
              <summary className="cursor-pointer text-sm font-medium text-primary">{copy.optionalFields}</summary>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field id="customer-number" name="customerNumber" label={copy.customerNumber} />
                <Field id="contract-number" name="contractNumber" label={copy.contractNumber} />
                <div className="space-y-2 sm:col-span-2"><Label htmlFor="additional-identifiers">{flow.additionalIdentifiers}</Label><textarea id="additional-identifiers" name="additionalIdentifiers" rows={2} placeholder={flow.identifierHint} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm leading-6 outline-none focus-visible:ring-2 focus-visible:ring-ring" /></div>
              </div>
            </details>
          </fieldset>

          <fieldset key={selectedTemplate?.id ?? "no-template"} className="space-y-3 rounded-xl border border-border p-4">
            <legend className="px-1 text-sm font-medium">{flow.scopeTitle}</legend>
            <label className="block text-sm font-medium" htmlFor="mandate-purpose">{mvp.purpose}
              <select id="mandate-purpose" value={mandatePurpose} onChange={(event) => setMandatePurpose(event.target.value as "tarifwechsel" | "kuendigung" | "auskunft")} className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                {(Object.keys(mvp.purposes) as Array<keyof typeof mvp.purposes>).map((key) => <option key={key} value={key}>{mvp.purposes[key]}</option>)}
              </select>
            </label>
            {authorityScopes.map((scope) => {
              const allowed = selectedTemplate?.authority_scope.includes(scope) ?? false
              return <label key={scope} className={`flex items-start gap-3 text-sm leading-5 ${allowed ? "" : "hidden"}`}>
                <input type="checkbox" name="authorityScope" value={scope} defaultChecked={allowed} disabled={!allowed} className="mt-1 size-4 accent-primary" />
                <span>{flow.scopes[scope]}</span>
              </label>
            })}
          </fieldset>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={busy || !categoryIsValid || !hasTemplatesForCategory || !selectedTemplate}>
              {busy ? <LoaderCircle className="mr-2 size-4 animate-spin" aria-hidden="true" /> : <FileText className="mr-2 size-4" aria-hidden="true" />}
              {copy.continue}
            </Button>
            <Button type="button" variant="ghost" disabled={searching} onClick={() => void searchOfficialSources()}>
              {searching ? <LoaderCircle className="mr-2 size-4 animate-spin" aria-hidden="true" /> : <Search className="mr-2 size-4" aria-hidden="true" />}
              {flow.searchContacts}
            </Button>
          </div>
          {!hasTemplatesForCategory ? <p role="status" className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm leading-6 text-amber-800 dark:text-amber-200">{copy.unavailable}</p> : null}
          {sourceAnswer || sources.length ? <div className="rounded-xl border border-border p-4">
            <p className="text-sm font-semibold">{flow.sources}</p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">{flow.sourceWarning}</p>
            {sourceAnswer ? <p className="mt-3 whitespace-pre-wrap text-sm leading-6">{sourceAnswer}</p> : null}
            {sources.map((source) => <a key={source.url} className="mt-3 flex items-start gap-2 text-sm text-primary hover:underline" href={source.url} target="_blank" rel="noreferrer"><ExternalLink className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><span>{source.title}<span className="block break-all text-xs text-muted-foreground">{source.url}</span></span></a>)}
          </div> : null}
        </form>
      </section>

      {activeDraft ? <section className="paper space-y-5 p-5 sm:p-7" aria-labelledby="vollmacht-review-title">
        <div>
          <h2 id="vollmacht-review-title" className="text-xl font-semibold">{flow.review}</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{flow.reviewText}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-4">
          <Button type="button" variant="outline" onClick={() => void openDocument(activeDraft.id)}><FileText className="mr-2 size-4" aria-hidden="true" />{flow.download}</Button>
          <span className="break-all text-xs text-muted-foreground">{flow.previewHash}: {activeDraft.draftSha256}</span>
        </div>
        <article className="max-h-[32rem] overflow-y-auto rounded-xl border border-border bg-white p-5 text-slate-900 shadow-inner sm:p-8" aria-label={flow.review}>
          <h3 className="text-center text-xl font-bold">{flow.documentTitle}</h3>
          <pre className="mt-6 whitespace-pre-wrap break-words font-sans text-sm leading-7">{activeDraft.legalText}</pre>
          <p className="mt-6 border-t border-slate-200 pt-4 text-xs leading-5 text-slate-600">{copy.disclaimer}</p>
          <p className="mt-3 text-xs leading-5 text-slate-600">{mvp.ses}</p>
          <p className="mt-2 text-xs leading-5 text-slate-600">{mvp.gdpr}</p>
          <p className="mt-2 text-xs leading-5 text-slate-600">{mvp.ai}</p>
        </article>
        <form onSubmit={signDocument} className="space-y-4">
          <label className="flex items-start gap-3 text-sm leading-6"><input type="checkbox" checked={reviewedPdf} onChange={(event) => setReviewedPdf(event.target.checked)} className="mt-1 size-4 accent-primary" required /><span>{flow.reviewedPdf}</span></label>
          <label className="flex items-start gap-3 text-sm leading-6"><input type="checkbox" checked={intentConfirmed} onChange={(event) => setIntentConfirmed(event.target.checked)} className="mt-1 size-4 accent-primary" required /><span>{signatureConsent.text}</span></label>
          <div className="space-y-2"><Label htmlFor="signature-name">{flow.signatureName}</Label><Input id="signature-name" value={signatureName} onChange={(event) => setSignatureName(event.target.value)} autoComplete="name" required minLength={3} maxLength={201} /></div>
          <SignaturePad label={mvp.draw} clearLabel={mvp.clear} onChange={setSignaturePng} />
          <label className="flex items-start gap-3 text-sm leading-6"><input type="checkbox" checked={signatureConfirmed} onChange={(event) => setSignatureConfirmed(event.target.checked)} className="mt-1 size-4 accent-primary" required /><span>{flow.signatureConsent}</span></label>
          <details className="rounded-xl border border-border p-4">
            <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium text-primary"><MapPin className="size-4 shrink-0" aria-hidden="true" />{flow.gpsOptional}</summary>
            <p className="mt-3 flex items-start gap-2 text-sm leading-6 text-muted-foreground">{flow.gpsExplanation}</p>
            <label className="mt-3 flex items-start gap-3 text-sm leading-6"><input type="checkbox" checked={gpsConsent} onChange={(event) => { setGpsConsent(event.target.checked); if (!event.target.checked) setLocation(null) }} className="mt-1 size-4 accent-primary" /><span>{flow.gpsConsent}</span></label>
            <Button type="button" variant="outline" className="mt-3" disabled={!gpsConsent || Boolean(location)} onClick={addLocationEvidence}>{flow.gpsAction}</Button>
          </details>
          <Button type="submit" disabled={busy || !reviewedPdf || !intentConfirmed || !signatureConfirmed || !signaturePng || signatureName.trim().length < 3}>
            {busy ? <LoaderCircle className="mr-2 size-4 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="mr-2 size-4" aria-hidden="true" />}
            {busy ? flow.signing : flow.sign}
          </Button>
        </form>
        <form onSubmit={uploadWetInk} className="space-y-3 rounded-xl border border-border p-4">
          <p className="text-sm font-medium">{mvp.wetInk}</p>
          <p className="text-sm leading-6 text-muted-foreground">{mvp.wetInkHint}</p>
          <input name="file" type="file" accept="application/pdf,image/jpeg,image/png" required className="block w-full text-sm" />
          <Button type="submit" variant="outline" disabled={busy || signatureName.trim().length < 3}>{mvp.wetInk}</Button>
        </form>
      </section> : null}

      <section className="paper space-y-4 p-5 sm:p-7" aria-labelledby="vollmacht-documents-title">
        <div className="flex items-center justify-between gap-3"><h2 id="vollmacht-documents-title" className="text-xl font-semibold">{flow.documents}</h2><Link href={`/${locale}/vollmacht/organisation`} className="text-xs text-primary">{mvp.advisorTitle}</Link></div>
        {documentsUnavailable ? <p role="status" className="text-sm text-muted-foreground">{flow.templateUnavailable}</p> : rows.length === 0 ? <p className="text-sm text-muted-foreground">{flow.noDocuments}</p> : <div className="divide-y divide-border">
          {rows.map((item) => <article key={item.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-medium">{item.provider_name} · {item.document_reference}</p>
              <p className="mt-1 text-sm text-muted-foreground">{flow.version} {item.template_version} · {item.status === "draft" ? flow.statusDraft : item.status === "revoked" ? flow.revoked : `${flow.signedAt}: ${item.signed_at ? new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "bg-BG", { timeZone: "Europe/Berlin", dateStyle: "medium" }).format(new Date(item.signed_at)) : "—"}`}</p>
              <p className="mt-1 text-xs text-muted-foreground">{item.send_status === "ready_to_send" ? mvp.readyDone : item.send_status === "sent" ? flow.sent : item.send_status === "sending" ? flow.sendPending : item.send_status === "not_sent" ? flow.statusUnsent : item.send_status === "provider_unavailable" ? flow.sendUnavailable : flow.sendFailed}</p>
              {item.document_sha256 ? <p className="mt-1 break-all font-mono text-[11px] text-muted-foreground">{flow.verificationHash}: {item.document_sha256}</p> : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => void openDocument(item.id)}>{flow.download}</Button>
              {item.status === "signed" && item.send_status === "not_sent" ? <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void markReady(item.id)}>{mvp.ready}</Button> : null}
              {item.status === "signed" ? <Button type="button" variant="outline" size="sm" onClick={() => startSend(item)}>{flow.send}</Button> : null}
              {item.status === "signed" ? <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void revokeDocument(item.id)}>{flow.revoke}</Button> : null}
              <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void deleteDocument(item.id)}><Trash2 className="mr-1 size-4" aria-hidden="true" />{flow.remove}</Button>
            </div>
          </article>)}
        </div>}
      </section>

      {sendingDocument ? <section className="paper space-y-5 p-5 sm:p-7" aria-labelledby="vollmacht-send-title">
        <div><h2 id="vollmacht-send-title" className="text-xl font-semibold">{flow.send}</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{flow.sourceWarning}</p></div>
        {emailConnection.connected && emailConnection.email ? <p className="rounded-lg border border-success/20 bg-success/5 p-3 text-sm"><span className="font-medium">{flow.sender}: </span>{emailConnection.email}</p> : <div className="space-y-3"><EmailConnectionCard locale={locale} {...emailConnection} returnTo={`/${locale}/konto/vollmacht`} /><Button asChild variant="outline"><Link href={`/${locale}/konto/integrationen/email`}>{flow.emailSettings}</Link></Button></div>}
        <form onSubmit={sendDocument} className="space-y-4">
          <div className="space-y-2"><Label htmlFor="recipient-email">{flow.recipient}</Label><Input id="recipient-email" type="email" autoComplete="email" value={recipient} onChange={(event) => setRecipient(event.target.value)} required maxLength={254} /></div>
          <div className="space-y-2"><Label htmlFor="recipient-source">{flow.sourceUrl}</Label><Input id="recipient-source" type="url" inputMode="url" value={recipientSourceUrl} onChange={(event) => setRecipientSourceUrl(event.target.value)} required /></div>
          <div className="space-y-2"><Label htmlFor="send-subject">{flow.subject}</Label><Input id="send-subject" value={subject} onChange={(event) => setSubject(event.target.value)} required maxLength={180} /></div>
          <div className="space-y-2"><Label htmlFor="send-body">{flow.body}</Label><textarea id="send-body" value={body} onChange={(event) => setBody(event.target.value)} required maxLength={6000} rows={7} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm leading-6 outline-none focus-visible:ring-2 focus-visible:ring-ring" /></div>
          <p className="rounded-lg border border-border p-3 text-sm"><span className="font-medium">{flow.attachment}: </span>{sendingDocument.document_reference}.pdf</p>
          <label className="flex items-start gap-3 text-sm leading-6"><input type="checkbox" checked={recipientConfirmed} onChange={(event) => setRecipientConfirmed(event.target.checked)} className="mt-1 size-4 accent-primary" required /><span>{flow.recipientConsent}</span></label>
          <label className="flex items-start gap-3 text-sm leading-6"><input type="checkbox" checked={sendConfirmed} onChange={(event) => setSendConfirmed(event.target.checked)} className="mt-1 size-4 accent-primary" required /><span>{flow.sendConsent}</span></label>
          <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy || !emailConnection.connected || !recipientConfirmed || !sendConfirmed}>{busy ? <LoaderCircle className="mr-2 size-4 animate-spin" aria-hidden="true" /> : null}{busy ? flow.sending : flow.send}</Button><Button type="button" variant="outline" onClick={() => setSendingDocument(null)}>{flow.cancel}</Button></div>
        </form>
      </section> : null}

      <p className="flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/5 p-4 text-sm leading-6 text-muted-foreground"><ShieldAlert className="mt-1 size-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />{copy.disclaimer} {flow.privacy}</p>
    </main>
  )
}

function Field({ id, name, label, required, type = "text", autoComplete, defaultValue, inputMode, maxLength, placeholder }: {
  id: string
  name: string
  label: string
  required?: boolean
  type?: string
  autoComplete?: string
  defaultValue?: string
  inputMode?: "numeric" | "text" | "email" | "tel" | "url"
  maxLength?: number
  placeholder?: string
}) {
  return <div className="space-y-2"><Label htmlFor={id}>{label}</Label><Input id={id} name={name} type={type} required={required} autoComplete={autoComplete} defaultValue={defaultValue} inputMode={inputMode} maxLength={maxLength} placeholder={placeholder} /></div>
}
