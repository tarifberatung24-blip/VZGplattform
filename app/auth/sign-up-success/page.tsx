"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { useLanguage } from "@/lib/i18n/language-context"
import { HorizonWordmark } from "@/components/brand/horizon-wordmark"
import { classifyAuthError } from "@/lib/supabase/auth-errors"
import { createClient } from "@/lib/supabase/client"

export default function SignUpSuccessPage() {
  const { locale, t } = useLanguage()
  const [email, setEmail] = useState("")
  const [cooldown, setCooldown] = useState(0)
  const [resending, setResending] = useState(false)
  const [feedback, setFeedback] = useState("")
  const [feedbackIsError, setFeedbackIsError] = useState(false)

  useEffect(() => {
    setEmail(window.sessionStorage.getItem("horizon_registration_email") ?? "")
  }, [])

  useEffect(() => {
    if (cooldown === 0) return
    const timeout = window.setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearTimeout(timeout)
  }, [cooldown])

  async function resendEmail() {
    if (!email || cooldown > 0 || resending) return
    setCooldown(60)
    setResending(true)
    setFeedback("")
    try {
      const { error } = await createClient().auth.resend({ type: "signup", email })
      if (error) {
        setFeedbackIsError(true)
        setFeedback(classifyAuthError(error) === "rate_limited" ? t.auth.resendRateLimited : t.auth.resendError)
      } else {
        setFeedbackIsError(false)
        setFeedback(t.auth.resendSent)
      }
    } catch {
      setFeedbackIsError(true)
      setFeedback(t.auth.resendError)
    } finally {
      setResending(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="paper max-w-md p-8 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary"><HorizonWordmark className="h-[1.1em]" /></p>
        <p className="mt-1 text-[10px] text-muted-foreground">BY VZG CONSULT</p>
        <h1 className="mt-8 text-2xl font-bold text-foreground">{t.auth.checkEmailTitle}</h1>
        {email && <>
          <p className="mt-3 text-sm text-muted-foreground">{t.auth.checkEmailDesc}</p>
          <p className="mt-1 break-all font-medium text-foreground">{email}</p>
          <Button className="mt-6 w-full" disabled={resending || cooldown > 0} onClick={resendEmail}>
            {resending ? t.auth.resendingEmail : cooldown > 0 ? `${t.auth.resendWait} ${cooldown}s` : t.auth.resendEmail}
          </Button>
          {feedback && <p role={feedbackIsError ? "alert" : "status"} className={`mt-3 text-sm ${feedbackIsError ? "text-destructive" : "text-muted-foreground"}`}>
            {feedback}
          </p>}
        </>}
        <Link href={`/${locale}/auth/login`} className="mt-6 inline-flex font-medium text-primary">
          {t.auth.backToLogin}
        </Link>
      </div>
    </main>
  )
}
