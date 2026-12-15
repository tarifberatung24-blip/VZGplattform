import type { SupabaseClient } from "@supabase/supabase-js"
import { LETTER_EXPLANATION_KIND, readStoredLetterExplanation, type LetterLocale, type StoredLetterExplanation } from "./explanation"

/**
 * The case fact that links a chat conversation to the letter (household document) explained
 * in it. The case assistant reads the letter through it; the fact holds only the document id.
 */
export const CASE_LETTER_FACT_KEY = "letter_document_id"

/**
 * The newest stored explanation of one document for the signed-in user in one
 * language. Read with the caller's own session: `document_analysis_results` is
 * own-row only (RLS `user_id = auth.uid()`), so nobody else's row can come back.
 */
export async function loadStoredLetterExplanation(
  supabase: SupabaseClient,
  input: { documentId: string; userId: string; locale: LetterLocale },
): Promise<{ data: StoredLetterExplanation | null; error: boolean }> {
  const { data, error } = await supabase
    .from("document_analysis_results")
    .select("result,created_at")
    .eq("document_id", input.documentId)
    .eq("user_id", input.userId)
    .eq("result->>kind", LETTER_EXPLANATION_KIND)
    .eq("result->>locale", input.locale)
    .order("created_at", { ascending: false })
    .limit(1)
  if (error) return { data: null, error: true }
  const row = Array.isArray(data) ? data[0] : null
  return { data: row ? readStoredLetterExplanation(row.result) : null, error: false }
}

/**
 * The reading confidence recorded with any earlier explanation of this
 * document (any language): the cap for an explanation made from stored text
 * once the original photo is deleted. 1 when none is recorded.
 */
export async function loadLetterReadingConfidence(
  supabase: SupabaseClient,
  input: { documentId: string; userId: string },
): Promise<number> {
  const { data, error } = await supabase
    .from("document_analysis_results")
    .select("result")
    .eq("document_id", input.documentId)
    .eq("user_id", input.userId)
    .eq("result->>kind", LETTER_EXPLANATION_KIND)
    .limit(20)
  if (error || !Array.isArray(data)) return 1
  const values = data
    .map((row) => readStoredLetterExplanation(row.result)?.readingConfidence)
    .filter((value): value is number => typeof value === "number")
  return values.length > 0 ? Math.min(...values) : 1
}
