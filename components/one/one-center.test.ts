import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8")

const documentCenter = read("components/one/personal-document-center.tsx")
const caseCenter = read("components/one/personal-case-center.tsx")
const attentionList = read("components/one/attention-list.tsx")
const dashboard = read("components/dashboard/vzg-dashboard.tsx")
const morePage = read("components/dashboard/dashboard-more.tsx")

describe("personal document center", () => {
  it("derives the next step from the shared model instead of guessing it", () => {
    expect(documentCenter).toContain("documentAction(")
    expect(documentCenter).toContain("documentsNeedingUser(")
    // It must not carry its own status table: a second copy could drift from the
    // tested model and re-introduce a wrong instruction.
    expect(documentCenter).not.toMatch(/needs_review\s*:/)
  })

  it("never labels a document with a type it did not classify", () => {
    // The upload path stores `document_type: "other"`; a page that printed the
    // stored type would show "other" as if it were a classification.
    expect(documentCenter).not.toMatch(/document_type/)
  })
})

describe("personal case center", () => {
  it("splits cases by who acts next through the shared model", () => {
    expect(caseCenter).toContain("partitionCases(")
    expect(caseCenter).not.toMatch(/status\s*===\s*"waiting_for_user"/)
  })

  it("uses the shared case status vocabulary for the status word", () => {
    expect(caseCenter).toContain("caseStatusLabel(")
  })
})

describe("attention list", () => {
  it("renders the tested model rather than recomputing the ordering", () => {
    expect(attentionList).toContain("buildAttentionItems(")
    expect(attentionList).not.toMatch(/daysUntil\(/)
  })
})

describe("one home", () => {
  it("keeps only the case list on the simple dashboard", () => {
    expect(dashboard).toContain("<PersonalCaseCenter")
    // The heavier blocks move behind "Mehr"; the dashboard stays one screen.
    for (const part of ["<PersonalDocumentCenter", "<YourValueCard", "<AttentionList"]) {
      expect(dashboard, `dashboard should not render ${part}`).not.toContain(part)
    }
  })

  it("keeps the moved blocks reachable on the Mehr page", () => {
    for (const part of ["<YourValueCard", "<AttentionList"]) {
      expect(morePage, `Mehr page is missing ${part}`).toContain(part)
    }
    expect(morePage).toContain("navGroups")
  })
})
