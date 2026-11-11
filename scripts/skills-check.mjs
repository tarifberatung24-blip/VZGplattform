#!/usr/bin/env node
/**
 * Agent Skills conformance checker for VZGplattform.
 *
 * The project-local skills under `.openhands/skills/` follow the open Agent
 * Skills format (https://agentskills.io/specification): a directory per skill
 * with a `SKILL.md` whose YAML frontmatter carries `name` and `description`.
 * A client only reads `name` and `description` at startup, so a malformed
 * frontmatter means the skill silently never activates — the failure is
 * invisible at runtime, which is exactly why it is checked here instead.
 *
 * This is a dependency-free re-implementation of the reference validator
 * (github.com/agentskills/agentskills, `skills-ref`). It uses Node built-ins
 * only, so it runs in CI and in a bare sandbox without installing anything, and
 * it is deliberately strict: frontmatter it cannot parse is reported as an
 * error rather than skipped.
 *
 * Usage:
 *   node scripts/skills-check.mjs [--root <dir>]... [--json]
 *
 * Exit code 0 when every skill is valid, 1 when any skill fails or a root is
 * missing. With no `--root`, the project skill root is checked.
 */

import fs from "node:fs"
import path from "node:path"
import process from "node:process"

export const SKILLS_SPEC_URL = "https://agentskills.io/specification"
export const DEFAULT_SKILL_ROOTS = [".openhands/skills"]

const MAX_NAME_LENGTH = 64
const MAX_DESCRIPTION_LENGTH = 1024
const MAX_COMPATIBILITY_LENGTH = 500

/** Allowed frontmatter keys, per the Agent Skills specification. */
export const ALLOWED_FIELDS = new Set([
  "name",
  "description",
  "license",
  "allowed-tools",
  "metadata",
  "compatibility",
])

/**
 * Parse a minimal, well-defined subset of YAML frontmatter.
 *
 * The spec only needs scalars, one level of `metadata` mapping, and block
 * scalars. Anything outside that subset throws rather than being guessed at,
 * because a silent mis-parse is worse than a loud failure for a format whose
 * whole job is to be read by a machine.
 */
export function parseFrontmatter(content) {
  const lines = content.split(/\r?\n/)
  if (lines[0]?.trim() !== "---") {
    throw new Error("SKILL.md must start with YAML frontmatter (---)")
  }
  let end = -1
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === "---") {
      end = i
      break
    }
  }
  if (end === -1) throw new Error("SKILL.md frontmatter is not closed with ---")

  const block = lines.slice(1, end)
  const body = lines.slice(end + 1).join("\n").trim()
  const data = {}

  for (let i = 0; i < block.length; i++) {
    const line = block[i]
    if (!line.trim() || line.trim().startsWith("#")) continue
    const match = /^([A-Za-z0-9_-]+):(.*)$/.exec(line)
    if (!match) throw new Error(`unsupported frontmatter line: ${line}`)
    const key = match[1]
    let rest = match[2].trim()

    if (rest === ">" || rest === "|" || /^[>|][-+]?$/.test(rest)) {
      const folded = rest.startsWith(">")
      const collected = []
      let j = i + 1
      while (j < block.length && (/^\s/.test(block[j]) || block[j].trim() === "")) {
        collected.push(block[j].replace(/^\s+/, ""))
        j++
      }
      i = j - 1
      data[key] = folded
        ? collected.join(" ").trim()
        : collected.join("\n").replace(/\n+$/, "")
      continue
    }

    if (rest === "") {
      const map = {}
      let j = i + 1
      while (j < block.length && /^\s+\S/.test(block[j])) {
        const entry = /^\s+([A-Za-z0-9_.-]+):\s*(.*)$/.exec(block[j])
        if (!entry) throw new Error(`unsupported nested frontmatter line: ${block[j]}`)
        map[entry[1]] = unquote(entry[2].trim())
        j++
      }
      if (j === i + 1) throw new Error(`frontmatter key '${key}' has no value`)
      i = j - 1
      data[key] = map
      continue
    }

    // A plain scalar may continue on more-indented lines, and YAML folds the
    // line breaks into spaces. Without this, a valid multi-line `description`
    // is rejected as malformed even though the reference validator accepts it.
    // A value that opens with a quote is a quoted scalar and stays single-line.
    if (rest !== "" && !/^["']/.test(rest)) {
      let value = rest
      let blanks = 0
      let j = i + 1
      let continued = false
      while (j < block.length && (block[j].trim() === "" || /^\s/.test(block[j]))) {
        if (block[j].trim() === "") {
          blanks++
        } else {
          continued = true
          value += blanks > 0 ? "\n".repeat(blanks) : " "
          value += block[j].trim()
          blanks = 0
        }
        j++
      }
      if (continued) {
        i = j - 1
        data[key] = unquote(value)
        continue
      }
    }

    data[key] = unquote(rest)
  }

  return { data, body }
}

