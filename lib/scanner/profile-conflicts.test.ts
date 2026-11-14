import { describe, expect, it } from "vitest"
import { findProfileConflicts } from "./profile-conflicts"

describe("findProfileConflicts", () => {
  const profile = { firstName: "Anna", lastName: "Muster" }

  it("reports a disagreement and leaves the profile untouched", () => {
    const conflicts = findProfileConflicts(profile, [{ key: "firstName", value: "Anne" }])
    expect(conflicts).toEqual([{ key: "firstName", profile: "Anna", extracted: "Anne" }])
    expect(profile.firstName).toBe("Anna")
  })

  it("ignores case-only differences and missing values", () => {
    expect(findProfileConflicts(profile, [{ key: "firstName", value: "anna" }])).toEqual([])
    expect(findProfileConflicts(profile, [{ key: "lastName", value: null }])).toEqual([])
    expect(findProfileConflicts({ firstName: "", lastName: "" }, [{ key: "firstName", value: "Anna" }])).toEqual([])
  })

  it("reports both name fields independently", () => {
    const conflicts = findProfileConflicts(profile, [
      { key: "firstName", value: "Bea" },
      { key: "lastName", value: "Beispiel" },
    ])
    expect(conflicts.map((c) => c.key)).toEqual(["firstName", "lastName"])
  })
})
