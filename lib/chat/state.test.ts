import { describe, expect, it } from "vitest"

import { chatReducer, initialChatState, isRunActive, type ChatItem } from "./state"

const letter: ChatItem = { id: "l1", kind: "letter", filename: "brief.pdf", documentId: null, phase: "uploading", result: null, failure: null, uploadCode: null }
const run: ChatItem = { id: "run-1", kind: "run", runId: "1", caseId: "c", status: "awaiting_approval", busy: false }

describe("chatReducer", () => {
  it("appends items in order and ignores a repeated id", () => {
    let state = chatReducer(initialChatState, { type: "add", item: { id: "u1", kind: "user", text: "Hallo" } })
    state = chatReducer(state, { type: "add", item: letter })
    state = chatReducer(state, { type: "add", item: letter })
    expect(state.items.map((item) => item.id)).toEqual(["u1", "l1"])
  })

  it("moves a letter from uploading through reading to failed without touching other items", () => {
    let state = chatReducer({ items: [{ id: "u1", kind: "user", text: "x" }, letter] }, { type: "patch_letter", id: "l1", patch: { documentId: "d1", phase: "reading" } })
    expect(state.items[1]).toMatchObject({ phase: "reading", documentId: "d1" })
    state = chatReducer(state, { type: "patch_letter", id: "l1", patch: { phase: "failed", failure: "no_text" } })
    expect(state.items[1]).toMatchObject({ phase: "failed", failure: "no_text" })
    expect(state.items[0]).toEqual({ id: "u1", kind: "user", text: "x" })
  })

  it("updates only the run it names", () => {
    const other: ChatItem = { ...run, id: "run-2", runId: "2" }
    const state = chatReducer({ items: [run, other] }, { type: "set_run", runId: "1", patch: { status: "running", busy: true } })
    expect(state.items[0]).toMatchObject({ status: "running", busy: true })
    expect(state.items[1]).toMatchObject({ status: "awaiting_approval", busy: false })
  })
})

describe("patch_missing", () => {
  const missing: ChatItem = { id: "m1", kind: "missing", caseId: "c", message: "x", clientTurnId: "t", keys: ["tax_year"], busy: false, done: false }

  it("updates only the missing-data question it names", () => {
    const state = chatReducer({ items: [missing, { id: "u1", kind: "user", text: "x" }] }, { type: "patch_missing", id: "m1", patch: { busy: true } })
    expect(state.items[0]).toMatchObject({ busy: true, done: false })
    expect(state.items[1]).toEqual({ id: "u1", kind: "user", text: "x" })
  })

  it("marks a question answered", () => {
    const state = chatReducer({ items: [missing] }, { type: "patch_missing", id: "m1", patch: { done: true, busy: false } })
    expect(state.items[0]).toMatchObject({ done: true })
  })
})

describe("patch_task", () => {
  const task: ChatItem = {
    id: "t1", kind: "task", serviceId: "contracts", initialMessage: "x", neededData: [],
    uploadKind: "contract", phase: "prompt", filename: null, documentId: null, fields: null,
    holderName: null, holderDiffers: false, holderAcknowledged: false, failure: null,
  }

  it("patches only the named task", () => {
    const state = chatReducer({ items: [task] }, { type: "patch_task", id: "t1", patch: { phase: "reading", documentId: "d1" } })
    expect(state.items[0]).toMatchObject({ phase: "reading", documentId: "d1" })
  })
})

describe("isRunActive", () => {
  it("polls only while the engine may still change the run itself", () => {
    expect(isRunActive("queued")).toBe(true)
    expect(isRunActive("running")).toBe(true)
    for (const status of ["awaiting_approval", "paused", "completed", "failed", "cancelled", "dead_letter"]) {
      expect(isRunActive(status)).toBe(false)
    }
  })
})
