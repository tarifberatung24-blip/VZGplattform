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
type TestResult = { ok: boolean; models: string[]; latencyMs: number }

const copy: Record<string, { title: string; description: string }> = {
  ollama: { title: "Ollama", description: "Локални модели чрез Ollama REST API." },
  openai: { title: "OpenAI", description: "Облачни модели чрез OpenAI API." },
  anthropic: { title: "Anthropic Claude", description: "Claude модели чрез Anthropic Messages API." },
  openrouter: { title: "OpenRouter", description: "Единен достъп до множество външни модели." },
  hermes: { title: "Hermes Agent", description: "Специализиран агент; текущо OpenAI-compatible endpoint." },
  "lm-studio": { title: "LM Studio", description: "Локален inference сървър за модели." },
  vllm: { title: "vLLM", description: "Високопроизводителен inference сървър." },
}

export default function AiControlCenterPage() {
  const [providers, setProviders] = useState<Provider[]>([])
  const [results, setResults] = useState<Record<string, TestResult | { error: string }>>({})
  const [loading, setLoading] = useState<string | null>(null)
  const [pageError, setPageError] = useState("")
  const [loaded, setLoaded] = useState(false)

  const refresh = useCallback(async () => {
    setPageError("")
    try {
      const response = await fetch("/api/horizon/ai-connect", { cache: "no-store" })
      if (response.status === 401 || response.status === 403) throw new Error("Нямате администраторски достъп.")
      if (!response.ok) throw new Error("Неуспешно зареждане на доставчиците.")
      const data = await response.json()
      setProviders(data.providers ?? [])
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Възникна грешка.")
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  async function testProvider(id: string) {
    setLoading(id)
    setResults((current) => { const next = { ...current }; delete next[id]; return next })
    try {
      const response = await fetch("/api/horizon/ai-connect", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "test", provider: id }),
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
      <section className="mb-7 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border p-5"><p className="text-xs text-muted-foreground">Регистрирани доставчици</p><p className="mt-2 text-3xl font-semibold">{providers.length || "—"}</p></div>
        <div className="rounded-xl border p-5"><p className="text-xs text-muted-foreground">Конфигурирани</p><p className="mt-2 text-3xl font-semibold">{loaded ? configuredCount : "—"}</p></div>
        <div className="rounded-xl border p-5"><p className="text-xs text-muted-foreground">Проверени в тази сесия</p><p className="mt-2 text-3xl font-semibold">{Object.values(results).filter((result) => "ok" in result && result.ok).length}</p></div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        {providers.map((provider) => {
          const result = results[provider.id]
          const success = result && "ok" in result
          return (
            <article key={provider.id} className="rounded-xl border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div><h2 className="text-lg font-semibold">{copy[provider.id]?.title ?? provider.label}</h2><p className="mt-1 text-sm text-muted-foreground">{copy[provider.id]?.description}</p></div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${provider.configured ? "bg-emerald-500/10 text-emerald-700" : "bg-muted text-muted-foreground"}`}>{provider.configured ? "Конфигуриран" : "Липсва конфигурация"}</span>
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-x-3 gap-y-3 text-sm">
                <div><dt className="text-xs text-muted-foreground">Протокол</dt><dd className="mt-1">{provider.protocol}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Тип</dt><dd className="mt-1">{provider.local ? "Локален / self-hosted" : "Облачен"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">API ключ</dt><dd className="mt-1">{provider.credentialConfigured ? "Зададен" : "Не е зададен"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Предпочитан модел</dt><dd className="mt-1 break-all">{provider.modelHint ?? "Автоматично / незададен"}</dd></div>
              </dl>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button disabled={loading === provider.id || !provider.configured} onClick={() => void testProvider(provider.id)} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-40">{loading === provider.id ? "Проверка…" : "Тествай и открий модели"}</button>
                {success && <span className="text-xs text-emerald-700">Връзката е успешна · {result.latencyMs} ms</span>}
                {result && "error" in result && <span role="status" className="text-xs text-red-600">{result.error}</span>}
              </div>
              {success && <div className="mt-4 border-t pt-4"><p className="mb-2 text-xs font-semibold text-muted-foreground">ОТКРИТИ МОДЕЛИ ({result.models.length})</p>{result.models.length ? <div className="flex flex-wrap gap-2">{result.models.map((model) => <span key={model} className="rounded-md bg-muted px-2.5 py-1 text-xs">{model}</span>)}</div> : <p className="text-sm text-muted-foreground">API връзката работи, но не върна модели.</p>}</div>}
            </article>
          )
        })}
      </section>
      <p className="mt-7 text-xs leading-relaxed text-muted-foreground">Ключовете и адресите не се показват в интерфейса. Тази версия чете конфигурацията от сървърната среда; индивидуалното криптирано управление на ключове се реализира във фаза 2.</p>
    </main>
  )
}
