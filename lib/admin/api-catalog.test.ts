import { describe, expect, it } from "vitest"
import { API_ROUTES } from "./api-catalog.generated"

/**
 * The catalog is generated from `app/api/**`, so these assertions are what keep it
 * honest: it must be non-empty, every entry must be a real `/api/...` path, and no
 * two entries may collide. The staleness check that the committed file matches the
 * filesystem lives in `scripts/api-catalog.test.mjs`, which can read the tree.
 */
describe("API route catalog", () => {
  it("is not empty and lists every route under /api", () => {
    expect(API_ROUTES.length).toBeGreaterThan(0)
    for (const route of API_ROUTES) expect(route.path.startsWith("/api/")).toBe(true)
  })

  it("has no duplicate paths and every route declares at least one method", () => {
    const paths = API_ROUTES.map((route) => route.path)
    expect(new Set(paths).size).toBe(paths.length)
    for (const route of API_ROUTES) expect(route.methods.length).toBeGreaterThan(0)
  })

  it("only names real HTTP methods", () => {
    const allowed = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"])
    for (const route of API_ROUTES) {
      for (const method of route.methods) expect(allowed.has(method)).toBe(true)
    }
  })
})
