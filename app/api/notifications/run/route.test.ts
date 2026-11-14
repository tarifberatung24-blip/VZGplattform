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

  it("deletes the storage objects returned by the scan-page purge", async () => {
    rpc.mockImplementation((fn: string) => {
      if (fn === "purge_vollmacht_scan_pages") {
        return Promise.resolve({ data: ["u/s/1.jpg", "u/s/2.jpg"], error: null })
      }
      return Promise.resolve({ data: 0, error: null })
    })
    remove.mockResolvedValue({ error: null })

    const body = (await (await POST(request())).json()) as { scanPagesPurged: number | null }
    expect(remove).toHaveBeenCalledWith(["u/s/1.jpg", "u/s/2.jpg"])
    expect(body.scanPagesPurged).toBe(2)
  })

  it("degrades to null when the purge function is missing", async () => {
    rpc.mockImplementation((fn: string) =>
      fn === "purge_vollmacht_scan_pages"
        ? Promise.resolve({ data: null, error: { message: "function does not exist" } })
        : Promise.resolve({ data: 0, error: null }),
    )

    const body = (await (await POST(request())).json()) as { scanPagesPurged: number | null }
    expect(body.scanPagesPurged).toBeNull()
    expect(remove).not.toHaveBeenCalled()
  })
})
