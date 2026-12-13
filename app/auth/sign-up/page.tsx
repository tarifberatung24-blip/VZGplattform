"use client"

import { FormEvent, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { isSupportedMobile, normalizeGermanMobile, phoneAuthMessage } from "@/lib/supabase/phone-auth"
import { useLanguage } from "@/lib/i18n/language-context"
import { BrandText, HorizonWordmark } from "@/components/brand/horizon-wordmark"
import { TERMS_SIGNUP_COOKIE, TERMS_VERSION } from "@/lib/journey/keys"
import { TermsLabel } from "@/components/journey/terms-label"
import { classifyAuthError } from "@/lib/supabase/auth-errors"
import { campaignMetadataFromParams } from "@/lib/horizon/vollmacht/campaign-attribution"

export default function SignUpPage() {
  const { locale, t } = useLanguage()
  const de = locale === "de"
  const copy = de
    ? {
        title: "Konto erstellen",
        intro: "Starte deinen HORIZON Kundenbereich.",
        firstName: "Vorname",
        email: "E-Mail",
        password: "Passwort",
        create: "Konto mit E-Mail erstellen",
        creating: "Wird erstellt...",
        passwordError: "Das Passwort muss mindestens 8 Zeichen haben.",
        rateLimited: "Zu viele Registrierungsversuche. Bitte warte einige Minuten oder nutze die Registrierung per Google, Facebook bzw. SMS.",
        invalidEmail: "Bitte prüfe deine E-Mail-Adresse und versuche es erneut.",
        genericError: "Registrierung konnte nicht abgeschlossen werden.",
        google: "Mit Google registrieren",
        facebook: "Mit Facebook registrieren",
        phone: "Mit Telefonnummer registrieren",
        phoneTitle: "Registrierung per SMS",
        phoneLabel: "Mobilnummer",
        phoneHint: "Zum Beispiel +49 151 12345678",
        sendCode: "SMS-Code senden",
        codeLabel: "SMS-Code",
        verifyCode: "Konto erstellen",
        useEmail: "Mit E-Mail registrieren",
        or: "oder",
        codeSent: "Wir haben dir einen SMS-Code geschickt.",
        invalidPhone: "Bitte gib eine gültige Mobilnummer mit Ländervorwahl ein.",
        authError: "Diese Registrierungsmethode ist derzeit nicht verfügbar.",
        existing: "Schon registriert?",
        login: "Anmelden",
        termsRequired: "Bitte akzeptiere die AGB.",
      }
    : {
        title: "Създай акаунт",
        intro: "Стартирай клиентската си зона в HORIZON.",
        firstName: "Име",
        email: "Имейл",
        password: "Парола",
        create: "Създай акаунт с имейл",
        creating: "Създаване...",
        passwordError: "Паролата трябва да е поне 8 знака.",
        rateLimited: "Има твърде много опити за регистрация. Изчакай няколко минути или използвай Google/Facebook/SMS регистрация.",
        invalidEmail: "Провери имейл адреса и опитай отново.",
        genericError: "Регистрацията не можа да бъде завършена.",
        google: "Регистрация с Google",
        facebook: "Регистрация с Facebook",
        phone: "Регистрация с телефонен номер",
        phoneTitle: "Регистрация със SMS",
        phoneLabel: "Мобилен номер",
        phoneHint: "Например +49 151 12345678",
        sendCode: "Изпрати SMS код",
        codeLabel: "SMS код",
        verifyCode: "Създай акаунт",
        useEmail: "Регистрация с имейл",
        or: "или",
        codeSent: "Изпратихме SMS код на посочения номер.",
        invalidPhone: "Въведи валиден мобилен номер с код на държава.",
        authError: "Този начин за регистрация временно не е достъпен.",
        existing: "Вече си регистриран?",
        login: "Вход",
        termsRequired: "Моля, приеми общите условия.",
      }
  const router = useRouter()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [phone, setPhone] = useState("")
  const [otp, setOtp] = useState("")
  const [phoneStep, setPhoneStep] = useState<"start" | "verify">("start")
  const [phoneMode, setPhoneMode] = useState(false)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  // Required. Carried as account metadata (e-mail, phone) or a short-lived cookie (Google) and
  // recorded on the first onboarding page; an account without it is asked there.
  const [termsAccepted, setTermsAccepted] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setEmailError(null)
    const developmentRedirect = process.env.NODE_ENV === "development"
      ? process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL
      : undefined
    const redirectOrigin = developmentRedirect
      ? new URL(developmentRedirect, window.location.origin).origin
      : window.location.origin
    const redirectUrl = new URL(`/${locale}/auth/callback`, redirectOrigin)
    redirectUrl.searchParams.set("next", `/${locale}/dashboard`)
    const normalizedEmail = email.trim()
    const { data, error } = await createClient().auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        emailRedirectTo: redirectUrl.toString(),
        data: { first_name: name, locale, terms_accepted_version: TERMS_VERSION, ...campaignMetadataFromParams(new URLSearchParams(window.location.search)) },
      },
    })
    if (error) {
      const code = classifyAuthError(error)
      setEmailError(code === "rate_limited"
        ? copy.rateLimited
        : code === "invalid_email"
          ? copy.invalidEmail
          : code === "weak_password"
            ? copy.passwordError
            : code === "email_registered" ? t.auth.emailAlreadyRegistered : copy.genericError)
    } else if (data.user?.identities?.length === 0) {
      setEmailError(t.auth.emailAlreadyRegistered)
    } else if (data.session) router.push(`/${locale}/dashboard`)
    else {
      window.sessionStorage.setItem("horizon_registration_email", normalizedEmail)
      router.push(`/${locale}/auth/sign-up-success`)
    }
    setLoading(false)
  }

  async function signUpWithProvider(provider: "google" | "facebook") {
    setEmailError(null)
    if (!termsAccepted) {
      setEmailError(copy.termsRequired)
      return
    }
    setLoading(true)
    document.cookie = `${TERMS_SIGNUP_COOKIE}=${TERMS_VERSION}; Max-Age=3600; Path=/; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`
    const redirectTo = `${window.location.origin}/${locale}/auth/callback?next=${encodeURIComponent(`/${locale}/dashboard`)}`
    const { error } = await createClient().auth.signInWithOAuth({ provider, options: { redirectTo } })
    if (error) {
      setEmailError(copy.authError)
      setLoading(false)
    }
  }

  async function submitPhone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setEmailError(null)
    const normalizedPhone = normalizeGermanMobile(phone)
    if (!isSupportedMobile(normalizedPhone)) {
      setEmailError(copy.invalidPhone)
      setLoading(false)
      return
    }

    if (phoneStep === "start") {
      const { error } = await createClient().auth.signInWithOtp({
        phone: normalizedPhone,
        options: { shouldCreateUser: true, data: { first_name: name, terms_accepted_version: TERMS_VERSION, ...campaignMetadataFromParams(new URLSearchParams(window.location.search)) } },
      })
      if (error) setEmailError(de ? phoneAuthMessage(error.message) : copy.authError)
      else setPhoneStep("verify")
    } else {
      const { error } = await createClient().auth.verifyOtp({ phone: normalizedPhone, token: otp, type: "sms" })
      if (error) setEmailError(de ? phoneAuthMessage(error.message) : copy.authError)
      else {
        router.replace(`/${locale}/dashboard`)
        router.refresh()
      }
    }
    setLoading(false)
  }

  const termsField = (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm leading-6 text-muted-foreground">
      <input type="checkbox" required className="mt-1 size-5 shrink-0 accent-primary" checked={termsAccepted} onChange={(event) => setTermsAccepted(event.target.checked)} />
      <span><TermsLabel locale={locale} /></span>
    </label>
  )

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="paper w-full max-w-md p-8">
        <Link href={`/${locale}`} className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
          <HorizonWordmark className="h-[1.1em]" />
          <span className="mt-1 block text-[10px] text-muted-foreground">VZG CONSULT</span>
        </Link>
        <h1 className="mt-8 text-3xl font-bold tracking-tight text-foreground">{copy.title}</h1>
        <p className="mt-2 text-muted-foreground"><BrandText text={copy.intro} /></p>

        {phoneMode ? <form onSubmit={submitPhone} className="mt-8 space-y-5">
          <div className="space-y-2">
            <Label htmlFor="phone-name">{copy.firstName}</Label>
            <Input id="phone-name" autoComplete="given-name" required value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">{copy.phoneLabel}</Label>
            <Input id="phone" type="tel" autoComplete="tel" placeholder={copy.phoneHint} required value={phone} onChange={(event) => setPhone(event.target.value)} />
          </div>
          {phoneStep === "verify" && <div className="space-y-2">
            <Label htmlFor="otp">{copy.codeLabel}</Label>
            <Input id="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={otp} onChange={(event) => setOtp(event.target.value)} />
          </div>}
          {phoneStep === "verify" && <p className="text-sm text-muted-foreground">{copy.codeSent}</p>}
          {termsField}
          {emailError && <p role="alert" className="text-sm text-destructive">{emailError}</p>}
          <Button className="w-full" disabled={loading}>{loading ? copy.creating : phoneStep === "start" ? copy.sendCode : copy.verifyCode}</Button>
        </form> : <form onSubmit={submit} className="mt-8 space-y-5">
          <div className="space-y-2">
            <Label htmlFor="name">{copy.firstName}</Label>
            <Input id="name" autoComplete="given-name" required value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">{copy.email}</Label>
            <Input id="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">{copy.password}</Label>
            <Input id="password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} />
          </div>
          {termsField}
          {emailError && <p role="alert" className="text-sm text-destructive">{emailError}</p>}
          <Button className="w-full" disabled={loading}>{loading ? copy.creating : copy.create}</Button>
        </form>}

        <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />{copy.or}<span className="h-px flex-1 bg-border" /></div>
        <div className="space-y-3">
          <Button type="button" variant="outline" className="w-full" disabled={loading} onClick={() => signUpWithProvider("google")}>
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4"><path fill="#4285F4" d="M21.35 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h5.23a4.47 4.47 0 0 1-1.94 2.93v2.79h3.14c1.84-1.69 2.92-4.18 2.92-7.75Z" /><path fill="#34A853" d="M12 21.76c2.62 0 4.82-.87 6.43-2.35l-3.14-2.79c-.87.59-1.98.94-3.29.94-2.53 0-4.67-1.71-5.44-4.01H3.31v2.88A9.72 9.72 0 0 0 12 21.76Z" /><path fill="#FBBC05" d="M6.56 13.55A5.85 5.85 0 0 1 6.25 12c0-.54.1-1.06.31-1.55V7.57H3.31A9.75 9.75 0 0 0 2.28 12c0 1.57.38 3.06 1.03 4.43l3.25-2.88Z" /><path fill="#EA4335" d="M12 6.44c1.43 0 2.71.49 3.72 1.45l2.79-2.79C16.82 3.54 14.62 2.24 12 2.24a9.72 9.72 0 0 0-8.69 5.33l3.25 2.88c.77-2.3 2.91-4.01 5.44-4.01Z" /></svg>
            {copy.google}
          </Button>
          <Button type="button" variant="outline" className="w-full" disabled={loading} onClick={() => signUpWithProvider("facebook")}>
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4"><path fill="#1877F2" d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07c0 6.02 4.39 11.02 10.13 11.93v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.85v2.27h3.33l-.53 3.49h-2.8V24C19.61 23.09 24 18.09 24 12.07Z" /></svg>
            {copy.facebook}
          </Button>
          <Button type="button" variant="outline" className="w-full" disabled={loading} onClick={() => { setPhoneMode((value) => !value); setEmailError(null); setPhoneStep("start") }}>
            {phoneMode ? copy.useEmail : copy.phone}
          </Button>
        </div>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          {copy.existing} <Link href={`/${locale}/auth/login`} className="font-medium text-primary">{copy.login}</Link>
        </p>
      </div>
    </main>
  )
}
