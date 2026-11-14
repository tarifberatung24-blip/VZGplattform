import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { lintCopy, MAX_LABEL } from "./copy-lint.mjs"

const withFixture = (files) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "copy-lint-"))
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(root, rel)
    fs.mkdirSync(path.dirname(full), { recursive: true })
    fs.writeFileSync(full, content)
  }
  return root
}

test("clean copy has no findings", () => {
  const root = withFixture({
    "lib/a.ts": 'export const c = { consent: "Приемам Общите условия." }\n',
  })
  assert.deepEqual(lintCopy(root).findings, [])
})

test("a label longer than the limit is reported", () => {
  const root = withFixture({
    "lib/a.ts": `export const c = { consent: "${"д".repeat(MAX_LABEL + 5)}" }\n`,
  })
  const { findings } = lintCopy(root)
  assert.equal(findings.length, 1)
  assert.match(findings[0], /consent/)
})

test("the same sentence twice in one file is reported", () => {
  const text = "Прочетох целия проект на документа и желая да предоставя изрично описаните правомощия."
  const root = withFixture({
    "lib/a.ts": `export const c = { a: "${text}", b: "${text}" }\n`,
  })
  const { findings } = lintCopy(root)
  assert.equal(findings.length, 1)
  assert.match(findings[0], /repeats the same text/)
})

test("the same sentence in two files is reported", () => {
  const text = "Нищо не се изпраща автоматично. Ти преглеждаш и одобряваш всяко действие."
  const root = withFixture({
    "lib/a.ts": `export const a = "${text}"\n`,
    "lib/b.ts": `export const b = "${text}"\n`,
  })
  const { findings } = lintCopy(root)
  assert.equal(findings.length, 1)
  assert.match(findings[0], /written in/)
})

test("a non-prose string is ignored", () => {
  const text = "status,p_consent_text,consent_version,reviewed_sha256,created_at,signed_at"
  const root = withFixture({ "lib/a.ts": `export const a = "${text}"\n` })
  assert.deepEqual(lintCopy(root).findings, [])
})
