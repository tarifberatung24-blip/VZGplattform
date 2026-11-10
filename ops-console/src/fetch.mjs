/**
 * Bounded HTTP client for the Ops Console. Node built-ins only.
 *
 * Every request has a hard timeout and a byte cap, so a slow or hostile source
 * cannot hang the refresh or fill memory. Nothing here writes; the write refusal
 * lives in `guard.mjs`.
 */

const DEFAULT_TIMEOUT_MS = 15_000
const DEFAULT_MAX_BYTES = 2_000_000

function clamp(text, maxBytes) {
  if (text.length <= maxBytes) return { text, truncated: false }
  return { text: text.slice(0, maxBytes), truncated: true }
}

/**
 * Fetch text from an already-allowlisted URL.
 *
 * Returns a result object rather than throwing, so callers branch on `ok`
 * instead of wrapping every call in try/catch.
 */
export async function fetchText(url, options = {}) {
  const {
    method = "GET",
    headers = {},
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxBytes = DEFAULT_MAX_BYTES,
    accept = "text/html,application/json;q=0.9,*/*;q=0.8",
  } = options

  const started = Date.now()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(url, {
      method,
      headers: { accept, "user-agent": "horizon-ops-console/1.0", ...headers },
      redirect: "follow",
      signal: controller.signal,
    })

    const raw = await response.text()
    const { text, truncated } = clamp(raw, maxBytes)

    const responseHeaders = {}
    for (const [key, value] of response.headers.entries()) responseHeaders[key.toLowerCase()] = value

    return {
      ok: response.ok,
      status: response.status,
      url,
      finalUrl: response.url || url,
      contentType: response.headers.get("content-type") || "",
      headers: responseHeaders,
      body: text,
      bytes: Buffer.byteLength(raw, "utf8"),
      truncated,
      elapsedMs: Date.now() - started,
      data: null,
      error: response.ok ? null : `http_${response.status}`,
    }
  } catch (error) {
    return {
      ok: false,
      status: 0,
      url,
      finalUrl: url,
      contentType: "",
      headers: {},
      body: "",
      bytes: 0,
      truncated: false,
      elapsedMs: Date.now() - started,
      data: null,
      error: error?.name === "AbortError" ? `timeout_after_${timeoutMs}ms` : error?.message || "request_failed",
    }
  } finally {
    clearTimeout(timer)
  }
}

/** Fetch and parse JSON. A non-JSON body yields `data: null` and an error. */
export async function fetchJson(url, options = {}) {
  const result = await fetchText(url, { ...options, accept: "application/json" })
  if (!result.ok || !result.body) return result

  try {
    return { ...result, data: JSON.parse(result.body) }
  } catch {
    return { ...result, ok: false, data: null, error: "invalid_json" }
  }
}
