export function extractCanonicalIdentity(projectRules, pattern) {
  // The canonical identity block is defined in governance text with a stable
  // label set, but the source may use upper/lower-case variants when the docs
  // are edited or viewed in different contexts. Match case-insensitively so the
  // identity contract remains stable even when the exact casing drifts.
  const expression = new RegExp(pattern, "gim")
  const matches = projectRules.match(expression)
  if (!matches || matches.length < 4) {
    throw new HorizonContextError(
      "Canonical identity block not found in PROJECT_RULES.md (expected four identity lines)",
    )
  }
  return matches.join("\n")
}
