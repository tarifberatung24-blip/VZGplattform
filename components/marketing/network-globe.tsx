"use client"

import dynamic from "next/dynamic"
import { useCallback, useEffect, useRef, useState } from "react"
import { BrandPicture } from "@/components/brand/brand-picture"

/** The canvas code loads only when the globe nears the viewport, after the hero. */
const NetworkGlobeCanvas = dynamic(() => import("@/components/marketing/network-globe-canvas"), { ssr: false })

/**
 * The globe of the five service doors. Server render and no-JS: the static photo of the
 * network sphere. In the browser, once the section is within 300px of the
 * viewport, the interactive canvas mounts on top and the photo fades out. The
 * frame has a fixed aspect ratio, so the swap never shifts the layout. The
 * whole thing is decorative and hidden from assistive technology.
 */
export function NetworkGlobe() {
  const frameRef = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  const [ready, setReady] = useState(false)
  const markReady = useCallback(() => setReady(true), [])

  useEffect(() => {
    const frame = frameRef.current
    if (!frame || near) return
    const io = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        setNear(true)
        io.disconnect()
      }
    }, { rootMargin: "300px 0px" })
    io.observe(frame)
    return () => io.disconnect()
  }, [near])

  return (
    <div ref={frameRef} className="horizon-globe" aria-hidden="true" data-ready={ready ? "true" : undefined}>
      <span className="horizon-globe__glow" />
      <span className="horizon-globe__sphere">
        <BrandPicture name="globe-network" alt="" sizes="(min-width: 1024px) 900px, 150vw" />
      </span>
      {near ? <NetworkGlobeCanvas onReady={markReady} /> : null}
    </div>
  )
}
