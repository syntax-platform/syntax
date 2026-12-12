import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

export interface CourseTab {
  id: string
  name: string
  path: string
}

export interface CourseTabMotion {
  /** The course tab to draw, which stays while it is closing. */
  tab: CourseTab | null
  open: boolean
  tabRef: RefObject<HTMLAnchorElement | null>
  /** The capsule's outline. It slides by the course tab's width, so the capsule grows and shrinks. */
  outlineRef: RefObject<HTMLSpanElement | null>
}

/** A little longer than the slide in frame.css, so the tab leaves only once its place is closed. */
const GONE_AFTER_MS = 420

/**
 * The third tab, named after the open course, comes and goes as one smooth movement. It takes its full width at
 * once, so the pill knows straight away where to go, and only the outline slides to it. It runs on transform alone,
 * so a page that is busy opening cannot make it stutter, and turning back halfway simply turns the slide round.
 */
export function useCourseTab(current: CourseTab | null, wanted: boolean, reducedMotion: boolean): CourseTabMotion {
  const open = current !== null && wanted
  const [kept, setKept] = useState<CourseTab | null>(current)
  const tabRef = useRef<HTMLAnchorElement | null>(null)
  const outlineRef = useRef<HTMLSpanElement | null>(null)
  const wasThere = useRef(open)

  // The newest course wins at once; a course that has gone is kept for its way out.
  const tab = open ? current : kept
  useEffect(() => {
    if (open) {
      setKept(current)
      return
    }
    const timer = window.setTimeout(() => setKept(null), reducedMotion ? 0 : GONE_AFTER_MS)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, current?.id, current?.name, current?.path, reducedMotion])

  const there = tab !== null
  const [slideTo, setSlideTo] = useState({ left: 0 })
  useLayoutEffect(() => {
    const outline = outlineRef.current
    if (!outline) return
    const closed = -(tabRef.current?.offsetWidth ?? 0)
    if (!there || (open && !wasThere.current)) {
      // The capsule has just changed size under the outline: stand where it was, without a slide.
      outline.style.transition = 'none'
      outline.style.transform = `translateX(${closed}px)`
      outline.getBoundingClientRect()
      outline.style.transition = ''
    }
    wasThere.current = there
    setSlideTo({ left: open ? 0 : closed })
  }, [there, open])

  // Written in the same draw as the pill's new place. A moment earlier and the two would part while a page opens.
  useLayoutEffect(() => {
    if (outlineRef.current) outlineRef.current.style.transform = `translateX(${slideTo.left}px)`
  }, [slideTo])

  return { tab, open, tabRef, outlineRef }
}
