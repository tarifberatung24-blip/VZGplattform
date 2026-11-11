import "server-only"
import { API_ROUTES, type ApiRoute } from "./api-catalog.generated"
import type { AdminIdentity } from "./access"
import { recordAdminAudit } from "./audit"
import { createJourneyDb } from "@/lib/journey/db"

/**
 * The API screen: the catalog of route handlers this deployment ships, derived from
 * the filesystem (`scripts/api-catalog.mjs`).
 *
 * The catalog is generated, so it cannot drift from the code: a deleted route
 * disappears. Routes are grouped by area (the first segment after `/api`), which is
 * a fact about the file tree, not an inferred claim.
 *
 * There is deliberately no "calls per route" number: the platform does not
 * instrument every handler, so any such figure would be invented. Usage that *is*
 * recorded lives in the Logs screen.
 */

export type ApiArea = { area: string; routes: number; endpoints: number }

export type ApiResult = {
  routes: readonly ApiRoute[]
  /** Distinct method/path combinations, so a route with two verbs counts twice. */
  endpoints: number
  areas: ApiArea[]
  error: string | null
}

function areaOf(path: string): string {
  // `/api/horizon/agent-runs` -> `horizon`; `/api/health` -> `root`.
  const segments = path.split("/").filter(Boolean)
  return segments.length > 1 ? segments[1] : "root"
}

export async function loadApiCatalog(admin: AdminIdentity): Promise<ApiResult> {
  const endpoints = API_ROUTES.reduce((sum, route) => sum + route.methods.length, 0)

  const byArea = new Map<string, ApiArea>()
  for (const route of API_ROUTES) {
    const area = areaOf(route.path)
    const entry = byArea.get(area) ?? { area, routes: 0, endpoints: 0 }
    entry.routes += 1
    entry.endpoints += route.methods.length
    byArea.set(area, entry)
  }

  const db = createJourneyDb()
  if (db) await recordAdminAudit(db, admin, "admin.view_api", { routes: API_ROUTES.length, endpoints })

  return {
    routes: API_ROUTES,
    endpoints,
    areas: [...byArea.values()].sort((a, b) => b.routes - a.routes),
    error: null,
  }
}
