import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { test } from "node:test"
import { syncSkillMirrors } from "./agents-sync.mjs"

test("generates exact Claude and Cline mirrors from canonical skills", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "horizon-agent-sync-"))
  try {
    const source = path.join(root, ".agents/skills/example")
    fs.mkdirSync(source, { recursive: true })
    fs.writeFileSync(path.join(source, "SKILL.md"), "skill body\n", "utf8")
    fs.writeFileSync(path.join(source, "reference.md"), "supporting reference\n", "utf8")

    const result = syncSkillMirrors(root)
    assert.equal(result.fileCount, 2)

    for (const mirrorRoot of [".claude/skills", ".clinerules/skills"]) {
      const mirror = path.join(root, mirrorRoot, "example")
      assert.equal(fs.readFileSync(path.join(mirror, "SKILL.md"), "utf8"), "skill body\n")
      assert.equal(fs.readFileSync(path.join(mirror, "reference.md"), "utf8"), "supporting reference\n")
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test("replaces stale generated mirrors and refuses a missing canonical tree", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "horizon-agent-sync-"))
  try {
    const source = path.join(root, ".agents/skills/example")
    const stale = path.join(root, ".claude/skills/old/SKILL.md")
    fs.mkdirSync(source, { recursive: true })
    fs.mkdirSync(path.dirname(stale), { recursive: true })
    fs.writeFileSync(path.join(source, "SKILL.md"), "fresh\n", "utf8")
    fs.writeFileSync(stale, "old\n", "utf8")

    syncSkillMirrors(root)
    assert.equal(fs.existsSync(path.join(root, ".claude/skills/old")), false)
    assert.throws(() => syncSkillMirrors(path.join(root, "missing")), /only editable skill source/)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
