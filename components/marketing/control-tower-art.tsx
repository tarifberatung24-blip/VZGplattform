/**
 * Front artwork of the HORIZON Control Tower card, in the owner's blueprint
 * composition: a segmented horizon arch over a central hub chip, wires with
 * arrows down to five areas (cases and documents, deadlines, AI tasks,
 * confirmation, history) in a row of three and a row of two.
 *
 * Inline SVG, so it stays sharp and follows the light/dark theme through the
 * `.ct-art` variables in `app/globals.css`. No baked-in words: the card's own
 * label and copy are translated, a picture is not. Two layouts: a tall one for
 * the desktop card and a wide one (all five areas in a row) for tablets and phones; a container query on
 * `.ct-art` shows the one that matches the card's shape.
 */
type ModuleKind = "docs" | "calendar" | "ai" | "check" | "chart"

function ModuleIcon({ kind }: { kind: ModuleKind }) {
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

function Module({ x, y, kind }: { x: number; y: number; kind: ModuleKind }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-52" y="-38" width="104" height="76" rx="10" className="ct-art__tile" />
      <ModuleIcon kind={kind} />
    </g>
  )
}

/** Segmented double arch with hatched feet, the horizon of the HORIZON mark. */
function Arch({ cx, cy, outer, inner, arrow }: { cx: number; cy: number; outer: number; inner: number; arrow: string }) {
  const segments = [20, 40, 60, 80, 100, 120, 140, 160]
  const mid = (outer + inner) / 2
  const foot = outer - inner
  return (
    <g>
      {/* Construction lines */}
      <g className="ct-art__construct" fill="none">
        <path d={`M${cx} ${cy - outer - 18}V${cy + 6}`} />
        <path d={`M${cx - outer - 18} ${cy}H${cx + outer + 18}`} />
        <path d={`M${cx} ${cy}L${cx - outer * 0.82} ${cy - outer * 0.82}M${cx} ${cy}L${cx + outer * 0.82} ${cy - outer * 0.82}`} />
      </g>
      {/* Dimension arc with arrowheads */}
      <path
        d={`M${cx - outer - 14} ${cy - 30}A${outer + 16} ${outer + 16} 0 0 1 ${cx + outer + 14} ${cy - 30}`}
        className="ct-art__dim"
        fill="none"
        markerStart={arrow}
        markerEnd={arrow}
      />
      <g className="ct-art__arch-band">
        <path
          d={`M${cx - outer} ${cy}A${outer} ${outer} 0 0 1 ${cx + outer} ${cy}H${cx + inner}A${inner} ${inner} 0 0 0 ${cx - inner} ${cy}Z`}
        />
      </g>
      <g className="ct-art__arch-lines" fill="none">
        <path d={`M${cx - mid} ${cy}A${mid} ${mid} 0 0 1 ${cx + mid} ${cy}`} strokeDasharray="6 6" />
        {segments.map((deg) => {
          const r = (deg * Math.PI) / 180
          const x1 = cx - Math.cos(r) * inner
          const y1 = cy - Math.sin(r) * inner
          const x2 = cx - Math.cos(r) * outer
          const y2 = cy - Math.sin(r) * outer
          return <path key={deg} d={`M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`} />
        })}
      </g>
      {/* Hatched feet */}
      {[cx - outer, cx + inner].map((fx) => (
        <g key={fx} className="ct-art__hatch" fill="none">
          <rect x={fx} y={cy - 12} width={foot} height="12" />
          {Array.from({ length: Math.floor(foot / 8) }, (_, i) => (
            <path key={i} d={`M${fx + i * 8} ${cy}l8 -12`} />
          ))}
        </g>
      ))}
    </g>
  )
}

