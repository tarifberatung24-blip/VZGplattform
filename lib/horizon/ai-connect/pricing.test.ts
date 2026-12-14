import { describe, expect, it } from "vitest"
import { costOf, PROVIDER_PRICES, priceFor, TOOL_CALLING_PROVIDERS, usdEurRate } from "./pricing"

describe("tool-calling price table", () => {
  it("has a price for every router provider and its default model", () => {
    for (const id of TOOL_CALLING_PROVIDERS) {
      const table = PROVIDER_PRICES[id]
      expect(table.models[table.defaultModel]).toBeDefined()
    }
  })

  it("prices DeepSeek Flash at the official peak rate with cache hits", () => {
    // 1M prompt tokens, 400k of them cache hits, 100k completion tokens.
    const cost = costOf({ promptTokens: 1_000_000, cacheHitTokens: 400_000, completionTokens: 100_000 }, "deepseek", "deepseek-flash", 1)
    expect(cost.costUsd).toBeCloseTo(0.4 * 0.006 + 0.6 * 0.3 + 0.1 * 1.2, 6)
    expect(cost.costEur).toBe(cost.costUsd)
  })

  it("prices xAI Grok and Cerebras from their own tables", () => {
    expect(costOf({ promptTokens: 1_000_000, cacheHitTokens: 0, completionTokens: 1_000_000 }, "xai", "grok-4.7", 1).costUsd).toBe(8)
    expect(costOf({ promptTokens: 1_000_000, cacheHitTokens: 0, completionTokens: 1_000_000 }, "cerebras", "gpt-oss-120b", 1).costUsd).toBe(1.1)
  })

  it("never prices an unknown model as free", () => {
    expect(priceFor("deepseek", "something-new")).toEqual(PROVIDER_PRICES.deepseek.models["deepseek-v4-pro"])
  })

  it("converts to EUR with a configurable rate", () => {
    expect(usdEurRate({})).toBe(0.95)
    expect(usdEurRate({ AGENT_USD_EUR_RATE: "0.9" })).toBe(0.9)
    expect(usdEurRate({ AGENT_USD_EUR_RATE: "nonsense" })).toBe(0.95)
    expect(costOf({ promptTokens: 0, cacheHitTokens: 0, completionTokens: 1_000_000 }, "deepseek", "deepseek-flash", 0.5).costEur).toBe(0.6)
  })
})
