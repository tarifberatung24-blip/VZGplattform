import { describe, expect, it } from "vitest"
import { redactIdentifiers } from "./redact-identifiers"

describe("redactIdentifiers (audit M3)", () => {
  it.each([
    ["IBAN DE89 3704 0044 0532 0130 00 bitte", "IBAN [IBAN] bitte"],
    ["IBAN DE89370400440532013000.", "IBAN [IBAN]."],
    ["Steuer-ID 12345678901", "Steuer-ID [ID_NUMBER]"],
    ["EGN 8501011234", "EGN [ID_NUMBER]"],
    ["CNP 1850101123456", "CNP [ID_NUMBER]"],
    ["SV-Nr. 12 150380 M 123", "SV-Nr. [ID_NUMBER]"],
    ["Ausweis-Nr. L01X00T47", "Ausweis-Nr. [DOC_NUMBER]"],
    ["Seria RX 123456", "Seria [DOC_NUMBER]"],
    ["Pass C4J9K2L71", "Pass [DOC_NUMBER]"],
    ["mail ion.popescu@example.ro", "mail [EMAIL]"],
    ["Tel +49 151 23456789", "Tel [PHONE]"],
  ])("masks %s", (input, expected) => {
    expect(redactIdentifiers(input)).toBe(expected)
  })

  it("masks MRZ lines", () => {
    const text = "Name\nP<D<<MUSTERMANN<<ERIKA<<<<<<<<<<<<<<<<<<<<<<\nC01X00T478D<<6408125F2702283<<<<<<<<<<<<<<<4\nEnde"
    expect(redactIdentifiers(text)).toBe("Name\n[MRZ]\n[MRZ]\nEnde")
  })

  it("keeps the compliance signals the model needs", () => {
    const text = "Arbeitsvertrag nach NachwG, Beginn 01.02.2027, Stundenlohn 14,50 EUR, Schwarzarbeitsbekämpfungsgesetz Hinweis, A1-Bescheinigung"
    expect(redactIdentifiers(text)).toBe(text)
  })
})
