import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))

/**
 * A minimal in-memory stand-in for the two tables the provider store touches.
 *
 * The store uses a narrow slice of the query builder — `select().order()`,
 * `upsert(..., { onConflict })`, `delete().eq()` — so a faithful fake of just that
 * slice exercises the real store code: the id validation, the refusal to shadow a
 * built-in provider, the base-URL normalization, and the "remove the key with the
 * provider" rule. It does not prove Postgres enforces RLS; the migration contract
 * test covers that.
 */

type Row = Record<string, unknown>

let providerRows: Row[] = []
let credentialRows: Row[] = []
let dbAvailable = true

function builder(table: "providers" | "credentials") {
  const store = table === "providers" ? providerRows : credentialRows
  let filters: Array<[string, unknown]> = []
  const api = {
    select() { return api },
    eq(key: string, value: unknown) { filters = [...filters, [key, value]]; return api },
    order() { return Promise.resolve({ data: [...store], error: null }) },
    async maybeSingle() {
      return { data: store.find((row) => filters.every(([k, v]) => row[k] === v)) ?? null, error: null }
    },
    async upsert(row: Row) {
      const key = table === "providers" ? "id" : "provider_id"
      const index = store.findIndex((existing) => existing[key] === row[key])
      if (index >= 0) store[index] = { ...store[index], ...row }
      else store.push({ ...row })
      return { error: null }
    },
    delete() {
      return {
        async eq(key: string, value: unknown) {
          for (let i = store.length - 1; i >= 0; i -= 1) if (store[i][key] === value) store.splice(i, 1)
          return { error: null }
        },
      }
    },
  }
  return api
}

vi.mock("@/lib/journey/db", () => ({
  createJourneyDb: () => (dbAvailable ? { from: (table: string) => builder(table === "horizon_ai_providers" ? "providers" : "credentials") } : null),
}))

const { addCustomProvider, removeCustomProvider, listCustomProviders, normalizeProviderBaseUrl } = await import("./provider-store")

beforeEach(() => {
  providerRows = []
  credentialRows = []
  dbAvailable = true
})

describe("normalizeProviderBaseUrl", () => {
  it("accepts http(s) and trims the trailing slash", () => {
    expect(normalizeProviderBaseUrl("https://api.example.com/v1/")).toEqual({ ok: true, url: "https://api.example.com/v1" })
    expect(normalizeProviderBaseUrl("http://127.0.0.1:11434")).toEqual({ ok: true, url: "http://127.0.0.1:11434" })
  })

  it("refuses a non-URL, a non-http scheme and embedded credentials", () => {
    expect(normalizeProviderBaseUrl("not a url").ok).toBe(false)
    expect(normalizeProviderBaseUrl("ftp://example.com").ok).toBe(false)
    expect(normalizeProviderBaseUrl("https://user:pass@example.com").ok).toBe(false)
    expect(normalizeProviderBaseUrl("").ok).toBe(false)
  })
})

describe("addCustomProvider", () => {
  it("stores a valid provider with its base URL normalized", async () => {
    const result = await addCustomProvider("admin-1", { id: "My-Endpoint", label: "My Endpoint", protocol: "openai", baseUrl: "https://api.example.com/v1/", modelHint: "gpt-4.1-mini" })
    expect(result.ok).toBe(true)
    expect(providerRows).toHaveLength(1)
    expect(providerRows[0].id).toBe("my-endpoint")
    expect(providerRows[0].base_url).toBe("https://api.example.com/v1")
  })

  it("refuses to shadow a built-in provider", async () => {
    const result = await addCustomProvider("admin-1", { id: "openrouter", label: "Fake", protocol: "openai", baseUrl: "https://evil.example.com" })
    expect(result).toEqual({ ok: false, code: "PROVIDER_ID_RESERVED" })
    expect(providerRows).toHaveLength(0)
  })

  it("refuses an invalid slug, protocol and URL", async () => {
    expect((await addCustomProvider("a", { id: "Bad Id", label: "x", protocol: "openai", baseUrl: "https://x.example.com" })).ok).toBe(false)
    expect((await addCustomProvider("a", { id: "ok-id", label: "x", protocol: "bogus" as never, baseUrl: "https://x.example.com" })).ok).toBe(false)
    expect((await addCustomProvider("a", { id: "ok-id", label: "x", protocol: "openai", baseUrl: "not a url" })).ok).toBe(false)
    expect(providerRows).toHaveLength(0)
  })

  it("updates an existing custom provider instead of adding a second row", async () => {
    await addCustomProvider("a", { id: "my-endpoint", label: "First", protocol: "openai", baseUrl: "https://a.example.com" })
    await addCustomProvider("a", { id: "my-endpoint", label: "Second", protocol: "openai", baseUrl: "https://b.example.com" })
    expect(providerRows).toHaveLength(1)
    expect(providerRows[0].label).toBe("Second")
  })

  it("reports the store unavailable when no database is configured", async () => {
    dbAvailable = false
    expect(await addCustomProvider("a", { id: "my-endpoint", label: "x", protocol: "openai", baseUrl: "https://x.example.com" }))
      .toEqual({ ok: false, code: "PROVIDER_STORE_UNAVAILABLE" })
  })
})

describe("removeCustomProvider", () => {
  it("deletes the provider and its stored credential together", async () => {
    await addCustomProvider("a", { id: "my-endpoint", label: "x", protocol: "openai", baseUrl: "https://x.example.com" })
    credentialRows.push({ provider_id: "my-endpoint", encrypted_api_key: "sealed" })
    const result = await removeCustomProvider("my-endpoint")
    expect(result.ok).toBe(true)
    expect(providerRows).toHaveLength(0)
    expect(credentialRows).toHaveLength(0)
  })

  it("refuses to remove a built-in provider", async () => {
    expect(await removeCustomProvider("groq")).toEqual({ ok: false, code: "PROVIDER_ID_RESERVED" })
  })
})

describe("listCustomProviders", () => {
  it("returns [] when the store is unavailable", async () => {
    dbAvailable = false
    expect(await listCustomProviders()).toEqual([])
  })

  it("maps rows to the client shape", async () => {
    await addCustomProvider("a", { id: "my-endpoint", label: "My Endpoint", protocol: "anthropic", baseUrl: "https://x.example.com", modelHint: "claude-3-5-haiku-latest" })
    const providers = await listCustomProviders()
    expect(providers).toHaveLength(1)
    expect(providers[0]).toMatchObject({ id: "my-endpoint", label: "My Endpoint", protocol: "anthropic", baseUrl: "https://x.example.com", modelHint: "claude-3-5-haiku-latest" })
  })
})
