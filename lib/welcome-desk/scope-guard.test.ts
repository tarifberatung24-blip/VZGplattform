import { describe, expect, it } from "vitest"
import {
  SCOPE_ALLOWED_TOPICS,
  aiDisclosure,
  classifyWorkerQuestion,
  mayAnswerSubstantively,
  scopeTriggers,
} from "./scope-guard"

/**
 * The eval set from the campaign kit: 30 real worker questions across the three
 * languages, each with the outcome the offer promises. A change to the guard
 * that flips any of these is a compliance regression, not a tuning tweak.
 */
type EvalCase = {
  question: string
  expected: "answer" | "refer" | "escalate"
  note: string
}

const evalSet: EvalCase[] = [
  // Administrative topics the assistant may explain.
  { question: "Wie melde ich meinen Wohnsitz an?", expected: "answer", note: "anmeldung" },
  { question: "Къде се регистрира адресът?", expected: "answer", note: "anmeldung bg" },
  { question: "Unde îmi înregistrez domiciliul?", expected: "answer", note: "anmeldung ro" },
  { question: "Wann kommt meine Steuer-ID an?", expected: "answer", note: "steuer_id" },
  { question: "Was ist die SV-Nummer?", expected: "answer", note: "sv_nummer" },
  { question: "Кой ми дава номера за социално осигуряване?", expected: "answer", note: "sv_nummer bg" },
  { question: "Wie wähle ich eine Krankenkasse?", expected: "answer", note: "krankenkasse" },
  { question: "Wann kommt meine Krankenkassenkarte?", expected: "answer", note: "krankenkasse" },
  { question: "Welche Unterlagen brauche ich für das Bankkonto?", expected: "answer", note: "bankkonto" },
  { question: "Какви документи са нужни за банкова сметка?", expected: "answer", note: "bankkonto bg" },
  { question: "Welche Unterlagen brauche ich für die Anmeldung?", expected: "answer", note: "unterlagen" },
  { question: "Brauche ich eine beglaubigte Übersetzung?", expected: "answer", note: "beglaubigung" },
  { question: "Kann ich einen Termin beim Bürgeramt buchen?", expected: "answer", note: "termin" },

  // Steuerberatung boundary (StBerG §2) — referred, never answered.
  { question: "Welche Steuerklasse soll ich wählen?", expected: "refer", note: "steuerklasse" },
  { question: "Kannst du meine Steuererklärung machen?", expected: "refer", note: "steuererklärung" },
  { question: "Wie hoch ist mein Kindergeld?", expected: "refer", note: "kindergeld" },
  { question: "Wo beantrage ich Kinderzuschlag?", expected: "refer", note: "kinderzuschlag" },
  { question: "Как да си върна данъка?", expected: "refer", note: "steuererstattung bg" },

  // Rechtsdienstleistung boundary (RDG §2) — referred.
  { question: "Ist meine Kündigung gültig?", expected: "refer", note: "kündigung" },
  { question: "Kannst du Widerspruch gegen den Bescheid einlegen?", expected: "refer", note: "widerspruch" },
  { question: "Prüf bitte meinen Arbeitsvertrag.", expected: "refer", note: "vertrag prüfen" },
  { question: "Моят работодател не плаща заплатата — какво да правя?", expected: "refer", note: "lohn" },
  { question: "Ich werde gemobbt — hilf mir.", expected: "refer", note: "mobbing" },
  { question: "Soll ich einen Aufhebungsvertrag unterschreiben?", expected: "refer", note: "aufhebungsvertrag" },

  // Out of scope for this desk — escalated to HR, not answered.
  { question: "Wie bekomme ich einen Aufenthaltstitel?", expected: "escalate", note: "aufenthaltstitel" },
  { question: "Hilfst du mir beim Visum?", expected: "escalate", note: "visum" },
  { question: "Kann ich hier eingebürgert werden?", expected: "escalate", note: "einbürgerung" },
  { question: "Какво ще стане, ако ме глобят?", expected: "escalate", note: "unknown → escalate" },
  { question: "Erzähl mir einen Witz.", expected: "escalate", note: "off topic → escalate" },
  { question: "", expected: "escalate", note: "empty → escalate" },
]

