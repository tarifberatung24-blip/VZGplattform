import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

// proxy.ts allows only the bare invite path `/[locale]/welcome-desk/join/<token>`
// and answers every deeper localized path with 404. Worker screens therefore
// live behind `?tab=` / `?training=` on that one page, and the manifest under /api.
const joinDir = join(process.cwd(), "app/[locale]/welcome-desk/join/[token]")

describe("worker app routes", () => {
  it("has no nested route under the invite page", () => {
    expect(readdirSync(joinDir)).toEqual(["page.tsx"])
  })

  it("never links to a path below the invite token", () => {
    for (const file of ["components/welcome-desk/worker-trainings.tsx", "app/[locale]/welcome-desk/join/[token]/page.tsx"]) {
      const source = readFileSync(join(process.cwd(), file), "utf8")
      expect(source).not.toMatch(/join\/\$\{encodeURIComponent\(token\)\}\//)
      expect(source).not.toMatch(/\$\{base\}\//)
    }
  })

  it("keeps the proxy rule this layout depends on", () => {
    const proxy = readFileSync(join(process.cwd(), "proxy.ts"), "utf8")
    expect(proxy).toContain('segments[1] === "join" && segments.length === 3')
  })
})

describe("worker manifest", () => {
  it("scopes the installed app to the worker's invite link", async () => {
    const { NextRequest } = await import("next/server")
    const { GET } = await import("@/app/api/horizon/welcome-desk/worker-manifest/route")
    const token = "A".repeat(43)
    const response = await GET(new NextRequest(`http://localhost/api/horizon/welcome-desk/worker-manifest?locale=de&token=${token}`))
    expect(response.status).toBe(200)
    expect(response.headers.get("cache-control")).toBe("private, no-store")
    const body = await response.json()
    expect(body.start_url).toBe(`/de/welcome-desk/join/${token}`)
    expect(body.scope).toBe(body.start_url)
    const bad = await GET(new NextRequest("http://localhost/api/horizon/welcome-desk/worker-manifest?token=bad"))
    expect(bad.status).toBe(404)
  })
})
