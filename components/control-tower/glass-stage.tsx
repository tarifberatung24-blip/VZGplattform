"use client"

import Image from "next/image"
import Link from "next/link"
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import {
  Briefcase,
  CalendarClock,
  Ellipsis,
  FileText,
  FolderOpen,
  History,
  LayoutDashboard,
  LayoutGrid,
  Mail,
  MessageCircle,
  Users,
  UserRound,
  Wrench,
  WalletCards,
  X,
  Home,
  type LucideIcon,
} from "lucide-react"
import styles from "./control-tower.module.css"

/**
 * The glass stage of the Control Tower: a fixed full-viewport Berlin photo, a pill
 * navigation strip, a round toggle button and the glass dashboard panel.
 *
 * The server component passes ready-rendered sections in. This file only owns the
 * interaction: open/close (remembered in sessionStorage), the section switch
 * animation, Escape, focus and the overflow menu. It reads and writes no data.
 */

const STORAGE_KEY = "horizon-control-tower-open"
const SWITCH_OUT_MS = 200
const SWITCH_IN_MS = 260

export type GlassNavIcon = "letters" | "deadlines" | "documents" | "cases" | "contracts" | "business" | "welcomeDesk" | "account" | "dashboard"
export type GlassSectionIcon = "overview" | "modules" | "history" | "tools" | "assistant"

export type GlassNavItem = { id: string; href: string; label: string; icon: GlassNavIcon }
export type GlassSection = { id: GlassSectionIcon; label: string; icon: GlassSectionIcon; content: ReactNode }

export type GlassLabels = {
  open: string
  close: string
  navLabel: string
  more: string
  panel: string
}

const NAV_ICONS: Record<GlassNavIcon, LucideIcon> = {
  letters: Mail,
  deadlines: CalendarClock,
  documents: FileText,
  cases: FolderOpen,
  contracts: WalletCards,
  business: Briefcase,
  welcomeDesk: Users,
  account: UserRound,
  dashboard: LayoutDashboard,
}

