import { describe, expect, it } from "vitest"
import { completeLegalBasis, repairLawBookNumerals } from "./legal-basis"

describe("repairLawBookNumerals", () => {
  it("reads the OCR forms of a Roman numeral as the book", () => {
    expect(repairLawBookNumerals("nach § 60 SGB | nicht nach")).toBe("nach § 60 SGB I nicht nach")
    expect(repairLawBookNumerals("§ 66 SGB l ganz")).toBe("§ 66 SGB I ganz")
    expect(repairLawBookNumerals("Leistungen nach dem SGB Il beantragt")).toBe("Leistungen nach dem SGB II beantragt")
    expect(repairLawBookNumerals("SGB |V und SGB Xll")).toBe("SGB IV und SGB XII")
  })

  it("keeps correct books and does not touch other words or numbers", () => {
    for (const text of ["SGB I", "SGB II", "SGB V.", "SGB X, §", "SGB lesen", "SGB 12", "SGB Ist", "SGBII"]) {
      expect(repairLawBookNumerals(text)).toBe(text === "SGBII" ? "SGBII" : text)
    }
  })

  it("leaves a token that is no book as it is", () => {
    expect(repairLawBookNumerals("SGB |||||")).toBe("SGB |||||")
  })
})

describe("completeLegalBasis", () => {
  const letter = "Mitwirkungspflicht nach § 60 SGB | nicht nach, Leistungen nach § 66 SGB | versagt."

  it("keeps the book suffix of every cited paragraph (SGB I stays SGB I)", () => {
    expect(completeLegalBasis("§ 60 SGB I, § 66 SGB I", letter)).toBe("§ 60 SGB I, § 66 SGB I")
  })

  it("completes a truncated reference from the letter's own wording", () => {
    expect(completeLegalBasis("§ 60 SGB I, § 66 SGB", letter)).toBe("§ 60 SGB I, § 66 SGB I")
    expect(completeLegalBasis("§ 31 SGB", "Sanktion nach § 31 SGB II möglich")).toBe("§ 31 SGB II")
  })

  it("repairs an OCR numeral in the model's own answer", () => {
    expect(completeLegalBasis("§ 60 SGB |, § 66 SGB l")).toBe("§ 60 SGB I, § 66 SGB I")
  })

  it("puts the book after the paragraph when the model wrote it first", () => {
    expect(completeLegalBasis("SGB I § 60, SGB I § 66")).toBe("§ 60 SGB I, § 66 SGB I")
    expect(completeLegalBasis("§ 60 SGB I, § 66 SGB I")).toBe("§ 60 SGB I, § 66 SGB I")
  })

  it("does not invent a book the letter does not name", () => {
    expect(completeLegalBasis("§ 66 SGB", "Kein Gesetz genannt")).toBe("§ 66 SGB")
    expect(completeLegalBasis("§ 66 SGB", "")).toBe("§ 66 SGB")
  })
})
