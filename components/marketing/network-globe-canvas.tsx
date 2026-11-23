"use client"

import { useEffect, useRef } from "react"

/**
 * The interactive "brain of HORIZON": a network sphere drawn with canvas 2D.
 *
 * Points sit on a Fibonacci sphere and are linked to their nearest neighbours.
 * Each frame rotates them (yaw and a little pitch), projects them with a simple
 * perspective, and paints far points dimmer and smaller than near ones. No
 * dependency: the whole thing is a few hundred dots and lines, which canvas 2D
 * handles comfortably at 60 fps.
 *
 * Interaction: a drag rotates the sphere with inertia and it eases back to the
 * slow auto-rotation; near the pointer, nodes light up and are pushed outward;
 * a tap sends a pulse wave across the surface from the tapped point.
 * `touch-action: pan-y` keeps vertical page scrolling native on phones, so only
 * horizontal drags turn the globe.
 *
 * Performance: one requestAnimationFrame loop that stops while the canvas is off
 * screen or the tab is hidden; DPR capped at 2; fewer nodes on small screens.
 * Under prefers-reduced-motion it draws a single static frame.
 */

type Node = { x: number; y: number; z: number; push: number; glow: number; ox: number; oy: number }
type Pulse = { x: number; y: number; z: number; start: number }

const AUTO_SPEED = 0.0016 // radians per ms-ish frame step (scaled by dt below)
const TILT = -0.32

function fibonacciSphere(count: number): Node[] {
  const nodes: Node[] = []
  const golden = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2
    const r = Math.sqrt(1 - y * y)
    const theta = golden * i
    nodes.push({ x: Math.cos(theta) * r, y, z: Math.sin(theta) * r, push: 0, glow: 0, ox: 0, oy: 0 })
  }
  return nodes
}

function linkNeighbours(nodes: Node[], perNode: number): [number, number][] {
  const edges: [number, number][] = []
  const seen = new Set<string>()
  nodes.forEach((a, i) => {
    const dists = nodes
      .map((b, j) => ({ j, d: (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 }))
      .filter((entry) => entry.j !== i)
      .sort((p, q) => p.d - q.d)
      .slice(0, perNode)
    for (const { j } of dists) {
      const key = i < j ? `${i}-${j}` : `${j}-${i}`
      if (!seen.has(key)) {
        seen.add(key)
        edges.push(i < j ? [i, j] : [j, i])
      }
    }
  })
  return edges
}

/** A pre-rendered soft dot, so each node is one drawImage instead of a gradient. */
function makeSprite(size: number): HTMLCanvasElement {
  const sprite = document.createElement("canvas")
  sprite.width = sprite.height = size
  const ctx = sprite.getContext("2d")!
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, "rgba(255,255,255,1)")
  g.addColorStop(0.18, "rgba(190,200,255,0.95)")
  g.addColorStop(0.45, "rgba(120,110,255,0.35)")
  g.addColorStop(1, "rgba(90,70,240,0)")
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  return sprite
}

