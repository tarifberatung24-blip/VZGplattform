import { describe, expect, it } from "vitest"
import { onboardingServices } from "@/lib/navigation/service-catalog"
import {
  firstPriorityService,
  firstTaskUiCopy,
  getFirstTask,
  holderDiffersFromProfile,
  namesMatch,
  normalizeName,
} from "./first-task"

describe("first task mapping", () => {
  it("maps contracts and the Kündigung alias to the contract upload task in both languages", () => {
    for (const id of ["contracts", "kuendigung"]) {
      const bg = getFirstTask(id, "bg")
      const de = getFirstTask(id, "de")
      expect(bg).toMatchObject({ serviceId: id, uploadKind: "contract" })
      expect(de?.uploadKind).toBe("contract")
      expect(bg?.initialMessage).toBe("Снимай или качи договора.")
      expect(de?.initialMessage).toBe("Fotografiere oder lade den Vertrag hoch.")
      expect(bg?.neededData.join(" ")).toContain("Титуляр")
      expect(de?.neededData.join(" ")).toContain("Vertragsinhaber")
    }
  })

  it("has a localized task for every onboarding service and rejects unknown ids", () => {
    for (const entry of onboardingServices) {
      expect(getFirstTask(entry.id, "bg")?.initialMessage.trim()).toBeTruthy()
      expect(getFirstTask(entry.id, "de")?.initialMessage.trim()).toBeTruthy()
    }
    expect(getFirstTask("dashboard", "bg")).toBeNull()
    expect(getFirstTask("nope", "de")).toBeNull()
  })

  it("keeps both UI locales on the contract mismatch copy and buttons", () => {
    expect(firstTaskUiCopy.bg.holderMismatch).toContain("Договорът е на {name}")
    expect(firstTaskUiCopy.bg.holderMismatch).toContain("Kündigung")
    expect(firstTaskUiCopy.bg.holderWillSign).toBe("Титулярят ще подпише")
    expect(firstTaskUiCopy.bg.makeVollmacht).toBe("Направи пълномощно")
    expect(firstTaskUiCopy.de.holderMismatch).toContain("{name}")
    expect(firstTaskUiCopy.de.makeVollmacht.trim()).toBeTruthy()
  })
})

describe("name normalization and holder check", () => {
  it("normalizes case, diacritics, punctuation and token order", () => {
    expect(normalizeName("  Иван   ПЕТРОВ ")).toBe("иван петров")
    expect(normalizeName("Müller-Lüdenscheidt, Jörg")).toBe("jorg ludenscheidt muller")
    expect(namesMatch("Иван Петров", "петров иван")).toBe(true)
    expect(namesMatch("Jörg Müller", "Jorg Muller")).toBe(true)
    expect(namesMatch("Jörg Müller", "Jorg Müller")).toBe(true)
    expect(namesMatch("Anna Muster", "Anna Beispiel")).toBe(false)
  })

  it("only reports a mismatch when both the contract holder and profile name exist", () => {
    expect(holderDiffersFromProfile({ holderName: "Иван Петров", firstName: "Иван", lastName: "Петров" })).toBe(false)
    expect(holderDiffersFromProfile({ holderName: "Иван Петров", firstName: "иван", lastName: "петров" })).toBe(false)
    expect(holderDiffersFromProfile({ holderName: "Jörg Müller", firstName: "Jorg", lastName: "Muller" })).toBe(false)
    expect(holderDiffersFromProfile({ holderName: "Мария Иванова", firstName: "Иван", lastName: "Петров" })).toBe(true)
    expect(holderDiffersFromProfile({ holderName: "Иван Петров", firstName: "", lastName: "" })).toBe(false)
    expect(holderDiffersFromProfile({ holderName: null, firstName: "Иван", lastName: "Петров" })).toBe(false)
  })
})

describe("firstPriorityService", () => {
  it("returns the first stored priority that is still an onboarding service", () => {
    expect(firstPriorityService(["dashboard", "contracts", "steuer"], onboardingServices)).toBe("contracts")
    expect(firstPriorityService(["nope"], [...onboardingServices])).toBeNull()
    expect(firstPriorityService(null, [...onboardingServices])).toBeNull()
  })
})
