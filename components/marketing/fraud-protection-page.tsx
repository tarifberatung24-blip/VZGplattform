import Link from "next/link"
import { AlertTriangle, Check, ChevronDown, Mail, ShieldAlert, X } from "lucide-react"
import { getTranslations } from "next-intl/server"
import type { Locale } from "@/i18n/routing"
import { legalProfile } from "@/lib/legal-profile"

type FraudType = {
  title: string
  badge: string
  text: string
  warnings: string[]
  examples: string[]
}

export async function fraudProtectionMetadata(locale: Locale) {
  const t = await getTranslations({ locale, namespace: "sicherheit" })
  return { title: t("title"), description: t("metaDescription") }
}

export async function FraudProtectionPage({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "sicherheit" })
  const methods = t.raw("methods.items") as { title: string; text: string }[]
  const redFlags = t.raw("redFlags.items") as string[]
  const types = t.raw("types.items") as FraudType[]
  const dos = t.raw("protect.dos") as string[]
  const donts = t.raw("protect.donts") as string[]
  const steps = t.raw("emergency.steps") as { title: string; text: string }[]

  return (
    <main className="min-h-screen px-4 pt-28 pb-16 text-foreground md:pt-32">
      <article className="mx-auto flex max-w-3xl flex-col gap-10">
        <header className="flex flex-col gap-3">
          <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
            <Link href={`/${locale}`} className="hover:text-foreground">
              {t("breadcrumbHome")}
            </Link>
            <span aria-hidden="true"> / </span>
            <span>{t("heading")}</span>
          </nav>
          <h1 className="text-balance text-4xl font-semibold tracking-tight">{t("heading")}</h1>
        </header>

        <aside className="paper flex flex-col gap-3 border-l-4 border-destructive p-5">
          <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-destructive">
            <AlertTriangle className="size-4" aria-hidden="true" />
            {t("warning.label")}
          </p>
          <h2 className="text-xl font-semibold">{t("warning.title")}</h2>
          <p className="leading-relaxed text-muted-foreground">{t("warning.body")}</p>
        </aside>

        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">{t("methods.title")}</h2>
          <p className="text-muted-foreground">{t("methods.intro")}</p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {methods.map((item) => (
              <li key={item.title} className="paper flex flex-col gap-1 p-4">
                <h3 className="text-sm font-semibold">{item.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{item.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">{t("redFlags.title")}</h2>
          <p className="text-muted-foreground">{t("redFlags.intro")}</p>
          <ul className="paper flex flex-col gap-3 p-5">
            {redFlags.map((flag) => (
              <li key={flag} className="flex gap-3 text-sm leading-relaxed">
                <ShieldAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
                <span>{flag}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">{t("types.title")}</h2>
          <p className="text-muted-foreground">{t("types.intro")}</p>
          <div className="flex flex-col gap-3">
            {types.map((type) => (
              <details key={type.title} className="paper group p-4">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{type.title}</span>
                    <span className="rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground">
                      {type.badge}
                    </span>
                  </span>
                  <ChevronDown
                    className="size-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </summary>
                <div className="mt-3 flex flex-col gap-4 text-sm leading-relaxed">
                  <p className="text-muted-foreground">{type.text}</p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <h3 className="mb-2 font-semibold">{t("types.warnLabel")}</h3>
                      <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                        {type.warnings.map((w) => (
                          <li key={w}>{w}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h3 className="mb-2 font-semibold">{t("types.exampleLabel")}</h3>
                      <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                        {type.examples.map((e) => (
                          <li key={e}>{e}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </details>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">{t("protect.title")}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="paper flex flex-col gap-3 p-5">
              <h3 className="text-sm font-semibold">{t("protect.doTitle")}</h3>
              <ul className="flex flex-col gap-2 text-sm">
                {dos.map((item) => (
                  <li key={item} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="paper flex flex-col gap-3 p-5">
              <h3 className="text-sm font-semibold">{t("protect.dontTitle")}</h3>
              <ul className="flex flex-col gap-2 text-sm">
                {donts.map((item) => (
                  <li key={item} className="flex gap-2">
                    <X className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">{t("emergency.title")}</h2>
          <ol className="grid gap-3 sm:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="paper flex flex-col gap-2 p-4">
                <span className="flex size-8 items-center justify-center rounded-full bg-primary text-sm font-semibold tabular-nums text-primary-foreground">
                  {index + 1}
                </span>
                <h3 className="text-sm font-semibold">{step.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="paper flex flex-col gap-3 p-6">
          <h2 className="text-xl font-semibold">{t("report.title")}</h2>
          <p className="leading-relaxed text-muted-foreground">{t("report.text")}</p>
          <a
            href={`mailto:${legalProfile.email}`}
            className="inline-flex min-h-11 w-fit items-center gap-2 rounded-sm bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            <Mail className="size-4" aria-hidden="true" />
            {t("report.cta")}: {legalProfile.email}
          </a>
          <p className="text-sm text-muted-foreground">{t("report.officialDomain")}</p>
        </section>
      </article>
    </main>
  )
}
