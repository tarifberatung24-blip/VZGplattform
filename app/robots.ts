import type { MetadataRoute } from "next"
import { SITE_URL } from "@/lib/seo/site"

/**
 * Paths that must not be crawled, written without a locale prefix.
 *
 * The live site serves these under `/bg` and `/de` as well, and a rule like
 * `/auth/` does not match `/bg/auth/login`. Each entry is therefore expanded
 * for both locales below.
 */
const privatePaths = [
  "/api/",
  "/auth/",
  "/dashboard",
  "/documents",
  "/profil",
  "/konto/",
  "/admin/",
  "/app",
  "/assistant",
  "/protected",
  "/guide",
  "/steuer",
  "/finanzamt",
  "/finanzbildung",
  "/email-generator",
  "/pruefung",
  "/kosten-senken",
  "/anspruch",
  "/welcome-desk/standort",
  "/welcome-desk/join",
]

function disallowPaths(paths: string[]) {
  const locales = ["bg", "de"] as const
  const expanded: string[] = []
  const seen = new Set<string>()
  for (const path of paths) {
    const variants = path.startsWith("/api/")
      ? [path]
      : [path, ...locales.map((locale) => `/${locale}${path}`)]
    for (const variant of variants) {
      if (seen.has(variant)) continue
      seen.add(variant)
      expanded.push(variant)
    }
  }
  return expanded
}

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: disallowPaths(privatePaths),
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  }
}
