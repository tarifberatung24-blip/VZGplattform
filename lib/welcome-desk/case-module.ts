import { isWelcomeDeskTitle } from "./access"

/**
 * `cases.module` is the explicit Welcome Desk scope marker (audit L8, migration
 * 20261209171000). Before that migration runs the column does not exist, so every
 * read here keeps working on the old title-prefix rule.
 */
export const WELCOME_DESK_MODULE = "welcome_desk"

/** True when the row is a Welcome Desk case: the column decides when it is present, the title prefix otherwise. */
export function isWelcomeDeskScope(row: { title: unknown; module?: string | null }): boolean {
  if (typeof row.module === "string") return row.module === WELCOME_DESK_MODULE
  return isWelcomeDeskTitle(row.title)
}

type QueryResult<T> = { data: T | null; error: { code?: string | null; message?: string | null } | null }

const RETRY_AFTER_MS = 5 * 60_000
let missingUntil = 0

export function resetCaseModuleStateForTests() {
  missingUntil = 0
}

function isMissingModuleColumn(error: QueryResult<unknown>["error"]): boolean {
  if (!error) return false
  return error.code === "42703" || (/module/i.test(error.message ?? "") && /does not exist|could not find|schema cache/i.test(error.message ?? ""))
}

/**
 * Runs `run(true)` (selecting/filtering on `module`); when the database answers that the
 * column does not exist yet, runs `run(false)` (title-prefix behaviour) and remembers it
 * for a few minutes so the extra round trip is not repeated on every request.
 */
export async function withModuleColumn<T>(run: (hasModule: boolean) => PromiseLike<QueryResult<T>>): Promise<QueryResult<T>> {
  if (Date.now() >= missingUntil) {
    const result = await run(true)
    if (!isMissingModuleColumn(result.error)) return result
    missingUntil = Date.now() + RETRY_AFTER_MS
  }
  return run(false)
}
