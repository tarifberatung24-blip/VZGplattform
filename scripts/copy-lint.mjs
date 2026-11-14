import fs from "node:fs"
import path from "node:path"
import process from "node:process"

/**
 * Rule #1 (AGENTS.md): a label is a label, not a paragraph.
 *
 * This guard keeps consent checkboxes, field labels, hints and buttons short and
 * refuses to let the same sentence appear twice in the user-facing copy. A second
 * copy of a sentence is how its meaning drifts, and the owner sees the same text
 * twice on the page. Legal prose shown once (a disclaimer) is exempt: its key is
 * not a label key, and its length is not the problem the rule targets.
 */

const ROOTS = ["app", "lib", "components"]
// A label, hint or consent line is one short sentence. Past this it is a wall of
// text on a phone and people stop reading it.
export const MAX_LABEL = 140
// Below this length a repeated string is a term, a unit or a proper name, not copy.
export const DUP_MIN = 60
const LABEL_KEY = /(consent|agree|accept|terms|required|label|hint|placeholder|cta|button|action|empty|error|checkbox|confirm|toggle)/i
const IGNORE_LINE = /className|https?:\/\/|import |require\(|@\/|\.(tsx?|mjs|json)\b|^\s*(\/\/|\*)/
// Only prose a person reads. A SQL column list, a hash or a test name has no
// Cyrillic or German umlaut, so it is never mistaken for user-facing copy.
const PROSE = /[а-яА-Я]|[äöüßÄÖÜ]/
const EXCLUDE = /(\.test\.|app\/api\/|supabase\/|\.spec\.)/
// Parallel copy that is deliberate: each of these pairs is two views of the same
// offer with their own audience, so the sentence is shared on purpose.
const ALLOW_CROSS_FILE = new Set([
  "lib/horizon/agentur/copy.ts|lib/horizon/jobcenter/copy.ts",
])

const collectFiles = (root) => {
  const files = []
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (["node_modules", ".next", ".git"].includes(entry.name)) continue
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.(tsx|ts)$/.test(entry.name)) files.push(full)
    }
  }
  for (const dir of ROOTS) {
    const full = path.join(root, dir)
    if (fs.existsSync(full)) walk(full)
  }
  return files
}

/** Returns every finding as a string. Empty array means the copy is clean. */
export function lintCopy(root = process.cwd()) {
  const files = collectFiles(root)
  const findings = []
  const globalSeen = new Map()

  for (const file of files) {
    const rel = path.relative(root, file)
    if (EXCLUDE.test(rel)) continue
    const lines = fs.readFileSync(file, "utf8").split("\n")
    // The same sentence written twice in one file is always a mistake: it either
    // belongs in one constant or one of the two copies is dead.
    const seen = new Map()
    lines.forEach((line, index) => {
      const at = `${rel}:${index + 1}`
      for (const match of line.matchAll(/([A-Za-z_$][\w$]*)\s*:\s*"((?:[^"\\]|\\.)*)"/g)) {
        const [, key, value] = match
        if (LABEL_KEY.test(key) && PROSE.test(value) && value.length > MAX_LABEL) {
          findings.push(`${at} label "${key}" is ${value.length} chars (max ${MAX_LABEL})`)
        }
      }
      if (IGNORE_LINE.test(line)) return
      for (const match of line.matchAll(new RegExp(`"((?:[^"\\\\]|\\\\.){${DUP_MIN},})"`, "g"))) {
        if (!PROSE.test(match[1])) continue
        const first = seen.get(match[1])
        if (first) findings.push(`${rel} repeats the same text at ${first} and ${index + 1} → "${match[1].slice(0, 70)}…"`)
        else seen.set(match[1], index + 1)
        const elsewhere = globalSeen.get(match[1])
        if (elsewhere && elsewhere.rel !== rel) {
          const pair = [rel, elsewhere.rel].sort().join("|")
          if (!ALLOW_CROSS_FILE.has(pair)) {
            findings.push(`"${match[1].slice(0, 70)}…" is written in ${elsewhere.at} and again in ${at}`)
          }
        } else if (!elsewhere) {
          globalSeen.set(match[1], { at, rel })
        }
      }
    })
  }

  return { findings, scanned: files.length }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { findings, scanned } = lintCopy()
  console.log(`copy:lint scanned ${scanned} files`)
  if (findings.length) {
    console.log(findings.join("\n"))
    console.error(`copy:lint found ${findings.length} problem(s). Rule #1: short labels, links instead of sentences, no sentence twice.`)
    process.exit(1)
  }
}
