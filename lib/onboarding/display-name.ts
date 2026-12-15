/**
 * The first name a greeting uses.
 *
 * Onboarding asks for the name and stores it on `profiles.first_name`; the
 * sign-up form's `user_metadata.first_name` is only a fallback for an account
 * that has not reached that step (or signed up with a provider that sent a name).
 * The profile wins, so the name the user gave in onboarding is the one they see.
 */
export function greetingFirstName(profileFirstName: unknown, userMetadata: unknown): string | null {
  const fromProfile = clean(profileFirstName)
  if (fromProfile) return fromProfile
  const metadata = userMetadata && typeof userMetadata === "object" ? (userMetadata as Record<string, unknown>) : {}
  return clean(metadata.first_name)
}

function clean(value: unknown): string | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, 80) : null
}
