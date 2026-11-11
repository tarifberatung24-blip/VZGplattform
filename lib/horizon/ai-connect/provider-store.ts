import "server-only"

import { createJourneyDb } from "@/lib/journey/db"
import {
  AI_PROVIDER_PROTOCOLS,
  isBuiltInProviderId,
  isValidProviderId,
  type AiProviderProtocol,
  type CustomAiProvider,
  type CustomAiProviderInput,
} from "./provider-types"

/**
 * Custom AI providers the owner adds from the control center.
 *
 * The registry used to be a fixed list compiled into `providers.ts`, so adding an
 * OpenAI-compatible endpoint meant a code change and a deploy. This store makes it
 * data: a row the owner writes in the console. The provider's API key is not here —
 * it goes to the existing encrypted vault (`horizon_ai_provider_credentials`) under
 * the same id, so one credential path is kept for every provider, built-in or not.
 *
 * The base URL is validated the same way the runtime validates it, so a provider
 * that saves here is a provider the runtime can actually call.
 */

type StoredRow = {
  id: string
  label: string
  protocol: string
  base_url: string
  model_hint: string | null
  enabled: boolean
  created_at: string | null
}

function toProvider(row: StoredRow): CustomAiProvider {
  const protocol = (AI_PROVIDER_PROTOCOLS as readonly string[]).includes(row.protocol)
    ? (row.protocol as AiProviderProtocol)
    : "openai"
  return {
    id: row.id,
    label: row.label,
    protocol,
    baseUrl: row.base_url,
    modelHint: row.model_hint,
    enabled: row.enabled,
    createdAt: row.created_at,
  }
}

/**
 * The same validation the runtime applies to a base URL: http(s) only, no embedded
 * credentials, no fragment, and the trailing slash trimmed so the joined endpoint
 * is stable. Returning the normalized value keeps the row and the runtime in step.
 */
export function normalizeProviderBaseUrl(value: string): { ok: true; url: string } | { ok: false; code: string } {
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > 2048) return { ok: false, code: "PROVIDER_URL_INVALID" }
  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    return { ok: false, code: "PROVIDER_URL_INVALID" }
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.hash) {
    return { ok: false, code: "PROVIDER_URL_INVALID" }
  }
  return { ok: true, url: trimmed.replace(/\/+$/, "") }
}

/** Every enabled custom provider, newest first. Returns [] when the store is unset. */
export async function listCustomProviders(): Promise<CustomAiProvider[]> {
  const db = createJourneyDb()
  if (!db) return []
  const { data, error } = await db
    .from("horizon_ai_providers")
    .select("id, label, protocol, base_url, model_hint, enabled, created_at")
    .order("created_at", { ascending: true })
  if (error || !data) return []
  return (data as StoredRow[]).map(toProvider)
}

/**
 * Adds a custom provider. The id must be a valid slug and must not shadow a
 * built-in provider, so the console can never redefine, say, `openrouter` and
 * silently change what the runtime calls. Re-adding an existing custom id updates
 * it, which is how the console edits one.
 */
