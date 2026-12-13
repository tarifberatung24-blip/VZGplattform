import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

/**
 * Next.js throws at runtime ("A "use server" file can only export async
 * functions, found object") when a server-action module exports anything else.
 * tsc and the build do not catch it; production did (cost-reduction, 2026-12-13).
 */
const ROOTS = ["app", "lib", "components"]

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return name === "node_modules" ? [] : files(path)
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : []
  })
}

describe('"use server" modules', () => {
  it("export only async functions (and types)", () => {
    const offenders: string[] = []
    for (const file of ROOTS.flatMap(files)) {
      const source = readFileSync(file, "utf8")
      if (!/^\s*["']use server["']/.test(source)) continue
      for (const line of source.split("\n")) {
        if (!/^export\s/.test(line) || /^export\s+(type|interface)\s/.test(line) || /^export\s+async\s+function\s/.test(line)) continue
        if (/^export\s+type\s*\{/.test(line)) continue
        offenders.push(`${file}: ${line.trim()}`)
      }
    }
    expect(offenders).toEqual([])
  })
})
