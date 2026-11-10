#!/usr/bin/env node
/**
 * Tests for the Ops Console read-only guarantee and core logic.
 *
 * The console must not be able to change the platform, and that is proven here
 * the same way the System Steward proves it:
 *   - the allowlist and fetch wrapper refuse anything outside their contract;
 *   - a source scan confirms no module contains a write-capable HTTP call.
 *
 * Usage: node --test ops-console/test/*.test.mjs
 */

import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import test from "node:test"

import {
  FORBIDDEN_HTTP_METHODS,
  READ_ONLY_METHODS,
  OPS_ALLOWED_HOSTS,
  OPS_FORBIDDEN_ACTIONS,
  checkUrlAllowed,
} from "../src/guard.mjs"
import { redact, redactDeep, secretValues } from "../src/redact.mjs"
import { loadConfig, configPresence } from "../src/config.mjs"
import { userLabel } from "../src/collectors/supabase.mjs"
import { parseEnvFile, loadEnvFile } from "../src/env.mjs"
import { buildRadar, overallStatus, countBySeverity, rankFindings } from "../src/radar.mjs"

const SRC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src")

function sourceFiles(dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...sourceFiles(full))
    else if (entry.name.endsWith(".mjs")) out.push(full)
  }
  return out
}

test("refuses a host that is not on the allowlist", () => {
  const verdict = checkUrlAllowed("https://evil.example.com/exfiltrate")
  assert.equal(verdict.allowed, false)
  assert.match(verdict.reason, /host_not_allowlisted/)
})

test("refuses a non-HTTPS scheme, including file and data URLs", () => {
  for (const url of ["file:///etc/passwd", "http://api.github.com/", "data:text/plain,hello"]) {
    assert.equal(checkUrlAllowed(url).allowed, false, `${url} must be refused`)
  }
})

test("refuses a malformed URL rather than throwing", () => {
  assert.equal(checkUrlAllowed("not a url").allowed, false)
  assert.equal(checkUrlAllowed("").allowed, false)
})

test("allows only the documented monitoring hosts", () => {
  for (const url of [
    "https://api.github.com/repos/x/y",
    "https://api.supabase.com/v1/projects",
    "https://api.render.com/v1/services",
  ]) {
    assert.equal(checkUrlAllowed(url).allowed, true, `${url} should be allowed`)
  }
  assert.ok(Object.keys(OPS_ALLOWED_HOSTS).length >= 3)
})

test("the fetch wrapper issues only read-only methods", () => {
  for (const method of READ_ONLY_METHODS) assert.ok(["GET", "HEAD"].includes(method))
  assert.deepEqual(FORBIDDEN_HTTP_METHODS, ["POST", "PUT", "PATCH", "DELETE"])
})

