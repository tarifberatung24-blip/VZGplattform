/**
 * Hard guard: real customer or case data never goes to a provider without a DPA + ZDR.
 *
 * HORIZON's rule (CLAUDE.md, ai-features-letter-explainer.md): no customer or worker personal data
 * to external LLMs, except the letter explainer after a signed DPA and Zero Data Retention.
 * DeepSeek, xAI and Cerebras have neither here, so they may only be used in an environment that
 * holds synthetic or test data, declared with HORIZON_AI_SYNTHETIC_DATA_ONLY=1. Without the flag,
 * every call path that could carry real data (Agent Runs case steps, the streaming case
 * assistant, the Agent Core chat) refuses these providers.
 */
export const SYNTHETIC_ONLY_PROVIDERS: readonly string[] = ["deepseek", "xai", "cerebras"]

type Env = Readonly<Record<string, string | undefined>>

export function isSyntheticDataEnvironment(env: Env = process.env): boolean {
  return env.HORIZON_AI_SYNTHETIC_DATA_ONLY === "1"
}

/** Whether this provider may receive data in this environment. */
export function providerMayReceiveData(providerId: string, env: Env = process.env): boolean {
  return !SYNTHETIC_ONLY_PROVIDERS.includes(providerId) || isSyntheticDataEnvironment(env)
}

export function assertProviderMayReceiveData(providerId: string, env: Env = process.env): void {
  if (!providerMayReceiveData(providerId, env)) throw new Error("AI_PROVIDER_SYNTHETIC_ONLY")
}