export async function addCustomProvider(
  adminId: string,
  input: CustomAiProviderInput,
): Promise<{ ok: true; provider: CustomAiProvider } | { ok: false; code: string }> {
  const id = input.id.trim().toLowerCase()
  if (!isValidProviderId(id)) return { ok: false, code: "PROVIDER_ID_INVALID" }
  if (isBuiltInProviderId(id)) return { ok: false, code: "PROVIDER_ID_RESERVED" }

  const label = input.label.trim()
  if (!label || label.length > 80) return { ok: false, code: "PROVIDER_LABEL_INVALID" }
  if (!(AI_PROVIDER_PROTOCOLS as readonly string[]).includes(input.protocol)) {
    return { ok: false, code: "PROVIDER_PROTOCOL_INVALID" }
  }

  const url = normalizeProviderBaseUrl(input.baseUrl)
  if (!url.ok) return { ok: false, code: url.code }

  const modelHint = input.modelHint?.trim() || null
  if (modelHint && modelHint.length > 160) return { ok: false, code: "PROVIDER_MODEL_INVALID" }

  const db = createJourneyDb()
  if (!db) return { ok: false, code: "PROVIDER_STORE_UNAVAILABLE" }

  const { error } = await db.from("horizon_ai_providers").upsert(
    {
      id,
      label,
      protocol: input.protocol,
      base_url: url.url,
      model_hint: modelHint,
      enabled: true,
      created_by: adminId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  )
  if (error) return { ok: false, code: "PROVIDER_SAVE_FAILED" }

  return {
    ok: true,
    provider: {
      id,
      label,
      protocol: input.protocol,
      baseUrl: url.url,
      modelHint,
      enabled: true,
      createdAt: null,
    },
  }
}

/**
 * Removes a provider for real, built-in or not.
 *
 * A custom provider is removed by deleting its row. A built-in provider is compiled
 * into the code and cannot be deleted, so removing it records its id in
 * `horizon_ai_provider_removals`; that row is what makes the removal real — the
 * provider drops out of `listProviderStatuses`, the runtime refuses to select it, and
 * its stored credential is purged. Either way the stored key is deleted first, so a
 * removal never leaves a key behind with no provider to belong to.
 */
export async function removeProvider(
  adminId: string,
  providerId: string,
): Promise<{ ok: true; kind: "custom" | "built-in" } | { ok: false; code: string }> {
  const id = providerId.trim().toLowerCase()
  if (!isValidProviderId(id)) return { ok: false, code: "PROVIDER_ID_INVALID" }

  const db = createJourneyDb()
  if (!db) return { ok: false, code: "PROVIDER_STORE_UNAVAILABLE" }

  if (!isBuiltInProviderId(id)) {
    // A custom provider is removed by deleting its row, then its stored key. The
    // row is what makes it disappear, so it goes first: if the key purge fails the
    // provider is already gone and a retry is harmless.
    const { error } = await db.from("horizon_ai_providers").delete().eq("id", id)
    if (error) return { ok: false, code: "PROVIDER_DELETE_FAILED" }
    const credentialDelete = await db.from("horizon_ai_provider_credentials").delete().eq("provider_id", id)
    if (credentialDelete.error) return { ok: false, code: "PROVIDER_DELETE_FAILED" }
    return { ok: true, kind: "custom" }
  }

  // A built-in is compiled into the code, so the tombstone is what takes it out of
  // service. It is written BEFORE the key is purged: on a deployment where the
  // removals table is not present yet, the write fails and the stored key is left
  // untouched, instead of the key being destroyed while the provider stays active.
  const { error: tombstoneError } = await db.from("horizon_ai_provider_removals").upsert(
    { id, removed_by: adminId, removed_at: new Date().toISOString() },
    { onConflict: "id" },
  )
  if (tombstoneError) return { ok: false, code: "PROVIDER_DELETE_FAILED" }

  const credentialDelete = await db.from("horizon_ai_provider_credentials").delete().eq("provider_id", id)
  if (credentialDelete.error) return { ok: false, code: "PROVIDER_DELETE_FAILED" }
  return { ok: true, kind: "built-in" }
}

/**
 * Brings a removed built-in provider back. Deleting the removal row is the whole
 * action: the provider was never gone from the code, only switched off.
 */
export async function restoreProvider(
  providerId: string,
): Promise<{ ok: true } | { ok: false; code: string }> {
  const id = providerId.trim().toLowerCase()
  if (!isValidProviderId(id)) return { ok: false, code: "PROVIDER_ID_INVALID" }
  if (!isBuiltInProviderId(id)) return { ok: false, code: "PROVIDER_NOT_BUILT_IN" }

  const db = createJourneyDb()
  if (!db) return { ok: false, code: "PROVIDER_STORE_UNAVAILABLE" }

  const { error } = await db.from("horizon_ai_provider_removals").delete().eq("id", id)
  if (error) return { ok: false, code: "PROVIDER_RESTORE_FAILED" }
  return { ok: true }
}

/** The built-in provider ids the owner has removed. Returns [] when the store is unset. */
export async function listRemovedProviderIds(): Promise<string[]> {
  const db = createJourneyDb()
  if (!db) return []
  const { data, error } = await db.from("horizon_ai_provider_removals").select("id")
  if (error || !data) return []
  return (data as Array<{ id: string }>).map((row) => row.id)
}
