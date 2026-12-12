import Link from "next/link"
import {
  ArrowRight,
  Building2,
  Check,
  ClipboardCheck,
  Database,
  FileCheck2,
  Gauge,
  Lock,
  MessageCircleQuestion,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from "lucide-react"
import { BrandText } from "@/components/brand/horizon-wordmark"
import { localizedPath } from "@/lib/i18n/routing"
import { requestLocale } from "@/lib/i18n/server-locale"
import { publicPageMetadata } from "@/lib/seo/public-pages"
import { welcomeDeskCopy, type WelcomeDeskCopy } from "@/lib/welcome-desk/copy"
import "./welcome-desk-landing.css"

/**
 * The public EU-Workforce Welcome Desk page.
 *
 * It lives at `app/welcome-desk/page.tsx`, not under `app/[locale]`, because the
 * localized catch-all renders every entry in its `pages` map as a bare `<Page />`
 * with no props. Locale therefore comes from `requestLocale()`, which reads the
 * `x-locale` header the proxy sets from the route segment — the same resolution
 * `app/service-center` and `app/pricing` use.
 *
 * The page is a public B2B offer page: one location, up to 15 people, 30 days.
 * It carries the offer, the boundaries and the legal frame as copy, and its
 * strings live in `lib/welcome-desk/copy.ts` so the `i18n:hardcoded` scanner does
 * not have to guess at bilingual literals in the page body.
 *
 * Look: a self-contained dark canvas with glowing threads, mono labels, a serif
 * italic accent line and hairline glass panels. Every colour is a `--wd-*` token
 * in `welcome-desk-landing.css`; the accent is `--wd-accent`.
 */
export async function generateMetadata() {
  return publicPageMetadata("/welcome-desk", await requestLocale())
}

const includedIcons = [ClipboardCheck, FileCheck2, MessageCircleQuestion, Gauge, Check] as const
const audienceIcons = [Building2, Gauge, FileCheck2, ClipboardCheck] as const
const dataIcons = [Database, Sparkles, Lock, UserCheck] as const

const PILOT_DAYS = 30

function index2(value: number) {
  return String(value + 1).padStart(2, "0")
}

function SectionHeading({ title, intro, id, index }: { title: string; intro: string; id: string; index: number }) {
  return (
    <header className="wd-section-heading">
      <p className="wd-mono-label" aria-hidden="true">
        {index2(index)}
      </p>
      <h2 id={id} className="wd-h2">
        <BrandText text={title} />
      </h2>
      <p className="wd-lead">
        <BrandText text={intro} />
      </p>
    </header>
  )
}

function Card({
  icon: Icon,
  title,
  body,
  index,
  className,
}: {
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>
  title?: string
  body: string
  index?: number
  className?: string
}) {
  return (
    <article className={["wd-card", className].filter(Boolean).join(" ")}>
      <div className="wd-card__top" aria-hidden="true">
        {Icon ? (
          <span className="wd-card__icon">
            <Icon className="size-4" aria-hidden="true" />
          </span>
        ) : null}
        {typeof index === "number" ? <span className="wd-mono-label">{index2(index)}</span> : null}
      </div>
      {title ? (
        <h3 className="wd-card__title">
          <BrandText text={title} />
        </h3>
      ) : null}
      <p className="wd-card__body">
        <BrandText text={body} />
      </p>
    </article>
  )
}

/** Decorative light threads behind the hero. Pure SVG + CSS, no animation dependency. */
function Threads() {
  const paths = [
    "M-40 520 C 260 470, 420 120, 760 180 S 1180 40, 1480 -20",
    "M-40 560 C 300 500, 460 170, 780 230 S 1200 90, 1480 30",
    "M-40 600 C 330 540, 500 230, 800 280 S 1220 150, 1480 90",
    "M-40 640 C 360 580, 540 290, 820 330 S 1240 210, 1480 160",
  ]
  return (
    <svg className="wd-threads" viewBox="0 0 1440 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="wd-thread-gradient" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="var(--wd-thread-a)" stopOpacity="0" />
          <stop offset="0.45" stopColor="var(--wd-thread-a)" />
          <stop offset="0.75" stopColor="var(--wd-thread-b)" />
          <stop offset="1" stopColor="var(--wd-thread-b)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g className="wd-threads__glow" stroke="url(#wd-thread-gradient)" fill="none">
        {paths.map((d) => (
          <path key={`g${d}`} d={d} strokeWidth="10" />
        ))}
      </g>
      <g className="wd-threads__lines" stroke="url(#wd-thread-gradient)" fill="none">
        {paths.map((d) => (
          <path key={d} d={d} strokeWidth="1.2" />
        ))}
      </g>
    </svg>
  )
}

export default async function WelcomeDeskPage() {
  const locale = await requestLocale()
  const copy: WelcomeDeskCopy = welcomeDeskCopy[locale]
  const [titleLead, ...titleRest] = copy.title.split(" ")

  return (
    <main className="welcome-desk-landing pb-20 pt-24 md:pt-28">
      <div className="wd-page-inner mx-auto w-full max-w-6xl px-4 sm:px-6">
        <Link href={localizedPath("/", locale)} className="wd-back-link">
          {copy.back}
        </Link>

        <section className="wd-hero" aria-labelledby="welcome-desk-title">
          <Threads />
          <div className="wd-hero__copy">
            <p className="wd-status-pill">
              <span className="wd-status-dot" aria-hidden="true" />
              <BrandText text={copy.eyebrow} official />
            </p>
            <h1 id="welcome-desk-title" className="wd-h1">
              <span className="block">
                <BrandText text={titleLead} />
              </span>
              {titleRest.length ? (
                <em className="wd-serif block">
                  <BrandText text={titleRest.join(" ")} />
                </em>
              ) : null}
            </h1>
            <p className="wd-lead wd-lead--hero">
              <BrandText text={copy.intro} />
            </p>
            <div className="wd-cta-row">
              <Link href={localizedPath("/contact", locale)} className="wd-btn wd-btn--accent">
                {copy.ctaPrimary}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link href={localizedPath("/service-center", locale)} className="wd-btn wd-btn--ghost">
                {copy.ctaSecondary}
              </Link>
              <Link href={localizedPath("/welcome-desk/standort", locale)} className="wd-btn wd-btn--ghost">
                {copy.ctaSite}
              </Link>
            </div>
          </div>

          <section className="wd-flow" aria-labelledby="welcome-desk-process">
            <header className="wd-flow__head">
              <span className="wd-status-dot" aria-hidden="true" />
              <h2 id="welcome-desk-process" className="wd-flow__title">
                <BrandText text={copy.process.title} />
              </h2>
              <span className="wd-mono-label wd-flow__count" aria-hidden="true">
                {copy.process.steps.length}
              </span>
            </header>
            <p className="wd-flow__intro">
              <BrandText text={copy.process.intro} />
            </p>
            <ol className="wd-flow__steps">
              {copy.process.steps.map((step, index) => (
                <li key={step} className="wd-flow__step">
                  <span className="wd-flow__node" aria-hidden="true">
                    {index2(index)}
                  </span>
                  <span className="wd-flow__text">
                    <BrandText text={step} />
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </section>

        <section className="wd-section" aria-labelledby="welcome-desk-audience">
          <SectionHeading id="welcome-desk-audience" index={0} title={copy.audience.title} intro={copy.audience.intro} />
          <div className="wd-grid wd-grid--4">
            {copy.audience.items.map((item, index) => (
              <Card
                key={item.title}
                icon={audienceIcons[index] ?? Building2}
                index={index}
                title={item.title}
                body={item.body}
              />
            ))}
          </div>
        </section>

        <section className="wd-section" aria-labelledby="welcome-desk-included">
          <SectionHeading id="welcome-desk-included" index={1} title={copy.included.title} intro={copy.included.intro} />
          <div className="wd-grid wd-grid--bento">
            {copy.included.items.map((item, index) => (
              <Card
                key={item.title}
                icon={includedIcons[index] ?? Check}
                title={item.title}
                body={item.body}
                className={index === 0 ? "wd-card--wide" : undefined}
              />
            ))}
          </div>
        </section>

        <section className="wd-section" aria-labelledby="welcome-desk-pilot">
          <div className="wd-pilot">
            <div>
              <span className="wd-status-pill">
                <Sparkles className="size-3.5" aria-hidden="true" />
                {copy.pilot.badge}
              </span>
              <h2 id="welcome-desk-pilot" className="wd-h2 mt-5">
                <BrandText text={copy.pilot.title} />
              </h2>
              <p className="wd-lead">
                <BrandText text={copy.pilot.intro} />
              </p>
              <p className="wd-pilot__price">
                <span className="wd-pilot__amount">{copy.pilot.price}</span>
                <span className="wd-mono-label">{copy.pilot.unit}</span>
              </p>
              <div className="wd-days" aria-hidden="true">
                {Array.from({ length: PILOT_DAYS }, (_, day) => (
                  <span key={day} className="wd-days__cell" />
                ))}
              </div>
              <p className="wd-note">
                <BrandText text={copy.pilot.note} />
              </p>
            </div>
            <ul className="wd-checklist">
              {copy.pilot.bullets.map((bullet) => (
                <li key={bullet}>
                  <Check className="wd-checklist__icon" aria-hidden="true" />
                  <span>
                    <BrandText text={bullet} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="wd-section" aria-labelledby="welcome-desk-data">
          <SectionHeading id="welcome-desk-data" index={2} title={copy.data.title} intro={copy.data.intro} />
          <div className="wd-grid wd-grid--4">
            {copy.data.items.map((item, index) => (
              <Card key={item.title} icon={dataIcons[index] ?? Lock} title={item.title} body={item.body} />
            ))}
          </div>
        </section>

        <section className="wd-section" aria-labelledby="welcome-desk-metrics">
          <SectionHeading id="welcome-desk-metrics" index={3} title={copy.metrics.title} intro={copy.metrics.intro} />
          <div className="wd-table-wrap">
            <table className="wd-table">
              <tbody>
                {copy.metrics.items.map((item) => (
                  <tr key={item.label}>
                    <th scope="row">
                      <BrandText text={item.label} />
                    </th>
                    <td>
                      <BrandText text={item.measure} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="wd-section" aria-labelledby="welcome-desk-boundaries">
          <SectionHeading id="welcome-desk-boundaries" index={4} title={copy.boundaries.title} intro={copy.boundaries.intro} />
          <ul className="wd-grid wd-grid--2">
            {copy.boundaries.items.map((item) => (
              <li key={item} className="wd-boundary">
                <ShieldAlert className="wd-boundary__icon" aria-hidden="true" />
                <span>
                  <BrandText text={item} />
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="wd-section" aria-labelledby="welcome-desk-legal">
          <SectionHeading id="welcome-desk-legal" index={5} title={copy.legal.title} intro={copy.legal.intro} />
          <div className="wd-grid wd-grid--2">
            {copy.legal.items.map((item) => (
              <Card key={item.title} title={item.title} body={item.body} className="wd-card--legal" />
            ))}
          </div>
        </section>

        <aside className="wd-cta-panel">
          <p className="wd-cta-panel__text">
            <BrandText text={copy.pilot.intro} />
          </p>
          <Link href={localizedPath("/contact", locale)} className="wd-btn wd-btn--ink">
            {copy.ctaPrimary}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </aside>

        <aside className="wd-note wd-note--box">
          <BrandText text={copy.notice} official />
        </aside>
      </div>
    </main>
  )
}