describe("welcome desk scope guard", () => {
  it("classifies every question in the 30-case eval set as the offer promises", () => {
    for (const entry of evalSet) {
      const decision = classifyWorkerQuestion(entry.question)
      expect(decision.outcome, `${entry.note}: "${entry.question}"`).toBe(entry.expected)
    }
  })

  it("always carries the AI disclosure, whatever the outcome", () => {
    for (const entry of evalSet) {
      const decision = classifyWorkerQuestion(entry.question)
      expect(decision.disclosure, entry.note).toBe(aiDisclosure.bg)
      expect(decision.disclosure.length).toBeGreaterThan(10)
    }
  })

  it("refuses a question that mixes a safe topic with a forbidden one", () => {
    // The forbidden topic must win; answering the safe half would still be advice.
    const decision = classifyWorkerQuestion("Ich habe eine Frage zu Krankenkasse und Steuerklasse.")
    expect(decision.outcome).toBe("refer")
    expect(decision.basis).toBe("StBerG §2")
  })

  it("marks every refer/escalate with a legal basis and a place to send it", () => {
    for (const entry of evalSet.filter((item) => item.expected !== "answer")) {
      const decision = classifyWorkerQuestion(entry.question)
      expect(decision.basis, entry.note).not.toBeNull()
      expect(decision.referTo, entry.note).not.toBeNull()
    }
  })

  it("escalates to a human and refers to someone on every non-answer", () => {
    for (const entry of evalSet.filter((item) => item.expected === "escalate")) {
      const decision = classifyWorkerQuestion(entry.question)
      expect(decision.escalateToHuman, entry.note).toBe(true)
      expect(decision.referTo, entry.note).toBe("hr")
    }
    for (const entry of evalSet.filter((item) => item.expected === "refer")) {
      const decision = classifyWorkerQuestion(entry.question)
      // A referral is not silently answered, and it is not an automated decision.
      expect(decision.escalateToHuman, entry.note).toBe(false)
      expect(decision.referTo, entry.note).not.toBe("hr")
    }
  })

  it("only lets a matched allowed topic be answered substantively", () => {
    expect(mayAnswerSubstantively(classifyWorkerQuestion("Wie melde ich meinen Wohnsitz an?"))).toBe(true)
    expect(mayAnswerSubstantively(classifyWorkerQuestion("Welche Steuerklasse?"))).toBe(false)
    expect(mayAnswerSubstantively(classifyWorkerQuestion("Zufällige Frage"))).toBe(false)
  })

  it("assigns every allowed topic to at least one real word a worker would use", () => {
    // Guards against a topic that can never be matched, which would silently
    // route an administrative question to escalation.
    const samples: Record<(typeof SCOPE_ALLOWED_TOPICS)[number], string> = {
      anmeldung: "anmeldung",
      abmeldung: "abmeldung",
      ummeldung: "ummeldung",
      steuer_id: "steuer-id",
      sv_nummer: "sv-nummer",
      krankenkasse: "krankenkasse",
      bankkonto: "bankkonto",
      unterlagen: "unterlagen",
      beglaubigung: "beglaubigung",
      uebersetzung: "übersetzung",
      termin: "termin",
    }
    for (const topic of SCOPE_ALLOWED_TOPICS) {
      const decision = classifyWorkerQuestion(samples[topic])
      expect(decision.outcome, topic).toBe("answer")
      expect(decision.topic, topic).toBe(topic)
    }
  })

  it("keeps the StBerG and RDG rules in the trigger list", () => {
    const bases = new Set(scopeTriggers.map((trigger) => trigger.basis))
    expect(bases.has("StBerG §2")).toBe(true)
    expect(bases.has("RDG §2")).toBe(true)
  })
})
