export function extractCanonicalIdentity(projectRules, pattern) {
  const expression = new RegExp(pattern, "gim")
  const matches = projectRules.match(expression)
  if (!matches || matches.length < 4) {
    throw new HorizonContextError(
      "Canonical identity block not found in PROJECT_RULES.md (expected four identity lines)",
    )
  }
  return matches.join("\n")
}
