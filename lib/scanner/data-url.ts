/**
 * Decodes a `data:` URL into a Blob without `fetch`: the page's CSP
 * (`connect-src 'self' https: wss:`, `lib/security/csp.ts`) blocks fetching
 * `data:` URLs, so a scanned page must be decoded locally.
 */
export function dataUrlToBlob(dataUrl: string): Blob | null {
  const match = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/.exec(dataUrl)
  if (!match) return null
  const type = match[1] || "application/octet-stream"
  try {
    if (!match[2]) return new Blob([decodeURIComponent(match[3])], { type })
    const binary = atob(match[3])
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return new Blob([bytes], { type })
  } catch {
    return null
  }
}
