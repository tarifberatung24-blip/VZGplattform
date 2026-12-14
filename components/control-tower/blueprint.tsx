import styles from "./control-tower.module.css"

/** Decorative drawing pieces for the Control Tower sheet. Everything here is aria-hidden. */

const NAVY = "#1e3a5f"
const ORANGE = "#e08a2e"
const DIM_TEXT = "#8a4a0b"

/** Logo: three nested arches. */
export function BlueprintLogo() {
  return (
    <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" focusable="false" className="shrink-0">
      <g fill="none" stroke="#1f5fbf" strokeWidth="3" strokeLinecap="round">
        <path d="M5 44V24a19 19 0 0 1 38 0v20" />
        <path d="M13 44V24a11 11 0 0 1 22 0v20" />
        <path d="M21 44V24a3 3 0 0 1 6 0v20" />
      </g>
    </svg>
  )
}

function mirror(x: number) {
  return 640 - x
}

const traceLeft = ["M202 214H120L100 194H24", "M202 238H44", "M202 262H120L100 282H24"]
const traceRight = ["M438 214H520L540 194H616", "M438 238H596", "M438 262H520L540 282H616"]

/**
 * The thin-line arch with orange dimension lines, the "command hub" chip and its
 * circuit traces. Arrows below the chip land on the three pillar cards (their
 * centres sit at 1/6, 1/2 and 5/6 of the width) and are desktop only.
 */
export function CommandHub({ lines }: { lines: [string, string] }) {
  const pinsLeft = [214, 238, 262]
  return (
    <svg viewBox="0 0 640 330" className={styles.hub} aria-hidden="true" focusable="false" fontFamily="inherit">
      {/* arch */}
      <g fill="none" stroke={NAVY} strokeWidth="1.5">
        <path d="M200 190V170A120 120 0 0 1 440 170V190" />
        <path d="M222 190V170A98 98 0 0 1 418 170V190" />
      </g>
      {/* dimension lines */}
      <g fill="none" stroke={ORANGE} strokeWidth="1.2">
        <path d="M200 24H440" />
        <path d="M200 16V32M440 16V32" />
        <path d="M200 32V168M440 32V168" strokeDasharray="4 4" strokeWidth="0.8" />
        <path d="M320 170V60" strokeDasharray="6 3 1 3" strokeWidth="0.8" />
        <path d="M320 170L404.9 85.1" />
        <path d="M404.9 85.1L440 98" strokeWidth="0.9" />
        <path d="M320 134A36 36 0 0 1 345.5 144.5" />
        <path d="M312 170H328M320 162V178" />
      </g>
      <g fill={ORANGE}>
        <path d="M200 24l9-3.5v7zM440 24l-9-3.5v7z" />
      </g>
      <g className={styles.dimText} fontSize="14" fontWeight="700" fill={DIM_TEXT}>
        <text x="320" y="14" textAnchor="middle">360 mm</text>
        <text x="446" y="104">R = 180 mm</text>
        <text x="326" y="122">45°</text>
      </g>

      {/* traces */}
      <g fill="none" stroke={NAVY} strokeWidth="1.5">
        {[...traceLeft, ...traceRight].map((d) => <path key={d} d={d} />)}
      </g>
      <g fill="#fff" stroke={NAVY} strokeWidth="1.5">
        {[[24, 194], [44, 238], [24, 282], [mirror(24), 194], [mirror(44), 238], [mirror(24), 282]].map(([cx, cy]) => (
          <circle key={cx + "-" + cy} cx={cx} cy={cy} r="5" />
        ))}
      </g>
      <g fill={ORANGE}>
        <circle cx="44" cy="238" r="2.5" />
        <circle cx={mirror(44)} cy="238" r="2.5" />
      </g>

      {/* chip */}
      <g fill="none" stroke={NAVY} strokeWidth="1.5">
        <rect x="210" y="200" width="220" height="76" rx="6" fill="#fff" strokeWidth="2" />
        {pinsLeft.map((y) => <path key={"l" + y} d={"M202 " + y + "H210"} />)}
        {pinsLeft.map((y) => <path key={"p" + y} d={"M430 " + y + "H438"} />)}
        {[250, 280, 360, 390].map((x) => <path key={"t" + x} d={"M" + x + " 192V200"} />)}
        {[250, 320, 390].map((x) => <path key={"b" + x} d={"M" + x + " 276V284"} />)}
      </g>
      <circle cx="224" cy="214" r="3" fill={ORANGE} />
      <g fill={NAVY} fontSize="16" fontWeight="800" textAnchor="middle" letterSpacing="0.5">
        <text x="320" y="233">{lines[0]}</text>
        <text x="320" y="255">{lines[1]}</text>
      </g>

      {/* arrows to the pillar cards */}
      <g className={styles.hubArrows}>
        <g fill="none" stroke={NAVY} strokeWidth="1.5">
          <path d="M320 284V312" />
          <path d="M250 284V300H107V312" />
          <path d="M390 284V300H533V312" />
        </g>
        <g fill={ORANGE}>
          <path d="M314 310l6 14 6-14z" />
          <path d="M101 310l6 14 6-14z" />
          <path d="M527 310l6 14 6-14z" />
        </g>
      </g>
    </svg>
  )
}

/** Short orange arrow between two rows of cards. Desktop only. */
export function ConnectorDown() {
  return <div className={styles.connectorDown} aria-hidden="true" />
}