function unquote(value) {
  if (
    (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
    (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
  ) {
    return value.slice(1, -1)
  }
  return value
}

/**
 * Validate parsed frontmatter. Returns a list of human-readable problems; an
 * empty list means the skill conforms. `dirName` enables the spec rule that the
 * skill name must match its parent directory.
 */
export function validateFrontmatter(data, dirName) {
  const errors = []

  for (const key of Object.keys(data)) {
    if (!ALLOWED_FIELDS.has(key)) errors.push(`unexpected frontmatter field: '${key}'`)
  }

  if (!("name" in data)) {
    errors.push("missing required field: 'name'")
  } else {
    const name = data.name
    if (typeof name !== "string" || !name.trim()) {
      errors.push("field 'name' must be a non-empty string")
    } else {
      if (name !== name.toLowerCase()) errors.push(`name '${name}' must be lowercase`)
      if (name.length > MAX_NAME_LENGTH) {
        errors.push(`name '${name}' exceeds ${MAX_NAME_LENGTH} characters`)
      }
      if (name.startsWith("-") || name.endsWith("-")) {
        errors.push("name cannot start or end with a hyphen")
      }
      if (name.includes("--")) errors.push("name cannot contain consecutive hyphens")
      // The format also permits Unicode letters; the project restricts names to
      // ASCII kebab-case, which every skill here uses.
      if (!/^[a-z0-9-]+$/.test(name)) {
        errors.push(`name '${name}' may only contain lowercase ASCII letters, digits and hyphens`)
      }
      if (dirName && name !== dirName) {
        errors.push(`directory '${dirName}' must match skill name '${name}'`)
      }
    }
  }

  if (!("description" in data)) {
    errors.push("missing required field: 'description'")
  } else if (typeof data.description !== "string" || !data.description.trim()) {
    errors.push("field 'description' must be a non-empty string")
  } else if (data.description.length > MAX_DESCRIPTION_LENGTH) {
    errors.push(`description exceeds ${MAX_DESCRIPTION_LENGTH} characters (${data.description.length})`)
  }

  if ("compatibility" in data) {
    if (typeof data.compatibility !== "string") {
      errors.push("field 'compatibility' must be a string")
    } else if (data.compatibility.length > MAX_COMPATIBILITY_LENGTH) {
      errors.push(`compatibility exceeds ${MAX_COMPATIBILITY_LENGTH} characters`)
    }
  }

  return errors
}

/** Validate one skill directory. Returns `{ name, description, errors }`. */
export function validateSkillDir(skillDir) {
  const skillMd = path.join(skillDir, "SKILL.md")
  if (!fs.existsSync(skillMd)) {
    return { name: null, description: null, errors: ["missing required file: SKILL.md"] }
  }
  let parsed
  try {
    parsed = parseFrontmatter(fs.readFileSync(skillMd, "utf8"))
  } catch (error) {
    return { name: null, description: null, errors: [error.message] }
  }
  const errors = validateFrontmatter(parsed.data, path.basename(skillDir))
  errors.push(...validateProjectConventions(parsed.data, parsed.body))
  return {
    name: typeof parsed.data.name === "string" ? parsed.data.name : null,
    description: typeof parsed.data.description === "string" ? parsed.data.description : null,
    errors,
  }
}

/**
 * Project conventions layered on top of the format, so the quality pattern
 * adopted from `pydantic/skills` cannot silently rot. These are not required by
 * the standard; they are what every skill in this repository is expected to have.
 */
export function validateProjectConventions(data, body) {
  const errors = []
  if (!("license" in data)) errors.push("project convention: add a 'license' field")
  if (typeof data.metadata !== "object" || !data.metadata?.version) {
    errors.push("project convention: add 'metadata.version'")
  }
  if (!/^##\s+When not to use\b/m.test(body)) {
    errors.push("project convention: add a '## When not to use' section")
  }
  return errors
}

/** List immediate subdirectories of a skills root, sorted by name. */
export function listSkillDirs(root) {
  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(root, entry.name))
    .sort()
}

function main() {
  const argv = process.argv.slice(2)
  const roots = []
  let asJson = false
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--root") roots.push(argv[++i])
    else if (argv[i] === "--json") asJson = true
    else {
      console.error(`unknown argument: ${argv[i]}`)
      process.exit(2)
    }
  }
  const scanRoots = roots.length ? roots : DEFAULT_SKILL_ROOTS

  const report = []
  let failed = 0
  let checked = 0

  for (const root of scanRoots) {
    const absolute = path.resolve(process.cwd(), root)
    if (!fs.existsSync(absolute)) {
      report.push({ root, skill: null, ok: false, errors: [`skills root not found: ${root}`] })
      failed++
      continue
    }
    for (const skillDir of listSkillDirs(absolute)) {
      const result = validateSkillDir(skillDir)
      checked++
      const ok = result.errors.length === 0
      if (!ok) failed++
      report.push({ root, skill: path.basename(skillDir), ok, errors: result.errors })
    }
  }

  if (asJson) {
    console.log(JSON.stringify({ checked, failed, skills: report }, null, 2))
  } else {
    for (const entry of report) {
      if (entry.skill === null) {
        console.error(`FAIL ${entry.root}: ${entry.errors.join("; ")}`)
      } else if (!entry.ok) {
        console.error(`FAIL ${entry.root}/${entry.skill}`)
        for (const message of entry.errors) console.error(`  - ${message}`)
      }
    }
    console.log(
      failed === 0
        ? `skills:check OK — ${checked} skill(s) conform to the Agent Skills format`
        : `skills:check FAILED — ${failed} of ${checked} skill(s) invalid (see ${SKILLS_SPEC_URL})`,
    )
  }

  process.exit(failed === 0 ? 0 : 1)
}

if (import.meta.url === `file://${process.argv[1]}`) main()
