import { describe, expect, it } from "vitest"
import { locales } from "@/lib/i18n/routing"
import { serviceCenterEntries } from "@/lib/service-center/catalog"
import { futureServices, isFutureService, offeredFutureServices } from "@/lib/service-center/future-services"

/**
 * The future services are the honest answer to "what is not built yet". The test
 * holds two promises: the definition describes what the service would need before
 * it can be offered, and it never leaks into the public catalogue as a service
 * the reader can already use.
 */
describe("future services", () => {
  it("keeps every entry explicitly not available", () => {
    expect(futureServices.length).toBeGreaterThan(0)
    for (const service of futureServices) {
      expect(service.status, `${service.id} status`).toBe("not_available")
    }
    // The helper is the single place the rule lives; it must agree with the data.
    expect(offeredFutureServices().length).toBe(futureServices.length)
  })

  it("states the outcome and the expected evidence in both locales", () => {
    for (const service of futureServices) {
      for (const locale of locales) {
        expect(service.name[locale].length, `${service.id}/${locale} name`).toBeGreaterThan(1)
        expect(service.outcome[locale].length, `${service.id}/${locale} outcome`).toBeGreaterThan(1)
      }
      expect(service.expectedEvidence.length, `${service.id} evidence`).toBeGreaterThan(0)
    }
  })

  it("names the authority whose requirements must be confirmed", () => {
    for (const service of futureServices) {
      expect(service.authority.length, `${service.id} authority`).toBeGreaterThan(0)
      expect(service.requirementSource.length, `${service.id} requirement source`).toBeGreaterThan(1)
      // No entry may claim its requirements are verified until they are confirmed
      // against the responsible authority's own source.
      expect(service.requirementsVerified, `${service.id} must not claim verified requirements`).toBe(false)
    }
  })

  it("lists the integrations each service still needs", () => {
    for (const service of futureServices) {
      expect(service.requiredIntegrations.length, `${service.id} integrations`).toBeGreaterThan(0)
      for (const integration of service.requiredIntegrations) {
        expect(integration.id.length, `${service.id} integration id`).toBeGreaterThan(1)
        expect(integration.purpose.length, `${service.id} integration purpose`).toBeGreaterThan(1)
      }
    }
  })

  it("covers the four requested administrative services", () => {
    const ids = futureServices.map((service) => service.id)
    for (const expected of ["wohnsitzanmeldung", "gewerbeanmeldung", "fuehrerschein_umschreibung", "aufenthaltstitel"]) {
      expect(ids, `missing future service ${expected}`).toContain(expected)
    }
  })

  it("never exposes a future service as an openable catalogue entry", () => {
    // A definition here means the workflow is not built. If it also appears in the
    // catalogue with a route, the page would advertise a capability that does not
    // exist — the exact failure the catalogue is built to prevent.
    for (const service of futureServices) {
      expect(isFutureService(service.id), `${service.id} should be recognised as future`).toBe(true)
      const published = serviceCenterEntries.filter((entry) => entry.id === service.id)
      for (const entry of published) {
        expect(entry.href, `${service.id} must not be openable`).toBeUndefined()
        expect(entry.status, `${service.id} must not be available`).not.toBe("available")
        expect(entry.status, `${service.id} must not be login`).not.toBe("login")
      }
    }
  })
})
