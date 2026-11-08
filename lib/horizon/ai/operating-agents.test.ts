import { describe, expect, it } from "vitest"
import { evaluateHorizonAgentOperation } from "../agent/safety"
import { listAlphaAgents } from "../agent/team"
import {
  HORIZON_OPERATING_AGENT_VERSION,
  OPERATING_AGENT_IDS,
  OPERATING_AGENT_REGISTRY,
  listOperatingAgentCards,
  listOperatingAgents,
  operatingAgentsForProduct,
  resolveOperatingAgent,
} from "./operating-agents"

/**
 * The operating-agent registry is the permission table for HORIZON AI. These
 * tests prove each entry resolves against the real Alpha Team registry and the
 * real safety gate, and that no agent — however the registry is edited — can hold
 * an operation the gate denies. That is the "explicit permitted operations" claim,
 * made checkable.
 */

describe("resolveOperatingAgent", () => {
  it("resolves every registered operating agent", () => {
    for (const id of OPERATING_AGENT_IDS) {
      const result = resolveOperatingAgent(id)
      expect(result.error, `agent ${id}`).toBeNull()
      expect(result.data?.id).toBe(id)
    }
  })

  it("fails closed for an unknown agent", () => {
    expect(resolveOperatingAgent("does-not-exist").code).toBe("UNKNOWN_OPERATING_AGENT")
  })

  it("binds each agent to a real Alpha Team agent and its SOP contract", () => {
    for (const id of OPERATING_AGENT_IDS) {
      const resolved = resolveOperatingAgent(id)
      expect(resolved.data?.alphaAgent.id).toBe(resolved.data?.alphaAgentId)
      expect(resolved.data?.contractVersion).toMatch(/^\d+\.\d+\.\d+$/)
    }
  })

  it("grants no agent an operation the safety gate denies", () => {
    for (const id of OPERATING_AGENT_IDS) {
      const resolved = resolveOperatingAgent(id)
      for (const operation of resolved.data?.operations ?? []) {
        expect(evaluateHorizonAgentOperation({ operation }).allowed, `${id}:${operation}`).toBe(true)
      }
    }
  })

  it("keeps every operation inside the bound agent's own SOP", () => {
    const agents = new Map(listAlphaAgents().map((agent) => [agent.id, agent]))
    for (const entry of OPERATING_AGENT_REGISTRY) {
      const alpha = agents.get(entry.alphaAgentId)
      expect(alpha, entry.id).toBeDefined()
      for (const operation of entry.operations) {
        expect(alpha?.operations, `${entry.id}:${operation}`).toContain(operation)
      }
    }
  })

  it("never grants an agent the external-action operations", () => {
    for (const entry of OPERATING_AGENT_REGISTRY) {
      expect(entry.operations).not.toContain("send_external")
      expect(entry.operations).not.toContain("sign_or_accept_contract")
      expect(entry.operations).not.toContain("access_authenticated_account")
    }
  })

  it("requires evidence and human approval on every agent", () => {
    for (const entry of OPERATING_AGENT_REGISTRY) {
      expect(entry.evidence.required, entry.id).toBe(true)
      expect(entry.evidence.provenance.length, entry.id).toBeGreaterThan(0)
      expect(entry.escalation.approval, entry.id).toBe("required")
      expect(entry.refusals.length, entry.id).toBeGreaterThan(0)
      expect(entry.output.persistedAs, entry.id).toBe("assistant_message")
    }
  })

  it("declares a role, scope, input and output contract for every agent", () => {
    for (const entry of OPERATING_AGENT_REGISTRY) {
      for (const locale of ["bg", "de"] as const) {
        expect(entry.name[locale].length, `${entry.id}:${locale}`).toBeGreaterThan(0)
        expect(entry.role[locale].length, `${entry.id}:${locale}`).toBeGreaterThan(0)
        expect(entry.scope[locale].length, `${entry.id}:${locale}`).toBeGreaterThan(0)
        expect(entry.escalation.onMissingEvidence[locale].length, `${entry.id}:${locale}`).toBeGreaterThan(0)
        expect(entry.escalation.onRefusal[locale].length, `${entry.id}:${locale}`).toBeGreaterThan(0)
      }
      expect(entry.input.requires.length, entry.id).toBeGreaterThan(0)
      expect(entry.output.produces.length, entry.id).toBeGreaterThan(0)
      expect(entry.output.neverProduces.length, entry.id).toBeGreaterThan(0)
    }
  })
})

describe("the roster", () => {
  it("lists every agent with its permissions and refusals", () => {
    const roster = listOperatingAgents()
    expect(roster.map((entry) => entry.id)).toEqual([...OPERATING_AGENT_IDS])
    expect(roster.every((entry) => entry.operations.length > 0)).toBe(true)
    expect(roster.every((entry) => entry.refusals.length > 0)).toBe(true)
    expect(roster.every((entry) => entry.version.match(/^\d+\.\d+\.\d+$/))).toBe(true)
  })

  it("publishes bilingual operator cards", () => {
    const cards = listOperatingAgentCards()
    expect(cards).toHaveLength(OPERATING_AGENT_IDS.length)
    expect(cards.every((card) => card.name.bg && card.name.de && card.approval === "required")).toBe(true)
  })

  it("exposes a stable registry version", () => {
    expect(HORIZON_OPERATING_AGENT_VERSION).toBe("horizon-operating-agents-v1")
  })
})

describe("product reusability", () => {
  it("makes every agent usable by at least one product", () => {
    for (const entry of OPERATING_AGENT_REGISTRY) {
      expect(entry.products.length, entry.id).toBeGreaterThan(0)
      for (const product of entry.products) expect(["one", "business"]).toContain(product)
    }
  })

  it("shares most agents between HORIZON ONE and HORIZON BUSINESS", () => {
    const shared = OPERATING_AGENT_REGISTRY.filter((entry) => entry.products.length === 2)
    expect(shared.length).toBeGreaterThanOrEqual(5)
  })

  it("filters the roster by product without losing the shared agents", () => {
    const one = operatingAgentsForProduct("one").map((entry) => entry.id)
    const business = operatingAgentsForProduct("business").map((entry) => entry.id)
    expect(one).toContain("document-intelligence")
    expect(business).toContain("document-intelligence")
    expect(one).not.toContain("business-consultant")
  })
})
