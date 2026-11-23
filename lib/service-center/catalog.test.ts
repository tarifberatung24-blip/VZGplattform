import { describe, expect, it } from "vitest"
import { allRequestLinks, requestSentence } from "@/lib/service-center/horizon-services"
import { locales } from "@/lib/i18n/routing"
import { publicPageMeta } from "@/lib/seo/public-pages"
import {
  CANONICAL_SERVICE_IDS,
  SERVICE_CENTER_PATH,
  filterServiceCenter,
  serviceAudiences,
  serviceCategories,
  serviceCenterCopy,
  serviceCenterEntries,
  servesAudience,
  type ServiceStatus,
} from "@/lib/service-center/catalog"

/**
 * The service center makes a promise about what HORIZON can do, so the tests hold
 * the promise rather than the markup: a roadmap item must be unreachable, a live
 * service must carry a route, and both locales must be complete. The page is the
 * public answer to "what does this product actually do", and the failure that
 * matters is advertising a capability that does not exist yet.
 */
describe("service center catalogue", () => {
  it("publishes exactly the six canonical doors", () => {
    expect(serviceCenterEntries.map((entry) => entry.id)).toEqual([...CANONICAL_SERVICE_IDS])
  })

  it("labels every entry and its capabilities in both locales", () => {
    for (const entry of serviceCenterEntries) {
      for (const locale of locales) {
        expect(entry.name[locale].length, `${entry.id}/${locale} name`).toBeGreaterThan(1)
        expect(entry.summary[locale].length, `${entry.id}/${locale} summary`).toBeGreaterThan(1)
        expect(entry.terms[locale].length, `${entry.id}/${locale} terms`).toBeGreaterThan(1)
        expect(entry.includes[locale].length, `${entry.id}/${locale} includes`).toBeGreaterThan(0)
      }
    }
  })

  it("only lets a service carry a destination when it is reachable", () => {
    for (const entry of serviceCenterEntries) {
      if (entry.status === "roadmap") {
        expect(entry.href, `${entry.id} is planned and must not be clickable`).toBeUndefined()
        continue
      }
      expect(entry.href, `${entry.id} is ${entry.status} and needs a route`).toBeTruthy()
      expect(entry.href?.startsWith("/"), `${entry.id} href`).toBe(true)
      expect(
        entry.href?.startsWith("/bg") || entry.href?.startsWith("/de"),
        `${entry.id} must not carry a locale`,
      ).toBe(false)
    }
  })

  it("points every destination at a route that exists in the app", () => {
    // The catalogue is a public index, so a typo here is a 404 on the page whose
    // whole job is to say where things are. The list is the set of real route
    // segments the entries are allowed to use.
    const knownRoutes = new Set([
      "/guide",
      "/learning-center",
      "/versicherungen",
      "/documents",
      "/dashboard",
      "/steuer",
      "/kindergeld",
      "/anspruch",
      "/vertraege",
      "/business",
    ])
    for (const entry of serviceCenterEntries) {
      if (!entry.href) continue
      const baseRoute = entry.href.split("?")[0]
      if (baseRoute === "/zayavka") {
        expect(entry.href, `${entry.id} must select a service`).toMatch(/^\/zayavka\?service=[a-z_]+$/)
      } else {
        expect(knownRoutes.has(baseRoute), `${entry.id} -> ${entry.href}`).toBe(true)
      }
      for (const link of entry.links ?? []) {
        const linkBase = link.href.split("?")[0]
        if (linkBase === "/zayavka") {
          expect(link.href).toMatch(/^\/zayavka\?service=[a-z_]+$/)
        } else {
          expect(knownRoutes.has(link.href), `${entry.id} link ${link.href}`).toBe(true)
        }
      }
    }
  })

  it("does not publish the AI assistant as its own active service", () => {
    expect(serviceCenterEntries.some((entry) => entry.id === "ai-assistant")).toBe(false)
    expect(serviceCenterCopy.bg.limits.join(" ")).toMatch(/не е активен/)
    expect(serviceCenterCopy.de.limits.join(" ")).toMatch(/nicht aktiv/)
  })

  it("keeps the eight free requests behind one shared sentence and their old addresses", () => {
    expect(allRequestLinks).toHaveLength(8)
    expect(new Set(allRequestLinks.map((link) => link.href)).size).toBe(8)
    const linked = serviceCenterEntries.flatMap((entry) => entry.links ?? [])
    for (const request of allRequestLinks) {
      expect(linked.some((link) => link.href === request.href), request.href).toBe(true)
    }
    expect(requestSentence.bg).toMatch(/Безплат/)
    expect(serviceCenterCopy.bg.requestNote).toBe(requestSentence.bg)
    expect(serviceCenterCopy.de.requestNote).toBe(requestSentence.de)
    expect(serviceCenterCopy.bg.requestNote).not.toBe(serviceCenterCopy.de.requestNote)
  })

  it("never marks a lead request as a logged-in workspace service", () => {
    // A `login` entry promises a workspace the person can work in with their own
    // data. A request entry sends a short form and the team picks it up by hand.
    // The two must not be confused, because the first is a product promise and
    // the second is a handover.
    for (const entry of serviceCenterEntries) {
      if (entry.href?.startsWith("/zayavka?service=")) {
        expect(entry.status, `${entry.id} is a lead request`).toBe("request")
      }
      if (entry.status === "request") {
        expect(entry.href, `${entry.id} must open the request form`).toMatch(/^\/zayavka\?service=[a-z_]+$/)
      }
    }
  })

  it("uses only declared audiences, categories and statuses", () => {
    for (const entry of serviceCenterEntries) {
      expect(serviceCategories).toContain(entry.category)
      expect(entry.audience.length, `${entry.id} needs an audience`).toBeGreaterThan(0)
      for (const audience of entry.audience) {
        expect(serviceAudiences).toContain(audience)
      }
      const statuses: ServiceStatus[] = ["available", "login", "request", "partner", "roadmap"]
      expect(statuses).toContain(entry.status)
    }
  })
})