/** The central hub drawn as a chip: pins on every side, orange corner brackets. */
function Hub({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const top = [0.2, 0.35, 0.5, 0.65, 0.8]
  const side = [0.3, 0.5, 0.7]
  return (
    <g>
      <g className="ct-art__pin">
        {top.map((t) => (
          <rect key={`t${t}`} x={x + w * t - 3} y={y - 10} width="6" height="10" rx="1" />
        ))}
        {top.map((t) => (
          <rect key={`b${t}`} x={x + w * t - 3} y={y + h} width="6" height="10" rx="1" />
        ))}
        {side.map((t) => (
          <rect key={`l${t}`} x={x - 10} y={y + h * t - 3} width="10" height="6" rx="1" />
        ))}
        {side.map((t) => (
          <rect key={`r${t}`} x={x + w} y={y + h * t - 3} width="10" height="6" rx="1" />
        ))}
      </g>
      <rect x={x} y={y} width={w} height={h} rx="8" className="ct-art__hub" />
      <g className="ct-art__bracket" fill="none">
        <path d={`M${x + 8} ${y + 20}v-12h12M${x + w - 20} ${y + 8}h12v12M${x + w - 8} ${y + h - 20}v12h-12M${x + 20} ${y + h - 8}h-12v-12`} />
      </g>
      {/* Mini horizon mark inside the chip */}
      <g className="ct-art__hub-icon" fill="none" strokeLinecap="round">
        <path d={`M${x + w / 2 - 24} ${y + h / 2 + 8}a24 24 0 0 1 48 0`} strokeWidth="5" />
        <path d={`M${x + w / 2 - 13} ${y + h / 2 + 8}a13 13 0 0 1 26 0`} strokeWidth="4" />
        <path d={`M${x + w / 2 - 28} ${y + h / 2 + 16}h56`} strokeWidth="3" />
      </g>
    </g>
  )
}

/** A short circuit trace from a hub pin, ending in a dot (orange when `hot`). */
function Trace({ d, end, hot = false }: { d: string; end: [number, number]; hot?: boolean }) {
  return (
    <g>
      <path d={d} className="ct-art__trace" fill="none" />
      <circle cx={end[0]} cy={end[1]} r="4.5" className={hot ? "ct-art__dot ct-art__dot--hot" : "ct-art__dot"} />
    </g>
  )
}

function Target({ x, y }: { x: number; y: number }) {
  return (
    <g className="ct-art__target" fill="none">
      <circle cx={x} cy={y} r="8" />
      <path d={`M${x - 13} ${y}h26M${x} ${y - 13}v26`} />
    </g>
  )
}

function Defs({ id }: { id: string }) {
  return (
    <defs>
      <marker id={`${id}-arrow`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0 0L10 5L0 10z" className="ct-art__arrowhead" />
      </marker>
    </defs>
  )
}

/** Tall card (desktop): arch and hub above, three areas, then two. */
function TallLayout() {
  const arrow = "url(#ct-tall-arrow)"
  return (
    <svg className="ct-art__svg ct-art__svg--tall" viewBox="0 0 400 640" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <Defs id="ct-tall" />
      <Arch cx={200} cy={290} outer={168} inner={128} arrow={arrow} />
      <Target x={82} y={250} />
      <Target x={318} y={250} />
      <Trace d="M140 259H112V236" end={[112, 232]} hot />
      <Trace d="M260 259H292V280" end={[292, 284]} />
      <Trace d="M140 245H120" end={[116, 245]} />
      <Trace d="M260 245H284V222" end={[284, 218]} hot />
      <Trace d="M185 200V174H160" end={[156, 174]} />
      <Trace d="M215 200V180" end={[215, 176]} hot />
      <Hub x={150} y={210} w={100} h={70} />
      <g className="ct-art__wire" fill="none">
        <path d="M170 290V316H76V355" markerEnd={arrow} />
        <path d="M200 290V355" markerEnd={arrow} />
        <path d="M230 290V316H324V355" markerEnd={arrow} />
        <path d="M128 394H146" markerEnd={arrow} />
        <path d="M253 394H271" markerEnd={arrow} />
        <path d="M320 432V462H138V488" markerEnd={arrow} />
        <path d="M190 526H208" markerEnd={arrow} />
      </g>
      <Module x={76} y={394} kind="docs" />
      <Module x={200} y={394} kind="calendar" />
      <Module x={324} y={394} kind="ai" />
      <Module x={138} y={526} kind="check" />
      <Module x={262} y={526} kind="chart" />
    </svg>
  )
}

/** Wide card (tablets and phones): arch and hub above, the five areas in one row. */
function WideLayout() {
  const arrow = "url(#ct-wide-arrow)"
  const modules: { x: number; kind: ModuleKind }[] = [
    { x: 70, kind: "docs" },
    { x: 190, kind: "calendar" },
    { x: 310, kind: "ai" },
    { x: 430, kind: "check" },
    { x: 550, kind: "chart" },
  ]
  return (
    <svg className="ct-art__svg ct-art__svg--wide" viewBox="0 -10 620 302" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <Defs id="ct-wide" />
      <Arch cx={310} cy={150} outer={130} inner={98} arrow={arrow} />
      <Target x={204} y={118} />
      <Target x={416} y={118} />
      <Trace d="M252 105H234V86" end={[234, 82]} hot />
      <Trace d="M368 127H388V142" end={[388, 146]} />
      <Trace d="M296 78V60" end={[296, 56]} hot />
      <Trace d="M324 78V66H342" end={[346, 66]} />
      <Hub x={262} y={88} w={96} h={56} />
      <g className="ct-art__wire" fill="none">
        <path d="M310 154V190M70 190H550" />
        {modules.map((module) => (
          <path key={module.kind} d={`M${module.x} 190V211`} markerEnd={arrow} />
        ))}
      </g>
      {modules.map((module) => (
        <Module key={module.kind} x={module.x} y={250} kind={module.kind} />
      ))}
    </svg>
  )
}

export function ControlTowerArt() {
  return (
    <span className="ct-art" aria-hidden="true">
      <TallLayout />
      <WideLayout />
    </span>
  )
}
