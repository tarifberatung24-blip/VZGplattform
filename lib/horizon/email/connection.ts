import "server-only"

import { createClient } from "@/lib/supabase/server"

export type EmailConnectionState = {
  connected: boolean
  email: string | null
  available: boolean
  reconnectRequired: boolean
  unavailableReason: "oauth_not_configured" | "connection_lookup_failed" | null
}

/**
 * The caller's own mailbox connection, if any.
 *
 * Read through the request-scoped, RLS-enforced client: the policy on
 * `user_email_connections` restricts every row to its owner, so this cannot see
 * another user's connection even if the id were wrong.
 *
 * A missing or unreadable connection is reported as "not connected" rather than
 * throwing. The card must never claim a mailbox is linked when it is not, and it
 * must not break the contracts page when the table is absent in a local run.
 */
export async function loadEmailConnection(): Promise<EmailConnectionState> {
  const available = googleOAuthConfigured()
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const unavailableReason = available ? null : "oauth_not_configured"
  if (!user) return { connected: false, email: null, available, reconnectRequired: false, unavailableReason }

  const { data, error } = await supabase
    .from("user_email_connections")
    .select("email, refresh_token_ciphertext")
    .eq("user_id", user.id)
    .eq("provider", "google")
    .maybeSingle()

  if (error) return { connected: false, email: null, available, reconnectRequired: false, unavailableReason: "connection_lookup_failed" }
  if (!data) return { connected: false, email: null, available, reconnectRequired: false, unavailableReason }
  if (!data.email || !data.refresh_token_ciphertext) return { connected: false, email: null, available, reconnectRequired: true, unavailableReason }
  return { connected: true, email: data.email, available, reconnectRequired: false, unavailableReason }
}

/**
 * Whether the deployment can run the Google consent flow at all.
 *
 * The connect route answers 503 with a JSON body when any of the three OAuth
 * values is missing. Checking here lets the card disable the control and say so,
 * instead of linking the owner to a raw JSON error page.
 */
function googleOAuthConfigured(): boolean {
  return Boolean(
    process.env.HORIZON_GOOGLE_CLIENT_ID?.trim() &&
      process.env.HORIZON_GOOGLE_CLIENT_SECRET?.trim() &&
      process.env.HORIZON_GOOGLE_REDIRECT_URI?.trim() &&
      process.env.HORIZON_EMAIL_TOKEN_ENCRYPTION_KEY?.trim(),
  )
}
