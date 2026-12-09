/**
 * Content-Security-Policy with a per-request nonce (audit M4 follow-up).
 *
 * Scripts: only those carrying the request nonce run. `'strict-dynamic'` lets a
 * trusted script load further scripts (Next.js chunks, the consent-gated impact.com
 * tag, the two-click partner widget), so no third-party script host is listed.
 * Styles keep `'unsafe-inline'`: React `style` attributes and Tailwind need it,
 * and style injection is not a script-execution path.
 * Network, image and frame sources stay open to HTTPS so Supabase (REST, Auth,
 * Storage, Realtime over WSS), partner widgets and remote images keep working.
 */
export const NONCE_HEADER = "x-nonce"
export const CSP_HEADER = "Content-Security-Policy"

export function createNonce(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  let binary = ""
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

export function buildCsp(nonce: string, { dev = false }: { dev?: boolean } = {}): string {
  const directives: Array<[string, string[]]> = [
    ["default-src", ["'self'"]],
    // `'unsafe-eval'` only for the dev server (React Refresh); never in production.
    ["script-src", ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(dev ? ["'unsafe-eval'"] : [])]],
    ["style-src", ["'self'", "'unsafe-inline'"]],
    ["img-src", ["'self'", "data:", "blob:", "https:"]],
    ["font-src", ["'self'", "data:"]],
    ["connect-src", ["'self'", "https:", "wss:", ...(dev ? ["ws:", "http://localhost:*", "http://127.0.0.1:*"] : [])]],
    ["frame-src", ["'self'", "blob:", "https:"]],
    ["worker-src", ["'self'", "blob:"]],
    ["manifest-src", ["'self'"]],
    ["media-src", ["'self'", "blob:", "data:"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["frame-ancestors", ["'self'"]],
  ]
  const policy = directives.map(([name, values]) => `${name} ${values.join(" ")}`)
  if (!dev) policy.push("upgrade-insecure-requests")
  return policy.join("; ")
}