describe("service center filtering", () => {
  it("returns the whole catalogue for an empty query", () => {
    const all = filterServiceCenter({ locale: "bg" })
    expect(all.length).toBe(serviceCenterEntries.length)
  })

  it("filters by category", () => {
    const contracts = filterServiceCenter({ locale: "bg", category: "contracts" })
    expect(contracts.length).toBeGreaterThan(0)
    for (const entry of contracts) expect(entry.category).toBe("contracts")
  })

  it("filters by audience without leaking unreleased business work", () => {
    const business = filterServiceCenter({ locale: "de", audience: "business" })
    expect(business.length).toBeGreaterThan(0)
    for (const entry of business) expect(entry.audience).toContain("business")
    // The assistant is a personal-only roadmap item, so a business reader must not
    // see it; the filter has to narrow, not just reorder.
    expect(business.some((entry) => entry.id === "letter")).toBe(false)
    expect(business.some((entry) => entry.id === "company")).toBe(true)
  })

  it("matches the query against the selected locale only", () => {
    const german = filterServiceCenter({ locale: "de", query: "Vertrag" })
    expect(german.length).toBeGreaterThan(0)
    for (const entry of german) {
      const haystack = `${entry.name.de} ${entry.summary.de} ${entry.terms.de}`.toLocaleLowerCase("de")
      expect(haystack).toContain("vertrag")
    }
  })

  it("finds a service by a synonym the catalogue does not use as a title", () => {
    const found = filterServiceCenter({ locale: "de", query: "Kündigung" })
    expect(found.some((entry) => entry.id === "contract")).toBe(true)
    expect(filterServiceCenter({ locale: "bg", query: "Wohnsitz" }).some((entry) => entry.id === "institution")).toBe(true)
    expect(filterServiceCenter({ locale: "de", query: "Kindergeld" }).some((entry) => entry.id === "tax")).toBe(true)
  })

  it("returns nothing for a query that matches no service", () => {
    expect(filterServiceCenter({ locale: "bg", query: "zzzz-no-such-service" })).toHaveLength(0)
  })

  it("combines audience, category and query as an intersection", () => {
    const result = filterServiceCenter({ locale: "de", audience: "personal", category: "contracts", query: "vertrag" })
    for (const entry of result) {
      expect(entry.audience).toContain("personal")
      expect(entry.category).toBe("contracts")
    }
  })

  it("treats 'all' as no narrowing for audience", () => {
    const all = filterServiceCenter({ locale: "bg", audience: "all" })
    expect(all.length).toBe(serviceCenterEntries.length)
  })
})

describe("servesAudience", () => {
  it("accepts every entry for the all audience", () => {
    for (const entry of serviceCenterEntries) expect(servesAudience(entry, "all")).toBe(true)
  })

  it("narrows to the entry's own audiences otherwise", () => {
    const company = serviceCenterEntries.find((entry) => entry.id === "company")!
    expect(servesAudience(company, "business")).toBe(true)
    expect(servesAudience(company, "personal")).toBe(false)
  })
})

describe("service center copy and metadata", () => {
  it("writes every page string in both locales", () => {
    for (const locale of locales) {
      const copy = serviceCenterCopy[locale]
      expect(copy.title.length).toBeGreaterThan(1)
      expect(copy.intro.length).toBeGreaterThan(1)
      expect(copy.process.length).toBeGreaterThan(0)
      expect(copy.limits.length).toBeGreaterThan(0)
      for (const status of ["available", "login", "request", "partner", "roadmap"] as const) {
        expect(copy.status[status].length).toBeGreaterThan(1)
        expect(copy.statusHint[status].length).toBeGreaterThan(1)
      }
    }
  })

  it("states the limits the product must not cross", () => {
    const bg = serviceCenterCopy.bg.limits.join(" ")
    expect(bg).toMatch(/ELSTER/)
    expect(bg).toMatch(/автоматично/)
    const de = serviceCenterCopy.de.limits.join(" ")
    expect(de).toMatch(/ELSTER/)
    expect(de).toMatch(/automatisch/)
  })

  it("does not advertise the assistant as active", () => {
    const letter = serviceCenterEntries.find((entry) => entry.id === "letter")!
    expect(letter.summary.bg).not.toMatch(/активен/)
    expect(letter.summary.de).not.toMatch(/aktiv/)
    expect(serviceCenterCopy.bg.limits.join(" ")).toMatch(/не е активен/)
    expect(serviceCenterCopy.de.limits.join(" ")).toMatch(/nicht aktiv/)
  })

  it("publishes localized SEO metadata for the service center path", () => {
    // The catch-all keys this table by the slug joined with "/", so the key has no
    // leading slash — the same shape every other entry in the table uses.
    const meta = publicPageMeta[SERVICE_CENTER_PATH.slice(1)]
    expect(meta, "publicPageMeta must carry the service-center entry").toBeDefined()
    for (const locale of locales) {
      expect(meta.title[locale].length).toBeGreaterThan(1)
      expect(meta.description[locale].length).toBeGreaterThan(1)
    }
    // The title must differ per locale, otherwise one language ships the other's page.
    expect(meta.title.bg).not.toBe(meta.title.de)
  })

  it("uses the path the route, the proxy allowlist and the sitemap all expect", () => {
    expect(SERVICE_CENTER_PATH).toBe("/service-center")
  })
})
