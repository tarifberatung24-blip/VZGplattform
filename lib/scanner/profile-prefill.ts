import "server-only"
import type { SupabaseClient } from "@supabase/supabase-js"

/**
 * Canonical customer data for prefilling the Vollmacht form, read server-side
 * with the user's own session (RLS applies). The profile is the source of truth;
 * OCR never writes here.
 *
 * Only columns that actually exist on `public.profiles` are read: `first_name`,
 * `last_name`, `preferred_language`. There is no address, e-mail or birth date
 * column on `profiles`, so those prefill fields stay empty rather than being
 * guessed — the schema is respected, not assumed.
 */

export type ProfilePrefill = {
  firstName: string
  lastName: string
  email: string
  /** Address parts are not stored on `profiles`; present so the shape is stable. */
  street: string
  postalCode: string
  city: string
  birthDate: string
}

export const EMPTY_PREFILL: ProfilePrefill = {
  firstName: "",
  lastName: "",
  email: "",
  street: "",
  postalCode: "",
  city: "",
  birthDate: "",
}

type ProfileRow = {
  first_name: string | null
  last_name: string | null
  preferred_language: string | null
}

/**
 * Reads the current user's profile. `email` comes from the authenticated user
 * (the auth record), because `profiles` has no e-mail column. Never throws: a
 * missing profile yields empty fields, so the form still works.
 */
export async function loadProfilePrefill(
  supabase: SupabaseClient,
  userId: string,
  email: string | null,
): Promise<ProfilePrefill> {
  const { data } = await supabase
    .from("profiles")
    .select("first_name,last_name,preferred_language")
    .eq("id", userId)
    .maybeSingle<ProfileRow>()
  return {
    ...EMPTY_PREFILL,
    firstName: data?.first_name ?? "",
    lastName: data?.last_name ?? "",
    email: email ?? "",
  }
}
