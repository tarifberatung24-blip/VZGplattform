import { describe, expect, it } from "vitest"

import { buildMailtoHref, replyDraftSubject, suggestLetterRecipient } from "./reply-draft"

describe("suggestLetterRecipient", () => {
  it("finds the authority address and ignores the user's own email", () => {
    const sourceText = [
      "Max Mustermann",
      "max.mustermann@example.com",
      "",
      "Jobcenter Saarlouis",
      "E-Mail:leistungen@jobcenter-saarlouis.de",
      "Bitte antworten Sie bis zum 20.12.2026.",
    ].join("\n")
    expect(suggestLetterRecipient({ sourceText, senderName: "Jobcenter Saarlouis", ownEmail: "max.mustermann@example.com" }))
      .toBe("leistungen@jobcenter-saarlouis.de")
  })

  it("ignores the user's own address even when it is the only address", () => {
    expect(suggestLetterRecipient({ sourceText: "Kontakt: Max.Mustermann@Example.com", ownEmail: "max.mustermann@example.com" }))
      .toBeNull()
  })

  it("prefers an address matching the sender name when the letter names several", () => {
    const sourceText = "Allgemein: info@example.de · Sachbearbeitung: team@jobcenter-saarlouis.de"
    expect(suggestLetterRecipient({ sourceText, senderName: "Jobcenter Saarlouis", ownEmail: "ich@example.com" }))
      .toBe("team@jobcenter-saarlouis.de")
  })

  it("strips trailing punctuation and deduplicates addresses", () => {
    const sourceText = "Schreiben Sie an poststelle@finanzamt.de. Oder an POSTSTELLE@finanzamt.de."
    expect(suggestLetterRecipient({ sourceText, senderName: "Finanzamt", ownEmail: null }))
      .toBe("poststelle@finanzamt.de")
  })

  it("returns null when the letter names no address", () => {
    expect(suggestLetterRecipient({ sourceText: "Kein Kontakt angegeben.", senderName: "Behörde", ownEmail: "me@example.com" }))
      .toBeNull()
    expect(suggestLetterRecipient({ sourceText: "", senderName: null, ownEmail: null })).toBeNull()
  })
})

describe("reply email draft helpers", () => {
  it("uses the letter subject and falls back to the sender name", () => {
    expect(replyDraftSubject({ subject: "Mitwirkung", senderName: "Jobcenter" })).toBe("Mitwirkung")
    expect(replyDraftSubject({ subject: "  ", senderName: "Jobcenter" })).toBe("Antwort: Jobcenter")
    expect(replyDraftSubject({ subject: null, senderName: null })).toBe("Antwort")
  })

  it("builds a mailto link with recipient, subject and body prefilled", () => {
    const href = buildMailtoHref({
      to: "leistungen@jobcenter.de",
      subject: "Mitwirkung",
      body: "Sehr geehrte Damen und Herren,\n\nanbei die Unterlagen.",
    })
    expect(href).toMatch(/^mailto:leistungen@jobcenter\.de\?/)
    expect(href).toContain("subject=Mitwirkung")
    expect(href).toContain(encodeURIComponent("Sehr geehrte Damen und Herren,\n\nanbei die Unterlagen."))
  })
})
