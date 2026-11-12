import type { Metadata } from "next"

/**
 * Auth routes are a sign-in surface, not a public document. The localized
 * catch-all must set the same tag for `/bg/auth/*` and `/de/auth/*`, because
 * those URLs never render this layout.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return children
}
