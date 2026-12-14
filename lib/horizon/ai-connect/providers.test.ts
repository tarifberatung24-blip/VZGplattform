import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

/**
 * `listProviderStatuses` is the single source of truth for which providers the console
 * and the admin screen show. It must drop the built-in ids the owner has removed, or a
 * removed provider would keep appearing as if it were still in service. The store is
 * mocked here; the store's own behaviour is covered in `provider-store.test.ts`.
 */

let removedIds: string[] = []

vi.mock("./provider-store", () => ({
  listRemovedProviderIds: async () => removedIds,
}))

const { listProviderStatuses } = await import("./providers")

describe("listProviderStatuses", () => {
  beforeEach(() => {
    removedIds = []
  })

  it("lists every built-in provider when none has been removed", async () => {
    const providers = await listProviderStatuses()
    const ids = providers.map((provider) => provider.id)
    expect(ids).toContain("openai")
    expect(ids).toContain("anthropic")
    expect(ids).toContain("ollama")
  })

  it("drops a built-in provider the owner removed", async () => {
    removedIds = ["openai", "openrouter"]
    const ids = (await listProviderStatuses()).map((provider) => provider.id)
    expect(ids).not.toContain("openai")
    expect(ids).not.toContain("openrouter")
    expect(ids).toContain("anthropic")
  })

  it("returns an empty list when every built-in provider is removed", async () => {
    removedIds = ["ollama", "openai", "anthropic", "openrouter", "hermes", "lm-studio", "vllm", "groq", "cerebras", "deepseek", "xai"]
    expect(await listProviderStatuses()).toEqual([])
  })
})
