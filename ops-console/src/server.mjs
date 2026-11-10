/**
 * Ops Console server. Node built-ins only — no npm dependency is added.
 *
 * Endpoints:
 *   GET /            the console page (public/index.html)
 *   GET /api/snapshot  a fresh snapshot (may be slow; reads every source)
 *   GET /api/health    liveness of the console itself
 *
 * The server binds to localhost by default and is meant to be run on the owner's
 * machine. It has no authentication of its own on purpose — it is a local tool —
 * but it never exposes a credential: the page shows configured/not-configured,
 * never a value.
 */

import http from "node:http"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import { loadConfig } from "./config.mjs"
import { buildSnapshot } from "./snapshot.mjs"
import { redact } from "./redact.mjs"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const PUBLIC_DIR = path.join(HERE, "..", "public")

const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
}

function sendJson(res, status, body) {
  const payload = JSON.stringify(body)
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" })
  res.end(payload)
}

function serveStatic(res, filePath) {
  const ext = path.extname(filePath)
  const type = CONTENT_TYPES[ext] || "application/octet-stream"
  try {
    const body = fs.readFileSync(filePath)
    res.writeHead(200, { "content-type": type, "cache-control": "no-store" })
    res.end(body)
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" })
    res.end("Not found")
  }
}

export function createServer({ env = process.env, previousRadarRef = { alerts: [] } } = {}) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", "http://localhost")

    if (req.method !== "GET" && req.method !== "HEAD") {
      return sendJson(res, 405, { error: "method_not_allowed" })
    }

    if (url.pathname === "/api/health") {
      return sendJson(res, 200, { status: "ok", service: "horizon-ops-console" })
    }

    if (url.pathname === "/api/snapshot") {
      try {
        const snapshot = await buildSnapshot({ env, previousRadar: previousRadarRef.alerts })
        previousRadarRef.alerts = snapshot.radar.alerts
        return sendJson(res, 200, snapshot)
      } catch (error) {
        return sendJson(res, 500, { error: "snapshot_failed", message: redact(error?.message || "unknown", env) })
      }
    }

    // Static files under public/. Path traversal is refused before any read.
    const relative = url.pathname === "/" ? "/index.html" : url.pathname
    const resolved = path.join(PUBLIC_DIR, path.normalize(relative))
    if (!resolved.startsWith(PUBLIC_DIR)) {
      res.writeHead(403, { "content-type": "text/plain; charset=utf-8" })
      return res.end("Forbidden")
    }
    return serveStatic(res, resolved)
  })
}

/** Start the console and log its address. Called by `cli.mjs serve`. */
export function startServer({ env = process.env, onReady } = {}) {
  const config = loadConfig(env)
  const server = createServer({ env })
  server.listen(config.port, config.host, () => {
    const address = `http://${config.host}:${config.port}`
    if (onReady) onReady(address)
    else console.log(`HORIZON Ops Console → ${address}`)
  })
  return server
}
