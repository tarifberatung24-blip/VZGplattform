#!/usr/bin/env node
/**
 * Regenerate tool-specific skill mirrors from the canonical .agents/skills tree.
 * Edit only the canonical source; mirrors must be committed with the same change.
 */
import fs from "node:fs"
import path from "node:path"
import process from "node:process"
import { fileURLToPath } from "node:url"

export const CANONICAL_ROOT = ".agents/skills"
export const MIRROR_ROOTS = [".claude/skills", ".clinerules/skills"]

export function syncSkillMirrors(root = process.cwd()) {
  const source = path.join(root, CANONICAL_ROOT)
  if (!fs.existsSync(source) || !fs.statSync(source).isDirectory()) {
    throw new Error(CANONICAL_ROOT + " is missing; it is the only editable skill source")
  }

  const countFiles = (directory) => {
    let count = 0
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name)
      if (entry.isDirectory()) count += countFiles(absolute)
      else if (entry.isFile()) count += 1
      else throw new Error("unsupported non-file entry in canonical skills: " + absolute)
    }
    return count
  }

  const fileCount = countFiles(source)
  if (!fileCount) throw new Error(CANONICAL_ROOT + " contains no skill files")

  for (const relativeTarget of MIRROR_ROOTS) {
    const target = path.join(root, relativeTarget)
    fs.rmSync(target, { recursive: true, force: true })
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.cpSync(source, target, { recursive: true, force: true, errorOnExist: false })
  }

  return { fileCount, mirrors: MIRROR_ROOTS }
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirect) {
  try {
    const result = syncSkillMirrors()
    console.log("Generated " + result.mirrors.length + " skill mirrors from " + CANONICAL_ROOT + " (" + result.fileCount + " files).")
  } catch (error) {
    console.error("::error::" + error.message)
    process.exitCode = 1
  }
}
