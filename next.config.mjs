import createNextIntlPlugin from "next-intl/plugin"
import path from "node:path"
import { fileURLToPath } from "node:url"

const withNextIntl = createNextIntlPlugin("./i18n/request.ts")
const projectRoot = path.dirname(fileURLToPath(import.meta.url))

/** @type {import('next').NextConfig} */
const nextConfig = {
  /** Baseline security response headers for every route (audit M4). The nonce-based Content-Security-Policy is set per request in proxy.ts (lib/security/csp.ts). */
  async redirects() {
    // Cookies (Supabase session, Gmail OAuth state) are host-bound, so www must not serve the app.
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.horizon-platform.de" }],
        destination: "https://horizon-platform.de/:path*",
        permanent: true,
      },
    ]
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "geolocation=(), payment=(), usb=(), interest-cohort=()" },
        ],
      },
    ]
  },
  turbopack: { root: projectRoot },
  serverExternalPackages: ["@napi-rs/canvas", "pdfjs-dist", "tesseract.js"],
  outputFileTracingIncludes: {
    // Trace the physical pnpm package directory, not node_modules/pdfjs-dist,
    // which is a symlink and can make Vercel reject the Serverless Function bundle.
    "/*": ["node_modules/.pnpm/pdfjs-dist@6.3.289/node_modules/pdfjs-dist/standard_fonts/**/*"],
  },
  experimental: {
    /**
     * P6 file intake allows documents up to `CASE_DOCUMENT_MAX_BYTES` (10 MB), because
     * a scanned official letter routinely exceeds a megabyte. Server actions default
     * to a 1 MB body, so any larger upload was rejected by the framework before the
     * action ran and surfaced as a raw 413/500 instead of a validation message. The
     * limit is raised to the value the application already advertises and enforces;
     * the action still re-validates size, MIME and magic bytes itself.
     */
    serverActions: { bodySizeLimit: "10mb" },
  },
}

export default withNextIntl(nextConfig)
