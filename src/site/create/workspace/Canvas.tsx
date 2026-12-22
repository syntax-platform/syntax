// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) Kevin Goedecke and the Doop contributors
// Adapted from Doop's src/components/Stage.tsx (commit 1707dd1f): the camera is written onto the world
// outside React, wheel turns are applied once a frame, a pinch is read from touch events so it wins
// wherever the fingers land, and a glide eases the camera onto a target.
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { addWheel, applyWheel, glide, NO_TURNS, seenBox, zoomAtPoint, type Camera } from './camera'
import { grown, overlaps, type Layout } from './layout'

export interface CanvasHandle {
  camera(): Camera
  stage(): { width: number; height: number }
  /** Puts the camera there at once. */
  move(next: Camera): void
  /** Eases the camera there, or puts it there at once when motion is reduced. */
  glideTo(next: Camera): void
}

/** A press that moves less than this, in screen pixels, is a press, not a drag. */
const DRAG_FROM = 4
/** How long after the last move the world drops its moving layer, so its words are drawn sharp again. */
const SETTLE_MS = 160

export const Canvas = forwardRef<CanvasHandle, {
  layout: Layout
  reducedMotion: boolean
  zoomLabel: RefObject<HTMLElement | null>
  /** Draws the lessons whose rows are near the view; the rest keep only their frame. */
  children: (near: ReadonlySet<string>) => ReactNode
  /** A press on the ground, not on a page. */
  onGround: () => void
}>(function Canvas({ layout, reducedMotion, zoomLabel, children, onGround }, ref) {
  const stageRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const cam = useRef<Camera>({ x: 0, y: 0, zoom: 1 })
  const glideRaf = useRef(0)
  const settle = useRef(0)
  const layoutRef = useRef(layout)
  layoutRef.current = layout
  const [near, setNear] = useState<ReadonlySet<string>>(() => new Set())
  const nearKey = useRef('')
  // One pointer dragged on the ground, or on a page anywhere but its own controls, pans.
  const drag = useRef<{ id: number; x: number; y: number; from: Camera; moved: boolean } | null>(null)
  const swallowClick = useRef(false)
  const swallowTimer = useRef(0)

  useEffect(() => () => {
    cancelAnimationFrame(glideRaf.current)
    window.clearTimeout(settle.current)
    window.clearTimeout(swallowTimer.current)
  }, [])

  // The camera onto the world without React; React renders again only when another row comes near.
  const apply = useRef((next: Camera) => {
    cam.current = next
    const world = worldRef.current
    const stage = stageRef.current
    if (!world || !stage) return
    world.style.transform = `translate(${next.x}px, ${next.y}px) scale(${next.zoom})`
    world.style.willChange = 'transform'
    window.clearTimeout(settle.current)
    settle.current = window.setTimeout(() => {
      world.style.willChange = ''
    }, SETTLE_MS)
    const text = `${Math.round(next.zoom * 100)}%`
    if (zoomLabel.current && zoomLabel.current.textContent !== text) zoomLabel.current.textContent = text
    const seen = grown(seenBox(next, { width: stage.clientWidth, height: stage.clientHeight }), Math.max(stage.clientWidth, stage.clientHeight) / next.zoom)
    const ids = layoutRef.current.lessons.filter(row => overlaps(row, seen)).map(row => row.lessonId)
    const key = ids.join(' ')
    if (key !== nearKey.current) {
      nearKey.current = key
      setNear(new Set(ids))
    }
  }).current

  const stopGlide = () => {
    cancelAnimationFrame(glideRaf.current)
    glideRaf.current = 0
  }

  useImperativeHandle(ref, () => ({
    camera: () => cam.current,
    stage: () => ({ width: stageRef.current?.clientWidth ?? 0, height: stageRef.current?.clientHeight ?? 0 }),
    move(next) {
      stopGlide()
      apply(next)
    },
    glideTo(target) {
      stopGlide()
      if (reducedMotion) return apply(target)
      const step = () => {
        const { camera, done } = glide(cam.current, target)
        apply(camera)
        glideRaf.current = done ? 0 : requestAnimationFrame(step)
      }
      glideRaf.current = requestAnimationFrame(step)
    },
  }), [apply, reducedMotion])

  // A new layout may bring other rows near without the camera moving.
  useLayoutEffect(() => {
    nearKey.current = ''
    apply(cam.current)
  }, [layout, apply])

  // The wheel: turns are summed and applied once a frame, a pan, or a zoom about the pointer with Ctrl or Cmd.
  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    let turns = NO_TURNS
    let raf = 0
    const flush = () => {
      raf = 0
      apply(applyWheel(cam.current, turns))
      turns = NO_TURNS
    }
    const onWheel = (event: WheelEvent) => {
      // A page's own scrolling part (a long editor) scrolls instead, unless the wheel is a zoom.
      const scroller = (event.target as Element).closest('[data-scrolls]')
      if (scroller && !(event.ctrlKey || event.metaKey) && scroller.scrollHeight > scroller.clientHeight) return
      event.preventDefault()
      stopGlide()
      const rect = stage.getBoundingClientRect()
      turns = addWheel(turns, event, { x: event.clientX - rect.left, y: event.clientY - rect.top })
      if (!raf) raf = requestAnimationFrame(flush)
    }
    stage.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      stage.removeEventListener('wheel', onWheel)
      cancelAnimationFrame(raf)
    }
  }, [apply])

  // Two fingers: a pinch zooms about their midpoint and pans with it, wherever they land.
  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    let prev: { dist: number; x: number; y: number } | null = null
    const pinchOf = (touches: TouchList) => {
      const [a, b] = [touches[0], touches[1]]
      if (!a || !b) return null
      const rect = stage.getBoundingClientRect()
      return {
        dist: Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY),
        x: (a.clientX + b.clientX) / 2 - rect.left,
        y: (a.clientY + b.clientY) / 2 - rect.top,
      }
    }
    const onStart = (event: TouchEvent) => {
      if (event.touches.length < 2) return
      event.preventDefault()
      stopGlide()
      prev = pinchOf(event.touches)
      drag.current = null
    }
    const onMove = (event: TouchEvent) => {
      if (!prev || event.touches.length < 2) return
      event.preventDefault()
      const cur = pinchOf(event.touches)
      if (!cur) return
      const zoomed = zoomAtPoint(cam.current, { x: prev.x, y: prev.y }, cur.dist / Math.max(1, prev.dist))
      apply({ x: zoomed.x + cur.x - prev.x, y: zoomed.y + cur.y - prev.y, zoom: zoomed.zoom })
      prev = cur
    }
    const onEnd = (event: TouchEvent) => {
      // Three fingers down and one lifts: measure the pair that remains afresh.
      prev = event.touches.length >= 2 ? pinchOf(event.touches) : null
    }
    stage.addEventListener('touchstart', onStart, { passive: false })
    stage.addEventListener('touchmove', onMove, { passive: false })
    stage.addEventListener('touchend', onEnd)
    stage.addEventListener('touchcancel', onEnd)
    return () => {
      stage.removeEventListener('touchstart', onStart)
      stage.removeEventListener('touchmove', onMove)
      stage.removeEventListener('touchend', onEnd)
      stage.removeEventListener('touchcancel', onEnd)
    }
  }, [apply])

  return (
    <div
      ref={stageRef}
      className="sx-ws-stage"
      data-testid="ws-stage"
      onPointerDown={event => {
        if (event.button !== 0 || drag.current) return
        stopGlide()
        window.clearTimeout(swallowTimer.current)
        swallowClick.current = false
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, from: cam.current, moved: false }
      }}
      onPointerMove={event => {
        const d = drag.current
        if (!d || d.id !== event.pointerId) return
        const dx = event.clientX - d.x
        const dy = event.clientY - d.y
        if (!d.moved) {
          if (Math.hypot(dx, dy) < DRAG_FROM) return
          d.moved = true
          event.currentTarget.setPointerCapture(event.pointerId)
          event.currentTarget.dataset.panning = ''
        }
        apply({ ...d.from, x: d.from.x + dx, y: d.from.y + dy })
      }}
      onPointerUp={event => {
        const d = drag.current
        if (!d || d.id !== event.pointerId) return
        drag.current = null
        delete event.currentTarget.dataset.panning
        if (d.moved) {
          swallowClick.current = true
          window.clearTimeout(swallowTimer.current)
          swallowTimer.current = window.setTimeout(() => {
            swallowClick.current = false
          }, 0)
        } else if (event.target === event.currentTarget || event.target === worldRef.current) onGround()
      }}
      onPointerCancel={event => {
        drag.current = null
        delete event.currentTarget.dataset.panning
      }}
      onClickCapture={event => {
        // The press that ended a drag is not also a press on the page under it.
        if (!swallowClick.current) return
        swallowClick.current = false
        window.clearTimeout(swallowTimer.current)
        event.stopPropagation()
        event.preventDefault()
      }}
    >
      <div ref={worldRef} className="sx-ws-world">
        {children(near)}
      </div>
    </div>
  )
})
