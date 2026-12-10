import { describe, expect, it, vi } from "vitest"

const rpc = vi.hoisted(() => vi.fn())
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "user-1" } } }) }, rpc }),
}))

import { POST } from "./route"

describe("POST /api/horizon/welcome-desk/organization", () => {
  it("refuses self-service company creation and never calls create_organization", async () => {
    const response = await POST()
    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ code: "ORGANIZATION_SELF_SERVICE_DISABLED" })
    expect(rpc).not.toHaveBeenCalled()
  })
})
