"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createClient } from "@/lib/supabase/client"
import { useLanguage } from "@/lib/i18n/language-context"
import {
  nextOnboardingStep,
  onboardingPath,
  type OnboardingStep,
} from "@/lib/onboarding/state"
import { getOnboardingCopy } from "./copy"
import { BrandText } from "@/components/brand/horizon-wordmark"
import { EmailConnectionCard } from "@/components/finance/email-connection-card"
import type { EmailConnectionState } from "@/lib/horizon/email/connection"

type StepProps = { userId: string; step: OnboardingStep; previous: OnboardingStep | null }
type PersistResult = { error: { message: string } | null }
type Persist = () => Promise<PersistResult>

function Frame({
  previous,
  children,
}: {
  previous: OnboardingStep | null
  children: ReactNode
}) {
  const { locale } = useLanguage()
  const copy = getOnboardingCopy(locale)
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="paper w-full max-w-lg p-8">
        <Link href={`/${locale}`} className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
          <BrandText text={copy.brand} />
          <span className="mt-1 block text-[10px] text-muted-foreground"><BrandText text={copy.brandNote} /></span>
        </Link>
        <p className="mt-8 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          <BrandText text={copy.stepLabel} />
        </p>
        {previous ? (
          <Link
            href={onboardingPath(previous, locale) ?? `/${locale}/dashboard`}
            className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
          >
            <ArrowLeft className="h-3 w-3" />
            <BrandText text={copy.back} />
          </Link>
        ) : null}
        {children}
      </div>
    </main>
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
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground"><BrandText text={copy.profile.title} /></h1>
      <p className="mt-2 leading-6 text-muted-foreground"><BrandText text={copy.profile.intro} /></p>
      <form onSubmit={submit} className="mt-7 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="onboarding-first-name">
            <BrandText text={copy.profile.firstName} /> <span className="text-muted-foreground">({copy.profile.required})</span>
          </Label>
          <Input
            id="onboarding-first-name"
            autoComplete="given-name"
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="onboarding-last-name">
            <BrandText text={copy.profile.lastName} /> <span className="text-muted-foreground">({copy.profile.optional})</span>
          </Label>
          <Input
            id="onboarding-last-name"
            autoComplete="family-name"
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
          />
        </div>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <Button className="w-full" disabled={busy}>
          {busy ? copy.saving : copy.next}
        </Button>
      </form>
    </Frame>
  )
}

export function EmailStep({ userId, step, previous, connection }: StepProps & { connection: EmailConnectionState }) {
  const { locale } = useLanguage()
  const { busy, error, copy, advance } = useAdvance(userId, step)

  return (
    <Frame previous={previous}>
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground"><BrandText text={copy.email.title} /></h1>
      <p className="mt-2 leading-6 text-muted-foreground"><BrandText text={copy.email.benefit} /></p>
      <div className="mt-6">
        <EmailConnectionCard
          locale={locale}
          {...connection}
          returnTo={`/${locale}/onboarding/email`}
        />
      </div>
      {error ? <p role="alert" className="mt-4 text-sm text-destructive">{error}</p> : null}
      <Button className="mt-6 w-full" variant={connection.connected ? "default" : "outline"} disabled={busy} onClick={() => void advance()}>
        {busy ? copy.saving : connection.connected ? copy.email.continue : copy.email.later}
      </Button>
    </Frame>
  )
}

export function TourStep({ userId, step, previous }: StepProps) {
  const { busy, error, copy, advance } = useAdvance(userId, step)

  return (
    <Frame previous={previous}>
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground"><BrandText text={copy.tour.title} /></h1>
      <p className="mt-2 leading-6 text-muted-foreground"><BrandText text={copy.tour.intro} /></p>
      <ul className="mt-7 space-y-4">
        {copy.tour.items.map((item) => (
          <li key={item.title} className="paper paper-inset p-4">
            <p className="font-medium text-foreground"><BrandText text={item.title} /></p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground"><BrandText text={item.text} /></p>
          </li>
        ))}
      </ul>
      {error ? <p role="alert" className="mt-4 text-sm text-destructive">{error}</p> : null}
      <Button className="mt-7 w-full" disabled={busy} onClick={() => void advance()}>
        {busy ? copy.saving : copy.next}
      </Button>
    </Frame>
  )
}

export function FinishStep({ userId, step, previous }: StepProps) {
  const { busy, error, copy, advance } = useAdvance(userId, step)

  return (
    <Frame previous={previous}>
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground"><BrandText text={copy.finish.title} /></h1>
      <p className="mt-2 leading-6 text-muted-foreground"><BrandText text={copy.finish.intro} /></p>
      <p className="mt-6 text-sm text-foreground"><BrandText text={copy.finish.ready} /></p>
      {error ? <p role="alert" className="mt-4 text-sm text-destructive">{error}</p> : null}
      <Button className="mt-7 w-full" disabled={busy} onClick={() => void advance()}>
        {busy ? copy.saving : copy.toDashboard}
      </Button>
    </Frame>
  )
}
