import { configDefaults, defineConfig } from "vitest/config"
import { fileURLToPath } from "node:url"

export default defineConfig({
  test: {
    // Playwright end-to-end files (e2e/*.e2e.ts) run under `npm run e2e`, never under vitest.
    exclude: [...configDefaults.exclude, "e2e/**"],
  },
  resolve: {
    // Mirrors the `@/*` -> project root mapping in tsconfig.json. Without it a
    // module under test that imports `@/...` at runtime cannot be loaded, so such
    // tests were forced to mock every internal dependency, including pure helpers
    // that should be exercised for real.
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
})
