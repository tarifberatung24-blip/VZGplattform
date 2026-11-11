import "server-only"
import { cache } from "react"
import { getAuthenticatedUser } from "@/lib/office/supabase/auth"
import { adminEmailsFromEnv } from "./admin-emails"

export type AdminIdentity = { id: string; email: string }

/**
 * The signed-in admin, or null for everyone else. Admin pages answer null with a plain 404.
 *
 * Wrapped in `cache` so the layout, the page and the root-layout entry-point check share one
 * Supabase call per request instead of each performing their own.
 */
export const getAdmin = cache(async (): Promise<AdminIdentity | null> => {
  const { user } = await getAuthenticatedUser()
  const email = user?.email?.toLowerCase()
  if (!user || !email) return null
  return adminEmailsFromEnv().includes(email) ? { id: user.id, email } : null
})
