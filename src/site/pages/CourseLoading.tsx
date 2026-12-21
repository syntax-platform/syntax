import { useEffect, useRef, useState } from 'react'
import { defaultResolveCourseName } from '../frame/routeState'
import { Button } from '../ui/action'
import type { CourseRemakePageProps } from './CourseRemakePage'
import './courseLoading.css'

/** Anti-flash delay so quick course and lesson loads never flash a loader. */
export const COURSE_LOADING_SHOW_MS = 160
/** Delay before the quiet Back escape hatch appears on a slower load. */
export const COURSE_LOADING_BACK_MS = 800
/** Smooth fade-out duration when the loaded course or lesson arrives. */
export const COURSE_LOADING_FADE_MS = 180

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
}

export function CourseLoading({
  pending,
  courseId,
  lessonId,
  course,
  origin,
  openedLessonFromCourse,
  onGoBack,
  onNavigate,
}: CourseRemakePageProps & { pending: boolean }) {
  const [shown, setShown] = useState(false)
  const [showBack, setShowBack] = useState(false)
  const [offscreen, setOffscreen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = rootRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(entries => {
      const entry = entries[0]
      if (entry) setOffscreen(!entry.isIntersecting)
    })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!pending) {
      if (!shown) {
        setShowBack(false)
        return
      }
      const delay = prefersReducedMotion() ? 0 : COURSE_LOADING_FADE_MS
      const timeout = window.setTimeout(() => {
        setShown(false)
        setShowBack(false)
      }, delay)
      return () => window.clearTimeout(timeout)
    }

    if (shown) return
    const showTimer = window.setTimeout(() => setShown(true), COURSE_LOADING_SHOW_MS)
    return () => window.clearTimeout(showTimer)
  }, [pending, shown])

  useEffect(() => {
    if (!pending) return
    const backTimer = window.setTimeout(() => setShowBack(true), COURSE_LOADING_BACK_MS)
    return () => window.clearTimeout(backTimer)
  }, [pending])

  if (!pending && (!shown || prefersReducedMotion())) return null

  const statusLabel = lessonId ? 'Loading lesson' : 'Loading course'
  const contextName = course?.name?.trim() || defaultResolveCourseName(courseId)
  const paused = !pending || offscreen

  const handleBack = () => {
    if (lessonId && openedLessonFromCourse) onNavigate(`/course/${encodeURIComponent(courseId)}`)
    else if (onGoBack) onGoBack()
    else onNavigate(origin?.path ?? '/library')
  }

  return (
    <div
      ref={rootRef}
      className="sx-course-loading"
      data-testid="course-loading"
      data-visible={shown ? 'true' : 'false'}
      data-fading={!pending ? 'true' : undefined}
      data-paused={paused ? 'true' : undefined}
      data-offscreen={offscreen ? 'true' : undefined}
    >
      <div className="sx-course-loading-card">
        <div
          className="sx-course-loading-emblem"
          data-testid="course-loading-visual"
          data-paused={paused ? 'true' : 'false'}
          aria-hidden="true"
        >
          <span className="sx-course-loading-node" />
          <span className="sx-course-loading-node" />
          <span className="sx-course-loading-node" />
        </div>

        <div className="sx-course-loading-copy">
          <p className="sx-course-loading-title">{contextName}</p>
          <div className="sx-course-loading-status" role="status" aria-live="polite">
            {statusLabel}
          </div>
        </div>

        <div className="sx-course-loading-bar" aria-hidden="true">
          <span className="sx-course-loading-bar-fill" />
        </div>

        {pending && showBack && (
          <div className="sx-course-loading-actions">
            <Button variant="quiet" data-testid="course-loading-back" onClick={handleBack}>
              Back
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
