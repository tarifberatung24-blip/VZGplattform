"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge, GlassCard, PillButton, glassSurface } from "@/components/ui/desk"
import { createClient } from "@/lib/supabase/client"
import { useLanguage } from "@/lib/i18n/language-context"
import type { Locale } from "@/lib/i18n/dictionaries"
import { onboardingServices, serviceCatalog } from "@/lib/navigation/service-catalog"
import {
  nextOnboardingStep,
  onboardingPath,
  type OnboardingStep,
} from "@/lib/onboarding/state"
import {
  completeOnboarding,
  saveOnboardingServices,
  selectOnboardingLanguage,
} from "@/lib/onboarding/actions"
import { getOnboardingCopy } from "./copy"
import { BrandText } from "@/components/brand/horizon-wordmark"
import { EmailConnectionCard } from "@/components/finance/email-connection-card"
import type { EmailConnectionState } from "@/lib/horizon/email/connection"
import { cn } from "@/lib/utils"

type StepProps = { userId: string; step: OnboardingStep; previous: OnboardingStep | null }
type PersistResult = { error: { message: string } | null }
type Persist = () => Promise<PersistResult>

const NEED_TEXT_MAX = 1000

function Frame({
  previous,
  children,
  wide = false,
}: {
  previous: OnboardingStep | null
  children: ReactNode
  wide?: boolean
}) {
  const { locale } = useLanguage()
  const copy = getOnboardingCopy(locale)
  return (
    <div className={cn("mx-auto w-full px-0 py-1 sm:py-4", wide ? "max-w-3xl" : "max-w-xl")}>
      <GlassCard hover={false} className="p-5 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--text-muted)]">
            <BrandText text={copy.stepLabel} />
          </p>
          {previous ? (
            <Link
              href={onboardingPath(previous, locale) ?? `/${locale}/dashboard`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-[color:var(--accent)] transition-colors hover:bg-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <BrandText text={copy.back} />
            </Link>
          ) : null}
        </div>
        {children}
      </GlassCard>
    </div>
  )
}

function useAdvance(userId: string, step: OnboardingStep) {
  const { locale } = useLanguage()
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const copy = getOnboardingCopy(locale)

  async function advance(persist?: Persist) {
    const activeLocale = locale
    setBusy(true)
    setError(null)
    const target = nextOnboardingStep(step)
    const result = persist
      ? await persist()
      : await createClient().from("profiles").upsert({ id: userId, onboarding_step: target })
    setBusy(false)
    if (result.error) {
      setError(getOnboardingCopy(activeLocale).saveError)
      return
    }
    router.replace(onboardingPath(target, activeLocale) ?? `/${activeLocale}/dashboard`)
    router.refresh()
  }

  return { busy, error, copy, advance }
}

const inputClass =
  "min-h-11 w-full rounded-[var(--radius)] border border-[color:var(--glass-border)] bg-white/60 px-3 text-sm text-[color:var(--text)] placeholder:text-[color:var(--text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"

export function LanguageStep({ step }: StepProps) {
  const { locale, setLocale } = useLanguage()
  const router = useRouter()
  const copy = getOnboardingCopy(locale)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const options: Array<{ code: Locale | "en" | "ru"; name: string; soon: boolean }> = [
    { code: "bg", name: copy.language.names.bg, soon: false },
    { code: "de", name: copy.language.names.de, soon: false },
    { code: "en", name: copy.language.names.en, soon: true },
    { code: "ru", name: copy.language.names.ru, soon: true },
  ]

  async function choose(code: Locale) {
    if (busy) return
    setBusy(true)
    setError(null)
    const result = await selectOnboardingLanguage(code)
    setBusy(false)
    if (!result.ok) {
      setError(copy.language.saveError)
      return
    }
    setLocale(code)
    const target = nextOnboardingStep(step)
    router.replace(onboardingPath(target, code) ?? `/${code}/dashboard`)
    router.refresh()
  }

  return (
    <Frame previous={null}>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-[color:var(--text)]"><BrandText text={copy.language.title} /></h1>
      <p className="mt-2 leading-6 text-[color:var(--text-muted)]"><BrandText text={copy.language.intro} /></p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {options.map((option) => {
          const active = option.code === locale
          const unavailable = option.soon || (option.code !== "bg" && option.code !== "de")
          if (unavailable) {
            return (
              <div
                key={option.code}
                aria-disabled="true"
                className={cn(glassSurface, "flex items-center justify-between gap-2 rounded-[var(--radius)] p-4 opacity-60")}
              >
                <span className="font-semibold text-[color:var(--text)]">{option.name}</span>
                <Badge tone="neutral">{copy.language.soon}</Badge>
              </div>
            )
          }
          return (
            <button
              key={option.code}
              type="button"
              disabled={busy}
              aria-pressed={active}
              onClick={() => void choose(option.code as Locale)}
              className={cn(
                glassSurface,
                "flex min-h-16 items-center justify-between gap-2 rounded-[var(--radius)] p-4 text-left transition-colors duration-200 hover:bg-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-60",
                active && "ring-2 ring-[var(--accent)]",
              )}
            >
              <span className="font-semibold text-[color:var(--text)]">{option.name}</span>
              {active ? <Badge tone="accent">{copy.language.current}</Badge> : null}
            </button>
          )
        })}
      </div>
      {error ? <p role="alert" className="mt-4 text-sm text-destructive">{error}</p> : null}
    </Frame>
  )
}

export function ServicesStep({
  step,
  previous,
  initialPriorities,
  initialNeedText,
}: StepProps & { initialPriorities: string[]; initialNeedText: string }) {
  const { locale } = useLanguage()
  const router = useRouter()
  const copy = getOnboardingCopy(locale)
  const validIds = new Set(onboardingServices.map((entry) => entry.id))
  const [priorities, setPriorities] = useState<string[]>(() =>
    initialPriorities.filter((id) => validIds.has(id)).slice(0, 4),
  )
  const [needText, setNeedText] = useState(initialNeedText.slice(0, NEED_TEXT_MAX))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canContinue = priorities.length > 0 || needText.trim().length > 0

  function toggle(id: string) {
    setError(null)
    setPriorities((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id)
      if (current.length >= 4) return current
      return [...current, id]
    })
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canContinue || busy) return
    setBusy(true)
    setError(null)
    const result = await saveOnboardingServices({ priorities, needText })
    setBusy(false)
    if (!result.ok) {
      setError(result.error === "NEED_REQUIRED" ? copy.services.needRequired : copy.services.saveError)
      return
    }
    const target = nextOnboardingStep(step)
    router.replace(onboardingPath(target, locale) ?? `/${locale}/dashboard`)
    router.refresh()
  }

  return (
    <Frame previous={previous} wide>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-[color:var(--text)]"><BrandText text={copy.services.title} /></h1>
      <p className="mt-2 leading-6 text-[color:var(--text-muted)]"><BrandText text={copy.services.intro} /></p>
      <p className="mt-3 text-xs text-[color:var(--text-muted)]"><BrandText text={copy.services.selectHint} /></p>
      <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-[color:var(--text-muted)]">
        {copy.services.priorityHints.map((hint, index) => (
          <span key={hint} className={cn(glassSurface, "rounded-full px-2.5 py-0.5")}>
            {index + 1} {hint}
          </span>
        ))}
      </div>
      <form onSubmit={submit} className="mt-5 space-y-5">
        <div className="grid gap-2.5 sm:grid-cols-2">
          {onboardingServices.map((entry) => {
            const rank = priorities.indexOf(entry.id)
            const selected = rank !== -1
            const atLimit = !selected && priorities.length >= 4
            return (
              <button
                key={entry.id}
                type="button"
                aria-pressed={selected}
                disabled={busy || atLimit}
                onClick={() => toggle(entry.id)}
                className={cn(
                  glassSurface,
                  "rounded-[var(--radius)] p-3.5 text-left transition-colors duration-200 hover:bg-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50",
                  selected && "ring-2 ring-[var(--accent)]",
                )}
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-[color:var(--text)]">{entry.title[locale]}</span>
                    <span className="mt-1 block text-xs leading-5 text-[color:var(--text-muted)]">
                      {entry.benefit?.[locale]}
                    </span>
                  </span>
                  {selected ? (
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <Badge tone="accent" className="tabular-nums">{rank + 1}</Badge>
                      <span className="text-[10px] font-medium text-[color:var(--accent)]">
                        {copy.services.priorityHints[rank]}
                      </span>
                    </span>
                  ) : null}
                </span>
              </button>
            )
          })}
        </div>
        <p className="text-xs text-[color:var(--text-muted)]"><BrandText text={copy.services.maxHint} /></p>
        <div className="space-y-2">
          <Label htmlFor="onboarding-service-need" className="text-[color:var(--text)]">
            <BrandText text={copy.services.needLabel} />
          </Label>
          <textarea
            id="onboarding-service-need"
            value={needText}
            onChange={(event) => setNeedText(event.target.value.slice(0, NEED_TEXT_MAX))}
            placeholder={copy.services.needPlaceholder}
            maxLength={NEED_TEXT_MAX}
            rows={4}
            className={cn(inputClass, "min-h-24 resize-y py-2")}
          />
          <p className="text-right text-[11px] tabular-nums text-[color:var(--text-muted)]">{needText.length}/{NEED_TEXT_MAX}</p>
        </div>
        {!canContinue ? <p className="text-xs text-[color:var(--text-muted)]"><BrandText text={copy.services.needRequired} /></p> : null}
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <PillButton type="submit" variant="accent" className="w-full" disabled={busy || !canContinue}>
          {busy ? copy.saving : copy.next}
        </PillButton>
      </form>
    </Frame>
  )
}

