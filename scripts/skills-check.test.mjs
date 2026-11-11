#!/usr/bin/env node
/**
 * Tests for the Agent Skills conformance checker (scripts/skills-check.mjs).
 *
 * Two things are asserted: that every skill actually shipped in the repository
 * conforms, and that the checker still rejects the malformed cases the spec
 * forbids. The second half matters most — a checker that passes everything is
 * worthless, so each rule has a failing fixture.
 *
 * Usage: node --test scripts/skills-check.test.mjs
 */

import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

import { DEFAULT_SKILL_ROOTS, listSkillDirs, parseFrontmatter, validateFrontmatter, validateProjectConventions, validateSkillDir } from "./skills-check.mjs"

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

function skill(frontmatter, body = "Do the thing.") {
  return `---\n${frontmatter}\n---\n\n${body}\n`
}

function writeSkill(dir, name, content) {
  const skillDir = path.join(dir, name)
  fs.mkdirSync(skillDir, { recursive: true })
  fs.writeFileSync(path.join(skillDir, "SKILL.md"), content)
  return skillDir
}

test("every shipped skill conforms to the Agent Skills format", () => {
  const failures = []
  let count = 0
  for (const root of DEFAULT_SKILL_ROOTS) {
    for (const skillDir of listSkillDirs(path.join(REPO_ROOT, root))) {
      count++
      const { errors } = validateSkillDir(skillDir)
      if (errors.length) failures.push(`${skillDir}: ${errors.join("; ")}`)
    }
  }
  assert.equal(failures.length, 0, failures.join("\n"))
  assert.ok(count >= 30, `expected the project skill set, found ${count}`)
})

test("every shipped skill also satisfies the project conventions", () => {
  const failures = []
  for (const root of DEFAULT_SKILL_ROOTS) {
    for (const skillDir of listSkillDirs(path.join(REPO_ROOT, root))) {
      const text = fs.readFileSync(path.join(skillDir, "SKILL.md"), "utf8")
      const { data, body } = parseFrontmatter(text)
      const errors = validateProjectConventions(data, body)
      if (errors.length) failures.push(`${path.basename(skillDir)}: ${errors.join("; ")}`)
    }
  }
  assert.equal(failures.length, 0, failures.join("\n"))
})

test("rejects a skill missing license, version, or the boundary section", () => {
  assert.ok(validateProjectConventions({ name: "x", description: "y" }, "body").some((e) => e.includes("license")))
  assert.ok(
    validateProjectConventions({ name: "x", description: "y", license: "Proprietary" }, "body").some((e) =>
      e.includes("metadata.version"),
    ),
  )
  const noBoundary = validateProjectConventions({ name: "x", description: "y", license: "Proprietary", metadata: { version: "1" } }, "body")
  assert.ok(noBoundary.some((e) => e.includes("When not to use")))
  const ok = validateProjectConventions(
    { name: "x", description: "y", license: "Proprietary", metadata: { version: "1" } },
    "Use for things.\n\n## When not to use\n\n- nothing.",
  )
  assert.deepEqual(ok, [])
})

test("parses scalar and folded frontmatter", () => {
  const { data, body } = parseFrontmatter(skill("name: my-skill\ndescription: >\n  does a thing\n  and another", "Body text."))
  assert.equal(data.name, "my-skill")
  assert.equal(data.description, "does a thing and another")
  assert.equal(body, "Body text.")
})

test("parses a plain scalar continued on more-indented lines", () => {
  // Valid YAML that the reference validator accepts; a parser that only reads the
  // first line wrongly reports it as malformed and the skill never activates.
  const text = [
    "---",
    "name: graft",
    "description: This repo is indexed by graft/. For ANY task here, whether",
    "  understanding how it works, finding where code lives, or scoping an edit,",
    "  get your context from graft first.",
    "---",
    "",
    "Body.",
  ].join("\n")
  const { data, body } = parseFrontmatter(text)
  assert.equal(data.description, "This repo is indexed by graft/. For ANY task here, whether understanding how it works, finding where code lives, or scoping an edit, get your context from graft first.")
  assert.equal(body, "Body.")

  // A blank line inside a plain scalar becomes a newline, not a space.
  const withBlank = ["---", "name: x", "description: one", "", "  two", "---", "", "b"].join("\n")
  assert.equal(parseFrontmatter(withBlank).data.description, "one\ntwo")
})

test("keeps a quoted scalar on one line", () => {
  const text = ["---", "name: x", 'description: "one two"', "  three", "---", "", "b"].join("\n")
  // The quoted scalar ends at its closing quote; the indented line is unsupported
  // and must fail loudly rather than be swallowed.
  assert.throws(() => parseFrontmatter(text), /unsupported frontmatter line/)
})

test("accepts a spec-shaped skill", () => {
  const errors = validateFrontmatter(
    { name: "pdf-processing", description: "Extract PDF text.", license: "Apache-2.0", metadata: { author: "x" } },
    "pdf-processing",
  )
  assert.deepEqual(errors, [])
})

test("rejects a name that is uppercase, hyphen-edged, doubled, or mismatched", () => {
  assert.ok(validateFrontmatter({ name: "PDF", description: "x" }, "PDF").length > 0)
  assert.ok(validateFrontmatter({ name: "-pdf", description: "x" }, "-pdf").length > 0)
  assert.ok(validateFrontmatter({ name: "pdf--x", description: "x" }, "pdf--x").length > 0)
  assert.ok(validateFrontmatter({ name: "pdf_x", description: "x" }, "pdf_x").length > 0)
  const mismatch = validateFrontmatter({ name: "pdf", description: "x" }, "other")
  assert.ok(mismatch.some((error) => error.includes("directory")))
})

test("rejects missing required fields and unexpected keys", () => {
  assert.ok(validateFrontmatter({ description: "x" }, "x").some((e) => e.includes("'name'")))
  assert.ok(validateFrontmatter({ name: "x" }, "x").some((e) => e.includes("'description'")))
  assert.ok(validateFrontmatter({ name: "x", description: "x", extra: "y" }, "x").some((e) => e.includes("unexpected")))
})

test("rejects a description beyond the 1024-character limit", () => {
  const errors = validateFrontmatter({ name: "x", description: "a".repeat(1025) }, "x")
  assert.ok(errors.some((error) => error.includes("1024")))
})

test("reports a missing or unparseable SKILL.md", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "skills-check-"))
  try {
    const empty = path.join(dir, "no-file")
    fs.mkdirSync(empty)
    assert.deepEqual(validateSkillDir(empty).errors, ["missing required file: SKILL.md"])

    const bad = writeSkill(dir, "bad", "no frontmatter here")
    assert.ok(validateSkillDir(bad).errors.some((error) => error.includes("frontmatter")))

    const unclosed = writeSkill(dir, "unclosed", "---\nname: unclosed\n")
    assert.ok(validateSkillDir(unclosed).errors.some((error) => error.includes("closed")))
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test("detects a directory whose name does not match the skill name", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "skills-check-"))
  try {
    const skillDir = writeSkill(dir, "folder-name", skill("name: other-name\ndescription: x"))
    assert.ok(validateSkillDir(skillDir).errors.some((error) => error.includes("directory")))
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
