import { isPuckSlug } from "./slugs"

/**
 * Whether a published Puck page exists for this locale and slug.
 *
 * `true` / `false` are definite answers. `null` means the check could not run
 * (missing config or a transient error), so the request should continue and the
 * page can still call `notFound()`.
 */
export async function publishedPuckPageExists(locale: string, slug: string): Promise<boolean | null> {
  if ((locale !== "bg" && locale !== "de") || !isPuckSlug(slug)) return false

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "")
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null

  const query = new URLSearchParams({
    select: "slug",
    locale: `eq.${locale}`,
    slug: `eq.${slug}`,
    published: "eq.true",
  })

  try {
    const response = await fetch(`${url}/rest/v1/site_pages?${query.toString()}`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
        Prefer: "count=exact",
      },
      cache: "no-store",
    })
    if (!response.ok) return null
    const rows = await response.json()
    return Array.isArray(rows) && rows.length > 0
  } catch {
    return null
  }
}
