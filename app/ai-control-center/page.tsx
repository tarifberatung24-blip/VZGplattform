"use client"

import { useCallback, useEffect, useState } from "react"

type Provider = {
  id: string
  label: string
  configured: boolean
  local: boolean
  protocol: string
  baseUrlConfigured: boolean
  credentialConfigured: boolean
  modelHint: string | null
}
type CustomProvider = {
  id: string
  label: string
  protocol: string
  baseUrl: string
  modelHint: string | null
  enabled: boolean
  createdAt: string | null
}
type TestResult = { ok: boolean; models: string[]; latencyMs: number }
type Credential = { provider: string; modelHint: string | null; enabled: boolean; hasKey: boolean; updatedAt: string }

const copy: Record<string, { title: string; description: string }> = {
  ollama: { title: "Ollama", description: "Локални модели чрез Ollama REST API." },
  openai: { title: "OpenAI", description: "Облачни модели чрез OpenAI API." },
  anthropic: { title: "Anthropic Claude", description: "Claude модели чрез Anthropic Messages API." },
  openrouter: { title: "OpenRouter", description: "Единен достъп до множество външни модели." },
  hermes: { title: "Hermes Agent", description: "Self-hosted OpenAI-compatible модел. При студен старт GPU се събужда с 503." },
  "lm-studio": { title: "LM Studio", description: "Локален inference сървър за модели." },
  vllm: { title: "vLLM", description: "Високопроизводителен inference сървър." },
}

const protocolLabels: Record<string, string> = {
  openai: "OpenAI-compatible",
  anthropic: "Anthropic Messages",
  ollama: "Ollama REST",
}

const emptyForm = { id: "", label: "", protocol: "openai", baseUrl: "", modelHint: "" }

function providerTestMessage(code: string): string {
  if (code === "PROVIDER_WARMING") return "Моделът се събужда. Пуснете проверката пак след малко."
  if (code === "PROVIDER_NOT_PROVISIONED") return "Моделът не е пуснат (PROVIDER_NOT_PROVISIONED)."
  if (code === "PROVIDER_UNAUTHORIZED") return "Ключът е отказан (PROVIDER_UNAUTHORIZED)."
  return code
}

