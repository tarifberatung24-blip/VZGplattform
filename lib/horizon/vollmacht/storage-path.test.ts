import { describe, expect, it } from "vitest"
import { vollmachtStoragePath } from "./storage-path"

const ids = {
  userId: "11111111-1111-4111-8111-111111111111",
  caseId: "22222222-2222-4222-8222-222222222222",
  documentId: "33333333-3333-4333-8333-333333333333",
}

describe("Vollmacht generated-document storage paths", () => {
  it("uses the approved owner/case/document path for drafts", () => {
    expect(vollmachtStoragePath({ ...ids, artifact: "draft" })).toBe(
      "11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/vollmacht/33333333-3333-4333-8333-333333333333/draft.pdf",
    )
  })

  it("uses the same owner, case and document path for signed PDFs", () => {
    expect(vollmachtStoragePath({ ...ids, artifact: "signed" })).toBe(
      "11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/vollmacht/33333333-3333-4333-8333-333333333333/signed.pdf",
    )
  })
})
