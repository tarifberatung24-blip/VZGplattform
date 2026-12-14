# DESIGN.md — HORIZON by VZG

Describes what the code uses today. Sources: `app/globals.css`, `components/ui/*`.
Stack: Tailwind 4 (CSS-first, no tailwind.config), shadcn-style components on Base UI, lucide icons.

## 1. Visual theme & atmosphere
Calm, trustworthy admin and finance assistant. One clear action per card, little text.
Pick the surface by where the screen lives; never mix palettes on one screen.

| Surface | Where | Look |
|---|---|---|
| Workspace | paths in `isKintexWorkspacePath` (`.horizon-light`) | warm blush gradient, maroon, glass, 24px radius |
| Desk | Welcome Desk, shared Desk primitives | slate canvas, white cards, hairline borders |
| Public site | `:root` / `.dark` (dark is the default) | midnight navy with blue/violet; navy `#003f88` in light |

## 2. Color palette & roles
Use tokens or existing constants. Do not paste hex values into class names.

| Role | Workspace | Public light | Public dark |
|---|---|---|---|
| Background | `--bg-gradient` #f2e3db → #d8a7a0 → #5a2a27 | #ffffff | #05060f |
| Surface | `--glass` white 45% | #ffffff | #0b1030 |
| Text | `--text` #2c1a1a | #000000 | #eef1ff |
| Muted text | `--text-muted` #7a6563 | #475569 | #a7b0d4 |
| Primary action | `--accent` #6e2b2d (hover #5A2325) | #003f88 (hover #002f66) | #3b5bff (hover #5872ff) |
| Soft accent | `--accent-soft` #e5a9a6 | — | `--primary-text` #9aaeff |
| Border | `--glass-border` white 40% | #e2e8f0 | #1c2350 |

Desk: canvas #F8FAFC, card white, border `slate-200`, text `slate-900`, muted `slate-500`, hover `slate-50`.
Status (Desk badges): neutral slate, info sky, success emerald, warning amber, danger red (50 bg / 700 text).
Public tokens: `--success` #287047 / #47cd89, `--destructive` for errors. Brand gradient: `--brand-gradient`.
`.paper` sheets (`app/globals.css`) are the card style on public and older workspace pages.

## 3. Typography
| Use | Classes |
|---|---|
| Body (`font-sans`) | Inter (latin + cyrillic), line-height 1.65 |
| Display (`font-display`) | Geist, falls back to Inter; only the latin subset is preloaded |
| Code (`font-mono`) | Geist Mono |
| Page title | `text-2xl font-semibold tracking-tight` |
| Marketing hero | `text-4xl font-semibold tracking-tight text-balance` |
| Section title / card label | `text-sm font-semibold` |
| Body / hint | `text-sm` / `text-xs` |
| Eyebrow | `text-xs font-medium uppercase tracking-[0.14em]` |
| Numbers | add `tabular-nums` |

## 4. Spacing & layout
- Tailwind 4px scale. Common gaps: `gap-2`, `gap-3`, `gap-4`.
- Workspace shell: max 1440px, sidebar 250px, `p-3 sm:p-4`, `gap-4`.
- Desk page: `px-4 py-6 sm:px-6 lg:px-8`, content rail max 1100px.
- Reading and form pages: `max-w-2xl` or `max-w-3xl`.
- Card padding: Desk `p-4`, GlassCard `p-6`.

## 5. Radius & elevation
| Token | Value | Use |
|---|---|---|
| `rounded-sm` | 2px | shadcn Button |
| `rounded-md` / `lg` | 4px / 6px | small boxes; Input, Textarea |
| `rounded-xl` | 8px | Desk card |
| `rounded-[var(--radius)]` | 24px in `.horizon-light` | glass cards, shell panels |
| `rounded-full` | pill | PillButton, badges, avatars |

Desk is flat (border, no shadow). Glass uses `--shadow` plus `backdrop-blur-[20px]`.