export default function AiControlCenterPage() {
  const [providers, setProviders] = useState<Provider[]>([])
  const [custom, setCustom] = useState<CustomProvider[]>([])
  const [removed, setRemoved] = useState<string[]>([])
  const [results, setResults] = useState<Record<string, TestResult | { error: string }>>({})
  const [loading, setLoading] = useState<string | null>(null)
  const [pageError, setPageError] = useState("")
  const [loaded, setLoaded] = useState(false)
  const [credentials, setCredentials] = useState<Record<string, Credential>>({})
  const [draftKeys, setDraftKeys] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState<string | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ ...emptyForm })
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(async () => {
    setPageError("")
    try {
      const response = await fetch("/api/horizon/ai-connect", { cache: "no-store" })
      if (response.status === 401 || response.status === 403) throw new Error("Нямате администраторски достъп.")
      if (!response.ok) throw new Error("Неуспешно зареждане на доставчиците.")
      const data = await response.json()
      setProviders(data.providers ?? [])

      const customResponse = await fetch("/api/horizon/ai-providers", { cache: "no-store" })
      if (customResponse.ok) {
        const customData = await customResponse.json() as { providers?: CustomProvider[]; removed?: string[] }
        setCustom(customData.providers ?? [])
        setRemoved(customData.removed ?? [])
      }

      const credentialResponse = await fetch("/api/horizon/ai-credentials", { cache: "no-store" })
      if (credentialResponse.ok) {
        const credentialData = await credentialResponse.json() as { credentials?: Credential[] }
        setCredentials(Object.fromEntries((credentialData.credentials ?? []).map((item) => [item.provider, item])))
      }
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Възникна грешка.")
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  async function addProvider() {
    setBusy(true)
    setPageError("")
    try {
      const response = await fetch("/api/horizon/ai-providers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "add", ...form, modelHint: form.modelHint || null }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.code ?? "PROVIDER_SAVE_FAILED")
      setForm({ ...emptyForm })
      setShowAdd(false)
      await refresh()
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "PROVIDER_SAVE_FAILED")
    } finally {
      setBusy(false)
    }
  }

  async function removeProvider(id: string, label: string, builtIn: boolean) {
    const message = builtIn
      ? `Да премахна ли доставчика „${label}“? Той ще изчезне от конзолата и runtime-ът ще спре да го използва; запазеният ключ се изтрива.`
      : `Да премахна ли доставчика „${label}“ и запазения му ключ?`
    if (typeof window !== "undefined" && !window.confirm(message)) return
    setBusy(true)
    setPageError("")
    try {
      const response = await fetch("/api/horizon/ai-providers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "remove", id }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.code ?? "PROVIDER_DELETE_FAILED")
      await refresh()
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "PROVIDER_DELETE_FAILED")
    } finally {
      setBusy(false)
    }
  }

  async function restoreProvider(id: string, label: string) {
    if (typeof window !== "undefined" && !window.confirm(`Да върна ли доставчика „${label}“?`)) return
    setBusy(true)
    setPageError("")
    try {
      const response = await fetch("/api/horizon/ai-providers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "restore", id }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.code ?? "PROVIDER_RESTORE_FAILED")
      await refresh()
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "PROVIDER_RESTORE_FAILED")
    } finally {
      setBusy(false)
    }
  }

  async function saveCredential(id: string) {
    setSaving(id)
    try {
      const response = await fetch("/api/horizon/ai-credentials", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ provider: id, apiKey: draftKeys[id] || undefined, modelHint: credentials[id]?.modelHint ?? null, enabled: true }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.code ?? "CREDENTIAL_SAVE_FAILED")
      setDraftKeys((current) => ({ ...current, [id]: "" }))
      await refresh()
    } catch (error) { setPageError(error instanceof Error ? error.message : "CREDENTIAL_SAVE_FAILED") }
    finally { setSaving(null) }
  }

  async function deleteCredential(id: string) {
    setSaving(id)
    try {
      const response = await fetch("/api/horizon/ai-credentials", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ provider: id }) })
      if (!response.ok) throw new Error("CREDENTIAL_DELETE_FAILED")
      await refresh()
    } catch (error) { setPageError(error instanceof Error ? error.message : "CREDENTIAL_DELETE_FAILED") }
    finally { setSaving(null) }
  }

  async function testProvider(id: string) {
    setLoading(id)
    setResults((current) => { const next = { ...current }; delete next[id]; return next })
    try {
      const response = await fetch(credentials[id]?.hasKey ? "/api/horizon/ai-credentials/test" : "/api/horizon/ai-connect", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(credentials[id]?.hasKey ? { provider: id } : { action: "test", provider: id }),
      })
      const data = await response.json()
      if (!response.ok) setResults((current) => ({ ...current, [id]: { error: data.code ?? "PROVIDER_CONNECTION_FAILED" } }))
      else setResults((current) => ({ ...current, [id]: data }))
    } catch {
      setResults((current) => ({ ...current, [id]: { error: "NETWORK_ERROR" } }))
    } finally {
      setLoading(null)
    }
  }

  const configuredCount = providers.filter((provider) => provider.configured).length
  const formValid = /^[a-z0-9][a-z0-9-]{1,31}$/.test(form.id) && form.label.trim().length > 0 && form.baseUrl.trim().length > 0

  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl px-5 py-10 md:px-8">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">HORIZON / ADMINISTRATION</p>
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">AI Control Center</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Централизирано управление, откриване на модели и проверка на връзките към AI доставчиците.</p>
        </div>
        <button onClick={() => void refresh()} className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted">Обнови статуса</button>
      </header>

      {pageError && <div role="alert" className="mb-6 rounded-lg border border-red-500/40 bg-red-500/5 p-4 text-sm">{pageError}</div>}
      <section className="mb-7 grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border p-5"><p className="text-xs text-muted-foreground">Вградени доставчици</p><p className="mt-2 text-3xl font-semibold">{providers.length || "—"}</p></div>
        <div className="rounded-xl border p-5"><p className="text-xs text-muted-foreground">Добавени от вас</p><p className="mt-2 text-3xl font-semibold">{loaded ? custom.length : "—"}</p></div>
        <div className="rounded-xl border p-5"><p className="text-xs text-muted-foreground">Конфигурирани</p><p className="mt-2 text-3xl font-semibold">{loaded ? configuredCount : "—"}</p></div>
        <div className="rounded-xl border p-5"><p className="text-xs text-muted-foreground">Проверени в тази сесия</p><p className="mt-2 text-3xl font-semibold">{Object.values(results).filter((result) => "ok" in result && result.ok).length}</p></div>
      </section>

      <section className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Добавени доставчици</h2>
            <p className="mt-1 text-sm text-muted-foreground">Свържи собствен OpenAI-compatible или Anthropic endpoint, без промяна в кода.</p>
          </div>
          <button
            type="button"
            onClick={() => setShowAdd((current) => !current)}
            aria-expanded={showAdd}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            <span aria-hidden className="text-base leading-none">+</span>
            {showAdd ? "Затвори" : "Добави доставчик"}
          </button>
        </div>

        {showAdd && (
          <form
            onSubmit={(event) => { event.preventDefault(); if (formValid) void addProvider() }}
            className="mt-4 grid gap-3 rounded-xl border bg-card p-5 md:grid-cols-2"
          >
            <label className="block text-xs font-medium text-muted-foreground">Идентификатор (slug, латиница)
              <input value={form.id} onChange={(event) => setForm((current) => ({ ...current, id: event.target.value.toLowerCase() }))} placeholder="my-endpoint" className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm" />
            </label>
            <label className="block text-xs font-medium text-muted-foreground">Име
              <input value={form.label} onChange={(event) => setForm((current) => ({ ...current, label: event.target.value }))} placeholder="Моят доставчик" className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm" />
            </label>
            <label className="block text-xs font-medium text-muted-foreground">Протокол
              <select value={form.protocol} onChange={(event) => setForm((current) => ({ ...current, protocol: event.target.value }))} className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm">
                {Object.entries(protocolLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="block text-xs font-medium text-muted-foreground">Базов адрес (https://…)
              <input value={form.baseUrl} onChange={(event) => setForm((current) => ({ ...current, baseUrl: event.target.value }))} placeholder="https://api.example.com/v1" className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm" />
            </label>
            <label className="block text-xs font-medium text-muted-foreground md:col-span-2">Модел по подразбиране (незадължително)
              <input value={form.modelHint} onChange={(event) => setForm((current) => ({ ...current, modelHint: event.target.value }))} placeholder="gpt-4.1-mini" className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm" />
            </label>
            <div className="flex items-center gap-3 md:col-span-2">
              <button type="submit" disabled={busy || !formValid} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-40">{busy ? "Запис…" : "Добави"}</button>
              <button type="button" onClick={() => { setForm({ ...emptyForm }); setShowAdd(false) }} className="rounded-md border px-4 py-2 text-sm">Отказ</button>
              <span className="text-xs text-muted-foreground">Ключът се въвежда след добавяне, в картата на доставчика.</span>
            </div>
          </form>
        )}

        {loaded && custom.length === 0 && !showAdd && (
          <p className="mt-4 rounded-xl border border-dashed p-5 text-sm text-muted-foreground">Още не сте добавили собствен доставчик. Натиснете „+ Добави доставчик“.</p>
        )}

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {custom.map((provider) => {
            const result = results[provider.id]
            const success = result && "ok" in result
            return (
              <article key={provider.id} className="rounded-xl border bg-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold">{provider.label}</h3>
                    <p className="mt-1 font-mono text-xs text-muted-foreground">{provider.id} · {protocolLabels[provider.protocol] ?? provider.protocol}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void removeProvider(provider.id, provider.label, false)}
                    disabled={busy}
                    aria-label={`Премахни ${provider.label}`}
                    title={`Премахни ${provider.label}`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-red-500/40 text-lg leading-none text-red-600 disabled:opacity-40"
                  >
                    −
                  </button>
                </div>
                <dl className="mt-5 grid grid-cols-2 gap-x-3 gap-y-3 text-sm">
                  <div><dt className="text-xs text-muted-foreground">Базов адрес</dt><dd className="mt-1 break-all font-mono text-xs">{provider.baseUrl}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Модел</dt><dd className="mt-1 break-all">{provider.modelHint ?? "Автоматично"}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Личен криптиран ключ</dt><dd className="mt-1">{credentials[provider.id]?.hasKey ? "Запазен · криптиран" : "Няма запазен"}</dd></div>
                </dl>
                <div className="mt-5 space-y-3">
                  <label className="block text-xs font-medium text-muted-foreground">API ключ (стойността не се показва след запис)
                    <input type="password" autoComplete="new-password" value={draftKeys[provider.id] ?? ""} onChange={(event) => setDraftKeys((current) => ({ ...current, [provider.id]: event.target.value }))} placeholder={credentials[provider.id]?.hasKey ? "Въведи нов ключ за ротация" : "Въведи API ключ"} className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm" />
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button disabled={saving === provider.id || (!draftKeys[provider.id]?.trim() && !credentials[provider.id]?.hasKey)} onClick={() => void saveCredential(provider.id)} className="rounded-md border px-3 py-2 text-sm disabled:opacity-40">{saving === provider.id ? "Запис…" : "Запази ключа"}</button>
                    <button disabled={loading === provider.id || !credentials[provider.id]?.hasKey} onClick={() => void testProvider(provider.id)} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-40">{loading === provider.id ? "Проверка…" : "Тествай / открий модели"}</button>
                    {success && <span className="text-xs text-emerald-700">Връзката е успешна · {result.latencyMs} ms</span>}
                    {result && "error" in result && <span role="status" className="text-xs text-red-600">{providerTestMessage(result.error)}</span>}
                  </div>
                  {success && <div className="border-t pt-3"><p className="mb-2 text-xs font-semibold text-muted-foreground">ОТКРИТИ МОДЕЛИ ({result.models.length})</p>{result.models.length ? <div className="flex flex-wrap gap-2">{result.models.map((model) => <span key={model} className="rounded-md bg-muted px-2.5 py-1 text-xs">{model}</span>)}</div> : <p className="text-sm text-muted-foreground">API връзката работи, но не върна модели.</p>}</div>}
                </div>
              </article>
            )
          })}
        </div>
      </section>

      <h2 className="mb-4 text-lg font-semibold">Вградени доставчици</h2>
      <section className="grid gap-4 md:grid-cols-2">
        {providers.map((provider) => {
          const result = results[provider.id]
          const success = result && "ok" in result
          return (
            <article key={provider.id} className="rounded-xl border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div><h3 className="text-lg font-semibold">{copy[provider.id]?.title ?? provider.label}</h3><p className="mt-1 text-sm text-muted-foreground">{copy[provider.id]?.description}</p></div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${provider.configured ? "bg-emerald-500/10 text-emerald-700" : "bg-muted text-muted-foreground"}`}>{provider.configured ? "Конфигуриран" : "Липсва конфигурация"}</span>
                  <button
                    type="button"
                    onClick={() => void removeProvider(provider.id, copy[provider.id]?.title ?? provider.label, true)}
                    disabled={busy}
                    aria-label={`Премахни ${copy[provider.id]?.title ?? provider.label}`}
                    title={`Премахни ${copy[provider.id]?.title ?? provider.label}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-red-500/40 text-lg leading-none text-red-600 disabled:opacity-40"
                  >
                    −
                  </button>
                </div>
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-x-3 gap-y-3 text-sm">
                <div><dt className="text-xs text-muted-foreground">Протокол</dt><dd className="mt-1">{provider.protocol}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Тип</dt><dd className="mt-1">{provider.local ? "Локален / self-hosted" : "Облачен"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">API ключ (environment)</dt><dd className="mt-1">{provider.credentialConfigured ? "Зададен" : "Не е зададен"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Личен криптиран ключ</dt><dd className="mt-1">{credentials[provider.id]?.hasKey ? "Запазен · криптиран" : "Няма запазен"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Предпочитан модел</dt><dd className="mt-1 break-all">{provider.modelHint ?? "Автоматично / незададен"}</dd></div>
              </dl>
              <div className="mt-5 space-y-3">
                <label className="block text-xs font-medium text-muted-foreground">API ключ (стойността не се показва след запис)
                  <input type="password" autoComplete="new-password" value={draftKeys[provider.id] ?? ""} onChange={(event) => setDraftKeys((current) => ({ ...current, [provider.id]: event.target.value }))} placeholder={credentials[provider.id]?.hasKey ? "Въведи нов ключ за ротация" : "Въведи API ключ"} className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm" />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button disabled={saving === provider.id || (!draftKeys[provider.id]?.trim() && !credentials[provider.id]?.hasKey)} onClick={() => void saveCredential(provider.id)} className="rounded-md border px-3 py-2 text-sm disabled:opacity-40">{saving === provider.id ? "Запис…" : "Запази ключа"}</button>
                  {credentials[provider.id]?.hasKey && <button disabled={saving === provider.id} onClick={() => void deleteCredential(provider.id)} className="rounded-md border border-red-500/40 px-3 py-2 text-sm text-red-600 disabled:opacity-40">Изтрий ключа</button>}
                <button disabled={loading === provider.id || (!provider.configured && !credentials[provider.id]?.hasKey)} onClick={() => void testProvider(provider.id)} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-40">{loading === provider.id ? "Проверка…" : "Тествай запазения ключ / открий модели"}</button>
                {success && <span className="text-xs text-emerald-700">Връзката е успешна · {result.latencyMs} ms</span>}
                {result && "error" in result && <span role="status" className="text-xs text-red-600">{providerTestMessage(result.error)}</span>}
              </div>
              {success && <div className="mt-4 border-t pt-4"><p className="mb-2 text-xs font-semibold text-muted-foreground">ОТКРИТИ МОДЕЛИ ({result.models.length})</p>{result.models.length ? <div className="flex flex-wrap gap-2">{result.models.map((model) => <span key={model} className="rounded-md bg-muted px-2.5 py-1 text-xs">{model}</span>)}</div> : <p className="text-sm text-muted-foreground">API връзката работи, но не върна модели.</p>}</div>}
              </div>
            </article>
          )
        })}
      </section>
      {loaded && removed.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-lg font-semibold">Премахнати доставчици</h2>
          <p className="mb-4 text-sm text-muted-foreground">Тези вградени доставчици са премахнати от конзолата и runtime-ът не ги използва. Можеш да ги върнеш по всяко време.</p>
          <ul className="grid gap-3 md:grid-cols-2">
            {removed.map((id) => (
              <li key={id} className="flex items-center justify-between gap-3 rounded-xl border border-dashed bg-card p-4">
                <div>
                  <p className="font-semibold">{copy[id]?.title ?? id}</p>
                  <p className="font-mono text-xs text-muted-foreground">{id}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void restoreProvider(id, copy[id]?.title ?? id)}
                  disabled={busy}
                  className="rounded-md border px-3 py-2 text-sm disabled:opacity-40"
                >
                  Върни
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="mt-7 text-xs leading-relaxed text-muted-foreground">Личните API ключове се съхраняват криптирано на сървъра. След запис стойността не може да бъде прочетена обратно; за ротация въведи нов ключ.</p>
    </main>
  )
}
