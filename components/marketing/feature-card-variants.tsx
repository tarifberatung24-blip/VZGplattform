"use client"

/*
 * Two demo styles for the five home feature cards, for the owner to compare.
 *
 * FrameCard:
 * From Uiverse.io by Smit-Prajapati - https://uiverse.io/Smit-Prajapati/spicy-rat-83
 * MIT License, Copyright (c) Smit-Prajapati (Smit Prajapati)
 *
 * FlipCard:
 * From Uiverse.io by gharsh11032000 - https://uiverse.io/gharsh11032000/selfish-owl-57
 * MIT License, Copyright (c) gharsh11032000 (Harsh Gupta)
 *
 * Both reveal their text on hover. On touch screens (no hover) and while a link
 * inside has keyboard focus, the revealed state is shown, so the text and the
 * links are never out of reach. Styles: `.fc-frame*` and `.fc-flip*` in globals.css.
 */

import Link from "next/link"
import { ArrowRight, type LucideIcon } from "lucide-react"
import { BrandText } from "@/components/brand/horizon-wordmark"
import type { HomeFeature } from "@/lib/home/premium-copy"

export type FeatureCardProps = {
  feature: HomeFeature
  Icon: LucideIcon
  href: string
  emailHref: string
  headingId: string
}

export function FrameCard({ feature, Icon, href, emailHref, headingId }: FeatureCardProps) {
  return (
    <article aria-labelledby={headingId} className="fc-frame">
      <span className="fc-frame__border" aria-hidden="true" />
      <div className="fc-frame__content">
        <div className="fc-frame__logo">
          <span className="fc-frame__icon" aria-hidden="true"><Icon /></span>
          <span className="fc-frame__label"><BrandText text={feature.label} /></span>
          <span className="fc-frame__trail" aria-hidden="true" />
        </div>
        <div className="fc-frame__reveal">
          <div className="fc-frame__reveal-inner">
            <h3 id={headingId} className="fc-frame__headline">{feature.headline}</h3>
            <p className="fc-frame__body"><BrandText text={feature.body} /></p>
            {feature.email ? (
              <p className="fc-frame__body"><BrandText text={feature.email.line} /></p>
            ) : null}
          </div>
        </div>
      </div>
      <span className="fc-frame__bottom">
        <Link href={href} className="fc-frame__cta">
          {feature.cta}
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
        {feature.email ? (
          <Link href={emailHref} className="fc-frame__cta">
            {feature.email.cta}
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        ) : null}
      </span>
    </article>
  )
}

export function FlipCard({ feature, Icon, href, emailHref, headingId }: FeatureCardProps) {
  return (
    <article aria-labelledby={headingId} className="fc-flip">
      <span className="fc-flip__front" aria-hidden="true">
        <Icon className="fc-flip__icon" />
        <span className="fc-flip__front-label"><BrandText text={feature.label} /></span>
      </span>
      <div className="fc-flip__content">
        <p className="fc-flip__label"><BrandText text={feature.label} /></p>
        <h3 id={headingId} className="fc-flip__title">{feature.headline}</h3>
        <p className="fc-flip__description"><BrandText text={feature.body} /></p>
        {feature.email ? (
          <p className="fc-flip__description"><BrandText text={feature.email.line} /></p>
        ) : null}
        <span className="fc-flip__links">
          <Link href={href} className="fc-flip__cta">
            {feature.cta}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          {feature.email ? (
            <Link href={emailHref} className="fc-flip__cta">
              {feature.email.cta}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          ) : null}
        </span>
      </div>
    </article>
  )
}
