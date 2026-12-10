# Routing and the proxy allow-list

## How routing works here
- The app uses next-intl with locales `bg` and `de` (`i18n/routing.ts`). Pages live under
  `app/[locale]/…` and some directly under `app/…` (for example `app/dashboard/page.tsx`).
- `proxy.ts` (Next.js proxy, formerly middleware) answers **404** for any localized path that
  is not listed in its `localizedStaticPaths` set or matched by one of the explicit rules in
  `isKnownLocalizedPath()`. A page can exist in `app/` and still be unreachable.

## Lesson: nested "Mehr" route returned 404 (PR #292)
- **Symptom:** the dashboard "Mehr" link opened a nested route `/dashboard/mehr` that
  answered 404 on the live site.
- **Root cause:** `/dashboard/mehr` was not in `localizedStaticPaths` in `proxy.ts`.
- **Fix:** "Mehr" became a view of the same page, `/dashboard?view=mehr`
  (`app/dashboard/page.tsx`, search param `view`). `proxy.ts` stayed untouched, and the
  existing auth/onboarding guards of `/dashboard` still apply.
- **Rule:** before adding a new public path, check `localizedStaticPaths` in `proxy.ts`.
  Prefer a `?view=` query view of an existing allowed page over a new nested route. Only add
  an entry to `proxy.ts` when the task explicitly allows it.

## Checklist for a new page or link
1. Does the target path pass `proxy.ts`? (`grep -n 'localizedStaticPaths' -A15 proxy.ts`)
2. Does the link include the locale prefix (`/de/…`, `/bg/…`)? Use the navigation helpers in
   `i18n/navigation.ts`.
3. Open the page on a local production server (`npm run build && npm run start`) and check
   the HTTP status, not only that the file exists.
