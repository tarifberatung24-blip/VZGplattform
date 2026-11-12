import { describe, expect, it } from "vitest"
import { MAX_DOCUMENT_BYTES } from "../../documents/validation"
import { caseDocumentStoragePath } from "./document"
import {
  detectCaseDocumentMime,
  isDirectUploadEnabled,
  judgeStoredObject,
  parseOwnedDocumentPath,
  validateDirectUploadRequest,
} from "./direct-upload"

const OWNER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const CASE = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const DOC = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"
const PDF = new TextEncoder().encode("%PDF-1.7\n")
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0])
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0])

describe("isDirectUploadEnabled", () => {
  it("is off unless the flag is exactly '1'", () => {
    expect(isDirectUploadEnabled(undefined)).toBe(false)
    expect(isDirectUploadEnabled("true")).toBe(false)
    expect(isDirectUploadEnabled("0")).toBe(false)
    expect(isDirectUploadEnabled("1")).toBe(true)
  })
})

describe("validateDirectUploadRequest", () => {
  it("accepts a declared PDF within the limit", () => {
    expect(validateDirectUploadRequest({ fileName: "Bescheid.pdf", mime: "application/pdf", sizeBytes: 1234 }))
      .toEqual({ ok: true, value: { name: "Bescheid.pdf", mime: "application/pdf", sizeBytes: 1234 } })
  })
  it.each([
    [{ fileName: "a.pdf", mime: "application/pdf", sizeBytes: 0 }, "FILE_EMPTY"],
    [{ fileName: "a.pdf", mime: "application/pdf", sizeBytes: 1.5 }, "FILE_EMPTY"],
    [{ fileName: "a.pdf", mime: "application/pdf", sizeBytes: "10" }, "FILE_EMPTY"],
    [{ fileName: "a.pdf", mime: "application/pdf", sizeBytes: MAX_DOCUMENT_BYTES + 1 }, "FILE_TOO_LARGE"],
    [{ fileName: "a.txt", mime: "text/plain", sizeBytes: 10 }, "FILE_TYPE_NOT_ALLOWED"],
    [{ fileName: "../a.pdf", mime: "application/pdf", sizeBytes: 10 }, "FILE_NAME_INVALID"],
    [{ fileName: "x/a.pdf", mime: "application/pdf", sizeBytes: 10 }, "FILE_NAME_INVALID"],
    [{ fileName: 42, mime: "application/pdf", sizeBytes: 10 }, "FILE_NAME_INVALID"],
  ])("rejects %j as %s", (input, code) => {
    expect(validateDirectUploadRequest(input)).toEqual({ ok: false, code })
  })
  it("accepts exactly the size limit", () => {
    expect(validateDirectUploadRequest({ fileName: "a.png", mime: "image/png", sizeBytes: MAX_DOCUMENT_BYTES }).ok).toBe(true)
  })
})

describe("parseOwnedDocumentPath", () => {
  const scope = { ownerId: OWNER, caseId: CASE }
  it("accepts the exact path caseDocumentStoragePath builds", () => {
    const path = caseDocumentStoragePath({ ownerId: OWNER, caseId: CASE, documentId: DOC, fileName: "Mein Brief (1).pdf" })
    expect(parseOwnedDocumentPath(path, scope)).toEqual({ documentId: DOC })
  })
  it.each([
    [`${DOC}/${CASE}/${DOC}-a.pdf`, "another owner"],
    [`${OWNER}/${DOC}/${DOC}-a.pdf`, "another case"],
    [`${OWNER}/${CASE}/x/${DOC}-a.pdf`, "nested folder"],
    [`${OWNER}/${CASE}/${DOC}-..pdf`, "traversal sequence"],
    [`${OWNER}/${CASE}/not-a-uuid-a.pdf`, "no document id"],
    [`${OWNER}/${CASE}/${DOC}-a b.pdf`, "unsanitized name"],
    [`/${OWNER}/${CASE}/${DOC}-a.pdf`, "leading slash"],
    [42, "non-string"],
  ] as [unknown, string][])("refuses %s (%s)", (path) => {
    expect(parseOwnedDocumentPath(path, scope)).toBeNull()
  })
})

describe("detectCaseDocumentMime / judgeStoredObject", () => {
  it("detects the three admitted types from bytes", () => {
    expect(detectCaseDocumentMime(PDF)).toBe("application/pdf")
    expect(detectCaseDocumentMime(PNG)).toBe("image/png")
    expect(detectCaseDocumentMime(JPG)).toBe("image/jpeg")
    expect(detectCaseDocumentMime(new TextEncoder().encode("hello"))).toBeNull()
    expect(detectCaseDocumentMime(new Uint8Array())).toBeNull()
  })
  it("accepts when detected and declared MIME agree", () => {
    expect(judgeStoredObject({ sizeBytes: 9, head: PDF, mime: "application/pdf" }, { mime: "application/pdf", sizeBytes: 9 }))
      .toEqual({ ok: true, mime: "application/pdf", sizeBytes: 9 })
  })
  it("refuses a mislabelled object (text declared as PDF)", () => {
    expect(judgeStoredObject({ sizeBytes: 5, head: new Uint8Array(), mime: null }, { mime: "application/pdf", sizeBytes: 5 }))
      .toEqual({ ok: false, code: "FILE_INVALID_SIGNATURE" })
  })
  it("refuses a PNG declared as PDF", () => {
    expect(judgeStoredObject({ sizeBytes: 10, head: PNG, mime: "image/png" }, { mime: "application/pdf", sizeBytes: 10 }))
      .toEqual({ ok: false, code: "FILE_INVALID_SIGNATURE" })
  })
  it("refuses an object whose size differs from the declared size", () => {
    expect(judgeStoredObject({ sizeBytes: 9, head: PDF, mime: "application/pdf" }, { mime: "application/pdf", sizeBytes: 10 }))
      .toEqual({ ok: false, code: "FILE_SIZE_MISMATCH" })
  })
  it("refuses empty, oversized and undeclared objects", () => {
    expect(judgeStoredObject({ sizeBytes: 0, head: PDF, mime: "application/pdf" }, { mime: "application/pdf", sizeBytes: 0 }).ok).toBe(false)
    expect(judgeStoredObject({ sizeBytes: MAX_DOCUMENT_BYTES + 1, head: PDF, mime: "application/pdf" }, { mime: "application/pdf", sizeBytes: MAX_DOCUMENT_BYTES + 1 }))
      .toEqual({ ok: false, code: "FILE_TOO_LARGE" })
    expect(judgeStoredObject({ sizeBytes: 9, head: PDF, mime: "application/pdf" }, { mime: "text/plain", sizeBytes: 9 }))
      .toEqual({ ok: false, code: "FILE_TYPE_NOT_ALLOWED" })
  })
})