export default function NetworkGlobeCanvas({ onReady }: { onReady?: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const small = window.matchMedia("(max-width: 767px)").matches
    const nodes = fibonacciSphere(small ? 150 : 260)
    const edges = linkNeighbours(nodes, small ? 3 : 4)
    const sprite = makeSprite(64)
    const pulses: Pulse[] = []

    let width = 0
    let height = 0
    let dpr = 1
    let yaw = 0.6
    let pitch = TILT
    let velYaw = AUTO_SPEED
    let velPitch = 0
    let dragging = false
    let dragId: number | null = null
    let lastX = 0
    let lastY = 0
    let downX = 0
    let downY = 0
    let downTime = 0
    let pointer: { x: number; y: number } | null = null
    let frame = 0
    let last = performance.now()
    let visible = true
    let running = false

    const projected = nodes.map(() => ({ sx: 0, sy: 0, depth: 0, rx: 0, ry: 0, rz: 0 }))

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = rect.width
      height = rect.height
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const project = () => {
      const cy = Math.cos(yaw), sy = Math.sin(yaw)
      const cp = Math.cos(pitch), sp = Math.sin(pitch)
      const radius = Math.min(width, height) * 0.4
      const cx0 = width / 2, cy0 = height / 2
      const camera = 3.2
      nodes.forEach((n, i) => {
        // yaw around Y, then pitch around X
        const x1 = n.x * cy + n.z * sy
        const z1 = -n.x * sy + n.z * cy
        const y2 = n.y * cp - z1 * sp
        const z2 = n.y * sp + z1 * cp
        const r = 1 + n.push * 0.12
        const scale = camera / (camera - z2 * r)
        const p = projected[i]
        p.rx = x1; p.ry = y2; p.rz = z2
        p.sx = cx0 + x1 * r * radius * scale + n.ox
        p.sy = cy0 + y2 * r * radius * scale + n.oy
        p.depth = (z2 + 1) / 2 // 0 far .. 1 near
      })
      return radius
    }

    const draw = (now: number) => {
      const radius = project()
      ctx.clearRect(0, 0, width, height)

      // soft halo: dark core, a glowing rim, fading out before the canvas edge
      const cx = width / 2, cy = height / 2
      const outer = Math.min(width, height) * 0.5
      const halo = ctx.createRadialGradient(cx, cy, radius * 0.55, cx, cy, outer)
      halo.addColorStop(0, "rgba(10,12,40,0)")
      halo.addColorStop((radius * 0.97 - radius * 0.55) / (outer - radius * 0.55), "rgba(88,96,255,0.16)")
      halo.addColorStop((radius * 1.02 - radius * 0.55) / (outer - radius * 0.55), "rgba(120,92,250,0.22)")
      halo.addColorStop(1, "rgba(5,6,15,0)")
      ctx.fillStyle = halo
      ctx.fillRect(0, 0, width, height)
      // the body: blue light from the left, violet from the right, like the reference
      const body = ctx.createLinearGradient(cx - radius, cy, cx + radius, cy)
      body.addColorStop(0, "rgba(59,91,255,0.16)")
      body.addColorStop(0.5, "rgba(20,22,70,0.10)")
      body.addColorStop(1, "rgba(139,92,246,0.20)")
      ctx.fillStyle = body
      ctx.beginPath()
      ctx.arc(cx, cy, radius, 0, Math.PI * 2)
      ctx.fill()

      // pulse intensity per node: a ring travelling over the surface
      const pulseBoost = (i: number) => {
        let boost = 0
        const n = nodes[i]
        for (const pulse of pulses) {
          const age = (now - pulse.start) / 1000
          const front = age * 2.2 // radians per second
          const angle = Math.acos(Math.max(-1, Math.min(1, n.x * pulse.x + n.y * pulse.y + n.z * pulse.z)))
          const d = Math.abs(angle - front)
          if (d < 0.35) boost = Math.max(boost, (1 - d / 0.35) * Math.max(0, 1 - age / 1.6))
        }
        return boost
      }

      const boosts = nodes.map((_, i) => (pulses.length ? pulseBoost(i) : 0))

      // lines, back to front by their average depth
      ctx.lineWidth = 0.8
      for (const [a, b] of edges) {
        const pa = projected[a], pb = projected[b]
        const depth = (pa.depth + pb.depth) / 2
        const glow = Math.min(1, Math.max(nodes[a].glow, nodes[b].glow) + Math.max(boosts[a], boosts[b]) * 1.2)
        const alpha = 0.05 + depth * depth * 0.42 + glow * 0.4
        // blue on the left, violet on the right, like the reference
        const mix = Math.max(0, Math.min(1, (pa.sx + pb.sx) / 2 / width))
        const r = Math.round(60 + mix * 115), g = Math.round(125 - mix * 45), bl = 255
        ctx.strokeStyle = `rgba(${r},${g},${bl},${alpha.toFixed(3)})`
        ctx.beginPath()
        ctx.moveTo(pa.sx, pa.sy)
        ctx.lineTo(pb.sx, pb.sy)
        ctx.stroke()
      }

      // nodes
      for (let i = 0; i < nodes.length; i++) {
        const p = projected[i]
        const boost = boosts[i]
        const light = Math.min(1, nodes[i].glow + boost)
        const size = (2.2 + p.depth * 5.5) * (1 + light * 1.8)
        ctx.globalAlpha = Math.min(1, 0.15 + p.depth * 0.85 + light * 0.5)
        ctx.drawImage(sprite, p.sx - size, p.sy - size, size * 2, size * 2)
      }
      ctx.globalAlpha = 1
    }

    const step = (now: number) => {
      const dt = Math.min(48, now - last)
      last = now
      const k = dt / 16.67

      if (!dragging) {
        // inertia, easing back to the slow auto-rotation
        velYaw += (AUTO_SPEED - velYaw) * 0.03 * k
        velPitch += (0 - velPitch) * 0.05 * k
        pitch += (TILT - pitch) * 0.02 * k
      }
      yaw += velYaw * k
      pitch = Math.max(-1.1, Math.min(1.1, pitch + velPitch * k))

      // pointer influence: nodes near the pointer glow and get pushed out
      project()
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i]
        let target = 0
        let tx = 0
        let ty = 0
        if (pointer && projected[i].depth > 0.45) {
          const dx = projected[i].sx - n.ox - pointer.x
          const dy = projected[i].sy - n.oy - pointer.y
          const reach = Math.min(width, height) * 0.16
          const dist = Math.sqrt(dx * dx + dy * dy)
          if (dist < reach) {
            target = 1 - dist / reach
            // nudge the node away from the pointer, strongest close to it
            const away = target * target * reach * 0.22
            tx = (dx / (dist || 1)) * away
            ty = (dy / (dist || 1)) * away
          }
        }
        n.glow += (target - n.glow) * 0.15 * k
        n.push += (target - n.push) * 0.12 * k
        n.ox += (tx - n.ox) * 0.14 * k
        n.oy += (ty - n.oy) * 0.14 * k
      }
      for (let i = pulses.length - 1; i >= 0; i--) if (now - pulses[i].start > 1800) pulses.splice(i, 1)

      draw(now)
      frame = requestAnimationFrame(step)
    }

    const start = () => {
      if (running || reduceMotion || !visible || document.hidden) return
      running = true
      last = performance.now()
      frame = requestAnimationFrame(step)
    }
    const stop = () => {
      running = false
      cancelAnimationFrame(frame)
    }

    const local = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      return { x: event.clientX - rect.left, y: event.clientY - rect.top }
    }

    const onDown = (event: PointerEvent) => {
      if (reduceMotion) return
      dragging = true
      dragId = event.pointerId
      lastX = downX = event.clientX
      lastY = downY = event.clientY
      downTime = performance.now()
      pointer = local(event)
      velYaw = 0
      velPitch = 0
      canvas.setPointerCapture?.(event.pointerId)
    }
    const onMove = (event: PointerEvent) => {
      if (reduceMotion) return
      pointer = local(event)
      if (!dragging || event.pointerId !== dragId) return
      const dx = event.clientX - lastX
      const dy = event.clientY - lastY
      lastX = event.clientX
      lastY = event.clientY
      const unit = 1 / Math.max(160, Math.min(width, height) * 0.45)
      velYaw = dx * unit
      velPitch = event.pointerType === "touch" ? 0 : dy * unit
    }
    const tap = (event: PointerEvent) => {
      // find the front node closest to the tap and start a wave from it
      const at = local(event)
      let best = -1
      let bestDist = Infinity
      projected.forEach((p, i) => {
        if (p.depth < 0.5) return
        const d = (p.sx - at.x) ** 2 + (p.sy - at.y) ** 2
        if (d < bestDist) { bestDist = d; best = i }
      })
      const tapReach = (Math.min(width, height) * 0.4) ** 2
      const hit = best !== -1 && tapReach > bestDist
      if (hit) {
        const n = nodes[best]
        pulses.push({ x: n.x, y: n.y, z: n.z, start: performance.now() })
        if (pulses.length > 4) pulses.shift()
      }
    }
    const onUp = (event: PointerEvent) => {
      if (event.pointerId !== dragId) return
      const moved = Math.hypot(event.clientX - downX, event.clientY - downY)
      if (moved < 8 && performance.now() - downTime < 400) tap(event)
      dragging = false
      dragId = null
      if (event.pointerType !== "mouse") pointer = null
    }
    const onCancel = () => {
      dragging = false
      dragId = null
      pointer = null
    }
    const onLeave = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && !dragging) pointer = null
    }

    resize()
    draw(performance.now())
    onReady?.()

    const resizeObserver = new ResizeObserver(() => {
      resize()
      if (!running) draw(performance.now())
    })
    resizeObserver.observe(canvas)
    const io = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true
      if (visible) start()
      else stop()
    })
    io.observe(canvas)
    const onVisibility = () => (document.hidden ? stop() : start())
    document.addEventListener("visibilitychange", onVisibility)

    canvas.addEventListener("pointerdown", onDown)
    canvas.addEventListener("pointermove", onMove)
    canvas.addEventListener("pointerup", onUp)
    canvas.addEventListener("pointercancel", onCancel)
    canvas.addEventListener("pointerleave", onLeave)
    start()

    return () => {
      stop()
      resizeObserver.disconnect()
      io.disconnect()
      document.removeEventListener("visibilitychange", onVisibility)
      canvas.removeEventListener("pointerdown", onDown)
      canvas.removeEventListener("pointermove", onMove)
      canvas.removeEventListener("pointerup", onUp)
      canvas.removeEventListener("pointercancel", onCancel)
      canvas.removeEventListener("pointerleave", onLeave)
    }
  }, [onReady])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 h-full w-full cursor-grab touch-pan-y select-none active:cursor-grabbing"
    />
  )
}
