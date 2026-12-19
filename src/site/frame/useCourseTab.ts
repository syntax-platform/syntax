import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { CourseCoverHue } from '../library/libraryModel'

export interface CourseTab {
  id: string
  name: string
  path: string
  hue?: CourseCoverHue
}

export interface CourseTabMotion {
  /** The lesson/course tab to draw, which stays mounted while sliding shut. */
  tab: CourseTab | null
  open: boolean
  tabRef: RefObject<HTMLElement | null>
  /** The capsule's outline. It slides by the pop-out tab's width so the capsule grows and shrinks smoothly. */
  outlineRef: RefObject<HTMLSpanElement | null>
}

/** Slightly longer than --tab-move (300ms) in frame.css so unmount happens only after the slide settles. */
const GONE_AFTER_MS = 330

/**
 * Drives the lesson tab inside the capsule with transforms only. The capsule's right edge and the pill
 * move on one clock, so opening, closing or reversing mid-way never jumps.
 */
export function useCourseTab(current: CourseTab | null, reducedMotion: boolean): CourseTabMotion {
  const open = current !== null
  const [kept, setKept] = useState<CourseTab | null>(current)
  const tabRef = useRef<HTMLElement | null>(null)
  const outlineRef = useRef<HTMLSpanElement | null>(null)
  const wasThere = useRef(open)

  const tab = open ? current : kept
  useEffect(() => {
    if (open) {
      setKept(current)
      return
    }
    const timer = window.setTimeout(() => setKept(null), reducedMotion ? 0 : GONE_AFTER_MS)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, current?.id, current?.name, current?.path, current?.hue, reducedMotion])

  const there = tab !== null
  const [slideTo, setSlideTo] = useState({ left: 0 })

  useLayoutEffect(() => {
    const outline = outlineRef.current
    const width = tabRef.current?.offsetWidth ?? 0
    const closed = -width

    if (!there) {
      // Tab just unmounted after closing: snap the edge back to 0 without a transition so visual position stays identical.
      if (outline) {
        outline.style.transition = 'none'
        outline.style.transform = 'translateX(0px)'
        outline.getBoundingClientRect()
        outline.style.transition = ''
      }
      wasThere.current = false
      setSlideTo({ left: 0 })
      return
    }

    if (open && !wasThere.current) {
      // Tab just mounted into layout: pull the edge back by the tab's width before first paint,
      // so it starts where it rested and glides right.
      if (outline) {
        outline.style.transition = 'none'
        outline.style.transform = `translateX(${closed}px)`
      }
      outline?.getBoundingClientRect()
      if (outline) outline.style.transition = ''
    }

    wasThere.current = there
    setSlideTo({ left: open ? 0 : closed })
  }, [there, open])

  // Written in the same paint as the sliding pill so the edge and the pill never part.
  useLayoutEffect(() => {
    const x = `translateX(${slideTo.left}px)`
    if (outlineRef.current) outlineRef.current.style.transform = x
  }, [slideTo])

  return { tab, open, tabRef, outlineRef }
}
