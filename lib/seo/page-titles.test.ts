import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { describe, expect, it } from "vitest"
import { publicPageMeta, publicPageMetadata } from "./public-pages"

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

describe("public page titles", () => {
  it("keeps service-request titles in the page locale and out of the brand suffix", () => {
    const bulgarian = publicPageMetadata("/zayavka", "bg")
    const german = publicPageMetadata("/anfrage", "de")
    expect(bulgarian.title).toBe("Заявка за оферта")
    expect(german.title).toBe("Angebot anfragen")
    expect(String(bulgarian.title)).not.toMatch(/HORIZON/)
    expect(String(german.title)).not.toMatch(/HORIZON/)
  })

  it("never puts the brand in a title the layout template will suffix", () => {
    for (const [path, meta] of Object.entries(publicPageMeta)) {
      expect(meta.title.bg, path).not.toMatch(/HORIZON by VZG/)
      expect(meta.title.de, path).not.toMatch(/HORIZON by VZG/)
    }
  })

  it("does not hard-code the brand into page metadata titles, which the layout would double", () => {
    const branded: string[] = []
    for (const file of walk(join(process.cwd(), "app"))) {
      if (!file.endsWith("page.tsx") && !file.endsWith("layout.tsx")) continue
      const sourcePath = relative(process.cwd(), file).split("\\").join("/")
      // Root and locale layouts own the default title and the template.
      if (sourcePath === "app/layout.tsx" || sourcePath === "app/[locale]/layout.tsx") continue
      const source = readFileSync(file, "utf8")
      // An absolute title is allowed to carry the brand because it replaces the template.
      const relativeSource = source.replace(/title:\s*\{\s*absolute:[^}]+\}/g, "")
      if (relativeSource.includes('title: "') && /title:\s*["'`][^"'`]*HORIZON by VZG/.test(relativeSource)) {
        branded.push(sourcePath)
      }
    }
    expect(branded).toEqual([])
  })
})
