import { KpiCard } from "./kpi-card"
import { adminCopy } from "@/lib/admin/ui-copy"
import type { AdminLocale } from "@/lib/admin/locale"
import type { AiResult } from "@/lib/admin/ai"

function Yes({ value, locale }: { value: boolean; locale: AdminLocale }) {
  const copy = adminCopy(locale)
  return (
    <span className={value ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}>
      {value ? copy.platformOn : copy.platformOff}
    </span>
  )
}

/**
 * The AI roster and provider status. The roster is the registry the execution path
 * reads; the providers report presence only, never a key.
 */
export function AiView({ locale, data }: { locale: AdminLocale; data: AiResult }) {
  const copy = adminCopy(locale)

  return (
    <div className="px-4 py-6 sm:px-6">
      <header className="border-b border-border pb-5">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.aiTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{copy.aiSubtitle}</p>
        <p className="mt-2 text-xs text-muted-foreground">{copy.aiNote}</p>
      </header>

      {data.notConfigured ? <p className="paper mt-5 p-4 text-sm text-muted-foreground">{copy.notConfigured}</p> : null}
      {data.error ? <p role="alert" className="paper paper-note paper-note-danger mt-4 p-3 text-sm text-destructive">{`${copy.partial} ${data.error}`}</p> : null}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label={copy.aiRoster} value={data.agents.length} />
        <KpiCard label={copy.aiProviders} value={data.providers.filter((p) => p.configured).length} hint={`/ ${data.providers.length}`} />
        <KpiCard label={copy.aiSavedCredentials} value={data.savedCredentials} />
        <KpiCard label={copy.aiRunsTotal} value={data.runsTotal} />
      </div>

      <section className="mt-8">
        <h2 className="text-sm font-bold">{copy.aiRoster}</h2>
        {data.agents.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{copy.noData}</p>
        ) : (
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            {data.agents.map((agent) => (
              <article key={agent.id} className="paper p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold">{agent.name}</h3>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">{agent.version}</span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{agent.role}</p>
                <p className="mt-2 text-sm">{agent.scope}</p>
                <dl className="mt-3 space-y-2 text-xs">
                  <div>
                    <dt className="font-semibold uppercase tracking-wide text-muted-foreground">{copy.aiOperations}</dt>
                    <dd className="mt-1 flex flex-wrap gap-1">
                      {agent.operations.map((operation) => (
                        <span key={operation} className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-primary">{operation}</span>
                      ))}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold uppercase tracking-wide text-muted-foreground">{copy.aiProducts}</dt>
                    <dd className="mt-1 font-mono">{agent.products.join(", ")}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold uppercase tracking-wide text-muted-foreground">{copy.aiEvidence}</dt>
                    <dd className="mt-1"><Yes value={agent.evidenceRequired} locale={locale} /></dd>
                  </div>
                  {agent.refusals.length > 0 ? (
                    <div>
                      <dt className="font-semibold uppercase tracking-wide text-muted-foreground">{copy.aiRefusals}</dt>
                      <dd className="mt-1 flex flex-wrap gap-1">
                        {agent.refusals.map((refusal) => (
                          <span key={refusal} className="rounded bg-destructive/10 px-1.5 py-0.5 font-mono text-destructive">{refusal}</span>
                        ))}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold">{copy.aiProviders}</h2>
          <a
            href={`/${locale}/ai-control-center`}
            className="rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted"
          >
            {copy.aiConsoleLink}
          </a>
        </div>
        <div className="paper mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-3 py-2 font-semibold">{copy.aiProvider}</th>
                <th className="px-3 py-2 font-semibold">{copy.aiProtocol}</th>
                <th className="px-3 py-2 font-semibold">{copy.aiConfigured}</th>
                <th className="px-3 py-2 font-semibold">{copy.aiCredential}</th>
                <th className="px-3 py-2 font-semibold">{copy.aiLocal}</th>
                <th className="px-3 py-2 font-semibold">{copy.aiModelHint}</th>
              </tr>
            </thead>
            <tbody>
              {data.providers.map((provider) => (
                <tr key={provider.id} className="border-b border-border/60 last:border-0">
                  <td className="px-3 py-2 font-medium">{provider.label}</td>
                  <td className="px-3 py-2 text-muted-foreground">{provider.protocol}</td>
                  <td className="px-3 py-2"><Yes value={provider.configured} locale={locale} /></td>
                  <td className="px-3 py-2"><Yes value={provider.credentialConfigured} locale={locale} /></td>
                  <td className="px-3 py-2"><Yes value={provider.local} locale={locale} /></td>
                  <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{provider.modelHint ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-8 grid gap-3 lg:grid-cols-3">
        <section className="paper p-4">
          <h2 className="text-sm font-bold">{copy.aiModel}</h2>
          <p className="mt-2 font-mono text-sm">{data.model}</p>
        </section>
        <section className="paper p-4">
          <h2 className="text-sm font-bold">{copy.aiCapabilities}</h2>
          <ul className="mt-2 flex flex-wrap gap-1 text-xs">
            {data.capabilities.map((capability) => (
              <li key={capability} className="rounded bg-muted px-1.5 py-0.5 font-mono">{capability}</li>
            ))}
          </ul>
        </section>
        <section className="paper p-4">
          <h2 className="text-sm font-bold">{copy.aiForbidden}</h2>
          <ul className="mt-2 flex flex-wrap gap-1 text-xs">
            {data.forbidden.map((decision) => (
              <li key={decision} className="rounded bg-destructive/10 px-1.5 py-0.5 font-mono text-destructive">{decision}</li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mt-8">
        <h2 className="text-sm font-bold">{copy.aiPromptVersions}</h2>
        <ul className="paper mt-3 divide-y divide-border">
          {data.promptVersions.map((version) => (
            <li key={version} className="px-3 py-2 font-mono text-xs">{version}</li>
          ))}
        </ul>
      </section>
    </div>
  )
}
