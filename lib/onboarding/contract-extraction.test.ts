import { describe, expect, it } from "vitest"
import { extractContractData, hasContractData, parseContractDate } from "./contract-extraction"

const germanContract = `
Stadtwerke Musterstadt GmbH
Anbieter: Stadtwerke Musterstadt GmbH
Vertragsnummer: DE-77/2024
Vertragsinhaber: Jörg Müller
Vertragsbeginn: 01.03.2024
Vertragsende: 28.02.2026
Kündigungsfrist: 3 Monate zum Monatsende
Kündigung bis: 30.11.2025
`

const bulgarianContract = `
Доставчик: ЕНЕРГО АД
Договор №: 55-2024-A
Титуляр: Иван Петров
Начало на договора: 2024-03-01
Край на договора: 2026-02-28
Предизвестие: 1 месец
`

describe("extractContractData", () => {
  it("reads labeled provider, number, holder, dates and notice period", () => {
    const data = extractContractData(germanContract)
    expect(data).toEqual({
      provider: "Stadtwerke Musterstadt GmbH",
      contractNumber: "DE-77/2024",
      customerName: "Jörg Müller",
      startDate: "2024-03-01",
      endDate: "2026-02-28",
      noticePeriod: "3 Monate zum Monatsende",
      cancellationDeadline: "2025-11-30",
    })
    expect(hasContractData(data)).toBe(true)
  })

  it("reads Bulgarian labels and ISO dates", () => {
    const data = extractContractData(bulgarianContract)
    expect(data.provider).toBe("ЕНЕРГО АД")
    expect(data.contractNumber).toBe("55-2024-A")
    expect(data.customerName).toBe("Иван Петров")
    expect(data.startDate).toBe("2024-03-01")
    expect(data.endDate).toBe("2026-02-28")
    expect(data.noticePeriod).toBe("1 месец")
  })

  it("never invents values for a document without them", () => {
    const data = extractContractData("Nur ein allgemeiner Text ohne Vertragsdaten.")
    expect(data).toEqual({
      provider: null,
      contractNumber: null,
      customerName: null,
      startDate: null,
      endDate: null,
      noticePeriod: null,
      cancellationDeadline: null,
    })
    expect(hasContractData(data)).toBe(false)
  })

  it("rejects impossible dates", () => {
    expect(parseContractDate("30.02.2026")).toBeNull()
    expect(parseContractDate("01.03.2024")).toBe("2024-03-01")
    expect(parseContractDate("2024-03-01")).toBe("2024-03-01")
    expect(parseContractDate("kein Datum")).toBeNull()
  })
})