export function ProfileStep({ userId, step, previous }: StepProps) {
  const { locale } = useLanguage()
  const { busy, error, copy, advance } = useAdvance(userId, step)
  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void advance(async () => {
      const result = await createClient()
        .from("profiles")
        .upsert({
          id: userId,
          first_name: firstName.trim() || null,
          last_name: lastName.trim() || null,
          preferred_language: locale,
          locale,
          onboarding_step: nextOnboardingStep(step),
        })
      return { error: result.error }
    })
  }

  return (
    <Frame previous={previous}>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-[color:var(--text)]"><BrandText text={copy.profile.title} /></h1>
      <p className="mt-2 leading-6 text-[color:var(--text-muted)]"><BrandText text={copy.profile.intro} /></p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="onboarding-first-name" className="text-[color:var(--text)]">
            <BrandText text={copy.profile.firstName} /> <span className="text-[color:var(--text-muted)]">({copy.profile.required})</span>
          </Label>
          <Input
            id="onboarding-first-name"
            autoComplete="given-name"
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            className={inputClass}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="onboarding-last-name" className="text-[color:var(--text)]">
            <BrandText text={copy.profile.lastName} /> <span className="text-[color:var(--text-muted)]">({copy.profile.optional})</span>
          </Label>
          <Input
            id="onboarding-last-name"
            autoComplete="family-name"
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
            className={inputClass}
          />
        </div>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <PillButton type="submit" variant="accent" className="w-full" disabled={busy}>
          {busy ? copy.saving : copy.next}
        </PillButton>
      </form>
    </Frame>
  )
}

