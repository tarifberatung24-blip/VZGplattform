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
 * The flip card shows a photo on its front; its back borrows the frame card's
 * inset border, centred text and spaced CTA, in the HORIZON navy/blue instead of gold.
 *
 * Both reveal their text on hover. On touch screens (no hover) and while a link
 * inside has keyboard focus, the revealed state is shown, so the text and the
 * links are never out of reach. Styles: `.fc-frame*` and `.fc-flip*` in globals.css.
 */

import Link from "next/link"
import type { CSSProperties, ReactNode } from "react"
import { ArrowRight, type LucideIcon } from "lucide-react"
import { BrandText } from "@/components/brand/horizon-wordmark"
import { BrandPicture, type BrandImage } from "@/components/brand/brand-picture"
import type { HomeFeature } from "@/lib/home/premium-copy"

export type FeatureCardProps = {
  feature: HomeFeature
  Icon: LucideIcon
  href: string
  emailHref: string
  headingId: string
  /** Front photo of the flip card; without one the front shows the icon. */
  image?: BrandImage
  /** Daylight photo for the light theme only; the dark theme keeps `image` or the icon. */
  lightImage?: BrandImage
  /** CSS object-position of the photo (default: right of centre). */
  imagePosition?: string
  /** Drawn artwork for the front instead of a photo (Control Tower). */
  art?: ReactNode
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
            {feature.points ? (
              <ul className="fc-frame__body">{feature.points.map((point) => <li key={point}>{point}</li>)}</ul>
            ) : null}
            {feature.closing ? <p className="fc-frame__body"><BrandText text={feature.closing} /></p> : null}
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

const FLIP_SIZES = "(min-width: 1024px) 30vw, (min-width: 768px) 45vw, 92vw"

export function FlipCard({ feature, Icon, href, emailHref, headingId, image, lightImage, imagePosition, art }: FeatureCardProps) {
  return (
    <article
      aria-labelledby={headingId}
      className="fc-flip"
      style={imagePosition ? ({ "--fc-pos": imagePosition } as CSSProperties) : undefined}
    >
      <span className="fc-flip__front" aria-hidden="true">
        {lightImage ? (
          <BrandPicture
            name={lightImage}
            alt=""
            sizes={FLIP_SIZES}
            className="fc-flip__media fc-flip__media--light"
            imgClassName="fc-flip__img"
          />
        ) : null}
        {art ? (
          <span className="fc-flip__media">{art}</span>
        ) : image ? (
          <BrandPicture
            name={image}
            alt=""
            sizes={FLIP_SIZES}
            className={lightImage ? "fc-flip__media fc-flip__media--dark" : "fc-flip__media"}
            imgClassName="fc-flip__img"
          />
        ) : (
          <Icon className={lightImage ? "fc-flip__icon fc-flip__icon--dark" : "fc-flip__icon"} />
        )}
        <span className="fc-flip__front-label">
          <Icon className="size-4" />
          <BrandText text={feature.label} />
        </span>
      </span>
      {/* The back takes the framed look of demo A, in HORIZON colors. */}
      <div className="fc-flip__content">
        <span className="fc-flip__border" aria-hidden="true" />
        <p className="fc-flip__label"><BrandText text={feature.label} /></p>
        <h3 id={headingId} className="fc-flip__title">{feature.headline}</h3>
        <p className="fc-flip__description"><BrandText text={feature.body} /></p>
        {feature.points ? (
          <ul className="fc-flip__description fc-flip__points">
            {feature.points.map((point) => <li key={point}>{point}</li>)}
          </ul>
        ) : null}
        {feature.closing ? <p className="fc-flip__description"><BrandText text={feature.closing} /></p> : null}
        {feature.email ? (
          <p className="fc-flip__description"><BrandText text={feature.email.line} /></p>
        ) : null}
        <span className="fc-flip__links">
          <Link href={href} className="fc-flip__cta">
            {feature.cta}
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
          {feature.email ? (
            <Link href={emailHref} className="fc-flip__cta">
              {feature.email.cta}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          ) : null}
        </span>
      </div>
    </article>
  )
}