const SECTION_ICONS: Record<GlassSectionIcon, LucideIcon> = {
  overview: Home,
  modules: LayoutGrid,
  history: History,
  tools: Wrench,
  assistant: MessageCircle,
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

export function GlassStage({
  labels,
  nav,
  more,
  header,
  sections,
}: {
  labels: GlassLabels
  nav: GlassNavItem[]
  more: GlassNavItem[]
  header: ReactNode
  sections: GlassSection[]
}) {
  // Starts closed so the server and the first client render agree; the effect below
  // opens it (the first load in a session) or keeps it closed (the visitor closed it).
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<GlassSectionIcon>(sections[0].id)
  const [phase, setPhase] = useState<"idle" | "out" | "in">("idle")
  const [menuOpen, setMenuOpen] = useState(false)

  const panelRef = useRef<HTMLElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const moreRef = useRef<HTMLButtonElement>(null)
  const menuWrapRef = useRef<HTMLDivElement>(null)
  const focusAfter = useRef<"panel" | "toggle" | null>(null)
  const scrollTarget = useRef<string | null>(null)
  const timers = useRef<number[]>([])

  useEffect(() => {
    let stored: string | null = null
    try {
      stored = window.sessionStorage.getItem(STORAGE_KEY)
    } catch {
      stored = null
    }
    if (stored === "0") return
    let second = 0
    const first = window.requestAnimationFrame(() => {
      second = window.requestAnimationFrame(() => setOpen(true))
    })
    return () => {
      window.cancelAnimationFrame(first)
      window.cancelAnimationFrame(second)
    }
  }, [])

  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach((id) => window.clearTimeout(id))
  }, [])

  // Focus follows a deliberate open or close, never the automatic first open.
  useEffect(() => {
    if (focusAfter.current === "panel") panelRef.current?.focus({ preventScroll: true })
    else if (focusAfter.current === "toggle") toggleRef.current?.focus({ preventScroll: true })
    focusAfter.current = null
  }, [open])

  const setOpenState = useCallback((next: boolean, focus: "panel" | "toggle") => {
    focusAfter.current = focus
    setMenuOpen(false)
    setOpen(next)
    try {
      window.sessionStorage.setItem(STORAGE_KEY, next ? "1" : "0")
    } catch {
      /* storage can be blocked; the state then only lasts for this page view */
    }
  }, [])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return
      if (menuOpen) {
        setMenuOpen(false)
        moreRef.current?.focus()
        return
      }
      if (open) setOpenState(false, "toggle")
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [menuOpen, open, setOpenState])

  useEffect(() => {
    if (!menuOpen) return
    function onPointerDown(event: PointerEvent) {
      if (menuWrapRef.current && !menuWrapRef.current.contains(event.target as Node)) setMenuOpen(false)
    }
    document.addEventListener("pointerdown", onPointerDown)
    return () => document.removeEventListener("pointerdown", onPointerDown)
  }, [menuOpen])

  const switchTo = useCallback(
    (id: GlassSectionIcon) => {
      if (id === active) return
      timers.current.forEach((timer) => window.clearTimeout(timer))
      timers.current = []
      if (prefersReducedMotion()) {
        setActive(id)
        setPhase("idle")
        return
      }
      setPhase("out")
      timers.current.push(
        window.setTimeout(() => {
          setActive(id)
          setPhase("in")
        }, SWITCH_OUT_MS),
        window.setTimeout(() => setPhase("idle"), SWITCH_OUT_MS + SWITCH_IN_MS),
      )
    },
    [active],
  )

  useEffect(() => {
    const targetId = scrollTarget.current
    if (!targetId) return
    scrollTarget.current = null
    document.getElementById(targetId)?.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" })
  }, [active, phase])

  // In-page links (#approvals, #ct-modules, ...) may point into a section that is not
  // showing: switch to that section first, then scroll to the target.
  function onContentClick(event: React.MouseEvent<HTMLDivElement>) {
    const anchor = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]')
    if (!anchor) return
    const id = anchor.getAttribute("href")?.slice(1)
    const target = id ? document.getElementById(id) : null
    if (!id || !target) return
    event.preventDefault()
    const owner = target.closest<HTMLElement>("[data-section]")?.dataset.section as GlassSectionIcon | undefined
    if (owner && owner !== active) {
      scrollTarget.current = id
      switchTo(owner)
    } else {
      target.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" })
    }
  }

  const stageClass = open ? `${styles.stage} ${styles.open}` : styles.stage

  return (
    <div className={stageClass} data-ct-stage="">
      {/* Both photos are rendered and CSS picks one by the theme class, so there is
          no flash after hydration. Dark is the default theme, so only night is priority. */}
      <div className={`${styles.photo} ${styles.photoNight}`} aria-hidden="true">
        <Image src="/images/control-tower/berlin-night.webp" alt="" fill priority sizes="100vw" className="object-cover" />
      </div>
      <div className={`${styles.photo} ${styles.photoDay}`} aria-hidden="true">
        <Image src="/images/control-tower/berlin-day.webp" alt="" fill sizes="100vw" className="object-cover" />
      </div>
      <div className={styles.shade} aria-hidden="true" />

      <nav aria-label={labels.navLabel} className={styles.strip}>
        <ul className={styles.stripList}>
          {nav.map((item) => {
            const Icon = NAV_ICONS[item.icon]
            return (
              <li key={item.id} className={styles.stripItem}>
                <Link href={item.href} className={styles.tab}>
                  <Icon className="size-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className={styles.tabLabel}>{item.label}</span>
                </Link>
              </li>
            )
          })}
        </ul>
        {more.length > 0 ? (
          <div ref={menuWrapRef} className={styles.moreWrap}>
            <button
              ref={moreRef}
              type="button"
              className={styles.tab}
              aria-expanded={menuOpen}
              aria-controls="ct-more-menu"
              aria-label={labels.more}
              onClick={() => setMenuOpen((value) => !value)}
            >
              <Ellipsis className="size-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className={styles.tabLabelSr}>{labels.more}</span>
            </button>
            <ul id="ct-more-menu" className={styles.menu} hidden={!menuOpen}>
              {more.map((item) => {
                const Icon = NAV_ICONS[item.icon]
                return (
                  <li key={item.id}>
                    <Link href={item.href} className={`${styles.tab} ${styles.menuTab}`} onClick={() => setMenuOpen(false)}>
                      <Icon className="size-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ) : null}
      </nav>

      <button
        ref={toggleRef}
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls="ct-panel"
        aria-label={open ? labels.close : labels.open}
        onClick={() => setOpenState(!open, open ? "toggle" : "panel")}
      >
        <LayoutGrid className={`${styles.toggleIcon} ${styles.iconGrid}`} strokeWidth={1.75} aria-hidden="true" />
        <X className={`${styles.toggleIcon} ${styles.iconClose}`} strokeWidth={1.75} aria-hidden="true" />
      </button>

      <section id="ct-panel" ref={panelRef} role="region" aria-label={labels.panel} tabIndex={-1} inert={!open} className={styles.panel}>
        <div className={styles.panelHeader}>{header}</div>
        <div className={styles.panelBody}>
          <nav aria-label={labels.panel} className={styles.side}>
            {sections.map((section) => {
              const Icon = SECTION_ICONS[section.icon]
              const current = section.id === active
              return (
                <button
                  key={section.id}
                  type="button"
                  className={styles.sideButton}
                  aria-pressed={current}
                  onClick={() => switchTo(section.id)}
                >
                  <Icon className="size-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{section.label}</span>
                </button>
              )
            })}
          </nav>
          <div className={styles.content} onClick={onContentClick}>
            {sections.map((section) => (
              <div
                key={section.id}
                data-section={section.id}
                hidden={section.id !== active}
                className={section.id === active ? (phase === "out" ? styles.leaving : phase === "in" ? styles.entering : undefined) : undefined}
              >
                {section.content}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
