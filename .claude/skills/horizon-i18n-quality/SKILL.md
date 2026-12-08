---
name: horizon-i18n-quality
description: Verify German, Bulgarian, and English localization without hardcoded customer-facing strings. Use for UI copy, messages, routes, labels, errors, emails, or locale changes.
license: Proprietary
metadata:
  author: tarifberatung24-blip
  version: "1.0.0"
---

Use for UI copy, messages, routes, labels, errors, emails, or locale changes.

## When not to use

- Translating identifiers, routes, environment names, database names, URLs, or partner IDs.

- Put user-facing strings in the established message catalogs and preserve interpolation variables.
- Run the repository i18n checks and inspect missing, unused, and hardcoded strings.
- Keep legal, consent, affiliate, privacy, and regulated wording semantically exact across locales.
- Do not translate identifiers, route paths, environment names, database names, URLs, or partner IDs.
- Check pluralization, date/number formatting, text expansion, and empty/error states in all supported locales.

## Gotchas

- The `i18n:hardcoded` scanner walks **`app/` and `components/` only** (`scripts/i18n-hardcoded.mjs`). A
  literal in either tree is flagged unless it matches the allowlist, so keep customer-facing copy in
  `messages/{bg,de}.json` or a `lib/…` module and out of JSX text.
- `node scripts/i18n-check.mjs` asserts BG/DE parity (509 keys, 0 empty at the time of writing). Adding a
  key to one locale only fails CI. `node scripts/i18n-unused.mjs` reports keys no longer referenced.
- Locales are `bg` and `de`, default `bg`. The current locale comes from the `x-locale` header
  (`requestLocale()` in `lib/i18n/server-locale`) or the `finanzbg_locale` cookie (`LOCALE_COOKIE_KEY`).
