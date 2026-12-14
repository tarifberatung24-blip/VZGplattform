/**
 * Front artwork of the HORIZON Control Tower card: one hub that gathers five
 * areas (cases and documents, deadlines, AI tasks, confirmation, history).
 * Drawn as inline SVG so it stays sharp, follows the light/dark theme through
 * the `.ct-art` variables in `app/globals.css`, and carries no baked-in text:
 * the card's own label and copy are translated, a picture is not.
 */
const MODULES: { x: number; y: number; icon: "docs" | "calendar" | "ai" | "check" | "chart" }[] = [
  { x: 180, y: 470, icon: "docs" },
  { x: 300, y: 470, icon: "calendar" },
  { x: 420, y: 470, icon: "ai" },
  { x: 240, y: 620, icon: "check" },
  { x: 360, y: 620, icon: "chart" },
]

function ModuleIcon({ kind }: { kind: (typeof MODULES)[number]["icon"] }) {
  switch (kind) {
    case "docs":
      return (
        <g className="ct-art__icon">
          <path d="M-16 -22h22l10 10v32h-32z" />
          <path d="M6 -22v10h10" />
          <path d="M-9 -2h18M-9 7h18M-9 16h10" />
        </g>
      )
    case "calendar":
      return (
        <g className="ct-art__icon">
          <rect x="-22" y="-18" width="44" height="38" rx="5" />
          <path d="M-22 -6h44M-11 -26v10M11 -26v10" />
          <path d="M-12 6h4M-2 6h4M8 6h4M-12 14h4M-2 14h4" />
        </g>
      )
    case "ai":
      return (
        <g className="ct-art__icon">
          <circle cx="0" cy="0" r="7" />
          <circle cx="-18" cy="-14" r="3.5" />
          <circle cx="18" cy="-14" r="3.5" />
          <circle cx="-18" cy="14" r="3.5" />
          <circle cx="18" cy="14" r="3.5" />
          <path d="M-5 -5l-9 -7M5 -5l9 -7M-5 5l-9 7M5 5l9 7" />
        </g>
      )
    case "check":
      return (
        <g className="ct-art__icon">
          <rect x="-20" y="-22" width="40" height="44" rx="5" />
          <path d="M-9 0l7 7 13 -15" />
        </g>
      )
    case "chart":
      return (
        <g className="ct-art__icon">
          <path d="M-22 20h44" />
          <path d="M-18 10l12 -12 9 7 14 -17" />
          <circle cx="-6" cy="-2" r="2.5" />
          <circle cx="3" cy="5" r="2.5" />
          <circle cx="17" cy="-12" r="2.5" />
        </g>
      )
  }
}

export function ControlTowerArt() {
  return (
    <svg
      className="ct-art"
      viewBox="0 0 600 800"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="ct-art-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="ct-art__bg-a" />
          <stop offset="1" className="ct-art__bg-b" />
        </linearGradient>
        <pattern id="ct-art-grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M40 0H0V40" className="ct-art__grid" />
        </pattern>
      </defs>
      <rect width="600" height="800" fill="url(#ct-art-bg)" />
      <rect width="600" height="800" fill="url(#ct-art-grid)" />

      {/* The horizon arch of the HORIZON mark, growing out of the hub. */}
      <g className="ct-art__arch" fill="none" strokeLinecap="round">
        <path d="M150 320a150 150 0 0 1 300 0" strokeWidth="13" />
        <path d="M188 320a112 112 0 0 1 224 0" strokeWidth="9" opacity="0.75" />
        <path d="M222 320a78 78 0 0 1 156 0" strokeWidth="6" opacity="0.5" />
      </g>

      {/* Lines from the hub to the five areas. */}
      <g className="ct-art__wire" fill="none" strokeWidth="2.5" strokeLinecap="round">
        <path d="M300 382V420M300 420H180V436M300 420H420V436M300 420V436" />
        <path d="M300 504V555H240V586M300 555H360V586" opacity="0.7" />
      </g>

      {/* Hub */}
      <rect x="250" y="320" width="100" height="62" rx="12" className="ct-art__hub" />
      <g className="ct-art__hub-icon" fill="none" strokeWidth="3" strokeLinecap="round">
        <circle cx="300" cy="351" r="13" />
        <path d="M300 338v-8M300 372v8M287 351h-8M313 351h8" />
      </g>

      {MODULES.map((module) => (
        <g key={module.icon} transform={`translate(${module.x} ${module.y})`}>
          <rect x="-48" y="-34" width="96" height="68" rx="14" className="ct-art__tile" />
          <ModuleIcon kind={module.icon} />
        </g>
      ))}
    </svg>
  )
}
