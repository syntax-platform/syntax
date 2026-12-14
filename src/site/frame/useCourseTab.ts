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
  /**
   * Optional sibling element sitting immediately to the right (e.g. the Installed capsule).
   * Translates on the exact same GPU transform and clock as the outline so it glides smoothly
   * in 1:1 lockstep with zero jump on open and zero lag on close.
   */
  followerRef: RefObject<HTMLDivElement | null>
}

/** Slightly longer than --tab-move (300ms) in frame.css so unmount happens only after the slide settles. */
const GONE_AFTER_MS = 330

/**
 * Drives a pop-out lesson tab inside a capsule with pure GPU transforms.
 * Both the capsule's right edge and any sibling follower element move on one
 * clock, so opening, closing, or reversing mid-flight never jumps or lags.
 */
export function useCourseTab(current: CourseTab | null, wanted: boolean, reducedMotion: boolean): CourseTabMotion {
  const open = current !== null && wanted
  const [kept, setKept] = useState<CourseTab | null>(current)
  const tabRef = useRef<HTMLElement | null>(null)
  const outlineRef = useRef<HTMLSpanElement | null>(null)
  const followerRef = useRef<HTMLDivElement | null>(null)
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
    const follower = followerRef.current
    const width = tabRef.current?.offsetWidth ?? 0
    const closed = -width

    if (!there) {
      // Tab just unmounted after closing: snap both back to 0 without a transition so visual position stays identical.
      if (outline) {
        outline.style.transition = 'none'
        outline.style.transform = 'translateX(0px)'
        outline.getBoundingClientRect()
        outline.style.transition = ''
      }
      if (follower) {
        follower.style.transition = 'none'
        follower.style.transform = 'translateX(0px)'
        follower.getBoundingClientRect()
        follower.style.transition = ''
      }
      wasThere.current = false
      setSlideTo({ left: 0 })
      return
    }

    if (open && !wasThere.current) {
      // Tab just mounted into layout: pull both outline and follower back by -width before first paint
      // so they start from the exact resting position and glide right in lockstep.
      if (outline) {
        outline.style.transition = 'none'
        outline.style.transform = `translateX(${closed}px)`
      }
      if (follower) {
        follower.style.transition = 'none'
        follower.style.transform = `translateX(${closed}px)`
      }
      outline?.getBoundingClientRect()
      if (outline) outline.style.transition = ''
      if (follower) follower.style.transition = ''
    }

    wasThere.current = there
    setSlideTo({ left: open ? 0 : closed })
  }, [there, open])

  // Written in the same paint as the sliding pill so edge, pill, and follower never part.
  useLayoutEffect(() => {
    const x = `translateX(${slideTo.left}px)`
    if (outlineRef.current) outlineRef.current.style.transform = x
    if (followerRef.current) followerRef.current.style.transform = x
  }, [slideTo])

  return { tab, open, tabRef, outlineRef, followerRef }
}
