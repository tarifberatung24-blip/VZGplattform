/**
 * Law references of a letter, kept exact.
 *
 * Local OCR reads the Roman numeral of a social code book badly: "SGB I" comes
 * out as "SGB |" or "SGB l", "SGB II" as "SGB Il". The explainer then quotes
 * "§ 66 SGB" without the book, which names a different law. This module repairs
 * the numeral in the text before the model reads it, and completes a quoted
 * "§ N SGB" from the letter's own wording. It never guesses a book the letter
 * does not name. Pure: no provider, no database.
 */

const BOOKS = new Set(["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"])

// "SGB" and a numeral-like token that is not part of a longer word or number.
const BOOK_TOKEN = /(\bSGB\s*)([IVXl|1!]{1,5})(?![\p{L}\p{N}|!])/gu

/** "SGB |" → "SGB I", "SGB Il" → "SGB II". A token that is not a valid book stays as it is. */
export function repairLawBookNumerals(text: string): string {
  return text.replace(BOOK_TOKEN, (whole, prefix: string, token: string) => {
    const numeral = token.replace(/[l|1!]/g, "I")
    return BOOKS.has(numeral) ? `${prefix.replace(/\s+$/, " ")}${numeral}` : whole
  })
}

const BARE_REFERENCE = /(§\s*(\d+[a-z]?)((?:\s*Abs\.\s*\d+)?\s+SGB))(?!\s*[IVX])/giu

/** The book a letter names for one paragraph, e.g. "II" for "§ 31 SGB II". */
function bookInLetter(paragraph: string, letterText: string): string | null {
  const escaped = paragraph.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const match = new RegExp(`§\\s*${escaped}(?![\\p{L}\\p{N}])[^§\\n]{0,30}?SGB\\s*([IVX]+)`, "iu").exec(letterText)
  const book = match?.[1]?.toUpperCase()
  return book && BOOKS.has(book) ? book : null
}

/**
 * The legal basis as it should be shown: numerals repaired and every "§ N SGB"
 * completed from the letter text when the letter names the book. Without the
 * letter text it only repairs.
 */
export function completeLegalBasis(legalBasis: string, letterText = ""): string {
  // "SGB I § 60" (book first) reads as "§ 60 SGB I", like the rest of the list.
  const repaired = repairLawBookNumerals(legalBasis).replace(/\b(SGB\s+[IVX]{1,5})\s+(§§?\s*\d+[a-z]?)(?!\s*(?:Abs|SGB))/g, "$2 $1")
  if (!letterText) return repaired
  const source = repairLawBookNumerals(letterText)
  return repaired.replace(BARE_REFERENCE, (whole, head: string, paragraph: string) => {
    const book = bookInLetter(paragraph, source)
    return book ? `${head} ${book}` : whole
  })
}