## 6. Components
| Need | Use (from `components/ui`) |
|---|---|
| Desk screen | `deskPage`, `deskRail`, `DeskPageHeader`, `DeskCard`, `DeskSectionHeader` |
| Main actions | `DeskActionCard` (`surface="glass"` in workspace), min height 5.5rem |
| Status / empty | `DeskStatusBadge`, `DeskEmpty` (`desk.tsx`) |
| Workspace cards | `GlassCard`, `AccentCard` (one key message), `StatCard`, `Badge` (`desk.tsx`) |
| Workspace buttons | `PillButton`: `accent`, `glass`, `light` (on AccentCard); 44px high |
| Other buttons | `Button`: default, outline, secondary, ghost, destructive, link |
| Forms, overlays | `Input`, `Textarea`, `Label`, `Dialog`, `Sheet`, `DropdownMenu`, `Tooltip`, `sonner` |
| Shell and nav | `LightAppShell` (desktop sidebar; mobile sheet) |

Two badges exist: `Badge` in `desk.tsx` (workspace pills) and `badge.tsx` (token-based). Pick by surface.

## 7. Do / Don't
**Do**
- Reuse the primitives above; restyle by changing JSX and classes only.
- Put portals (`Sheet`, `Dialog`) used in the workspace under `.horizon-light`.
- Keep theme tokens scoped to the opting-in element.
- Use `backdrop-blur-*` utilities for blur.
- Put all copy in `messages/de.json` and `messages/bg.json`; headings of 4 words or fewer.
- Format date-only values with `timeZone: "UTC"`.

**Don't**
- Add a new card style, palette, layout or animation library.
- Redeclare `--accent`, `--radius`, `--shadow` or `--glass-border` on `:root`.
- Declare `backdrop-filter` in raw CSS (the build strips it).
- Signal state by color alone; add text or an icon.

## 8. Mobile-first & accessibility
- Write the phone layout first, then `sm:` 640, `md:` 768 (sidebar appears), `lg:` 1024.
- Touch targets at least 44px (`min-h-11`); globals enforce 2.75rem on controls under 768px.
- Stack headers and actions vertically on phones; grids start at one or two columns.
- Keep visible `focus-visible` rings and the skip link; honor `motion-reduce`.
- Known contrast gaps, avoid in new work: `--text-muted` is 4.3:1 on #f2e3db and 2.6:1 on #d8a7a0;
  `DeskEmpty` `slate-400` on white is 2.6:1. Put muted text on a light surface.

## 9. Agent prompt guide
- "Build this workspace screen with GlassCard, StatCard and PillButton; tokens only; mobile first."
- "Build this Welcome Desk screen with the Desk primitives; flat white cards, slate, status badges."
- Before finishing: check 375px width, de and bg text length, keyboard focus.

## 10. Control Tower blueprint style
Scope: `components/control-tower/*` only. The look lives in `control-tower.module.css`; its colour variables are declared on `.wall`, so nothing reaches the global theme or another page.
- **Surface:** light grey wall, white board with a thin aluminium frame, soft shadow and a faint diagonal reflection. A navy drawing border with coordinates 1–6 (top, bottom) and A–F (sides) from 640px up; below that a plain thin border without labels. A title-block strip closes the sheet from 768px up.
- **Colour:** navy `#1E3A5F` for text, outlines and primary buttons (white text); muted text `#46607F`. Orange `#E08A2E` only for lines, arrows, icon accents, hover and focus; never for text (text on orange tints uses `#8A4A0B`). The urgent box keeps a navy outline with a red-orange bar `#D9541E`.
- **Cards:** white fill, 1.5px navy outline, 8px radius, lucide line icons with a small orange square. Arrows between cards and the hub drawing are decorative (`aria-hidden`) and desktop only.
- **Accessibility:** all text at least 4.5:1, tap targets at least 44px, no animation, focus ring is orange outline plus navy ring.
