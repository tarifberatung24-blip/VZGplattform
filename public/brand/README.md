# Brand images

Masters (`*.jpg`) came from the owner's upload in `lib/admin/` and were moved here.
The site only loads the derived files:

| name | widths | used on |
| --- | --- | --- |
| hero-berlin-night | 960, 1920 | home hero (LCP, eager) |
| globe-network | 800, 1400 | home, "the brain of HORIZON" |
| documents-desk | 640, 1200 | home, door "Behörde / Институция" |
| finance-dashboard | 640, 1200 | home, door "Steuern und Leistungen / Данъци и помощи" |
| mobile-app | 640, 1200 | home, app teaser |

Each width exists as `.avif` (quality 55) and `.webp` (quality 72), made with Pillow
(LANCZOS resize). Re-encode with the same names when a master changes.
