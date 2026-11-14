import { beforeEach, describe, expect, it, vi } from "vitest"

const rpc = vi.fn()
const remove = vi.fn()
const listUsers = vi.fn()

const client = { rpc, storage: { from: () => ({ remove }) }, auth: { admin: { listUsers } } }

vi.mock("@/lib/notifications/service", () => ({
  createNotificationsServiceClient: () => client,
  emailPendingNotifications: async () => ({ sent: 0, result: "nothing" }),
  notificationLocale: async () => "bg",
  syncNotifications: async () => 0,
}))

import { POST } from "./route"

const SECRET = "x".repeat(32)

function request(secret = SECRET) {
  return new Request("http://localhost/api/notifications/run", {
    method: "POST",
    headers: { "x-horizon-cron-secret": secret },
  })
}

describe("notifications run retention", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.NOTIFICATIONS_CRON_SECRET = SECRET
    listUsers.mockResolvedValue({ data: { users: [] }, error: null })
  })

  it("requires the cron secret", async () => {
    expect((await POST(request("wrong"))).status).toBe(401)
  })

  it("lists expired pages, deletes the objects, then deletes the rows", async () => {
    rpc.mockImplementation((fn: string) => {
      if (fn === "list_expired_vollmacht_scan_pages") {
        return Promise.resolve({ data: ["u/s/1.jpg", "u/s/2.jpg"], error: null })
      }
      if (fn === "delete_vollmacht_scan_pages") return Promise.resolve({ data: 2, error: null })
      return Promise.resolve({ data: 0, error: null })
    })
    remove.mockResolvedValue({ error: null })

    const body = (await (await POST(request())).json()) as { scanPagesPurged: number | null }
    expect(remove).toHaveBeenCalledWith(["u/s/1.jpg", "u/s/2.jpg"])
    expect(rpc).toHaveBeenCalledWith("delete_vollmacht_scan_pages", { paths: ["u/s/1.jpg", "u/s/2.jpg"] })
    expect(body.scanPagesPurged).toBe(2)
  })

  it("keeps the rows when the object delete fails, so nothing is orphaned", async () => {
    rpc.mockImplementation((fn: string) =>
      fn === "list_expired_vollmacht_scan_pages"
        ? Promise.resolve({ data: ["u/s/1.jpg"], error: null })
        : Promise.resolve({ data: 1, error: null }),
    )
    remove.mockResolvedValue({ error: { message: "storage down" } })

    const body = (await (await POST(request())).json()) as { scanPagesPurged: number | null }
    expect(rpc).not.toHaveBeenCalledWith("delete_vollmacht_scan_pages", expect.anything())
    expect(body.scanPagesPurged).toBeNull()
  })

  it("degrades to null when the listing function is missing", async () => {
    rpc.mockImplementation((fn: string) =>
      fn === "list_expired_vollmacht_scan_pages"
        ? Promise.resolve({ data: null, error: { message: "function does not exist" } })
        : Promise.resolve({ data: 0, error: null }),
    )

    const body = (await (await POST(request())).json()) as { scanPagesPurged: number | null }
    expect(body.scanPagesPurged).toBeNull()
    expect(remove).not.toHaveBeenCalled()
  })
})
