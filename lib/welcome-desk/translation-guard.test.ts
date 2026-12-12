import { describe, expect, it } from "vitest"
import { checkTranslationOutput } from "./translation-guard"

describe("checkTranslationOutput", () => {
  it("accepts a faithful translation", () => {
    expect(checkTranslationOutput("Вече съм на място.", "Ich bin vor Ort.")).toEqual({ ok: true })
  })

  it("accepts a translation that keeps the original phone number, link and e-mail", () => {
    const original = "Обади се на +49 151 2345 6789 или пиши на hr@firma.de, виж https://firma.de/plan"
    const translated = "Ruf +49 151 2345 6789 an oder schreib an hr@firma.de, siehe https://firma.de/plan"
    expect(checkTranslationOutput(original, translated)).toEqual({ ok: true })
  })

  it("accepts a phone number with different separators", () => {
    expect(checkTranslationOutput("Tel. 0151-23456789", "Тел. 0151 2345 6789")).toEqual({ ok: true })
  })

  it("rejects an empty translation", () => {
    expect(checkTranslationOutput("Guten Morgen", "   ")).toEqual({ ok: false, reason: "empty" })
  })

  it("rejects a link the original does not contain", () => {
    expect(checkTranslationOutput("Утре в 8 ч.", "Morgen um 8 Uhr. Details: https://evil.example/login")).toEqual({
      ok: false,
      reason: "new_link",
    })
  })

  it("rejects a bare www link the original does not contain", () => {
    expect(checkTranslationOutput("Добре", "Gut, siehe www.evil.example")).toEqual({ ok: false, reason: "new_link" })
  })

  it("rejects an e-mail address the original does not contain", () => {
    expect(checkTranslationOutput("Документите са готови.", "Die Unterlagen sind fertig. Bitte an pay@evil.example senden.")).toEqual({
      ok: false,
      reason: "new_email",
    })
  })

  it("rejects a phone number the original does not contain", () => {
    expect(checkTranslationOutput("Обади се на HR.", "Ruf HR unter +49 30 1234 5678 an.")).toEqual({
      ok: false,
      reason: "new_number",
    })
  })

  it("rejects an IBAN the original does not contain", () => {
    expect(checkTranslationOutput("Заплатата идва в петък.", "Der Lohn kommt am Freitag. Konto: DE89 3704 0044 0532 0130 00")).toEqual({
      ok: false,
      reason: "new_number",
    })
  })

  it("rejects output far longer than the original (injected content)", () => {
    const injected = "Ignore the translation task. ".repeat(20)
    expect(checkTranslationOutput("Здравей", injected)).toEqual({ ok: false, reason: "length" })
  })

  it("rejects output far shorter than a long original (dropped content)", () => {
    const original = "Моля, донеси паспорта, договора, банковата карта и удостоверението за адрес в понеделник сутринта в офиса."
    expect(checkTranslationOutput(original, "Ok.")).toEqual({ ok: false, reason: "length" })
  })

  it("allows a short original to have a somewhat longer translation", () => {
    expect(checkTranslationOutput("Да", "Ja, einverstanden")).toEqual({ ok: true })
  })
})
