/**
 * Public CMS page slugs, shared by the loader and the proxy.
 *
 * An unknown `/p/[slug]` cannot be rejected in the page itself: the root layout
 * reads cookies, so the response is already streaming with status 200 when
 * `notFound()` runs. The proxy therefore has to decide first, and it needs the
 * same slug rule the table enforces.
 */
export const PUCK_SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/
export const PUCK_SLUG_MAX_LENGTH = 80

export function isPuckSlug(slug: string): boolean {
  return slug.length > 0 && slug.length <= PUCK_SLUG_MAX_LENGTH && PUCK_SLUG_PATTERN.test(slug)
}
