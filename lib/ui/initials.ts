/**
 * Avatar initials for the workspace shell.
 *
 * One or two letters, taken from the first and last word of the name the page
 * already loaded (`profiles.first_name`). Missing or blank input returns an
 * empty string so the caller can render an icon instead of a broken circle.
 * Non-Latin letters are kept as they are; no transliteration, no invented data.
 */
export function initialsFromName(name?: string | null): string {
  if (typeof name !== "string") return ""
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return ""
  const first = words[0]?.[0] ?? ""
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? "") : ""
  return `${first}${last}`.toUpperCase().slice(0, 2)
}
