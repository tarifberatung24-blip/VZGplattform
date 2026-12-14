import { roundMoney, type CostedUsage, type TokenUsage } from "./tool-calling"

/**
 * Typed per-provider price table for the tool-calling router, USD per 1M tokens.
 *
 * - DeepSeek: api-docs.deepseek.com/quick_start/pricing (read 2026-12-14). DeepSeek bills a PEAK
 *   rate (01:00-04:00 and 06:00-10:00 UTC, Mon-Fri) and an OFF-PEAK rate (half). The table uses
 *   PEAK, so recorded cost and the budget cap are never below the real bill. `deepseek-flash`
 *   (served by DeepSeek-V4.1-Flash-1214) is the default; `deepseek-chat`/`deepseek-reasoner`
 *   were retired on 2026-07-24.
 * - xAI: docs.x.ai/docs/models (read 2026-12-14), grok-4.7. No cached-input price is listed,
 *   so cache hits are priced as normal input.
 * - Cerebras: api.cerebras.ai/public/v1/models/gpt-oss-120b (read 2026-12-14).
 *
 * An unknown model is priced like the most expensive model of its provider, never as free.
 */
export const TOOL_CALLING_PROVIDERS = ["deepseek", "xai", "cerebras"] as const
export type ToolCallingProviderId = (typeof TOOL_CALLING_PROVIDERS)[number]
export const DEFAULT_TOOL_CALLING_PROVIDER: ToolCallingProviderId = "deepseek"

export type ModelPrice = { inputCacheHit: number; inputCacheMiss: number; output: number }
export type ProviderPricing = { checkedAt: string; defaultModel: string; models: Readonly<Record<string, ModelPrice>> }

const DEEPSEEK_FLASH: ModelPrice = { inputCacheHit: 0.006, inputCacheMiss: 0.3, output: 1.2 }

export const PROVIDER_PRICES: Readonly<Record<ToolCallingProviderId | "mock", ProviderPricing>> = Object.freeze({
  deepseek: {
    checkedAt: "2026-12-14",
    defaultModel: "deepseek-flash",
    models: { "deepseek-flash": DEEPSEEK_FLASH, "deepseek-v4-flash": DEEPSEEK_FLASH, "deepseek-v4-pro": { inputCacheHit: 0.044, inputCacheMiss: 1.32, output: 3.96 } },
  },
  xai: { checkedAt: "2026-12-14", defaultModel: "grok-4.7", models: { "grok-4.7": { inputCacheHit: 2.0, inputCacheMiss: 2.0, output: 6.0 } } },
  cerebras: { checkedAt: "2026-12-14", defaultModel: "gpt-oss-120b", models: { "gpt-oss-120b": { inputCacheHit: 0.35, inputCacheMiss: 0.35, output: 0.75 } } },
  /** The mock is priced like deepseek-flash, so local runs give a realistic estimate. */
  mock: { checkedAt: "2026-12-14", defaultModel: "mock", models: { mock: DEEPSEEK_FLASH } },
})

export function isToolCallingProviderId(value: unknown): value is ToolCallingProviderId {
  return typeof value === "string" && (TOOL_CALLING_PROVIDERS as readonly string[]).includes(value)
}

export function priceFor(providerId: ToolCallingProviderId | "mock", model: string): ModelPrice {
  const table = PROVIDER_PRICES[providerId].models
  const known = table[model.trim().toLowerCase()]
  if (known) return known
  return Object.values(table).reduce((max, price) => (price.output > max.output ? price : max))
}

/** USD -> EUR for reporting and the EUR budget. Override with AGENT_USD_EUR_RATE. */
export const DEFAULT_USD_EUR_RATE = 0.95

export function usdEurRate(env: Readonly<Record<string, string | undefined>> = process.env): number {
  const parsed = Number(env.AGENT_USD_EUR_RATE)
  return Number.isFinite(parsed) && parsed > 0 && parsed < 10 ? parsed : DEFAULT_USD_EUR_RATE
}

/** Cost of one call. Cache-hit tokens are part of the prompt tokens and billed at the hit price. */
export function costOf(usage: TokenUsage, providerId: ToolCallingProviderId | "mock", model: string, rate: number = usdEurRate()): CostedUsage {
  const price = priceFor(providerId, model)
  const hit = Math.min(Math.max(0, usage.cacheHitTokens), Math.max(0, usage.promptTokens))
  const miss = Math.max(0, usage.promptTokens - hit)
  const usd = (hit * price.inputCacheHit + miss * price.inputCacheMiss + Math.max(0, usage.completionTokens) * price.output) / 1_000_000
  return { ...usage, costUsd: roundMoney(usd), costEur: roundMoney(usd * rate) }
}
