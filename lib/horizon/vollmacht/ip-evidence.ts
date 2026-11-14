import { isIP } from "node:net"

/** Render's load balancer supplies X-Forwarded-For for inbound requests; Vercel uses its dedicated forwarding header. Never accept a body field as IP evidence. */
export function trustedClientIp(request: Request): string | null {
  const value = request.headers.get("x-vercel-forwarded-for") ?? request.headers.get("x-forwarded-for")
  const address = value?.split(",", 1)[0]?.trim()
  return address && isIP(address) ? address : null
}