export function EmailStep({ userId, step, previous, connection }: StepProps & { connection: EmailConnectionState }) {
  const { locale } = useLanguage()
  const { busy, error, copy, advance } = useAdvance(userId, step)

  return (
    <Frame previous={previous}>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-[color:var(--text)]"><BrandText text={copy.email.title} /></h1>
      <p className="mt-2 leading-6 text-[color:var(--text-muted)]"><BrandText text={copy.email.benefit} /></p>
      <div className="mt-5">
        <EmailConnectionCard
          locale={locale}
          {...connection}
          returnTo={`/${locale}/onboarding/email`}
        />
      </div>
      {error ? <p role="alert" className="mt-4 text-sm text-destructive">{error}</p> : null}
      <PillButton
        variant={connection.connected ? "accent" : "glass"}
        className="mt-6 w-full"
        disabled={busy}
        onClick={() => void advance()}
      >
        {busy ? copy.saving : connection.connected ? copy.email.continue : copy.email.later}
      </PillButton>
    </Frame>
  )
}

export function TourStep({ userId, step, previous }: StepProps) {
  const { busy, error, copy, advance } = useAdvance(userId, step)

  return (
    <Frame previous={previous}>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-[color:var(--text)]"><BrandText text={copy.tour.title} /></h1>
      <p className="mt-2 leading-6 text-[color:var(--text-muted)]"><BrandText text={copy.tour.intro} /></p>
      <ul className="mt-6 space-y-3">
        {copy.tour.items.map((item) => (
          <li key={item.title} className={cn(glassSurface, "rounded-[var(--radius)] p-4")}>
            <p className="font-medium text-[color:var(--text)]"><BrandText text={item.title} /></p>
            <p className="mt-1 text-sm leading-6 text-[color:var(--text-muted)]"><BrandText text={item.text} /></p>
          </li>
        ))}
      </ul>
      {error ? <p role="alert" className="mt-4 text-sm text-destructive">{error}</p> : null}
      <PillButton variant="accent" className="mt-6 w-full" disabled={busy} onClick={() => void advance()}>
        {busy ? copy.saving : copy.next}
      </PillButton>
    </Frame>
  )
}

export function FinishStep({ previous, firstPriority }: StepProps & { firstPriority: string | null }) {
  const { locale } = useLanguage()
  const router = useRouter()
  const copy = getOnboardingCopy(locale)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const firstEntry = firstPriority ? serviceCatalog.find((entry) => entry.id === firstPriority) : null

  async function start() {
    if (busy) return
    setBusy(true)
    setError(null)
    const result = await completeOnboarding()
    setBusy(false)
    if (!result.ok) {
      setError(copy.saveError)
      return
    }
    const target = firstPriority
      ? `/${locale}/dashboard?start=${encodeURIComponent(firstPriority)}`
      : `/${locale}/dashboard`
    router.replace(target)
    router.refresh()
  }

  return (
    <Frame previous={previous}>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-[color:var(--text)]"><BrandText text={copy.finish.title} /></h1>
      <p className="mt-2 leading-6 text-[color:var(--text-muted)]"><BrandText text={copy.finish.intro} /></p>
      <p className="mt-5 text-sm text-[color:var(--text)]"><BrandText text={copy.finish.ready} /></p>
      {firstEntry ? (
        <p className="mt-2 text-sm font-medium text-[color:var(--accent)]">
          <BrandText text={copy.finish.startWith.replace("{title}", firstEntry.title[locale])} />
        </p>
      ) : null}
      {error ? <p role="alert" className="mt-4 text-sm text-destructive">{error}</p> : null}
      <PillButton variant="accent" className="mt-6 w-full" disabled={busy} onClick={() => void start()}>
        {busy ? copy.saving : copy.toChat}
      </PillButton>
    </Frame>
  )
}
