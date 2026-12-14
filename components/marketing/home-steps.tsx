"use client"

import { useEffect, useRef, useState } from "react"
import { CalendarClock, Check, FileText, ImageUp, Sparkles } from "lucide-react"
import { useLanguage } from "@/lib/i18n/language-context"
import { premiumHomeCopy, type PremiumHomeCopy } from "@/lib/home/premium-copy"

type Scenes = PremiumHomeCopy["scenes"]

/** The three mock screens inside the app window. Static shapes and short labels, no real data. */
function Scene({ index, scenes }: { index: number; scenes: Scenes }) {
  if (index === 0) {
    return (
      <div className="flex h-full flex-col gap-4">
        <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[rgb(165_180_255/0.35)] bg-[rgb(99_102_241/0.06)] p-6 text-center">
          <span className="quick-action-orb size-14" aria-hidden="true">
            <ImageUp className="size-6" />
          </span>
          <span className="text-sm text-muted-foreground">{scenes.uploadHint}</span>
        </div>
        <div className="flex items-center gap-3 rounded-xl bg-foreground/5 px-4 py-3">
          <FileText className="size-5 text-[var(--primary-text)]" aria-hidden="true" />
          <span className="text-sm font-medium text-foreground">{scenes.uploadFile}</span>
          <span className="ml-auto h-1.5 w-20 overflow-hidden rounded-full bg-foreground/10">
            <span className="block h-full w-full rounded-full bg-[var(--primary-text)]" />
          </span>
        </div>
      </div>
    )
  }
  if (index === 1) {
    return (
      <div className="flex h-full flex-col gap-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Sparkles className="size-4 text-[var(--primary-text)]" aria-hidden="true" />
          {scenes.readTitle}
        </div>
        <div className="space-y-2 rounded-2xl bg-foreground/5 p-4" aria-hidden="true">
          <span className="block h-2 w-11/12 rounded-full bg-foreground/15" />
          <span className="block h-2 w-9/12 rounded-full bg-foreground/15" />
          <span className="block h-2 w-10/12 rounded-full bg-[rgb(99_102_241/0.55)]" />
          <span className="block h-2 w-7/12 rounded-full bg-foreground/15" />
        </div>
        <p className="text-base leading-7 text-foreground">{scenes.readLine}</p>
        <div className="mt-auto flex items-center justify-between rounded-xl border border-[rgb(165_180_255/0.25)] px-4 py-3">
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            <CalendarClock className="size-4" aria-hidden="true" />
            {scenes.deadline}
          </span>
          <span className="text-lg font-semibold tabular-nums text-foreground">{scenes.deadlineValue}</span>
        </div>
      </div>
    )
  }
  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Check className="size-4 text-emerald-500 dark:text-emerald-300" aria-hidden="true" />
        {scenes.decideTitle}
      </div>
      <span className="btn-brand w-full justify-center" aria-hidden="true">
        {scenes.decideAction}
      </span>
      <span className="btn-glass w-full justify-center" aria-hidden="true">
        {scenes.decideAlt}
      </span>
      <div className="mt-auto flex items-center gap-2 rounded-xl bg-emerald-400/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-200">
        <Check className="size-4" aria-hidden="true" />
        {scenes.done}
      </div>
    </div>
  )
}

function AppWindow({ children }: { children: React.ReactNode }) {
  return (
    <div className="steps-window glass-card h-[22rem] w-full max-w-[26rem] p-6">
      <div className="mb-5 flex gap-1.5" aria-hidden="true">
        <span className="size-2.5 rounded-full bg-foreground/20" />
        <span className="size-2.5 rounded-full bg-foreground/20" />
        <span className="size-2.5 rounded-full bg-foreground/20" />
      </div>
      <div className="relative h-[calc(100%-1.75rem)]">{children}</div>
    </div>
  )
}

/**
 * Three steps with a pinned app window (inspired by the "sticky scroll features"
 * pattern): on desktop the window stays in view and switches scene as each step
 * scrolls past, with a light 3D tilt. On phones every step carries its own window.
 */
export function HomeSteps() {
  const { locale } = useLanguage()
  const copy = premiumHomeCopy[locale]
  const [active, setActive] = useState(0)
  const refs = useRef<(HTMLLIElement | null)[]>([])

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.step))
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    )
    refs.current.forEach((node) => node && observer.observe(node))
    return () => observer.disconnect()
  }, [])

  return (
    <section className="relative px-6 py-24 sm:px-10 lg:px-16" aria-labelledby="home-steps-title">
      <div className="mx-auto max-w-[1280px]">
        <header className="max-w-2xl">
          <span className="eyebrow-brand">{copy.stepsEyebrow}</span>
          <h2 id="home-steps-title" className="mt-6 font-display text-[clamp(2.2rem,5vw,4rem)] font-light leading-[1.05] tracking-[-0.035em] text-foreground">
            {copy.stepsTitle}
          </h2>
        </header>

        <div className="mt-14 grid gap-10 lg:grid-cols-2 lg:gap-20">
          <div className="steps-sticky hidden lg:flex lg:items-start lg:justify-center" aria-hidden="true">
            <div className="steps-stage sticky top-32" data-active={active}>
              <AppWindow>
                {copy.steps.map((_, index) => (
                  <div key={index} className="steps-scene h-full" data-on={active === index}>
                    <Scene index={index} scenes={copy.scenes} />
                  </div>
                ))}
              </AppWindow>
            </div>
          </div>

          <ol className="space-y-16 lg:space-y-0">
            {copy.steps.map((step, index) => (
              <li
                key={step.title}
                ref={(node) => {
                  refs.current[index] = node
                }}
                data-step={index}
                data-on={active === index}
                className="steps-item flex flex-col gap-6 lg:min-h-[70vh] lg:justify-center"
              >
                <div className="flex items-start gap-5">
                  <span className="font-display text-5xl font-light tabular-nums text-[var(--primary-text)]">{index + 1}</span>
                  <div>
                    <h3 className="font-display text-3xl font-light tracking-tight text-foreground">{step.title}</h3>
                    <p className="mt-2 text-lg leading-7 text-muted-foreground">{step.line}</p>
                  </div>
                </div>
                <div className="lg:hidden" aria-hidden="true">
                  <AppWindow>
                    <Scene index={index} scenes={copy.scenes} />
                  </AppWindow>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
