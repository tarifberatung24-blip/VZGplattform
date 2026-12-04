import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8")

describe("auth recovery surface", () => {
  it("uses the same eight-character minimum for registration and recovery", () => {
    expect(read("app/auth/sign-up/page.tsx")).toContain('minLength={8}')
    expect(read("app/auth/update-password/page.tsx")).toContain('minLength={8}')
  })

  it("uses a locale-aware confirmation callback and preserves the registration destination", () => {
    const source = read("app/auth/sign-up/page.tsx")
    expect(source).toContain('process.env.NODE_ENV === "development"')
    expect(source).toContain("new URL(`/${locale}/auth/callback`, redirectOrigin)")
    expect(source).toContain('redirectUrl.searchParams.set("next", `/${locale}/dashboard`)')
    expect(source).toContain("emailRedirectTo: redirectUrl.toString()")
    expect(source).toContain("data: { first_name: name, locale,")
  })

  it("offers signup confirmation resend with a cooldown and localized feedback", () => {
    const source = read("app/auth/sign-up-success/page.tsx")
    expect(source).toContain('auth.resend({ type: "signup", email })')
    expect(source).toContain("setCooldown(60)")
    expect(source).toContain("horizon_registration_email")
  })

  it("keeps recovery destinations localized", () => {
    const forgot = read("app/auth/forgot-password/page.tsx")
    const update = read("app/auth/update-password/page.tsx")
    expect(forgot).toContain('`/${locale}/auth/update-password`')
    expect(forgot).toContain('href={`/${locale}/auth/login`}')
    expect(update).toContain('router.replace(`/${locale}/dashboard`)')
    expect(update).toContain('href={`/${locale}/auth/forgot-password`}')
  })

  it("keeps the MFA challenge localized", () => {
    const page = read("app/auth/mfa-verify/page.tsx")
    const challenge = read("components/auth/mfa-challenge.tsx")
    expect(page).toContain("requestLocale")
    expect(page).toContain('redirect(`/${locale}/auth/login`)')
    expect(page).toContain("Anmeldung bestätigen")
    expect(challenge).toContain("Code aus Google Authenticator")
    expect(challenge).toContain("Потвърди и продължи")
  })

  it("renders recovery copy independently in Bulgarian and German", () => {
    const source = read("app/auth/update-password/page.tsx")
    expect(source).toContain('title: "Нова парола"')
    expect(source).toContain('title: "Neues Passwort"')
    expect(source).not.toContain("BY VZG CONSULT")
  })
})
