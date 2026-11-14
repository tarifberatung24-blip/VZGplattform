import type { ProfilePrefill } from "./profile-prefill"

/**
 * Pure conflict detection between OCR values and the stored profile. Kept apart
 * from `profile-prefill` (which is `server-only`) so it can be unit tested and
 * used on the client without pulling in a server module.
 */

export type FieldConflict = { key: "firstName" | "lastName"; profile: string; extracted: string }

/**
 * Compares OCR values against the profile and reports disagreements. The profile
 * is never modified; the customer decides which value to keep.
 */
export function findProfileConflicts(
  profile: Pick<ProfilePrefill, "firstName" | "lastName">,
  extracted: { key: string; value: string | null }[],
): FieldConflict[] {
  const conflicts: FieldConflict[] = []
  for (const key of ["firstName", "lastName"] as const) {
    const ocr = extracted.find((field) => field.key === key)?.value ?? null
    const mine = key === "firstName" ? profile.firstName : profile.lastName
    if (ocr && mine && ocr.toLowerCase() !== mine.toLowerCase()) {
      conflicts.push({ key, profile: mine, extracted: ocr })
    }
  }
  return conflicts
}
