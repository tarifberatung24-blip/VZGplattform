import { describe, expect, it } from "vitest"
import {
  documentAction,
  documentsNeedingUser,
  partitionCases,
  type CaseLike,
  type DocumentLike,
} from "./personal-center"

const doc = (id: string, processing_status: string | null): DocumentLike => ({
  id,
  original_filename: `${id}.pdf`,
  processing_status,
})

const kase = (id: string, status: string): CaseLike => ({
  id,
  title: id,
  status,
  createdAt: "2026-11-01T00:00:00.000Z",
})

describe("documentAction", () => {
  it("asks for a review when extracted data waits for confirmation", () => {
    expect(documentAction("needs_review")).toBe("review")
  })

  it("asks to start reading when the file is stored but not read", () => {
    expect(documentAction("uploaded")).toBe("start_analysis")
    expect(documentAction("failed")).toBe("start_analysis")
    expect(documentAction("analysis_not_configured")).toBe("start_analysis")
  })

  it("does not ask the user while work is already in flight", () => {
    expect(documentAction("awaiting_analysis")).toBe("waiting")
  })

  it("stays quiet for a finished document", () => {
    expect(documentAction("processed")).toBe("none")
  })

  it("stays quiet for an unknown or missing status instead of guessing", () => {
    expect(documentAction(null)).toBe("none")
    expect(documentAction(undefined)).toBe("none")
    expect(documentAction("something_new")).toBe("none")
  })
})

describe("documentsNeedingUser", () => {
  it("keeps only the documents whose data waits for confirmation", () => {
    const items = [doc("a", "needs_review"), doc("b", "processed"), doc("c", "needs_review"), doc("d", "awaiting_analysis")]
    expect(documentsNeedingUser(items).map((item) => item.id)).toEqual(["a", "c"])
  })

  it("is empty when nothing needs the user", () => {
    expect(documentsNeedingUser([doc("a", "processed"), doc("b", "awaiting_analysis")])).toEqual([])
  })
})

describe("partitionCases", () => {
  it("separates the cases that wait for the person from the ones in progress", () => {
    const cases = [kase("a", "waiting_for_user"), kase("b", "processing"), kase("c", "waiting_for_user"), kase("d", "approved")]
    const { waitingForUser, inProgress } = partitionCases(cases)
    expect(waitingForUser.map((item) => item.id)).toEqual(["a", "c"])
    expect(inProgress.map((item) => item.id)).toEqual(["b", "d"])
  })

  it("treats every status other than waiting_for_user as work in progress", () => {
    const { waitingForUser, inProgress } = partitionCases([kase("a", "draft"), kase("b", "action_ready"), kase("c", "completed")])
    expect(waitingForUser).toEqual([])
    expect(inProgress.map((item) => item.id)).toEqual(["a", "b", "c"])
  })

  it("handles an empty list", () => {
    expect(partitionCases([])).toEqual({ waitingForUser: [], inProgress: [] })
  })
})