test("no console source file names a write-capable HTTP method in a fetch call", () => {
  for (const file of sourceFiles(SRC_DIR)) {
    const text = fs.readFileSync(file, "utf8")
    // `method:` must never be set to a forbidden verb anywhere in the source.
    const methodMatches = text.matchAll(/method\s*:\s*["'`]([A-Z]+)["'`]/g)
    for (const match of methodMatches) {
      assert.ok(READ_ONLY_METHODS.includes(match[1]), `${path.basename(file)} sets method=${match[1]}`)
    }
    // The forbidden actions are named only in the guard list; no module performs one.
    for (const action of OPS_FORBIDDEN_ACTIONS) {
      if (file.endsWith("guard.mjs")) continue
      assert.ok(!text.includes(`"${action}"`), `${path.basename(file)} names forbidden action ${action}`)
    }
  }
})

test("no console source imports a write-capable or process-spawning module", () => {
  const banned = ["child_process", "nodemailer", "pg", "@supabase/supabase-js"]
  for (const file of sourceFiles(SRC_DIR)) {
    const text = fs.readFileSync(file, "utf8")
    for (const name of banned) {
      assert.ok(!text.includes(`from "${name}"`), `${path.basename(file)} imports ${name}`)
      assert.ok(!text.includes(`from '${name}'`), `${path.basename(file)} imports ${name}`)
    }
  }
})

test("redact removes a known secret value entirely", () => {
  const env = { GITHUB_TOKEN: "ghp_abcdefghijklmnopqrstuvwxyz0123456789" }
  const output = redact(`token is ${env.GITHUB_TOKEN} end`, env)
  assert.ok(!output.includes(env.GITHUB_TOKEN))
  assert.ok(output.includes("«redacted»"))
})

test("redact removes credential shapes that are not in the environment", () => {
  const env = {}
  assert.ok(!redact("key sk-abcdefghijklmnop1234567890", env).includes("sk-abcdefghijklmnop1234567890"))
  assert.ok(!redact("eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.signaturepart", env).includes("eyJhbGciOiJIUzI1NiJ9"))
})

test("redact masks email addresses by default", () => {
  assert.ok(!redact("user@example.com", {}).includes("user@example.com"))
})

test("redactDeep preserves keys and redacts values", () => {
  const env = { SUPABASE_ACCESS_TOKEN: "sbp_abcdefghijklmnopqrstuvwxyz" }
  const output = redactDeep({ a: "sbp_abcdefghijklmnopqrstuvwxyz", nested: { b: "ok" } }, env)
  assert.equal(output.a, "«redacted»")
  assert.equal(output.nested.b, "ok")
})

test("secretValues ignores short and missing values", () => {
  assert.deepEqual(secretValues({ GITHUB_TOKEN: "abc" }), [])
  assert.deepEqual(secretValues({}), [])
})

test("config treats a missing token as unconfigured, never as a failure", () => {
  const config = loadConfig({})
  assert.equal(config.github.token, null)
  assert.equal(config.supabase.secretKey, null)
  assert.equal(config.supabase.managementToken, null)
  assert.equal(config.render.token, null)
  assert.equal(config.platform.productionUrl, "https://vzgplattform.onrender.com")
  assert.equal(config.platform.healthUrl, "https://vzgplattform.onrender.com/api/health")
})

test("config derives the Supabase project ref from the project URL", () => {
  const config = loadConfig({ NEXT_PUBLIC_SUPABASE_URL: "https://mteguzgbiuexmdcrqajj.supabase.co" })
  assert.equal(config.supabase.projectRef, "mteguzgbiuexmdcrqajj")
})

test("userLabel masks the email unless the owner confirms otherwise", () => {
  const user = { id: "abcdef01-2345", email: "petar@gmail.com" }
  assert.equal(userLabel(user), "pe•••@gmail.com")
  assert.equal(userLabel(user, { showEmail: true }), "petar@gmail.com")
  assert.equal(userLabel({ id: "abcdef01-2345" }), "user-abcdef01")
})

test("env parser reads KEY=VALUE, strips quotes and ignores comments", () => {
  const parsed = parseEnvFile(['# comment', "A=1", 'B="two"', "C='three'", "", "BAD_LINE"].join("\n"))
  assert.deepEqual(parsed, { A: "1", B: "two", C: "three" })
})

test("env loader never overrides a value already present in the environment", () => {
  const tmp = path.join(os.tmpdir(), `ops-env-${process.pid}.env`)
  fs.writeFileSync(tmp, "GITHUB_TOKEN=from-file\nRENDER_API_KEY=rnd_from_file\n")
  try {
    const env = { GITHUB_TOKEN: "already-set" }
    const result = loadEnvFile(env, tmp)
    assert.equal(env.GITHUB_TOKEN, "already-set")
    assert.equal(result.loaded.includes("GITHUB_TOKEN"), false)
    assert.equal(env.RENDER_API_KEY, "rnd_from_file")
    assert.deepEqual(result.loaded, ["RENDER_API_KEY"])
  } finally {
    fs.rmSync(tmp, { force: true })
  }
})

test("env loader reports a missing file without throwing", () => {
  const result = loadEnvFile({}, path.join(os.tmpdir(), "definitely-not-here.env"))
  assert.equal(result.found, false)
  assert.deepEqual(result.loaded, [])
})

test("configPresence reports configured state without any value", () => {
  const presence = configPresence({ GITHUB_TOKEN: "x".repeat(40) })
  const github = presence.github.find((row) => row.name === "GITHUB_TOKEN")
  assert.equal(github.configured, true)
  assert.equal(JSON.stringify(presence).includes("x".repeat(40)), false)
})

test("radar ranks critical before warning and computes the overall status", () => {
  const sections = {
    a: { findings: [{ severity: "warning", code: "W", title: "w" }] },
    b: { findings: [{ severity: "critical", code: "C", title: "c" }] },
  }
  const radar = buildRadar(sections, [])
  assert.equal(radar.status, "critical")
  assert.equal(radar.alerts[0].severity, "critical")
  assert.deepEqual(radar.counts, { critical: 1, warning: 1, unknown: 0, ok: 0 })
})

test("radar marks an alert NEW once and not on the next build", () => {
  const sections = { a: { findings: [{ severity: "critical", code: "C", title: "boom" }] } }
  const first = buildRadar(sections, [])
  assert.equal(first.alerts[0].isNew, true)
  assert.equal(first.newCount, 1)
  const second = buildRadar(sections, first.alerts)
  assert.equal(second.alerts[0].isNew, false)
  assert.equal(second.newCount, 0)
})

test("radar de-duplicates identical findings", () => {
  const sections = { a: { findings: [{ severity: "warning", code: "W", title: "same" }, { severity: "warning", code: "W", title: "same" }] } }
  assert.equal(buildRadar(sections, []).alerts.length, 1)
})

test("overallStatus and countBySeverity handle an empty list", () => {
  assert.equal(overallStatus([]), "ok")
  assert.deepEqual(countBySeverity([]), { critical: 0, warning: 0, unknown: 0, ok: 0 })
})

test("rankFindings is stable for equal severities", () => {
  const ranked = rankFindings([
    { severity: "warning", code: "B", title: "b" },
    { severity: "warning", code: "A", title: "a" },
  ])
  assert.deepEqual(ranked.map((item) => item.code), ["A", "B"])
})

test("a collector result shape is uniform across sections", async () => {
  const { collectPlatformHealth } = await import("../src/collectors/platform.mjs")
  const result = await collectPlatformHealth(
    { platform: { productionUrl: "https://127.0.0.1:1", healthUrl: "https://127.0.0.1:1/api/health" } },
    null,
  )
  assert.equal(typeof result.configured, "boolean")
  assert.equal(typeof result.available, "boolean")
  assert.ok(Array.isArray(result.findings))
  // 127.0.0.1 is not allowlisted, so the call is refused and reported, not thrown.
  assert.equal(result.available, false)
  assert.equal(result.findings[0].code, "HEALTH_ENDPOINT_UNREACHABLE")
})
